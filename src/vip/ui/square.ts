import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, paintLast, part, put, tube } from '../../ui/kit.ts';
import { buildEstate } from '../../crew/ui/plots.ts';
import { LOOK } from '../data/look.ts';
import { ISLAND, ROOF, SQUARE, type Post, type Street } from '../data/square.ts';
import { boardOf, SIGNS } from './models.ts';

/** Osiedle jest ze starych ogródków, tylko bliżej, bo ulica jest w środku miasta. */
const NEAR = 0.66;

const disc = (r: number, y: number, color: string, sides = 40): THREE.Mesh => put(tube(r, r, 0.04, color, 'matte', sides), 0, y, 0);

/** Złoty krasnal ze słupkiem drogowym. Kosztował więcej niż rondo. */
function monument(): THREE.Group {
  const G = LOOK.gold;
  return group(
    put(tube(1.2, 1.4, 1.1, LOOK.paving, 'matte', 8), 0, 0.6, 0),
    put(tube(1.35, 1.35, 0.14, LOOK.kerb, 'matte', 8), 0, 1.2, 0),
    ...[-1, 1].map((s) => put(ball(0.34, G, 'shiny', [0.9, 0.6, 1.5], 1), s * 0.36, 1.42, 0.16)),
    put(lathe([[0.5, 0], [0.85, 0.2], [0.9, 0.7], [0.7, 1.25], [0.42, 1.6]], G, 'shiny', 14), 0, 1.4, 0),
    put(lathe([[0.88, 0], [0.93, 0.07], [0.88, 0.14]], '#b57f1c', 'shiny', 14), 0, 1.95, 0),
    put(ball(0.5, G, 'shiny', [1, 0.95, 1], 2), 0, 3.25, 0),
    put(ball(0.55, '#ffd36b', 'shiny', [0.95, 1.25, 0.6], 2), 0, 2.78, 0.32),
    put(ball(0.16, '#ffd36b', 'shiny'), 0, 3.24, 0.52),
    ...[-1, 1].map((s) => put(ball(0.06, '#6d4a12', 'shiny'), s * 0.18, 3.38, 0.45)),
    put(lathe([[0.58, 0], [0.5, 0.2], [0.3, 0.85], [0.1, 1.45], [0.001, 1.7]], '#d99a22', 'shiny', 12), 0, 3.45, -0.04, -0.08),
    limb([-0.72, 2.75, 0], [-1.05, 2.1, 0.35], 0.2, G, 'shiny'),
    limb([0.72, 2.75, 0], [1.2, 3.1, 0.3], 0.2, G, 'shiny'),
    // Pachołek uniesiony jak pochodnia.
    put(tube(0.05, 0.27, 0.75, '#e8622c', 'matte', 10), 1.25, 3.72, 0.32), put(tube(0.13, 0.2, 0.2, LOOK.white, 'matte', 10), 1.25, 3.72, 0.32), put(box(0.66, 0.07, 0.66, '#e8622c'), 1.25, 3.33, 0.32),
  );
}

function kiosk(post: Post, colors: readonly [string, string], long: number): THREE.Group {
  const [a, b] = colors;
  const root = group(
    put(box(long, 2.3, 2, LOOK.white), 0, 1.15, -0.4),
    put(box(long + 0.1, 0.3, 2.1, a), 0, 0.2, -0.4),
    put(box(long - 0.6, 0.9, 0.1, '#5b4a44'), 0, 1.55, 0.62),
    put(box(long + 0.2, 0.12, 0.6, LOOK.wood), 0, 1.05, 0.85),
  );
  const strips = Math.round(long / 0.42);
  for (let i = 0; i < strips; i++) root.add(put(box(long / strips, 0.06, 1.5, i % 2 ? a : b), (i + 0.5 - strips / 2) * (long / strips), 2.42, 0.85, 0.32), put(box(long / strips, 0.2, 0.05, i % 2 ? a : b), (i + 0.5 - strips / 2) * (long / strips), 2.1, 1.55));
  root.position.set(post.x, 0, post.y);
  // Ladą do środka ulicy.
  root.rotation.y = post.y > 0 ? Math.PI : 0;
  return root;
}
const counter = (post: Post) => (post.y > 0 ? -1 : 1);

function sweets(post: Post): THREE.Group {
  const root = kiosk(post, ['#e88aa4', LOOK.white], 3.4);
  // Wielki tort na dachu, żeby było wiadomo, skąd na ulicy tyle kartonów.
  root.add(put(tube(0.85, 0.85, 0.5, '#f6b7c6', 'matte', 16), 0, 2.85, -0.5), put(tube(0.6, 0.6, 0.45, LOOK.cream, 'matte', 16), 0, 3.3, -0.5), put(ball(0.2, LOOK.cherry, 'shiny'), 0, 3.66, -0.5));
  for (let i = 0; i < 12; i++) root.add(put(ball(0.12, LOOK.cream), Math.sin((i / 12) * Math.PI * 2) * 0.82, 3.1, -0.5 + Math.cos((i / 12) * Math.PI * 2) * 0.82));
  return root;
}

function band(at: Post): THREE.Group {
  const root = put(group(put(tube(2.1, 2.1, 0.36, LOOK.wood, 'matte', 20), 0, 0.18, 0), put(tube(2.14, 2.14, 0.1, LOOK.red, 'matte', 20), 0, 0.33, 0)), at.x, 0, at.y);
  const brass = '#e2ab35';
  for (const [x, z, kind] of [[-1.1, 0.6, 0], [0, 0.95, 1], [1.1, 0.6, 2], [0, -0.5, 3]] as const) {
    const man = put(group(
      put(lathe([[0.2, 0], [0.34, 0.1], [0.36, 0.6], [0.3, 1], [0.14, 1.2]], '#2f4a86', 'matte', 10), 0, 0.1, 0),
      put(ball(0.22, LOOK.skin, 'matte', [1, 1.05, 1], 1), 0, 1.45, 0),
      put(tube(0.24, 0.21, 0.24, '#2f4a86', 'matte', 10), 0, 1.68, 0), put(tube(0.26, 0.26, 0.05, brass, 'shiny', 10), 0, 1.58, 0), put(box(0.2, 0.03, 0.14, '#1f1c28'), 0, 1.57, 0.24),
      ...[-1, 1].map((s) => limb([s * 0.3, 1.1, 0], [s * 0.2, 0.95, 0.38], 0.08, '#2f4a86')),
    ), x, 0.3, z);
    if (kind === 1 || kind === 3) man.add(put(tube(kind === 1 ? 0.42 : 0.55, kind === 1 ? 0.42 : 0.55, 0.36, LOOK.red, 'matte', 16), 0, 0.8, 0.58, Math.PI / 2), put(tube(kind === 1 ? 0.4 : 0.53, kind === 1 ? 0.4 : 0.53, 0.38, LOOK.white, 'matte', 16), 0, 0.8, 0.58, Math.PI / 2));
    else man.add(limb([0, 1.36, 0.24], [0.05, 1, 0.55], 0.06, brass, 'shiny'), put(lathe([[0.06, 0], [0.1, 0.3], [0.34, 0.6]], brass, 'shiny', 12), 0.1, 1.15, 0.5, -0.25, 0, -0.25));
    root.add(man);
  }
  return root;
}

function grill(at: Post): THREE.Group {
  const root = put(group(
    put(box(2.4, 0.12, 0.9, '#3a3640'), 0, 0.95, 0), ...[-1, 1].flatMap((s) => [limb([s * 1.05, 0, 0.35], [s * 1.05, 0.95, 0.35], 0.05, '#3a3640'), limb([s * 1.05, 0, -0.35], [s * 1.05, 0.95, -0.35], 0.05, '#3a3640')]),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => put(limb([0, 0, -0.28], [0, 0, 0.28], 0.065, '#a4462c'), -0.9 + i * 0.3, 1.07, 0)),
    limb([0, 0, -0.75], [0, 2.9, -0.75], 0.06, LOOK.wood), put(tube(0.05, 1.7, 0.6, LOOK.red, 'matte', 8), 0, 2.9, -0.4), put(tube(0.05, 1.72, 0.3, LOOK.white, 'matte', 8), 0, 3.06, -0.4),
  ), at.x, 0, at.y);
  root.rotation.y = at.y > 0 ? Math.PI : 0;
  return root;
}

/** Biało-czerwone chorągiewki na sznurku, od kamienicy do kamienicy. */
function bunting(from: Post, to: Post, high: number): THREE.Group {
  const root = group();
  const count = Math.round(Math.sqrt((from.x - to.x) ** 2 + (from.y - to.y) ** 2) / 0.62);
  const at = (t: number) => [from.x + (to.x - from.x) * t, high - Math.sin(t * Math.PI) * 1.3, from.y + (to.y - from.y) * t] as const;
  const turn = Math.atan2(-(to.y - from.y), to.x - from.x);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = at((i + 0.5) / count);
    const flag = new THREE.BufferGeometry().setFromPoints([[-0.2, 0, 0], [0.2, 0, 0], [0, -0.42, 0], [0.2, 0, 0], [-0.2, 0, 0], [0, -0.42, 0]].map(([a, b, c]) => new THREE.Vector3(a, b, c)));
    root.add(put(part(flag, i % 2 ? LOOK.red : LOOK.white), x, y, z, 0, turn));
    if (i % 3 === 0) root.add(limb(at(i / count), at(Math.min(1, (i + 3) / count)), 0.014, LOOK.dark, 'matte', 4));
  }
  return root;
}

/** Tynki, gzymsy i dachówki kolejnych kamienic. Sąsiednie nigdy nie są w tym samym kolorze. */
const PLASTER = [['#e6b36a', '#f6e7c8'], ['#c9705a', '#f3ddc4'], ['#9fb58a', '#f1ecd6'], ['#d8c9a8', '#8a5c3c'], ['#7f9db5', '#eef0ea'], ['#e0a08a', '#f7e6d6'], ['#d9c05e', '#fbf3da'], ['#b48fa8', '#f2e4ec']] as const;
const DEEP = 6.5;
const SHOP = 3.3;

/** Kamienica z frontem na `z = 0`, zwróconym w stronę rosnącego `z`. */
function house({ houses, windows }: Street, index: number): THREE.Group {
  const h = houses[index]!;
  const [wall, trim] = PLASTER[index % PLASTER.length]!;
  const wide = h.half * 2;
  const root = group(
    put(box(wide, h.roof, DEEP, wall), 0, h.roof / 2, -DEEP / 2),
    // Parter ze sklepami i bramą na środku.
    put(box(wide + 0.06, 0.5, 0.12, '#8d8478'), 0, 0.25, 0.04),
    put(box(wide + 0.16, 0.22, 0.34, trim), 0, SHOP, 0.08),
    put(box(1.9, 2.75, 0.14, trim), 0, 1.38, 0.04),
    put(box(1.5, 2.5, 0.16, '#3b2a24'), 0, 1.25, 0.06),
    ...[-1, 1].flatMap((s) => [put(box(0.64, 2.3, 0.08, '#6b4632'), s * 0.36, 1.2, 0.13), put(ball(0.05, LOOK.gold, 'shiny'), s * 0.1, 1.15, 0.2)]),
    ...[-1, 1].flatMap((s) => [
      put(box(2.9, 2, 0.1, trim), s * 3.25, 1.55, 0.04),
      put(box(2.6, 1.7, 0.12, '#6f95a8', 'shiny'), s * 3.25, 1.5, 0.06),
      put(box(0.08, 1.7, 0.14, trim), s * 3.25, 1.5, 0.07),
      ...[0, 1, 2, 3, 4, 5].map((i) => put(box(0.5, 0.05, 0.9, i % 2 ? LOOK.white : ['#c94b4b', '#4b7f5e', '#3f6aa0', '#c98a2c'][(index + (s > 0 ? 1 : 0)) % 4]!), s * 3.25 + (i - 2.5) * 0.5, 2.72, 0.5, 0.42)),
    ]),
    // Gzyms, attyka i to, co stoi na dachu.
    put(box(wide + 0.3, 0.26, 0.5, trim), 0, h.roof - 0.1, 0.12),
    put(box(wide, 0.42, 0.18, trim), 0, h.roof + 0.2, 0.06),
    put(box(wide, 0.06, DEEP - 0.3, '#8f8a86'), 0, h.roof + 0.03, -DEEP / 2),
    ...[-1, 1].map((s) => put(box(0.18, 0.42, DEEP - 3.5, trim), s * (h.half - 0.09), h.roof + 0.2, -DEEP / 2 - 1.75)),
    put(box(0.9, 1.5, 0.7, '#a4573f'), h.half * 0.55 * (index % 2 ? 1 : -1), h.roof + 0.75, -4.9),
    put(box(1.05, 0.14, 0.85, '#d8d2c8'), h.half * 0.55 * (index % 2 ? 1 : -1), h.roof + 1.5, -4.9),
    // Wyjście ze schodów na dach.
    put(box(1.7, 1.9, 1.5, trim), 0, h.roof + 0.95, -5.2), put(box(0.95, 1.6, 0.06, '#6b4632'), 0, h.roof + 0.82, -4.43),
    limb([-h.half * 0.7, h.roof, -4.6], [-h.half * 0.7, h.roof + 2.6, -4.6], 0.035, '#5d5b66'),
    ...[0.9, 1.3, 1.7].map((y, i) => limb([-h.half * 0.7 - 0.55 + i * 0.1, h.roof + y + 0.8, -4.6], [-h.half * 0.7 + 0.55 - i * 0.1, h.roof + y + 0.8, -4.6], 0.02, '#5d5b66', 'matte', 4)),
  );
  const open = windows.filter((w) => w.house === index).map((w) => `${Math.round((w.x - h.x) * h.side * -10)}|${w.z}`);
  for (const floor of [3.6, 6.7]) for (const x of [-4.35, -2.9, -1.45, 0, 1.45, 2.9, 4.35]) {
    const y = floor + 1.35;
    if (open.includes(`${Math.round(x * 10)}|${floor}`)) {
      // Okno dla strzelca: ciemny pokój, otwarte okiennice i firanki.
      root.add(
        put(box(1.75, 2.1, 0.16, trim), x, y, 0.05), put(box(1.35, 1.75, 0.2, '#1d1a22'), x, y, 0.06),
        ...[-1, 1].flatMap((s) => [put(box(0.7, 1.8, 0.07, '#3f7f5a'), x + s * 1.05, y, 0.28, 0, s * -0.55), put(box(0.26, 1.7, 0.05, '#f3e9d2'), x + s * 0.54, y, 0.17, 0, 0, s * 0.06)]),
        put(box(1.9, 0.14, 0.42, trim), x, y - 1.02, 0.18),
        ...[-0.5, 0, 0.5].map((dx) => put(ball(0.15, dx ? '#d9362e' : '#f2b91c', 'matte', [1, 0.9, 1], 1), x + dx, y - 0.84, 0.3)),
      );
    } else if (!open.some((o) => o.endsWith(`|${floor}`) && Math.abs(Number(o.split('|')[0]) / 10 - x) < 1.6)) root.add(put(box(1.05, 1.75, 0.1, trim), x, y, 0.03), put(box(0.82, 1.5, 0.12, (index + Math.round(x)) % 3 ? '#8fb0bd' : '#f4dfa4', 'shiny'), x, y, 0.05), put(box(0.05, 1.5, 0.14, trim), x, y, 0.06), put(box(0.82, 0.05, 0.14, trim), x, y + 0.2, 0.06));
  }
  root.position.set(h.x, 0, h.side * (SQUARE.h + 0.1));
  root.rotation.y = h.side > 0 ? Math.PI : 0;
  return root;
}

/** Cała ulica bez ludzi, limuzyny i wstęgi. */
export function buildSquare(street: Street): THREE.Group {
  const { houses, bakery, kiosk: press } = street;
  const root = group();
  const estate = buildEstate();
  estate.scale.setScalar(NEAR);
  root.add(estate);

  const [w, h] = [street.w + 1.2, SQUARE.h + 0.2];
  const floor = group(
    put(box(w * 2 + 14, 0.1, h * 2 + 16, LOOK.paving), 0, -0.14, 0),
    put(box(w * 2, 0.12, h * 2, LOOK.asphalt), 0, -0.07, 0),
    ...[-1, 1].map((s) => put(box(w * 2, 0.1, 2.6, LOOK.paving), 0, -0.03, s * (h - 1.3))),
    disc(9.6, -0.012, LOOK.line, 56), disc(9.45, -0.008, LOOK.asphalt, 56),
    disc(ISLAND.r + 0.5, 0, LOOK.line), disc(ISLAND.r + 0.35, 0.004, LOOK.asphalt),
  );
  for (const s of [-1, 1]) for (let x = 11; x < street.w - 1; x += 2) floor.add(put(box(1.1, 0.02, 0.18, LOOK.line), s * x, 0, 0));
  root.add(paintLast(bake(floor, { vary: 0.012 })));

  const things = group(
    put(tube(ISLAND.r, ISLAND.r + 0.08, 0.26, LOOK.kerb, 'matte', 36), 0, 0.1, 0),
    put(tube(ISLAND.r - 0.35, ISLAND.r - 0.35, 0.1, LOOK.grass, 'matte', 36), 0, 0.24, 0),
    monument(), band(street.band), grill(street.grill), sweets(bakery), kiosk(press, ['#2c6bd1', LOOK.white], 3),
  );
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    things.add(put(ball(0.2, i % 2 ? '#e8465a' : '#fbf6ec', 'matte', [1, 0.8, 1], 1), Math.sin(a) * 3.4, 0.4, Math.cos(a) * 3.4), put(ball(0.26, LOOK.hedge, 'matte', [1.3, 0.8, 1.3], 1), Math.sin(a + 0.1) * 2.5, 0.38, Math.cos(a + 0.1) * 2.5));
  }
  for (const { x, y } of street.lamps) things.add(
    put(tube(0.2, 0.28, 0.3, LOOK.dark, 'matte', 8), x, 0.15, y), limb([x, 0.2, y], [x, 4.7, y], 0.075, LOOK.dark, 'matte', 7),
    put(ball(0.26, '#fff0c2', 'glow'), x, 4.95, y), put(tube(0.05, 0.26, 0.14, LOOK.dark, 'matte', 8), x, 5.2, y),
  );
  // Zaułki między kamienicami, po jednej stronie takie same jak po drugiej.
  const alleys = houses.flatMap((one, i) => (one.side < 0 && houses[i + 1]?.side === one.side ? [(one.x + houses[i + 1]!.x) / 2] : []));
  for (const x of [alleys[0]!, alleys.at(-1)!]) things.add(bunting({ x: x - 2, y: -h, r: 0 }, { x: x + 2, y: h, r: 0 }, 9.2));
  // Płotki na obu końcach ulicy i w zaułkach.
  const fence = (x: number, z: number, turn: number) => {
    const f = group(limb([-0.95, 0.95, 0], [0.95, 0.95, 0], 0.03, LOOK.steel, 'matte', 5), limb([-0.95, 0.22, 0], [0.95, 0.22, 0], 0.025, LOOK.steel, 'matte', 5));
    for (let i = 0; i < 6; i++) f.add(limb([-0.95 + i * 0.38, 0.22, 0], [-0.95 + i * 0.38, 0.95, 0], 0.018, LOOK.steel, 'matte', 4));
    for (const s of [-1, 1]) f.add(limb([s * 0.8, 0, -0.25], [s * 0.8, 0.3, 0], 0.03, LOOK.steel, 'matte', 4), limb([s * 0.8, 0, 0.25], [s * 0.8, 0.3, 0], 0.03, LOOK.steel, 'matte', 4));
    things.add(put(f, x, 0, z, 0, turn));
  };
  for (let z = -h + 1; z <= h - 0.9; z += 2) for (const s of [-1, 1]) fence(s * w, z, Math.PI / 2);
  for (const s of [-1, 1]) for (const x of alleys) {
    fence(x, s * (h + 0.3), 0);
    // Kosze i skrzynki w zaułku, a nad nim kładka z dachu na dach.
    things.add(put(tube(0.4, 0.36, 1, '#5f7a5a', 'matte', 10), x - 0.4, 0.5, s * (h + 1.6)), put(box(0.7, 0.6, 0.6, LOOK.wood), x + 0.4, 0.3, s * (h + 2.2)));
  }
  houses.forEach((_, i) => things.add(house(street, i)));
  for (const side of [-1, 1] as const) {
    const row = houses.filter((one) => one.side === side);
    row.slice(1).forEach((b, i) => {
      const a = row[i]!;
      const [x0, x1] = [a.x + a.half - 0.5, b.x - b.half + 0.5];
      const [mid, long] = [(x0 + x1) / 2, x1 - x0];
      const z = side * (SQUARE.h + (ROOF.from + ROOF.to) / 2 + 0.1);
      const tilt = Math.atan2(b.roof - a.roof, long);
      for (const dz of [-0.85, -0.28, 0.28, 0.85]) things.add(put(box(long / Math.cos(tilt), 0.08, 0.5, LOOK.wood), mid, (a.roof + b.roof) / 2 + 0.05, z + dz, 0, 0, tilt));
    });
  }
  root.add(bake(things));

  root.add(put(boardOf(2.9, 0.6, '#b23a5c', LOOK.white, SIGNS.bakery), bakery.x, 2.98, bakery.y + counter(bakery) * 0.44, 0, 0));
  root.add(put(boardOf(2.2, 0.6, '#24447e', LOOK.white, SIGNS.kiosk), press.x, 2.98, press.y + counter(press) * 0.44, 0, Math.PI));
  root.add(put(boardOf(1.7, 0.5, LOOK.white, LOOK.red, SIGNS.grill), street.grill.x, 0.62, street.grill.y + counter(street.grill) * 0.47, 0, Math.PI));
  houses.forEach((one, i) => root.add(put(boardOf(2.5, 0.5, PLASTER[i % PLASTER.length]![1], '#3b2a24', SIGNS.shops[i]!), one.x + (i % 2 ? 3.25 : -3.25), 3, one.side * (SQUARE.h - 0.2), 0, one.side > 0 ? Math.PI : 0)));
  for (const turn of [0, Math.PI]) root.add(put(boardOf(1.9, 0.72, LOOK.dark, LOOK.gold, ...SIGNS.monument), 0, 0.74, Math.cos(turn) * 1.42, 0, turn));
  return root;
}

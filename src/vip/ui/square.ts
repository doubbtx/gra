import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, paintLast, part, put, tube } from '../../ui/kit.ts';
import { buildEstate } from '../../crew/ui/plots.ts';
import { LOOK } from '../data/look.ts';
import { BAKERIES, BAND, GRILL, ISLAND, LAMPS, SQUARE, type Post } from '../data/square.ts';
import { boardOf, SIGNS } from './models.ts';

/** Osiedle jest ze starych ogródków, tylko bliżej, bo rondo jest w środku miasta. */
const NEAR = 0.56;

const disc = (r: number, y: number, color: string, sides = 40): THREE.Mesh => put(tube(r, r, 0.04, color, 'matte', sides), 0, y, 0);

/** Złoty krasnal ze słupkiem drogowym. Kosztował więcej niż rondo. */
function monument(): THREE.Group {
  const G = LOOK.gold;
  return group(
    put(tube(1.35, 1.6, 1.1, LOOK.paving, 'matte', 8), 0, 0.6, 0),
    put(tube(1.5, 1.5, 0.14, LOOK.kerb, 'matte', 8), 0, 1.2, 0),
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
  // Ladą do środka placu.
  root.rotation.y = post.y > 0 ? Math.PI : 0;
  return root;
}

const counter = (post: Post) => (post.y > 0 ? -1 : 1);

function sweets(post: Post): THREE.Group {
  const root = kiosk(post, ['#e88aa4', LOOK.white], 3.6);
  for (let i = 0; i < 4; i++) root.add(put(group(tube(0.2, 0.18, 0.12, LOOK.sponge, 'matte', 10), put(ball(0.19, i % 2 ? '#f6b7c6' : LOOK.cream, 'matte', [1, 0.5, 1], 1), 0, 0.08, 0), put(ball(0.05, LOOK.cherry), 0, 0.2, 0)), -1.2 + i * 0.8, 1.18, 0.9));
  // Wielki tort na dachu, żeby było widać z daleka, gdzie dobrać amunicję.
  root.add(put(tube(0.85, 0.85, 0.5, '#f6b7c6', 'matte', 16), 0, 2.85, -0.5), put(tube(0.6, 0.6, 0.45, LOOK.cream, 'matte', 16), 0, 3.3, -0.5), put(ball(0.2, LOOK.cherry, 'shiny'), 0, 3.66, -0.5));
  for (let i = 0; i < 12; i++) root.add(put(ball(0.12, LOOK.cream), Math.sin((i / 12) * Math.PI * 2) * 0.82, 3.1, -0.5 + Math.cos((i / 12) * Math.PI * 2) * 0.82));
  return root;
}

function band(): THREE.Group {
  const root = put(group(put(tube(2.1, 2.1, 0.36, LOOK.wood, 'matte', 20), 0, 0.18, 0), put(tube(2.14, 2.14, 0.1, LOOK.red, 'matte', 20), 0, 0.33, 0)), BAND.x, 0, BAND.y);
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

function grill(): THREE.Group {
  const root = put(group(
    put(box(2.4, 0.12, 0.9, '#3a3640'), 0, 0.95, 0), ...[-1, 1].flatMap((s) => [limb([s * 1.05, 0, 0.35], [s * 1.05, 0.95, 0.35], 0.05, '#3a3640'), limb([s * 1.05, 0, -0.35], [s * 1.05, 0.95, -0.35], 0.05, '#3a3640')]),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => put(limb([0, 0, -0.28], [0, 0, 0.28], 0.065, '#a4462c'), -0.9 + i * 0.3, 1.07, 0)),
    limb([0, 0, -0.75], [0, 2.9, -0.75], 0.06, LOOK.wood), put(tube(0.05, 1.7, 0.6, LOOK.red, 'matte', 8), 0, 2.9, -0.4), put(tube(0.05, 1.72, 0.3, LOOK.white, 'matte', 8), 0, 3.06, -0.4),
  ), GRILL.x, 0, GRILL.y);
  root.rotation.y = GRILL.y > 0 ? Math.PI : 0;
  return root;
}

/** Biało-czerwone chorągiewki na sznurku. */
function bunting(from: Post, to: Post): THREE.Group {
  const root = group();
  const count = Math.round(Math.sqrt((from.x - to.x) ** 2 + (from.y - to.y) ** 2) / 0.62);
  const at = (t: number) => [from.x + (to.x - from.x) * t, 4.5 - Math.sin(t * Math.PI) * 0.85, from.y + (to.y - from.y) * t] as const;
  const turn = Math.atan2(-(to.y - from.y), to.x - from.x);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = at((i + 0.5) / count);
    const flag = new THREE.BufferGeometry().setFromPoints([[-0.2, 0, 0], [0.2, 0, 0], [0, -0.42, 0], [0.2, 0, 0], [-0.2, 0, 0], [0, -0.42, 0]].map(([a, b, c]) => new THREE.Vector3(a, b, c)));
    root.add(put(part(flag, i % 2 ? LOOK.red : LOOK.white), x, y, z, 0, turn));
    if (i % 3 === 0) root.add(limb(at(i / count), at(Math.min(1, (i + 3) / count)), 0.014, LOOK.dark, 'matte', 4));
  }
  return root;
}

/** Cały plac bez ludzi, limuzyny i wstęgi. */
export function buildSquare(): THREE.Group {
  const root = group();
  const estate = buildEstate();
  estate.scale.setScalar(NEAR);
  root.add(estate);

  const [w, h] = [SQUARE.w + 1.2, SQUARE.h + 1.2];
  const floor = group(
    put(box(w * 2 + 9, 0.1, h * 2 + 9, LOOK.paving), 0, -0.14, 0),
    put(box(w * 2, 0.12, h * 2, LOOK.asphalt), 0, -0.07, 0),
    disc(10.6, -0.012, LOOK.line, 56), disc(10.45, -0.008, LOOK.asphalt, 56),
    disc(ISLAND.r + 0.5, 0, LOOK.line), disc(ISLAND.r + 0.35, 0.004, LOOK.asphalt),
  );
  for (const [x, z, long, turn] of [[-17.5, 0, 12, 0], [17.5, 0, 12, 0], [0, -13.6, 5, 1], [0, 13.6, 5, 1]] as const) for (let i = 0; i < long / 2; i++) {
    const off = -long / 2 + i * 2 + 1;
    floor.add(put(box(turn ? 0.18 : 1.1, 0.02, turn ? 1.1 : 0.18, LOOK.line), x + (turn ? 0 : off), 0, z + (turn ? off : 0)));
  }
  root.add(paintLast(bake(floor, { vary: 0.012 })));

  const things = group(
    put(tube(ISLAND.r, ISLAND.r + 0.08, 0.26, LOOK.kerb, 'matte', 36), 0, 0.1, 0),
    put(tube(ISLAND.r - 0.35, ISLAND.r - 0.35, 0.1, LOOK.grass, 'matte', 36), 0, 0.24, 0),
    monument(), band(), grill(), ...BAKERIES.map(sweets),
  );
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    things.add(put(ball(0.2, i % 2 ? '#e8465a' : '#fbf6ec', 'matte', [1, 0.8, 1], 1), Math.sin(a) * 3.4, 0.4, Math.cos(a) * 3.4), put(ball(0.26, LOOK.hedge, 'matte', [1.3, 0.8, 1.3], 1), Math.sin(a + 0.1) * 2.5, 0.38, Math.cos(a + 0.1) * 2.5));
  }
  for (const { x, y } of LAMPS) things.add(
    put(tube(0.2, 0.28, 0.3, LOOK.dark, 'matte', 8), x, 0.15, y), limb([x, 0.2, y], [x, 4.7, y], 0.075, LOOK.dark, 'matte', 7),
    put(ball(0.26, '#fff0c2', 'glow'), x, 4.95, y), put(tube(0.05, 0.26, 0.14, LOOK.dark, 'matte', 8), x, 5.2, y),
  );
  const [a, b, c, d] = LAMPS as readonly [Post, Post, Post, Post];
  for (const [from, to] of [[a, b], [c, d], [a, c], [b, d]] as const) things.add(bunting(from, to));
  // Płotki dokoła placu.
  const fence = (x: number, z: number, turn: number) => {
    const f = group(limb([-0.95, 0.95, 0], [0.95, 0.95, 0], 0.03, LOOK.steel, 'matte', 5), limb([-0.95, 0.22, 0], [0.95, 0.22, 0], 0.025, LOOK.steel, 'matte', 5));
    for (let i = 0; i < 6; i++) f.add(limb([-0.95 + i * 0.38, 0.22, 0], [-0.95 + i * 0.38, 0.95, 0], 0.018, LOOK.steel, 'matte', 4));
    for (const s of [-1, 1]) f.add(limb([s * 0.8, 0, -0.25], [s * 0.8, 0.3, 0], 0.03, LOOK.steel, 'matte', 4), limb([s * 0.8, 0, 0.25], [s * 0.8, 0.3, 0], 0.03, LOOK.steel, 'matte', 4));
    things.add(put(f, x, 0, z, 0, turn));
  };
  for (let x = -w + 1; x <= w - 0.9; x += 2) for (const s of [-1, 1]) if (!BAKERIES.concat(BAND, GRILL).some((p) => Math.sign(p.y) === s && Math.abs(p.x - x) < p.r + 0.7)) fence(x, s * h, 0);
  for (let z = -h + 1; z <= h - 0.9; z += 2) for (const s of [-1, 1]) fence(s * w, z, Math.PI / 2);
  root.add(bake(things));

  for (const shop of BAKERIES) root.add(put(boardOf(3.2, 0.62, '#b23a5c', LOOK.white, SIGNS.bakery), shop.x, 2.98, shop.y + counter(shop) * 0.44, 0, shop.y > 0 ? Math.PI : 0));
  root.add(put(boardOf(1.7, 0.5, LOOK.white, LOOK.red, SIGNS.grill), GRILL.x, 0.62, GRILL.y + counter(GRILL) * 0.47, 0, GRILL.y > 0 ? Math.PI : 0));
  for (const turn of [0, Math.PI]) root.add(put(boardOf(2, 0.72, LOOK.dark, LOOK.gold, ...SIGNS.monument), 0, 0.74, Math.cos(turn) * 1.56, 0, turn));
  return root;
}

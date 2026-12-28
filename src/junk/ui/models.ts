import * as THREE from 'three';
import { photos } from '../../ui/figure.ts';
import { bake, ball, box, group, lathe, limb, paintLast, part, path, put, sign, tube } from '../../ui/kit.ts';
import { dice } from '../../ui/yard.ts';
import { LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { KINDS, type Box } from '../data/things.ts';

const { PI } = Math;
export const ROOF = 4.6;
export const RACK_H = 2.5;
const ring = (r: number, thick: number, color: string) => part(new THREE.TorusGeometry(r, thick, 7, 16).rotateX(PI / 2), color);

/** Bryły gratów w kolejności z `KINDS`. Każda stoi na ziemi, środkiem w zerze, i mieści się w swoim promieniu. */
const SHAPES: readonly (() => THREE.Group)[] = [
  // Beczka
  () => group(
    lathe([[0, 0], [0.31, 0], [0.34, 0.06], [0.355, 0.5], [0.34, 0.96], [0.31, 1.02], [0.29, 1.02], [0.28, 0.98], [0, 0.98]], LOOK.barrel, 'matte', 16),
    ...[0.1, 0.36, 0.66, 0.92].map((y) => put(ring(0.345, 0.02, LOOK.barrelDark), 0, y, 0)),
    put(tube(0.05, 0.05, 0.04, LOOK.hoop, 'shiny', 8), 0.14, 1, 0.08), put(box(0.34, 0.2, 0.02, LOOK.hoop), 0, 0.51, 0.35), put(box(0.24, 0.05, 0.02, LOOK.red), 0, 0.51, 0.362),
  ),
  // Skrzynia
  () => group(
    put(box(0.64, 0.66, 0.64, LOOK.wood), 0, 0.37, 0),
    ...[-1, 1].flatMap((s) => [0.09, 0.37, 0.65].flatMap((y) => [put(box(0.7, 0.13, 0.05, LOOK.plank[1]), 0, y, s * 0.325), put(box(0.05, 0.13, 0.7, LOOK.plank[0]), s * 0.325, y, 0)])),
    ...[-1, 1].flatMap((s) => [-1, 1].map((k) => put(box(0.09, 0.74, 0.09, LOOK.woodDark), s * 0.32, 0.37, k * 0.32))),
    ...[-0.22, 0, 0.22].map((x) => put(box(0.2, 0.05, 0.7, LOOK.plank[2]), x, 0.715, 0)),
  ),
  // Worek kartofli
  () => group(
    put(ball(0.37, LOOK.sack, 'matte', [1, 0.86, 0.94]), 0, 0.3, 0), put(ball(0.3, LOOK.sack, 'matte', [1, 0.7, 1]), 0, 0.46, 0),
    put(lathe([[0.2, 0], [0.24, 0.05], [0.21, 0.11], [0.17, 0.09]], LOOK.sackDark, 'matte', 10), 0, 0.55, 0),
    ...[[0.07, 0.62, 0.05], [-0.08, 0.61, 0.03], [0, 0.63, -0.09], [0.02, 0.67, 0]].map(([x, y, z], i) => put(ball(0.075, LOOK.potato, 'matte', [1.15, 0.8, 0.95]), x!, y!, z!, 0, i, 0)),
    put(box(0.22, 0.15, 0.02, LOOK.paper), 0.02, 0.32, 0.345, -0.06, 0, 0.08), put(ball(0.06, LOOK.potato), 0.02, 0.32, 0.36),
  ),
  // Opony
  () => group(...[0, 1, 2, 3].map((i) => put(ring(0.295, 0.115, i % 2 ? LOOK.rubber : '#2f2c37'), (i % 2 ? 0.015 : -0.012), 0.11 + i * 0.2, i === 2 ? 0.015 : 0, 0, i * 0.7, 0)),
    ...[0, 1, 2, 3].flatMap((i) => Array.from({ length: 9 }, (_, k) => put(box(0.05, 0.13, 0.03, '#26232d'), Math.cos((k / 9) * PI * 2 + i) * 0.405, 0.11 + i * 0.2, Math.sin((k / 9) * PI * 2 + i) * 0.405, 0, -((k / 9) * PI * 2 + i) + PI / 2)))),
  // Kanka na mleko
  () => group(
    lathe([[0, 0], [0.27, 0], [0.28, 0.05], [0.28, 0.5], [0.24, 0.6], [0.16, 0.67], [0.16, 0.76], [0, 0.76]], LOOK.churn, 'shiny', 14),
    put(lathe([[0, 0], [0.2, 0], [0.2, 0.05], [0.1, 0.09], [0, 0.1]], LOOK.churnDark, 'shiny', 14), 0, 0.76, 0), put(ring(0.283, 0.016, LOOK.churnDark), 0, 0.12, 0), put(ring(0.283, 0.016, LOOK.churnDark), 0, 0.48, 0),
    ...[-1, 1].map((s) => path([[s * 0.17, 0.72, 0], [s * 0.27, 0.72, 0], [s * 0.28, 0.6, 0], [s * 0.25, 0.55, 0]], 0.02, LOOK.churnDark)),
  ),
  // Krzesło
  () => group(
    put(box(0.44, 0.06, 0.42, LOOK.chair), 0, 0.47, 0.02), ...[-1, 1].map((s) => put(box(0.05, 0.46, 0.05, LOOK.chairDark), s * 0.18, 0.23, 0.19)), ...[-1, 1].map((s) => put(box(0.05, 0.98, 0.05, LOOK.chairDark), s * 0.18, 0.49, -0.19, 0.04)),
    put(box(0.4, 0.13, 0.04, LOOK.chair), 0, 0.88, -0.205), put(box(0.4, 0.1, 0.04, LOOK.chair), 0, 0.68, -0.2), put(box(0.36, 0.04, 0.04, LOOK.chairDark), 0, 0.2, 0.19), put(box(0.04, 0.04, 0.36, LOOK.chairDark), -0.18, 0.24, 0), put(box(0.04, 0.04, 0.36, LOOK.chairDark), 0.18, 0.24, 0),
  ),
  // Kocioł
  () => group(
    lathe([[0, 0.05], [0.26, 0.05], [0.35, 0.16], [0.375, 0.34], [0.36, 0.52], [0.385, 0.55], [0.385, 0.59], [0.33, 0.59], [0.32, 0.5], [0, 0.5]], LOOK.pot, 'shiny', 16),
    put(tube(0.325, 0.325, 0.02, LOOK.soup, 'matte', 16), 0, 0.53, 0), ...[0, 2.1, 4.2].map((a) => put(ball(0.05, LOOK.potDark), Math.cos(a) * 0.24, 0.04, Math.sin(a) * 0.24)),
    limb([-0.02, 0.53, 0.08], [0.2, 0.68, -0.2], 0.022, LOOK.woodDark), ...[-1, 1].map((s) => put(part(new THREE.TorusGeometry(0.065, 0.02, 6, 10), LOOK.potDark), s * 0.38, 0.42, 0, 0, 0.2)), put(ball(0.05, LOOK.potato), -0.14, 0.545, 0.1), put(ball(0.045, LOOK.red), 0.02, 0.545, 0.2),
  ),
  // Kibel
  () => group(
    put(lathe([[0, 0], [0.17, 0], [0.13, 0.12], [0.17, 0.26], [0.23, 0.36], [0.23, 0.4], [0, 0.4]], LOOK.toilet, 'shiny', 14), 0, 0, 0.08), put(ring(0.18, 0.045, LOOK.lid), 0, 0.42, 0.08), put(tube(0.15, 0.15, 0.02, '#9fd0e0', 'shiny', 12), 0, 0.41, 0.08),
    put(tube(0.2, 0.2, 0.035, LOOK.lid, 'matte', 14), 0, 0.62, -0.1, PI / 2 - 0.14), put(box(0.42, 0.34, 0.17, LOOK.toilet, 'shiny'), 0, 0.68, -0.21), put(box(0.46, 0.05, 0.21, LOOK.toiletDark, 'shiny'), 0, 0.87, -0.21), put(tube(0.03, 0.03, 0.05, LOOK.brass, 'shiny', 8), 0.1, 0.91, -0.21), put(box(0.2, 0.36, 0.16, LOOK.toilet), 0, 0.3, -0.2),
  ),
  // Popiersie
  () => group(
    put(box(0.44, 0.08, 0.44, LOOK.plinth), 0, 0.04, 0), put(box(0.34, 0.56, 0.34, LOOK.bustDark), 0, 0.36, 0), put(box(0.42, 0.06, 0.42, LOOK.plinth), 0, 0.66, 0), put(box(0.24, 0.08, 0.02, LOOK.brass, 'shiny'), 0, 0.44, 0.175),
    put(lathe([[0, 0], [0.1, 0], [0.12, 0.06], [0.25, 0.16], [0.2, 0.26], [0.08, 0.3], [0, 0.3]], LOOK.bust, 'matte', 10), 0, 0.69, 0, 0, 0, 0), put(ball(0.155, LOOK.bust, 'matte', [0.9, 1.05, 0.95]), 0, 1.09, 0.01),
    put(ball(0.05, LOOK.bust), 0, 1.07, 0.16), ...[-1, 1].map((s) => put(ball(0.07, LOOK.bustDark, 'matte', [1.3, 0.5, 0.6]), s * 0.065, 1.015, 0.145, 0, 0, s * -0.35)), put(tube(0.2, 0.15, 0.07, LOOK.bustDark, 'matte', 12), 0, 1.23, 0), put(tube(0.21, 0.21, 0.025, LOOK.bust, 'matte', 12), 0, 1.27, 0), put(box(0.2, 0.02, 0.1, LOOK.bustDark), 0, 1.19, 0.16),
  ),
];
export const thingModel = (kind: number): THREE.Group => bake(SHAPES[kind]!(), { vary: 0.05, grounded: true });

let icons: string[] | null = null;
/** Zdjęcia gratów do spisu z natury. */
export function thingIcons(): string[] {
  icons ??= photos((shoot) => KINDS.map((k, i) => {
    const model = thingModel(i);
    model.rotation.y = 0.55;
    return shoot(model, 120, 120, new THREE.Vector3(0, k.h / 2 + 1.4, 4.4), new THREE.Vector3(0, k.h / 2, 0));
  }));
  return icons;
}

/** Buty wystające spod grata, gdy schowany się rusza. */
export function bootModel(): THREE.Group {
  return bake(group(put(box(0.13, 0.12, 0.26, LOOK.boot), 0, 0.07, 0.03), put(ball(0.075, LOOK.boot, 'shiny'), 0, 0.08, 0.15), put(box(0.14, 0.03, 0.3, LOOK.sole), 0, 0.015, 0.04), put(tube(0.07, 0.07, 0.1, LOOK.boot, 'matte', 8), 0, 0.17, -0.03)));
}

/** Śrutówka z oczu kwatermistrza. Lufy patrzą w głąb ekranu, w stronę ujemnego z. */
export function shotgunModel(): THREE.Group {
  const gun = group(
    ...[-1, 1].map((s) => put(tube(0.026, 0.026, 0.62, LOOK.iron, 'shiny', 9), s * 0.028, 0.03, -0.42, PI / 2)), ...[-1, 1].map((s) => put(tube(0.018, 0.018, 0.01, LOOK.sole, 'matte', 9), s * 0.028, 0.03, -0.731, PI / 2)),
    put(box(0.09, 0.09, 0.2, LOOK.iron, 'shiny'), 0, 0.01, -0.04), put(box(0.085, 0.055, 0.3, LOOK.woodDark), 0, -0.02, -0.3), limb([0, -0.01, 0.06], [0, -0.09, 0.22], 0.036, LOOK.wood), put(box(0.07, 0.13, 0.26, LOOK.wood), 0, -0.13, 0.36, 0.32),
    put(ball(0.011, LOOK.brass, 'shiny'), 0, 0.064, -0.72), ...[-1, 1].map((s) => put(box(0.012, 0.045, 0.03, LOOK.steel, 'shiny'), s * 0.03, 0.07, 0.05, -0.5)),
  );
  const hands = group(put(ball(0.062, '#f3eee2'), -0.01, -0.075, -0.3), put(ball(0.066, '#f3eee2'), 0.005, -0.085, 0.13), limb([-0.03, -0.12, -0.27], [-0.2, -0.36, 0.05], 0.056, LOOK.dado), limb([0.02, -0.13, 0.16], [0.12, -0.36, 0.42], 0.06, LOOK.dado));
  return bake(group(gun, hands), { vary: 0.03, shadows: false });
}

/** Regał z półkami zastawionymi kartonami i segregatorami. */
export function rackModel({ x, y, w, h }: Box, seed: number): THREE.Group {
  const random = dice(seed);
  const root = group();
  const [W, D] = [w * 2, h * 2];
  const long = Math.max(W, D);
  const deep = Math.min(W, D);
  for (const a of [-1, 1]) for (const b of [-1, 1]) root.add(put(box(0.08, RACK_H, 0.08, LOOK.iron), a * (long / 2 - 0.05), RACK_H / 2, b * (deep / 2 - 0.05)));
  // Środkowa ścianka, żeby przez regał nie było widać na drugą stronę.
  root.add(put(box(long - 0.06, RACK_H - 0.04, 0.05, LOOK.dado), 0, RACK_H / 2, 0));
  if (deep > 1.4) root.add(put(box(0.05, RACK_H - 0.04, deep - 0.06, LOOK.dado), 0, RACK_H / 2, 0));
  for (const up of [0.1, 0.86, 1.62, RACK_H]) root.add(put(box(long, 0.06, deep, up === RACK_H ? LOOK.steel : LOOK.beam), 0, up, 0));
  for (const up of [0.13, 0.89, 1.65]) for (const side of [-1, 1]) for (let at = -long / 2 + 0.14; at < long / 2 - 0.2; ) {
    const size = 0.24 + random() * 0.34;
    const tall = 0.24 + random() * 0.34;
    if (at + size > long / 2 - 0.1) break;
    const z = side * (deep / 4 + 0.01);
    if (random() < 0.62) root.add(put(box(size - 0.04, tall, deep / 2 - 0.1, LOOK.box[Math.floor(random() * 3)]!), at + size / 2, up + tall / 2, z), put(box(size - 0.03, 0.05, deep / 2 - 0.09, '#e0c79b'), at + size / 2, up + tall * 0.7, z));
    else if (random() < 0.7) for (let k = 0; k < 3; k++) root.add(put(box(size / 3 - 0.02, 0.42, deep / 2 - 0.16, LOOK.file[Math.floor(random() * 4)]!), at + (k + 0.5) * (size / 3), up + 0.21, z));
    at += size;
  }
  if (random() < 0.8) root.add(put(box(long * 0.4, 0.3, deep * 0.6, LOOK.box[0]!), long * 0.12, RACK_H + 0.18, 0));
  const result = bake(root, { vary: 0.05, grounded: true });
  if (D > W) result.rotation.y = PI / 2;
  result.position.set(x, 0, y);
  return result;
}

export type Hall = { root: THREE.Group; /** Dach i ściana od strony kamery: znikają, gdy patrzy się z góry. */ lid: THREE.Group };
export function hallModel(): Hall {
  const { w, h } = RULES.hall;
  const random = dice(91);
  const root = new THREE.Group();
  const lid = new THREE.Group();
  const floor = group();
  for (let x = -w; x < w; x += 3) for (let z = -h; z < h; z += 2) floor.add(put(box(2.96, 0.1, 1.96, LOOK.floor[Math.floor(random() * 3)]!), x + 1.5, -0.05, z + 1));
  floor.add(put(box(2 * w + 0.4, 0.04, 2 * h + 0.4, LOOK.seam), 0, -0.08, 0));
  root.add(paintLast(bake(floor, { vary: 0.02 })));
  const paint = group();
  // Pole przy drzwiach, na którym nic nie stoi.
  const { x: lx, y: ly } = RULES.lobby;
  for (const s of [-1, 1]) paint.add(put(box(lx, 0.012, 0.09, LOOK.line), -w + lx / 2, 0.006, s * ly));
  paint.add(put(box(0.09, 0.012, ly * 2, LOOK.line), -w + lx, 0.006, 0));
  for (let i = 0; i < 9; i++) paint.add(put(tube(0.15 + random() * 0.35, 0.15 + random() * 0.35, 0.008, LOOK.oil, 'matte', 9), (random() * 2 - 1) * (w - 1), 0.004, (random() * 2 - 1) * (h - 1)));
  root.add(bake(paint, { vary: 0.03 }));

  const wall = (to: THREE.Group, x: number, z: number, long: number, turn: number, low: number, high: number, color: string, thick = 0.2) => to.add(put(box(long, high - low, thick, color), x, (low + high) / 2, z, 0, turn));
  const sides = group();
  const near = group();
  const window = (to: THREE.Group, x: number, z: number, turn: number) => {
    const one = group(put(box(2.1, 0.86, 0.1, LOOK.window, 'glow'), 0, 0, 0), ...[-0.7, 0, 0.7].map((k) => put(box(0.06, 0.94, 0.16, LOOK.white), k, 0, 0)), put(box(2.24, 0.08, 0.2, LOOK.white), 0, 0.45, 0), put(box(2.24, 0.08, 0.2, LOOK.white), 0, -0.45, 0));
    to.add(put(one, x, 3.45, z, 0, turn));
  };
  for (const s of [-1, 1]) {
    const to = s > 0 ? near : sides;
    const z = s * (h + 0.1);
    wall(to, 0, z, 2 * w + 0.4, 0, 0, ROOF, LOOK.wall);
    wall(to, 0, z, 2 * w + 0.4, 0, 0, 1.1, LOOK.dado, 0.24);
    wall(to, 0, z, 2 * w + 0.4, 0, 1.1, 1.17, LOOK.white, 0.26);
    for (const x of [-8, -2.7, 2.7, 8]) window(to, x, z - s * 0.08, 0);
    for (const x of [-5.4, 0, 5.4]) to.add(put(box(0.3, ROOF, 0.18, LOOK.beam), x, ROOF / 2, z - s * 0.13));
  }
  const x = w + 0.1;
  for (const [low, high, color, thick] of [[0, ROOF, LOOK.wall, 0.2], [0, 1.1, LOOK.dado, 0.24], [1.1, 1.17, LOOK.white, 0.26]] as const) {
    wall(sides, x, 0, 2 * h + 0.4, PI / 2, low, high, color, thick);
    // Po lewej są drzwi.
    for (const s of [-1, 1]) wall(sides, -x, s * (h / 2 + 0.55), h - 0.9, PI / 2, low, high, color, thick);
  }
  wall(sides, -x, 0, 2.2, PI / 2, 2.5, ROOF, LOOK.wall);
  sides.add(put(box(0.12, 2.5, 2, LOOK.woodDark), -x - 0.08, 1.25, 0), ...[-0.5, 0.5].map((z) => put(box(0.05, 2.2, 0.86, LOOK.wood), -x + 0.02, 1.22, z)), put(ball(0.05, LOOK.brass, 'shiny'), -x + 0.09, 1.15, -0.12), put(ball(0.05, LOOK.brass, 'shiny'), -x + 0.09, 1.15, 0.12), ...[-1, 1].map((s) => put(box(0.24, 2.6, 0.14, LOOK.white), -x + 0.02, 1.3, s * 1.07)), put(box(0.24, 0.14, 2.28, LOOK.white), -x + 0.02, 2.6, 0));
  for (const z of [-4.6, 4.6]) window(sides, x - 0.08, z, PI / 2);
  root.add(paintLast(bake(sides, { vary: 0.025, shadows: false })));
  lid.add(paintLast(bake(near, { vary: 0.025, shadows: false })));

  const { signs } = TEXTS;
  root.add(
    put(sign(3.2, 0.62, LOOK.dado, LOOK.paper, [[signs.store, 0.5]]), -w + 0.03, 3.05, 0, 0, PI / 2),
    put(sign(2.5, 0.56, LOOK.red, LOOK.paper, [[signs.count, 0.46]]), w - 0.16, 2.2, 0, 0, -PI / 2),
    put(sign(1.5, 0.5, LOOK.paper, LOOK.red, [[signs.leave, 0.4]]), -9.6, 1.95, -h + 0.16),
    put(sign(1.7, 0.5, LOOK.paper, LOOK.ink, [[signs.lost, 0.34]]), 4, 1.95, -h + 0.16),
  );
  lid.add(put(sign(1.6, 0.5, LOOK.paper, LOOK.red, [[signs.smoke, 0.4]]), -4, 1.95, h - 0.16, 0, PI));

  const roof = group(put(box(2 * w + 0.6, 0.12, 2 * h + 0.6, LOOK.roof), 0, ROOF + 0.4, 0));
  for (let at = -9; at <= 9; at += 4.5) roof.add(put(box(0.16, 0.2, 2 * h, LOOK.beam), at, ROOF - 0.1, 0), ...[-6, -3, 0, 3, 6].map((z) => limb([at, ROOF - 0.1, z - 1.4], [at, ROOF + 0.35, z], 0.04, LOOK.beam)));
  for (const at of [-6.8, 0, 6.8]) for (const z of [-3.6, 3.6]) roof.add(limb([at, ROOF + 0.3, z], [at, 3.86, z], 0.015, LOOK.dark), put(lathe([[0, 0.2], [0.08, 0.2], [0.34, 0], [0.3, 0]], LOOK.dado, 'matte', 12), at, 3.7, z), put(ball(0.1, '#fff2c4', 'glow'), at, 3.72, z));
  lid.add(bake(roof, { vary: 0.03, shadows: false }));
  root.add(lid);
  return { root, lid };
}

import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { THINGS as SUITCASE } from '../../smuggle/data/things.ts';
import { thingModel } from '../../smuggle/ui/models.ts';
import { photos } from '../../ui/figure.ts';
import { ball, bake, box, group, lathe, limb, paintLast, path, put, sign, slab, tube } from '../../ui/kit.ts';
import { hatMesh } from '../../ui/model.ts';
import { PARTS } from '../../workshop/data/parts.ts';
import { loose } from '../../workshop/ui/parts.ts';
import { LOOK } from '../data/look.ts';
import { TEXTS } from '../data/texts.ts';
import { THINGS } from '../data/things.ts';

const barrel = (body: string, band: string): THREE.Group => group(
  put(tube(0.42, 0.42, 1.15, body, 'matte', 16), 0, 0.58, 0),
  ...[0.06, 0.4, 0.76, 1.1].map((y) => put(tube(0.45, 0.45, 0.07, band, 'matte', 16), 0, y, 0)),
  put(tube(0.09, 0.09, 0.08, LOOK.iron, 'matte', 8), 0.2, 1.18, 0.1),
);

/** Rzeczy, których nie ma w innych minigrach. Każda mieści się mniej więcej w metrze. */
const OWN: Record<string, () => THREE.Object3D> = {
  engine: () => group(
    put(box(1.3, 0.55, 0.62, LOOK.iron), 0, 0.42, 0), put(box(1.1, 0.16, 0.8, '#59606a'), 0, 0.12, 0),
    ...[-0.45, -0.15, 0.15, 0.45].flatMap((x) => [put(tube(0.13, 0.13, 0.42, LOOK.steel, 'shiny', 10), x, 0.8, 0.2, 0.5), put(tube(0.13, 0.13, 0.42, LOOK.steel, 'shiny', 10), x, 0.8, -0.2, -0.5)]),
    put(tube(0.3, 0.3, 0.1, LOOK.red, 'matte', 16), 0.72, 0.42, 0, 0, 0, Math.PI / 2), put(tube(0.1, 0.1, 0.2, LOOK.steel, 'shiny', 10), 0.8, 0.42, 0, 0, 0, Math.PI / 2),
    path([[-0.6, 0.5, 0.36], [-0.9, 0.6, 0.4], [-0.95, 1, 0.3]], 0.07, '#8a5a3a'),
  ),
  safe: () => group(
    put(box(0.95, 1.05, 0.8, LOOK.armyDark), 0, 0.58, 0), put(box(0.78, 0.86, 0.06, LOOK.army), 0, 0.58, 0.41), put(tube(0.17, 0.17, 0.08, LOOK.steel, 'shiny', 16), -0.12, 0.62, 0.48, Math.PI / 2),
    ...[0, 1, 2].map((i) => put(box(0.42, 0.045, 0.045, LOOK.steel, 'shiny'), -0.12, 0.62, 0.54, 0, 0, (i * Math.PI) / 3)),
    ...[-0.36, 0.36].map((x) => put(box(0.14, 0.08, 0.6, LOOK.iron), x, 0.03, 0)), put(box(0.06, 0.2, 0.05, LOOK.gold, 'shiny'), 0.28, 0.62, 0.46),
  ),
  medals: () => group(
    put(box(1, 0.42, 0.62, '#7c4a2c'), 0, 0.22, 0), put(box(1.02, 0.06, 0.64, LOOK.gold), 0, 0.44, 0),
    ...Array.from({ length: 11 }, (_, i) => {
      const [x, z] = [-0.38 + (i % 4) * 0.25, -0.18 + Math.floor(i / 4) * 0.18];
      return put(group(put(tube(0.11, 0.11, 0.035, i % 3 ? LOOK.gold : LOOK.steel, 'shiny', 12), 0, 0, 0), put(box(0.09, 0.02, 0.2, i % 2 ? LOOK.red : '#3b62a8'), 0, 0.01, -0.16)), x, 0.5 + (i % 3) * 0.03, z, 0.3, i, 0.2);
    }),
  ),
  caviar: () => group(
    put(tube(0.5, 0.5, 0.26, '#2c4f8f', 'shiny', 24), 0, 0.13, 0), put(tube(0.52, 0.52, 0.05, LOOK.gold, 'shiny', 24), 0, 0.27, 0), put(tube(0.45, 0.45, 0.03, '#191a20', 'matte', 24), 0, 0.29, 0),
    ...Array.from({ length: 24 }, (_, i) => put(ball(0.065, '#23242c', 'shiny'), Math.sin(i * 2.4) * 0.075 * Math.sqrt(i), 0.32, Math.cos(i * 2.4) * 0.075 * Math.sqrt(i))),
    put(slab((s) => s.absellipse(0, 0, 0.12, 0.2, 0, Math.PI * 2), 0.03, 0.02, LOOK.steel, 'shiny'), 0.2, 0.42, 0, -0.9, 0.6), limb([0.28, 0.5, 0.08], [0.62, 0.95, 0.2], 0.03, LOOK.steel, 'shiny'),
  ),
  fuel: () => group(put(barrel('#7a3b2a', '#5d2c20'), 0, 0, 0), put(sign(0.42, 0.34, LOOK.hazard, LOOK.ink, [['ROPA', 0.42]]), 0, 0.6, 0.44)),
  waste: () => group(put(barrel(LOOK.hazard, LOOK.ink), 0, 0, 0), put(sign(0.5, 0.36, LOOK.ink, LOOK.hazard, [['NIE', 0.4], ['OTWIERAĆ', 0.24]]), 0, 0.6, 0.44), put(ball(0.16, '#8fdc4a', 'glow', [1.6, 0.6, 1.4]), 0.25, 1.17, 0.12), put(ball(0.09, '#8fdc4a', 'glow'), 0.45, 0.86, 0.12)),
  mine: () => group(
    put(lathe([[0, 0], [0.62, 0], [0.7, 0.1], [0.66, 0.24], [0.5, 0.32], [0, 0.34]], LOOK.army, 'matte', 22), 0, 0, 0), put(tube(0.24, 0.27, 0.12, LOOK.armyDark, 'matte', 18), 0, 0.38, 0), put(tube(0.09, 0.09, 0.08, LOOK.red, 'glow', 12), 0, 0.47, 0),
    ...[0, 1, 2].map((i) => put(limb([0, 0.4, 0], [0, 0.72, 0.12], 0.025, LOOK.steel, 'shiny'), 0, 0, 0, 0, (i * Math.PI * 2) / 3)),
  ),
  hat: () => {
    const hat = hatMesh({ ...GENERALS[0]!, hat: 'ushanka', uniform: '#7a5a3a', trim: LOOK.red });
    hat.scale.setScalar(1.15);
    return put(hat, 0, 0.35, 0);
  },
  sleeper: () => group(
    put(ball(0.42, LOOK.army, 'matte', [1.5, 0.75, 0.95]), 0, 0.34, 0), put(ball(0.3, LOOK.skin), 0.78, 0.42, 0.05), put(ball(0.34, LOOK.armyDark, 'matte', [1, 0.8, 1]), 0.86, 0.56, 0, 0, 0, -0.5),
    ...[-0.1, 0.12].map((z) => put(box(0.05, 0.02, 0.09, LOOK.ink), 0.9, 0.4 + z * 0.3, 0.27 + z * 0.1)), put(ball(0.07, '#e88f78'), 0.98, 0.32, 0.22),
    ...[-0.17, 0.17].flatMap((z) => [limb([-0.5, 0.26, z], [-0.95, 0.2, z * 1.2], 0.14, LOOK.army), put(ball(0.17, LOOK.ink, 'shiny', [0.8, 1.4, 0.8]), -1.06, 0.26, z * 1.25)]),
    limb([0.3, 0.45, 0.32], [0.75, 0.25, 0.42], 0.1, LOOK.army), put(ball(0.1, LOOK.paper), 0.82, 0.24, 0.42),
  ),
  bricks: () => group(
    ...[0, 1, 2, 3].flatMap((row) => [0, 1, 2].map((i) => put(box(0.42, 0.2, 0.34, (row + i) % 3 ? '#a8482f' : '#8f3a26'), -0.45 + i * 0.45 + (row % 2) * 0.1, 0.11 + row * 0.22, (i % 2) * 0.04))),
    put(box(0.42, 0.2, 0.34, '#b9573b'), 0.1, 0.99, 0.05, 0, 0.5, 0.12), put(box(0.07, 0.94, 0.5, LOOK.cloth), -0.4, 0.45, 0.02),
  ),
  goat: () => group(
    put(ball(0.4, '#efe8da', 'matte', [1.45, 0.95, 0.85]), 0, 0.78, 0), ...[-0.34, 0.34].flatMap((x) => [-0.18, 0.18].map((z) => limb([x, 0.6, z], [x * 1.05, 0.06, z], 0.07, '#e0d6c4'))),
    limb([0.42, 0.95, 0], [0.72, 1.25, 0], 0.17, '#efe8da'), put(ball(0.22, '#efe8da', 'matte', [1.35, 0.95, 0.85]), 0.86, 1.3, 0), put(ball(0.07, '#d99b8a'), 1.14, 1.25, 0),
    ...[-0.1, 0.1].flatMap((z) => [limb([0.76, 1.46, z], [0.56, 1.78, z * 1.9], 0.045, '#8a7350'), put(ball(0.045, LOOK.ink, 'shiny'), 0.96, 1.38, z * 1.55), put(ball(0.1, '#e0d6c4', 'matte', [0.6, 0.35, 1.3]), 0.72, 1.36, z * 2.5)]),
    put(ball(0.09, '#cfc4b0', 'matte', [0.7, 1.8, 0.7]), 1, 1.08, 0), put(ball(0.1, '#efe8da'), -0.6, 1, 0),
    // W pysku trzyma kawałek akt.
    put(box(0.34, 0.02, 0.26, LOOK.paper), 1.28, 1.16, 0.02, 0.2, 0.3, -0.5), put(box(0.24, 0.025, 0.03, LOOK.red), 1.3, 1.17, 0.04, 0.2, 0.3, -0.5),
  ),
  bees: () => group(
    put(box(1, 0.5, 0.8, '#e3c04a'), 0, 0.37, 0), put(box(1, 0.42, 0.8, '#d6a93a'), 0, 0.84, 0), put(box(1.14, 0.1, 0.94, '#8a5a3a'), 0, 1.1, 0), put(box(0.5, 0.07, 0.04, LOOK.ink), 0, 0.2, 0.41), put(box(0.66, 0.04, 0.2, '#8a5a3a'), 0, 0.14, 0.48),
    ...[-0.38, 0.38].flatMap((x) => [-0.28, 0.28].map((z) => put(box(0.1, 0.14, 0.1, LOOK.plank), x, 0.07, z))),
    ...Array.from({ length: 9 }, (_, i) => put(group(put(ball(0.06, LOOK.gold, 'matte', [1.4, 1, 1]), 0, 0, 0), put(box(0.03, 0.125, 0.125, LOOK.ink), 0, 0, 0), ...[-1, 1].map((s) => put(ball(0.05, '#eef4ff', 'matte', [0.7, 0.2, 1.3]), 0, 0.07, s * 0.05))), Math.sin(i * 2.4) * (0.5 + (i % 3) * 0.16), 0.5 + (i % 5) * 0.24, 0.5 + (i % 2) * 0.16, 0, i, 0.3)),
  ),
  grenade: () => group(
    put(lathe([[0, 0], [0.26, 0.02], [0.42, 0.2], [0.46, 0.45], [0.38, 0.72], [0.18, 0.86], [0, 0.88]], LOOK.army, 'matte', 14), 0, 0, 0),
    ...[0.22, 0.44, 0.64].map((y) => put(tube(0.44, 0.44, 0.035, LOOK.armyDark, 'matte', 14), 0, y, 0)), ...[0, 1, 2, 3].map((i) => put(box(0.035, 0.72, 0.94, LOOK.armyDark), 0, 0.42, 0, 0, (i * Math.PI) / 4)),
    put(tube(0.13, 0.15, 0.18, LOOK.steel, 'shiny', 12), 0, 0.96, 0), put(box(0.14, 0.05, 0.16, LOOK.steel, 'shiny'), 0, 1.06, 0.06), limb([0, 1.06, 0.1], [0, 0.74, 0.56], 0.045, LOOK.steel, 'shiny'),
    // Sznurek po zawleczce. Samej zawleczki nikt nie widział.
    limb([0.13, 1, 0], [0.34, 0.9, 0.1], 0.02, LOOK.red), put(ball(0.05, LOOK.red, 'glow'), 0, 1.13, 0.02),
  ),
};

const made = new Map<number, THREE.Group>();
const box3 = new THREE.Box3();
const size = new THREE.Vector3();
const centre = new THREE.Vector3();
/** Rzecz ze skrzyni, zawsze wpisana w metr i stojąca na ziemi. */
export function lotModel(thing: number): THREE.Group {
  let known = made.get(thing);
  if (!known) {
    const { shape } = THINGS[thing]!;
    const inner = 'smuggle' in shape ? thingModel(SUITCASE.findIndex((t) => t.key === shape.smuggle)) : 'workshop' in shape ? loose(PARTS.findIndex((p) => p.key === shape.workshop)) : bake(OWN[shape.own]!());
    known = new THREE.Group();
    known.add(inner);
    inner.updateMatrixWorld(true);
    box3.setFromObject(inner).getSize(size);
    const k = 1.15 / Math.max(size.x, size.y * 1.1, size.z);
    box3.getCenter(centre);
    inner.scale.multiplyScalar(k);
    inner.position.set(inner.position.x - centre.x * k, inner.position.y - box3.min.y * k, inner.position.z - centre.z * k);
    made.set(thing, known);
  }
  return known.clone();
}

/** Zdjęcia rzeczy na kartki. Robione raz na całą grę. */
let taken: string[] | null = null;
export function thumbs(): readonly string[] {
  return (taken ??= photos((shoot) => THINGS.map((_, i) => {
    const model = lotModel(i);
    model.rotation.y = -0.45;
    return shoot(model, 200, 150, new THREE.Vector3(0, 1.5, 3.25), new THREE.Vector3(0, 0.42, 0));
  })));
}

const planks = (w: number, h: number, d: number): THREE.Object3D[] => {
  const rows = 4;
  return Array.from({ length: rows }, (_, i) => put(box(w, h / rows - 0.03, d, i % 2 ? LOOK.crate : '#bd9053'), 0, (h * (i + 0.5)) / rows, 0));
};
export const CRATE = { w: 1.7, h: 1.25, d: 1.25 };
/** Skrzynia bez wieka i samo wieko. */
export function crateModel(): { root: THREE.Group; lid: THREE.Group } {
  const { w, h, d } = CRATE;
  const root = bake(group(
    ...[-1, 1].flatMap((s) => [put(group(...planks(w, h, 0.07)), 0, 0, (s * d) / 2), put(group(...planks(d, h, 0.07)), (s * w) / 2, 0, 0, 0, Math.PI / 2)]),
    put(box(w, 0.06, d, '#6b4a28'), 0, 0.03, 0),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => put(box(0.16, h + 0.04, 0.16, LOOK.plank), (x * w) / 2, h / 2, (z * d) / 2))),
    ...[-0.45, 0.45].map((x) => put(box(0.2, 0.14, d + 0.2, LOOK.plank), x, -0.07, 0)),
  ));
  root.add(put(sign(1.05, 0.2, LOOK.crate, LOOK.ink, [[TEXTS.stamp, 0.62]], false), 0, 0.14, d / 2 + 0.045));
  const lid = bake(group(...[-0.42, 0, 0.42].map((z) => put(box(w + 0.16, 0.08, 0.38, LOOK.crate), 0, 0, z)), ...[-0.6, 0.6].map((x) => put(box(0.16, 0.07, d + 0.1, LOOK.plank), x, 0.07, 0))));
  return { root, lid };
}

/** Tabliczka do licytacji z numerem miejsca. Trzyma się ją za kijek. */
export function paddleModel(general: number, seat: number): THREE.Group {
  const { uniform } = GENERALS[general]!;
  const root = bake(group(put(tube(0.03, 0.03, 0.66, LOOK.crate, 'matte', 6), 0, 0.2, 0), put(box(0.62, 0.5, 0.05, uniform), 0, 0.72, 0)));
  root.add(put(sign(0.56, 0.44, LOOK.paper, uniform, [[String(seat + 1), 0.8]], false), 0, 0.72, 0.032));
  return root;
}

/** But, którym się rzuca. */
export const shoeModel = (): THREE.Group => bake(group(put(ball(0.18, LOOK.ink, 'shiny', [0.95, 0.68, 1.6]), 0, 0.02, 0.09), put(tube(0.16, 0.15, 0.34, LOOK.ink, 'shiny', 9), 0, 0.2, 0), put(box(0.3, 0.05, 0.5, '#5a4436'), 0, -0.1, 0.08)));

/** Magazynier z młotkiem. Oddaje też rękę, która uderza. */
export function clerkModel(): { root: THREE.Group; arm: THREE.Group } {
  const root = bake(group(
    put(ball(0.62, '#5b6a86', 'matte', [1, 1.15, 0.9]), 0, 0.95, 0), put(ball(0.36, LOOK.skin), 0, 1.8, 0.02), put(ball(0.09, '#e88f78'), 0, 1.76, 0.38),
    ...[-0.13, 0.13].flatMap((x) => [put(tube(0.1, 0.1, 0.03, LOOK.ink, 'matte', 14), x, 1.86, 0.34, Math.PI / 2), put(tube(0.075, 0.075, 0.035, '#dfeff2', 'shiny', 14), x, 1.86, 0.35, Math.PI / 2)]),
    put(ball(0.15, '#8b8076', 'matte', [1.7, 0.45, 0.6]), 0, 1.64, 0.33), put(tube(0.37, 0.39, 0.16, '#48546c', 'matte', 16), 0, 2.06, 0), put(box(0.5, 0.05, 0.3, LOOK.ink), 0, 2, 0.32),
    limb([-0.55, 1.3, 0], [-0.62, 0.85, 0.4], 0.14, '#5b6a86'), put(ball(0.13, LOOK.skin), -0.6, 0.82, 0.48),
    put(box(1.5, 1, 0.7, LOOK.shelf), 0, 0.36, 0.95), put(box(1.62, 0.1, 0.82, LOOK.crate), 0, 0.9, 0.95), put(box(0.5, 0.03, 0.36, LOOK.paper), -0.4, 0.97, 0.95, 0, 0.2), put(tube(0.16, 0.18, 0.08, LOOK.shelf, 'matte', 14), 0.42, 0.98, 1),
  ));
  const arm = bake(group(limb([0, 0, 0], [-0.04, -0.12, 0.42], 0.14, '#5b6a86'), put(ball(0.13, LOOK.skin), -0.05, -0.13, 0.5), limb([-0.05, -0.2, 0.52], [-0.05, 0.26, 0.6], 0.035, LOOK.crate), put(tube(0.12, 0.12, 0.34, '#7c4a2c', 'matte', 12), -0.05, 0.28, 0.6, Math.PI / 2)));
  put(arm, 0.55, 1.32, 0.05);
  root.add(arm);
  return { root, arm };
}

/** Podest sprzedawcy, lada na wyłożone rzeczy i dwa schodki po bokach dla licytujących. Wszystko pod suknem. */
export function stageModel(steps: readonly { x: number; y: number; z: number; w: number; d: number; turn: number }[]): THREE.Group {
  return bake(group(...steps.map(({ x, y, z, w, d, turn }) => put(group(
    put(box(w, 0.1, d, LOOK.cloth), 0, y - 0.05, 0), put(box(w - 0.04, y - 0.1, 0.1, LOOK.cloth), 0, (y - 0.1) / 2, d / 2 - 0.06), ...[-1, 1].map((s) => put(box(0.1, y - 0.1, d - 0.04, LOOK.cloth), s * (w / 2 - 0.06), (y - 0.1) / 2, 0)),
    put(box(w + 0.06, 0.1, 0.1, LOOK.clothTrim), 0, y - 0.05, d / 2), put(box(w, 0.07, 0.06, LOOK.clothTrim), 0, 0.1, d / 2),
  ), x, 0, z, 0, turn))), { vary: 0.02 });
}

/** Magazyn: podłoga, ściany, regały pełne skrzyń, lampy i tablica. */
export function hallModel(): THREE.Group {
  let s = 17;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const root = new THREE.Group();
  const floor = group();
  for (let x = 0; x < 9; x++) for (let z = 0; z < 7; z++) floor.add(put(box(2.94, 0.1, 2.94, LOOK.floor), (x - 4) * 3, -0.15, (z - 4) * 3 + 3));
  root.add(paintLast(bake(group(put(box(27, 0.05, 21, LOOK.seam), 0, -0.2, -0.5), floor), { vary: 0.05 })));
  root.add(bake(group(
    put(box(27, 8, 0.3, LOOK.wall), 0, 4, -8), put(box(27, 1.4, 0.36, LOOK.dado), 0, 0.7, -8), ...[-1, 1].flatMap((side) => [put(box(0.3, 8, 21, LOOK.wall), side * 12, 4, 0), put(box(0.36, 1.4, 21, LOOK.dado), side * 12, 0.7, 0)]),
    ...[-9, -3, 3, 9].map((x) => put(box(0.35, 8, 0.4, LOOK.beam), x, 4, -7.8)), put(box(27, 0.4, 0.5, LOOK.beam), 0, 7.2, -7.7),
  ), { vary: 0.02 }));
  const stuff = group();
  for (const x of [-8.6, -5, 5, 8.6]) {
    const shelf = group(...[-1.5, 1.5].flatMap((at) => [put(box(0.12, 5, 0.12, LOOK.iron), at, 2.5, -0.5), put(box(0.12, 5, 0.12, LOOK.iron), at, 2.5, 0.5)]), ...[0.3, 1.9, 3.5].map((y) => put(box(3.2, 0.1, 1.2, LOOK.shelf), 0, y, 0)));
    for (const y of [0.35, 1.95, 3.55]) for (let at = -1.1; at < 1.3; at += 0.8) {
      if (random() < 0.14) continue;
      const [w, h] = [0.55 + random() * 0.2, 0.5 + random() * 0.65];
      shelf.add(random() < 0.25 ? put(tube(0.3, 0.3, 0.9, random() < 0.5 ? '#7a3b2a' : LOOK.army, 'matte', 12), at, y + 0.45, 0) : put(box(w, h, 0.8, random() < 0.5 ? LOOK.crate : random() < 0.5 ? LOOK.army : LOOK.plank), at, y + h / 2, 0, 0, (random() - 0.5) * 0.2));
    }
    stuff.add(put(shelf, x, 0, -6.9));
  }
  for (const [x, z, turn] of [[-8.4, 1.6, 0.4], [-9.6, 3.2, 0.1], [8.8, 2, -0.3], [9.6, 3.8, 0.2]] as const) stuff.add(put(box(1.3, 1.1, 1.1, LOOK.crate), x, 0.45, z, 0, turn), put(box(1.1, 0.8, 0.9, LOOK.army), x + 0.1, 1.4, z, 0, turn + 0.4));
  root.add(bake(stuff));
  root.add(put(sign(4.4, 1.6, LOOK.red, LOOK.paper, [[TEXTS.board, 0.42], [TEXTS.boardSmall, 0.17]]), 0, 6.1, -7.75));
  return root;
}

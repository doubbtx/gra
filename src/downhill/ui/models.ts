import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, part, put, sign, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';
import type { CartKey } from '../data/rules.ts';

const { dark, red, white, gold, steel, iron, wood, army, enamel, brass, plush, sofa, cabbage } = LOOK;
const only = (root: THREE.Object3D, grounded = false): THREE.Mesh => bake(root, { only: 'matte', grounded }).children[0] as THREE.Mesh;
/** Sama bryła, do sklejania w duże kawałki okolicy. */
const solid = (root: THREE.Object3D, grounded = false): THREE.BufferGeometry => only(root, grounded).geometry as THREE.BufferGeometry;

/** Wózek: kadłub, koła (x, z, promień) i miejsce, w którym wisi petarda. Przód patrzy w +Z. */
export type CartModel = { body: THREE.Group; wheels: readonly (readonly [x: number, z: number, r: number])[]; rocket: readonly [number, number, number]; /** Gdzie siedzi: metr w przód i jak wysoko jest siedzenie. */ seat: readonly [z: number, lift: number] };
const four = (x: number, front: number, back: number, r: number, last = r) => [[x, front, r], [-x, front, r], [x, back, last], [-x, back, last]] as const;
const frame = (long: number, color: string = iron) => group(put(box(0.16, 0.14, long, color), 0.42, 0.34, 0), put(box(0.16, 0.14, long, color), -0.42, 0.34, 0), put(box(1.3, 0.1, 0.12, color), 0, 0.3, long * 0.36), put(box(1.3, 0.1, 0.12, color), 0, 0.3, -long * 0.36));

const BUILD: Record<CartKey, () => CartModel> = {
  tub: () => {
    const bowl = lathe([[0, 0.34], [0.46, 0.36], [0.62, 0.56], [0.68, 1.02], [0.77, 1.05], [0.75, 1.12], [0.62, 1.08], [0.58, 0.7], [0, 0.6]], enamel, 'shiny', 18);
    bowl.scale.z = 1.55;
    const suds = [[0.3, 0.55], [-0.2, 0.7], [0.1, 0.82], [-0.35, 0.3], [0.4, 0.1]].map(([x, z]) => put(ball(0.17, '#ffffff', 'matte', [1.2, 0.8, 1.2], 1), x!, 0.98, z!));
    return {
      body: bake(group(frame(1.9), bowl, put(tube(0.5, 0.5, 0.04, '#9edbe6', 'shiny', 16), 0, 0.93, 0.25).translateZ(0.1), ...suds, limb([0, 1.05, 1.08], [0, 1.55, 1.08], 0.05, brass, 'shiny'), limb([0, 1.55, 1.08], [0, 1.45, 0.82], 0.05, brass, 'shiny'), put(ball(0.09, red, 'shiny'), 0.17, 1.24, 1.08), put(ball(0.09, '#3f7fc4', 'shiny'), -0.17, 1.24, 1.08), put(ball(0.13, gold, 'shiny', [1, 0.85, 1.2]), 0.3, 1.14, 0.5), put(ball(0.08, gold, 'shiny'), 0.3, 1.26, 0.58))),
      wheels: four(0.68, 0.74, -0.74, 0.3), rocket: [0.86, 0.82, -0.5], seat: [-0.25, 0.14],
    };
  },
  stove: () => ({
    body: bake(group(
      frame(2.1), put(box(1.3, 0.62, 1.3, army[0]!), 0, 0.74, 0.42), put(box(1.36, 0.1, 1.36, army[1]!), 0, 1.06, 0.42),
      put(tube(0.44, 0.4, 0.36, iron, 'shiny', 14), 0.05, 1.22, 0.4), put(tube(0.37, 0.37, 0.04, '#a8b23c', 'matte', 14), 0.05, 1.4, 0.4), limb([0.2, 1.36, 0.45], [0.5, 1.86, 0.2], 0.035, steel, 'shiny'),
      put(tube(0.11, 0.13, 1.3, dark, 'matte', 9), -0.46, 1.66, 0.86), put(tube(0.17, 0.17, 0.12, iron, 'matte', 9), -0.46, 2.34, 0.86), put(box(0.5, 0.3, 0.06, dark), 0.1, 0.72, 1.08), put(box(0.4, 0.2, 0.04, LOOK.fire[1], 'glow'), 0.1, 0.72, 1.11),
      put(box(1.0, 0.12, 0.72, wood[0]), 0, 0.66, -0.62), put(box(1.06, 0.7, 0.12, wood[1]), 0, 1.02, -1.0), put(box(0.5, 0.14, 0.02, white), 0.0, 1.16, -1.07),
    )),
    wheels: four(0.72, 0.72, -0.78, 0.4), rocket: [0.84, 0.86, -0.72], seat: [-0.58, 0.14],
  }),
  throne: () => ({
    body: bake(group(
      frame(1.7, brass), put(box(1.16, 0.42, 1.1, plush), 0, 0.66, 0), put(box(1.2, 0.82, 0.22, plush), 0, 1.1, -0.6, -0.12), put(box(1.34, 0.12, 0.28, gold, 'shiny'), 0, 1.52, -0.66, -0.12),
      ...[-1, 1].flatMap((s) => [put(box(0.2, 0.34, 1.05, plush), s * 0.58, 0.98, 0.02), put(ball(0.15, gold, 'shiny'), s * 0.58, 1.12, 0.56), put(ball(0.14, gold, 'shiny'), s * 0.6, 1.66, -0.67), limb([s * 0.52, 0.5, 0.56], [s * 0.5, 0.28, 0.72], 0.07, gold, 'shiny')]),
      put(ball(0.17, gold, 'shiny', [1, 1, 0.5]), 0, 1.64, -0.66), put(box(0.7, 0.1, 0.5, '#c6495a'), 0, 0.9, 0.16), put(box(0.9, 0.06, 0.34, gold), 0, 0.42, 0.78),
    )),
    wheels: four(0.66, 0.62, -0.62, 0.26), rocket: [0.8, 0.78, -0.45], seat: [-0.08, 0.38],
  }),
  trolley: () => {
    const wires: THREE.Object3D[] = [];
    for (let i = 0; i <= 4; i++) {
      const z = -0.72 + i * 0.4;
      for (const s of [-1, 1]) wires.push(limb([s * 0.44, 0.55, z * 0.86], [s * 0.62, 1.18, z], 0.022, steel, 'shiny', 4));
    }
    for (let i = 0; i < 4; i++) {
      const [y, x] = [0.58 + i * 0.2, 0.45 + i * 0.056];
      for (const s of [-1, 1]) wires.push(limb([s * x, y, -0.72], [s * x, y, 0.9], i === 3 ? 0.04 : 0.022, i === 3 ? red : steel, 'shiny', 4));
      wires.push(limb([-x, y, 0.9], [x, y, 0.9], i === 3 ? 0.04 : 0.022, i === 3 ? red : steel, 'shiny', 4));
    }
    return {
      body: bake(group(...wires, put(box(0.86, 0.05, 1.5, steel, 'shiny'), 0, 0.54, 0.05), limb([-0.62, 1.34, -0.98], [0.62, 1.34, -0.98], 0.06, red), limb([-0.6, 1.16, -0.7], [-0.6, 1.34, -0.98], 0.03, steel), limb([0.6, 1.16, -0.7], [0.6, 1.34, -0.98], 0.03, steel), ...[-1, 1].map((s) => limb([s * 0.4, 0.52, -0.7], [s * 0.5, 0.2, 0.8], 0.035, steel, 'shiny')),
        put(box(0.34, 0.42, 0.24, '#e7873a'), 0.2, 0.8, 0.62, 0, 0.3), put(tube(0.1, 0.1, 0.34, '#5f9150', 'shiny', 8), -0.22, 0.76, 0.66), put(ball(0.15, cabbage), -0.14, 0.72, 0.36))),
      wheels: four(0.5, 0.72, -0.66, 0.17), rocket: [0.76, 0.92, -0.42], seat: [-0.1, 0.1],
    };
  },
  sofa: () => ({
    body: bake(group(
      frame(1.6), put(box(1.5, 0.36, 1.2, sofa), 0, 0.62, 0.06), put(box(1.56, 0.86, 0.3, sofa), 0, 1.1, -0.62, -0.1), ...[-1, 1].flatMap((s) => [put(tube(0.17, 0.17, 1.25, '#357580', 'matte', 9), s * 0.72, 1.0, 0.06, Math.PI / 2), put(box(0.22, 0.4, 1.2, sofa), s * 0.72, 0.8, 0.06), put(box(0.62, 0.16, 0.84, '#57a0a8'), s * 0.33, 0.84, 0.16), put(box(0.44, 0.44, 0.16, s > 0 ? gold : '#e0705a'), s * 0.5, 1.14, -0.36, -0.25, s * 0.3, 0.2)]),
      ...[[-0.5, 1.3], [0.1, 1.42], [0.55, 1.1], [-0.2, 1.05]].map(([x, y]) => put(ball(0.07, white, 'matte', [1, 1, 0.3]), x!, y!, -0.8)), put(box(1.3, 0.1, 0.06, gold), 0, 0.5, 0.69),
    )),
    wheels: four(0.7, 0.62, -0.62, 0.27), rocket: [0.98, 0.8, -0.4], seat: [-0.05, 0.3],
  }),
  barrel: () => {
    const hoop = (z: number) => put(tube(0.66, 0.66, 0.1, iron, 'matte', 14), 0, 0.84, z, Math.PI / 2);
    const leaves = [[0.42, 0.34], [-0.4, 0.3], [0.38, -0.42], [-0.42, -0.36], [0.05, 0.62]].map(([x, z]) => put(ball(0.2, cabbage, 'matte', [1.2, 0.5, 1.1], 1), x!, 1.36, z!, 0.2, x!, 0));
    return {
      body: bake(group(frame(1.9), put(tube(0.6, 0.6, 1.9, wood[0], 'matte', 14), 0, 0.84, 0, Math.PI / 2), hoop(-0.72), hoop(0), hoop(0.72), put(tube(0.5, 0.5, 0.04, wood[1], 'matte', 14), 0, 0.84, 0.96, Math.PI / 2), put(tube(0.48, 0.52, 0.1, wood[1], 'matte', 14), 0, 1.38, -0.05), put(tube(0.4, 0.4, 0.02, dark, 'matte', 14), 0, 1.44, -0.05), ...leaves, put(tube(0.07, 0.07, 0.2, brass, 'shiny', 8), 0, 0.6, 1.02, Math.PI / 2))),
      wheels: four(0.66, 0.66, -0.66, 0.33), rocket: [0.84, 0.9, -0.4], seat: [-0.05, 0.56],
    };
  },
};
export const cartModel = (key: CartKey): CartModel => BUILD[key]();

/** Koło ze szprychami, leżące na osi X. */
export const wheelGeometry = (): THREE.BufferGeometry => solid(group(put(tube(1, 1, 0.42, dark, 'matte', 14), 0, 0, 0, 0, 0, Math.PI / 2), put(tube(0.72, 0.72, 0.46, wood[2], 'matte', 10), 0, 0, 0, 0, 0, Math.PI / 2), ...[0, 1, 2].map((i) => put(box(0.5, 1.3, 0.14, wood[1]), 0, 0, 0, (i * Math.PI) / 3)), put(tube(0.2, 0.2, 0.6, gold, 'matte', 8), 0, 0, 0, 0, 0, Math.PI / 2)));
/** Petarda przywiązana do burty: lont z tyłu. */
export const rocketModel = (): THREE.Mesh => only(group(put(tube(0.15, 0.15, 0.86, red, 'matte', 10), 0, 0, 0, Math.PI / 2), put(tube(0.16, 0.16, 0.13, white, 'matte', 10), 0, 0, 0.16, Math.PI / 2), put(tube(0.16, 0.16, 0.08, white, 'matte', 10), 0, 0, -0.2, Math.PI / 2), put(tube(0, 0.2, 0.34, gold, 'matte', 10), 0, 0, 0.58, Math.PI / 2), limb([0, 0, -0.42], [0.05, 0.12, -0.6], 0.03, white)));
export function flameModel(): THREE.Mesh {
  const [a, b, c] = LOOK.fire;
  // Im bliżej środka, tym dłuższy i jaśniejszy język, więc żółty wystaje z pomarańczowego.
  const tongue = (wide: number, long: number, color: string) => put(tube(0, wide, long, color, 'glow', 7), 0, 0, -long / 2 - 0.1, -Math.PI / 2);
  return bake(group(tongue(0.32, 0.7, c), tongue(0.22, 1.05, b), tongue(0.11, 1.4, a)), { shadows: false }).children[0] as THREE.Mesh;
}
/** Hełm, na którym zjeżdża ten, kto wypadł. */
export const helmetModel = (): THREE.Mesh => only(group(put(part(new THREE.SphereGeometry(0.56, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), army[1]!), 0, 0.5, 0, Math.PI), put(tube(0.62, 0.58, 0.07, army[0]!, 'matte', 14), 0, 0.5, 0)));

/** Ciężarówka z kolumny. Dach jest płaski, a ta z klapą ciągnie za sobą podjazd. */
export function truckModel(open: boolean): THREE.Mesh {
  const root = group(
    put(box(2.5, 0.3, 9, dark), 0, 0.75, 0), put(box(2.8, 1.5, 6.3, LOOK.canvas), 0, 1.64, -1.4), put(box(2.9, 0.12, 6.4, '#7a7d4b'), 0, 2.44, -1.4), put(box(2.6, 1.55, 2.1, army[0]!), 0, 1.6, 2.95), put(box(2.5, 0.12, 2.2, army[1]!), 0, 2.42, 2.9), put(box(2.5, 0.95, 1.0, army[1]!), 0, 1.15, 4.1),
    put(box(2.2, 0.66, 0.06, '#a9d4e0'), 0, 1.95, 4.02), put(box(2.7, 0.2, 0.2, iron), 0, 0.75, 4.65), put(ball(0.18, gold), 0.95, 1.1, 4.62), put(ball(0.18, gold), -0.95, 1.1, 4.62), put(box(0.3, 0.2, 0.06, red), 1.1, 0.95, -4.56), put(box(0.3, 0.2, 0.06, red), -1.1, 0.95, -4.56),
  );
  for (const z of [3.2, -1.9, -3.3]) for (const s of [-1, 1]) root.add(put(tube(0.56, 0.56, 0.46, '#26232b', 'matte', 12), s * 1.18, 0.56, z, 0, 0, Math.PI / 2), put(tube(0.24, 0.24, 0.5, army[2]!, 'matte', 8), s * 1.18, 0.56, z, 0, 0, Math.PI / 2));
  for (const z of [-4, -2.7, -1.4, -0.1, 1.2]) for (const s of [-1, 1]) root.add(put(box(0.08, 1.5, 0.12, '#74774a'), s * 1.42, 1.64, z));
  // Gwiazda na plandece z tyłu albo klapa z deskami.
  if (!open) root.add(put(box(2.4, 1.3, 0.06, '#74774a'), 0, 1.62, -4.58), put(box(1.5, 0.5, 0.04, white), 0, 1.7, -4.63), put(box(1.3, 0.12, 0.03, red), 0, 1.7, -4.66));
  else {
    const long = Math.sqrt(5 * 5 + 2.5 * 2.5);
    const ramp = group(put(box(2.9, 0.12, long, wood[0]), 0, 0, 0));
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) ramp.add(put(box(1.15, 0.03, 0.26, gold), s * 0.48, 0.075, -2 + i * 1.02, 0, s * 0.6));
    for (const s of [-1, 1]) ramp.add(put(box(0.1, 0.24, long, red), s * 1.44, 0.08, 0));
    root.add(put(ramp, 0, 1.2, -7.05, -Math.atan(0.5)));
  }
  return only(root);
}
/** Krowa bokiem do drogi, głową w +Z. */
export const cowModel = (): THREE.Mesh => only(group(
  put(box(0.95, 0.85, 1.75, white), 0, 1.15, 0), put(ball(0.5, white, 'matte', [0.95, 0.85, 0.8], 2), 0, 1.15, 0.85), put(ball(0.5, white, 'matte', [0.95, 0.9, 0.7], 2), 0, 1.15, -0.85), put(ball(0.42, dark, 'matte', [0.4, 0.9, 1], 1), 0.36, 1.3, 0.25), put(ball(0.36, dark, 'matte', [0.5, 0.9, 1], 1), -0.34, 1.2, -0.4), put(ball(0.34, dark, 'matte', [1.1, 0.4, 1], 1), 0.1, 1.55, -0.55),
  put(box(0.46, 0.5, 0.66, white), 0, 1.62, 1.35, 0.25), put(box(0.48, 0.3, 0.3, LOOK.flesh), 0, 1.45, 1.66, 0.25), put(box(0.2, 0.3, 0.3, dark), 0.16, 1.76, 1.3, 0.25), ...[-1, 1].flatMap((s) => [limb([s * 0.2, 1.88, 1.22], [s * 0.36, 2.1, 1.24], 0.05, '#efe2b8'), put(ball(0.13, LOOK.flesh, 'matte', [1.5, 0.5, 0.8], 1), s * 0.38, 1.78, 1.16), put(ball(0.07, '#ffffff'), s * 0.17, 1.72, 1.66), put(ball(0.035, dark), s * 0.18, 1.72, 1.72), ...[0.6, -0.62].map((z) => limb([s * 0.32, 0.85, z], [s * 0.32, 0.12, z], 0.12, z > 0 ? white : dark))]),
  put(ball(0.2, LOOK.flesh, 'matte', [1, 0.7, 1.1], 1), 0, 0.72, -0.5), limb([0, 1.45, -1.18], [0.06, 0.8, -1.34], 0.035, white), put(ball(0.09, dark), 0.06, 0.74, -1.34), put(ball(0.1, brass, 'matte', [1, 1.2, 1], 1), 0, 1.2, 1.38),
));
/** Parowóz z wagonami, 40 metrów, przód w +Z. */
export function trainModel(): THREE.Mesh {
  const root = group(put(tube(0.95, 0.95, 5, '#33503f', 'matte', 14), 0, 1.95, 16, Math.PI / 2), put(box(2.4, 2.3, 2.4, '#3d6049'), 0, 2.2, 12.6), put(box(2.7, 0.16, 2.8, dark), 0, 3.42, 12.6), put(tube(0.3, 0.22, 1.1, dark, 'matte', 10), 0, 3.2, 17.6), put(tube(0.3, 0.3, 0.5, brass, 'matte', 10), 0, 3.0, 15.6), put(box(2.6, 0.5, 8, red), 0, 0.85, 15.4), put(ball(0.26, '#fff3c0', 'matte'), 0, 2.2, 18.55), put(box(2.3, 0.7, 0.9, red), 0, 0.5, 19.1, 0.5), put(tube(0.6, 0.6, 0.06, gold, 'matte', 14), 0, 1.95, 18.54, Math.PI / 2));
  for (const z of [12.8, 14.6, 16.4, 18]) for (const s of [-1, 1]) root.add(put(tube(0.62, 0.62, 0.2, '#26232b', 'matte', 14), s * 1.05, 0.62, z, 0, 0, Math.PI / 2), put(tube(0.4, 0.4, 0.24, red, 'matte', 10), s * 1.05, 0.62, z, 0, 0, Math.PI / 2));
  const paints = ['#8b5f3b', '#5e6b72', '#8b5f3b'];
  paints.forEach((paint, i) => {
    const z = 6 - i * 10;
    root.add(put(box(2.6, 2.1, 8.8, paint), 0, 2.15, z), put(box(2.8, 0.2, 9, dark), 0, 3.3, z), put(box(2.4, 0.3, 9, dark), 0, 0.9, z), put(box(2.66, 1.6, 2, '#6f4a2c'), 0, 2.05, z), ...[-3, 3].flatMap((o) => [-1, 1].map((s) => put(tube(0.48, 0.48, 0.2, '#26232b', 'matte', 12), s * 1.0, 0.48, z + o, 0, 0, Math.PI / 2))));
  });
  return only(root);
}

export const baleGeometry = (): THREE.BufferGeometry => solid(group(put(tube(0.85, 0.85, 1.5, LOOK.hay[0], 'matte', 12), 0, 0.85, 0, 0, 0, Math.PI / 2), put(tube(0.5, 0.5, 1.54, LOOK.hay[1], 'matte', 10), 0, 0.85, 0, 0, 0, Math.PI / 2), ...[-0.4, 0.4].map((x) => put(tube(0.87, 0.87, 0.07, '#b9853a', 'matte', 12), x, 0.85, 0, 0, 0, Math.PI / 2))));
/** Skrzynka z petardami. Lśni, bo warto po nią skręcić. */
export const crateModel = (): THREE.Group => bake(group(put(box(1.15, 0.62, 0.8, red), 0, 0.32, 0), put(box(1.2, 0.1, 0.85, gold), 0, 0.6, 0), put(box(1.2, 0.1, 0.85, gold), 0, 0.06, 0), ...[-0.34, 0, 0.34].map((x) => put(tube(0.13, 0.13, 0.7, x ? white : gold, 'matte', 8), x, 0.92, 0, 0.35)), ...[-0.34, 0, 0.34].map((x) => put(tube(0, 0.17, 0.26, red, 'matte', 8), x, 1.37, 0.16, 0.35)), put(box(0.7, 0.3, 0.02, gold, 'glow'), 0, 0.33, 0.41), put(box(0.7, 0.3, 0.02, gold, 'glow'), 0, 0.33, -0.41)));
export const rockGeometry = (): THREE.BufferGeometry => solid(group(put(ball(0.95, LOOK.rock[0], 'matte', [1, 0.85, 0.9], 1), 0, 0.5, 0, 0.3, 0.5, 0.2), put(ball(0.55, LOOK.rock[1], 'matte', [1, 0.8, 1], 1), 0.62, 0.3, 0.3, 0, 1, 0), put(ball(0.4, LOOK.rock[2], 'matte', [1, 0.9, 1], 1), -0.6, 0.25, 0.35)), true);

/** Rzeczy na zboczach. Każda to jedna bryła, którą sklejamy w kawałki po kilkadziesiąt metrów. */
export const PROPS = {
  pine: () => solid(group(put(tube(0.16, 0.24, 1.3, wood[1], 'matte', 6), 0, 0.55, 0), put(tube(0, 1.75, 2.6, LOOK.leaf[0], 'matte', 7), 0, 2.3, 0), put(tube(0, 1.35, 2.2, LOOK.leaf[1], 'matte', 7), 0, 3.7, 0, 0, 0.5), put(tube(0, 0.95, 1.9, LOOK.leaf[1], 'matte', 7), 0, 5, 0))),
  oak: () => solid(group(put(tube(0.2, 0.3, 1.8, wood[1], 'matte', 6), 0, 0.8, 0), put(ball(1.5, LOOK.leaf[2], 'matte', [1, 0.85, 1], 1), 0, 2.9, 0), put(ball(1.05, LOOK.leaf[3], 'matte', [1, 0.9, 1], 1), 0.9, 2.5, 0.5), put(ball(0.95, LOOK.leaf[1], 'matte', [1, 0.9, 1], 1), -0.85, 2.6, -0.4))),
  bush: () => solid(group(put(ball(0.7, LOOK.leaf[1], 'matte', [1.2, 0.7, 1], 1), 0, 0.3, 0), put(ball(0.5, LOOK.leaf[3], 'matte', [1, 0.8, 1], 1), 0.6, 0.25, 0.3))),
  stone: () => rockGeometry(),
  stack: () => solid(group(put(ball(1.2, LOOK.hay[0], 'matte', [1, 1.15, 1], 1), 0, 1, 0), put(tube(0.05, 0.05, 1, wood[1], 'matte', 5), 0, 2.6, 0))),
  tent: () => solid(group(put(part(new THREE.CylinderGeometry(2.1, 2.1, 5, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI), army[2]!), 0, 1, 0), put(box(1.1, 1.7, 0.1, dark), 0, 0.85, 2.46), put(box(0.7, 0.7, 0.06, white), 0, 2.1, 2.52), put(box(0.5, 0.14, 0.08, red), 0, 2.1, 2.54), put(box(0.14, 0.5, 0.08, red), 0, 2.1, 2.54))),
  house: () => house('#f0dcb4', '#b0503a'),
  house2: () => house('#d9e0d2', '#7b5646'),
  house3: () => house('#efc39b', '#8a4a3c'),
  stall: () => solid(group(...[-1, 1].flatMap((x) => [-0.7, 0.7].map((z) => put(box(0.1, 2.1, 0.1, wood[1]), x * 1.2, 1.05, z))), put(box(2.5, 0.8, 1, wood[0]), 0, 0.5, 0), ...[0, 1, 2, 3, 4, 5].map((i) => put(box(0.46, 0.08, 1.9, i % 2 ? white : red), -1.15 + i * 0.46, 2.15, 0, 0.18)), ...[-0.8, -0.3, 0.2, 0.7].map((x, i) => put(ball(0.22, [cabbage, '#e0705a', gold, cabbage][i]!, 'matte', [1, 1, 1], 1), x, 1, 0.1)))),
  lamp: () => solid(group(put(tube(0.07, 0.1, 4, dark, 'matte', 6), 0, 2, 0), put(ball(0.28, '#fff0b8'), 0, 4.1, 0), put(tube(0.05, 0.3, 0.2, dark, 'matte', 8), 0, 4.4, 0))),
  /** Strzałki na zewnętrznej ostrego zakrętu. Pokazują w lewo, patrząc od strony +Z. */
  arrow: () => solid(group(put(box(2, 1.05, 0.12, red), 0, 1.5, 0), limb([-0.7, -3, 0], [-0.7, 1.2, 0], 0.08, dark), limb([0.7, -3, 0], [0.7, 1.2, 0], 0.08, dark), ...[-0.55, 0.15].flatMap((x) => [put(box(0.62, 0.2, 0.06, white), x + 0.18, 1.69, 0.08, 0, 0, 0.75), put(box(0.62, 0.2, 0.06, white), x + 0.18, 1.31, 0.08, 0, 0, -0.75)]))),
  post: () => solid(put(box(0.16, 1.05, 0.16, wood[1]), 0, 0.5, 0)),
  rail: () => solid(group(put(box(0.07, 0.15, 1, wood[2]), 0, 0.85, 0), put(box(0.07, 0.15, 1, wood[0]), 0, 0.45, 0))),
  /** Krawężnik nad przepaścią: płotu nie ma, są tylko białe i czerwone kamienie. */
  kerb: () => solid(group(put(box(0.42, 0.24, 0.96, white), 0, 0.06, 0))),
  kerb2: () => solid(group(put(box(0.42, 0.24, 0.96, red), 0, 0.06, 0))),
  sandbag: () => solid(group(put(ball(0.5, '#b8a273', 'matte', [1, 0.42, 0.62], 1), 0, 0.2, 0))),
  tie: () => solid(put(box(2.4, 0.14, 0.3, '#5d4634'), 0, 0.05, 0)),
  track: () => solid(group(...[-1, 1].map((s) => put(box(0.12, 0.2, 1, steel), s * 0.72, 0.16, 0)))),
  beam: () => solid(put(box(0.3, 1, 0.3, wood[1]), 0, -0.5, 0)),
  chute: () => solid(group(put(box(2.6, 0.14, 7, wood[0]), 0, 1.3, -3.2, 0.36), ...[-1, 1].map((s) => put(box(0.12, 0.4, 7, red), s * 1.3, 1.5, -3.2, 0.36)), put(box(3, 2.4, 2.6, wood[1]), 0, 2.9, -7.4), put(box(3.4, 0.2, 3.1, red), 0, 4.2, -7.4))),
} satisfies Record<string, () => THREE.BufferGeometry>;
export type PropKey = keyof typeof PROPS;
function house(wall: string, roof: string): THREE.BufferGeometry {
  const root = group(put(box(6, 5.4, 7, wall), 0, 2.5, 0), put(part(new THREE.CylinderGeometry(4.1, 4.1, 7.6, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI), roof), 0, 6.9, 0), put(box(0.7, 1.6, 0.7, '#8d6a5c'), 1.5, 8.6, 1.5));
  for (const s of [-1, 1]) for (const z of [-2.2, 0, 2.2]) for (const y of [1.6, 4]) root.add(put(box(0.1, 1.15, 0.95, z || y > 2 ? '#6c97ad' : '#6a4630'), s * 3.02, z || y > 2 ? y : 1.1, z), put(box(0.16, 0.14, 1.2, white), s * 3.04, (z || y > 2 ? y : 1.1) - 0.65, z));
  return solid(root);
}

/** Szlaban wojskowy na całą szerokość swojego pasa. Zawieszony tak, że przejeżdża pod nim tylko wózek. */
export function barModel(wide: number): THREE.Mesh {
  const root = group();
  const count = Math.max(4, Math.round(wide / 0.7));
  for (let i = 0; i < count; i++) root.add(put(box(wide / count, 0.24, 0.16, i % 2 ? white : red), -wide / 2 + ((i + 0.5) * wide) / count, 1.72, 0));
  for (const s of [-1, 1]) root.add(put(box(0.36, 2.1, 0.36, dark), (s * wide) / 2, 1, 0), put(box(0.5, 0.3, 0.5, gold), (s * wide) / 2, 2.1, 0));
  for (let i = 1; i < count; i += 2) root.add(put(box(0.05, 0.42, 0.04, red), -wide / 2 + (i * wide) / count, 1.42, 0));
  return only(root);
}
export function rampModel(wide: number, up: number): THREE.Mesh {
  const long = Math.sqrt(49 + up * up);
  const deck = group(put(box(wide * 2, 0.12, long, wood[0]), 0, 0, 0));
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) deck.add(put(box(Math.min(1.5, wide * 0.8), 0.03, 0.3, gold), s * Math.min(0.62, wide * 0.34), 0.08, -2.4 + i * 1.6, 0, s * 0.6));
  for (const s of [-1, 1]) deck.add(put(box(0.14, 0.26, long, red), s * wide, 0.06, 0));
  return only(group(put(deck, 0, up / 2 - 0.05, -3.5, -Math.atan(up / 7)), put(box(wide * 2, up, 0.16, wood[1]), 0, up / 2 - 0.1, -0.1)));
}
/** Brama nad drogą: start albo meta. */
export function gateModel(wide: number, text: string, back: string, front: string): THREE.Group {
  const beams = group(put(box(wide * 2, 0.34, 0.34, dark), 0, 6.9, 0), put(box(wide * 2, 0.24, 0.24, dark), 0, 5, 0));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) beams.add(put(box(0.7, 1.16, 0.7, i % 2 ? white : red), s * wide, 0.5 + i * 1.16, 0));
    beams.add(put(ball(0.5, gold), s * wide, 7.5, 0));
  }
  const plate = sign(Math.min(wide * 1.7, 12), 1.7, back, front, [[text, 0.5]]);
  plate.position.set(0, 5.95, -0.24);
  plate.rotation.y = Math.PI;
  const root = group(only(beams), plate);
  return root;
}
export function boardModel(text: string, back: string, front: string): THREE.Group {
  const plate = sign(3.3, 1, back, front, [[text, 0.5]]);
  plate.position.set(0, 2.5, -0.1);
  plate.rotation.y = Math.PI;
  return group(only(group(limb([-1.3, -0.5, 0], [-1.3, 2.9, 0], 0.08, dark), limb([1.3, -0.5, 0], [1.3, 2.9, 0], 0.08, dark))), plate);
}

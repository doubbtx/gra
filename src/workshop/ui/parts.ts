import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, part, path, put, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';
import { PARTS, type PartKey } from '../data/parts.ts';

const { PI } = Math;
const ringOf = (n: number, r: number, each: (a: number, x: number, y: number, i: number) => THREE.Object3D): THREE.Object3D[] => Array.from({ length: n }, (_, i) => each((i / n) * PI * 2, Math.cos((i / n) * PI * 2) * r, Math.sin((i / n) * PI * 2) * r, i));
const torus = (r: number, thick: number, color: string, finish: 'matte' | 'shiny' = 'matte', sides = 20): THREE.Mesh => part(new THREE.TorusGeometry(r, thick, 7, sides), color, finish);

/** Koło z bieżnikiem, osią w bok. Stoi też przy pojazdach tam, gdzie koła nie brakuje. */
export const wheelParts = (): THREE.Group => {
  const flat = group(
    tube(0.42, 0.42, 0.24, LOOK.rubber, 'matte', 20),
    ...ringOf(14, 0.42, (a, x, z) => put(box(0.09, 0.27, 0.08, LOOK.dark), x, 0, z, 0, -a)),
    ...[-1, 1].flatMap((s) => [put(tube(0.25, 0.25, 0.03, LOOK.cream, 'matte', 16), 0, s * 0.12, 0), put(tube(0.09, 0.11, 0.05, LOOK.iron, 'shiny', 10), 0, s * 0.15, 0), ...ringOf(5, 0.17, (_, x, z) => put(tube(0.028, 0.028, 0.04, LOOK.steel, 'shiny', 6), x, s * 0.14, z))]),
  );
  return group(put(flat, 0, 0, 0, 0, 0, PI / 2));
};

/** Ogniwa gąsienicy wzdłuż zaokrąglonej pętli. */
export function trackParts(long: number, high: number, wide: number): THREE.Group {
  const root = group();
  const r = high / 2;
  const straight = long - high;
  const all = 2 * straight + PI * high;
  const n = Math.round(all / 0.19);
  for (let i = 0; i < n; i++) {
    let d = (i / n) * all;
    let at: [y: number, z: number, turn: number];
    if (d < straight) at = [r, d - straight / 2, 0];
    else if ((d -= straight) < PI * r) at = [Math.cos(d / r) * r, straight / 2 + Math.sin(d / r) * r, d / r];
    else if ((d -= PI * r) < straight) at = [-r, straight / 2 - d, PI];
    else at = [-Math.cos((d - straight) / r) * r, -straight / 2 - Math.sin((d - straight) / r) * r, PI + (d - straight) / r];
    root.add(put(group(box(wide, 0.055, 0.155, LOOK.iron), put(box(wide * 0.8, 0.045, 0.05, LOOK.dark), 0, 0.045, 0)), 0, at[0], at[1], at[2]));
  }
  return root;
}

/** Bryły części, ustawione tak, jak siedzą w pojeździe: x w bok, y w górę, z do przodu. */
const SHAPES: Record<PartKey, () => THREE.Object3D> = {
  wheel: wheelParts,
  radiator: () => group(
    box(0.92, 0.6, 0.12, LOOK.iron), ...Array.from({ length: 11 }, (_, i) => put(box(0.03, 0.48, 0.17, LOOK.steel, 'shiny'), -0.38 + i * 0.076, -0.01, 0)),
    put(box(1, 0.09, 0.2, LOOK.brass, 'shiny'), 0, 0.31, 0), put(box(1, 0.08, 0.2, LOOK.brass, 'shiny'), 0, -0.31, 0), put(tube(0.075, 0.075, 0.09, LOOK.dark, 'matte', 10), 0.3, 0.39, 0),
  ),
  exhaust: () => group(
    limb([0, 0, 0.62], [0, 0, 0.2], 0.05, LOOK.steel, 'shiny'), put(tube(0.13, 0.13, 0.56, LOOK.rust, 'matte', 14), 0, 0, -0.05, PI / 2), put(tube(0.145, 0.145, 0.05, LOOK.iron, 'shiny', 14), 0, 0, 0.2, PI / 2), put(tube(0.145, 0.145, 0.05, LOOK.iron, 'shiny', 14), 0, 0, -0.31, PI / 2),
    path([[0, 0, -0.33], [0, 0, -0.5], [-0.02, 0.05, -0.66], [-0.04, 0.14, -0.74]], 0.055, LOOK.steel, 'shiny'),
  ),
  chimney: () => group(
    tube(0.12, 0.12, 0.8, LOOK.iron, 'matte', 12), put(tube(0.135, 0.135, 0.06, LOOK.brass, 'shiny', 12), 0, -0.3, 0), put(tube(0.135, 0.135, 0.05, LOOK.brass, 'shiny', 12), 0, 0.22, 0),
    ...[-1, 1].map((s) => limb([s * 0.09, 0.38, 0], [s * 0.09, 0.5, 0], 0.014, LOOK.steel)), put(tube(0, 0.24, 0.16, LOOK.rust, 'matte', 12), 0, 0.56, 0),
  ),
  lid: () => group(lathe([[0, 0.12], [0.2, 0.1], [0.36, 0.05], [0.46, 0], [0.47, -0.04], [0, -0.04]], LOOK.steel, 'shiny', 20), put(tube(0.03, 0.03, 0.08, LOOK.iron), 0, 0.15, 0), put(ball(0.075, LOOK.red, 'shiny', [1, 0.8, 1]), 0, 0.22, 0)),
  barrel: () => group(
    put(tube(0.075, 0.11, 1.5, LOOK.iron, 'matte', 12), 0, 0, 0.05, PI / 2), put(tube(0.13, 0.13, 0.2, LOOK.dark, 'matte', 12), 0, 0, 0.8, PI / 2), put(tube(0.055, 0.055, 0.03, '#0f0d13', 'matte', 12), 0, 0, 0.9, PI / 2),
    put(tube(0.14, 0.14, 0.08, LOOK.steel, 'shiny', 12), 0, 0, -0.62, PI / 2), put(tube(0.125, 0.125, 0.26, LOOK.iron, 'matte', 12), 0, 0, 0.2, PI / 2),
  ),
  track: () => put(trackParts(3.35, 0.78, 0.32), 0, 0, 0),
  hatch: () => group(tube(0.33, 0.35, 0.08, LOOK.iron, 'matte', 16), put(tube(0.24, 0.26, 0.05, LOOK.steel, 'shiny', 16), 0, 0.06, 0), path([[-0.12, 0.07, 0], [-0.1, 0.17, 0], [0.1, 0.17, 0], [0.12, 0.07, 0]], 0.022, LOOK.dark), put(box(0.16, 0.06, 0.1, LOOK.dark), 0, 0, -0.36)),
  piston: () => group(
    tube(0.15, 0.15, 0.2, LOOK.steel, 'shiny', 16), ...[0.03, 0.07].map((y) => put(tube(0.156, 0.156, 0.02, LOOK.dark, 'matte', 16), 0, y, 0)), put(tube(0.152, 0.152, 0.02, LOOK.copper, 'shiny', 16), 0, -0.05, 0),
    limb([0, -0.1, 0], [0, -0.34, 0], 0.045, LOOK.iron, 'shiny'), put(torus(0.075, 0.032, LOOK.iron, 'shiny', 12), 0, -0.4, 0),
  ),
  battery: () => group(
    box(0.46, 0.28, 0.26, LOOK.dark), put(box(0.48, 0.06, 0.28, LOOK.iron), 0, 0.14, 0), put(box(0.3, 0.14, 0.02, LOOK.gold), 0, -0.02, 0.14), put(box(0.05, 0.1, 0.03, LOOK.dark), 0.02, -0.02, 0.145), put(box(0.1, 0.03, 0.03, LOOK.dark), 0.02, -0.02, 0.147),
    put(tube(0.04, 0.045, 0.09, LOOK.red, 'shiny', 8), -0.15, 0.2, 0), put(tube(0.04, 0.045, 0.09, LOOK.blue, 'shiny', 8), 0.15, 0.2, 0),
  ),
  steering: () => put(group(put(torus(0.25, 0.035, LOOK.dark, 'matte', 22), 0, 0, 0, PI / 2), ...ringOf(3, 0.13, (a, x, z) => put(box(0.24, 0.03, 0.05, LOOK.steel, 'shiny'), x, 0, z, 0, -a)), tube(0.06, 0.07, 0.06, LOOK.red, 'shiny', 10), limb([0, -0.04, 0], [0, -0.3, 0], 0.025, LOOK.iron)), 0, 0, 0, -0.75),
  lamp: () => group(put(lathe([[0, -0.17], [0.09, -0.15], [0.17, -0.06], [0.2, 0.05], [0.2, 0.08], [0, 0.08]], LOOK.iron, 'shiny', 16), 0, 0, 0, PI / 2), put(tube(0.165, 0.165, 0.03, LOOK.lamp, 'glow', 16), 0, 0, 0.08, PI / 2), put(torus(0.185, 0.026, LOOK.steel, 'shiny', 18), 0, 0, 0.085)),
  ladle: () => group(limb([0, 0.3, 0], [0, -0.24, 0], 0.025, LOOK.steel, 'shiny'), path([[0, 0.3, 0], [0, 0.39, 0], [0.05, 0.42, 0], [0.09, 0.37, 0]], 0.022, LOOK.steel, 'shiny'), put(lathe([[0, -0.1], [0.09, -0.08], [0.14, 0], [0.15, 0.05], [0.13, 0.05], [0.12, 0], [0, -0.06]], LOOK.steel, 'shiny', 14), 0.1, -0.3, 0)),
  radio: () => group(
    box(0.46, 0.32, 0.24, LOOK.tank), put(box(0.48, 0.05, 0.26, LOOK.dark), 0, 0.16, 0), put(tube(0.1, 0.1, 0.02, LOOK.dark, 'matte', 14), -0.1, 0, 0.125, PI / 2), ...[-0.05, 0, 0.05].map((y) => put(box(0.14, 0.014, 0.02, LOOK.steel), -0.1, y, 0.14)),
    put(tube(0.045, 0.045, 0.05, LOOK.cream, 'shiny', 10), 0.12, 0.06, 0.14, PI / 2), put(tube(0.03, 0.03, 0.05, LOOK.red, 'shiny', 10), 0.12, -0.07, 0.14, PI / 2), limb([0.18, 0.18, -0.06], [0.3, 0.72, -0.12], 0.012, LOOK.steel, 'shiny'), put(ball(0.028, LOOK.red, 'shiny'), 0.3, 0.73, -0.12),
  ),
  plug: () => group(put(tube(0.055, 0.065, 0.17, LOOK.white, 'shiny', 10), 0, 0.12, 0), ...[0.08, 0.13, 0.18].map((y) => put(tube(0.074, 0.074, 0.018, LOOK.white, 'shiny', 10), 0, y, 0)), put(tube(0.03, 0.03, 0.07, LOOK.steel, 'shiny', 8), 0, 0.235, 0), put(tube(0.1, 0.1, 0.075, LOOK.brass, 'shiny', 6), 0, 0, 0), put(tube(0.055, 0.055, 0.16, LOOK.steel, 'shiny', 8), 0, -0.11, 0), put(box(0.02, 0.05, 0.02, LOOK.iron), 0.03, -0.21, 0)),
  belt: () => {
    const points = Array.from({ length: 17 }, (_, i): [number, number, number] => { const a = (i / 16) * PI * 2; return [Math.cos(a) * 0.3, Math.sin(a) * (0.13 - Math.cos(a) * 0.035), 0]; });
    return put(group(path(points, 0.036, LOOK.dark, 'matte', 34), path(points.map(([x, y]) => [x * 0.985, y * 0.97, 0.034]), 0.012, LOOK.gold, 'matte', 34)), 0, 0, 0, -0.7);
  },
  bolt: () => put(group(put(tube(0.14, 0.14, 0.1, LOOK.brass, 'shiny', 6), 0, 0.09, 0), put(tube(0.075, 0.075, 0.3, LOOK.steel, 'shiny', 10), 0, -0.1, 0), ...[0, 1, 2, 3].map((i) => put(tube(0.086, 0.086, 0.02, LOOK.iron, 'shiny', 10), 0, -0.06 - i * 0.055, 0))), 0, 0, 0, 0, 0, -PI / 2),
};

/** Jak część leży na ziemi: obrót i wysokość środka. Gąsienica leży zwinięta. */
const REST: Record<PartKey, readonly [rx: number, ry: number, rz: number, lift: number]> = {
  wheel: [0, 0, PI / 2, 0.13], radiator: [-PI / 2 + 0.12, 0, 0, 0.14], exhaust: [0, 0, 0, 0.14], chimney: [PI / 2, 0, 0, 0.16], lid: [0, 0, 0, 0.06], barrel: [0, 0, 0, 0.14], track: [0, 0, PI / 2, 0.17], hatch: [0, 0, 0, 0.06],
  piston: [PI / 2, 0.4, 0, 0.15], battery: [0, 0, 0, 0.15], steering: [0.75, 0, 0, 0.06], lamp: [-PI / 2, 0, 0, 0.18], ladle: [PI / 2, 0, 0, 0.12], radio: [0, 0, 0, 0.17], plug: [PI / 2, 0, 0, 0.1], belt: [-PI / 2 + 0.72, 0, 0, 0.05], bolt: [PI / 2, 0, 0, 0.13],
};

const baked = new Map<string, THREE.Group>();
const once = (key: string, make: () => THREE.Object3D): THREE.Group => {
  let model = baked.get(key);
  if (!model) baked.set(key, (model = bake(group(make()), { vary: 0.04 })));
  return model.clone();
};
/** Część na swoim miejscu w pojeździe. */
export const mounted = (type: number): THREE.Group => once(`m${type}`, SHAPES[PARTS[type]!.key]);
const coil = (): THREE.Object3D => group(...[0.44, 0.27].map((r) => put(trackParts(r * 2, r * 2 - 0.001, 0.3), 0, 0, 0)));
/** Część w rękach albo na zdjęciu: środek ma w punkcie 0. */
export const loose = (type: number): THREE.Group => once(`l${type}`, () => (PARTS[type]!.key === 'track' ? coil() : SHAPES[PARTS[type]!.key]()));
/** Część leżąca na ziemi. */
export const lying = (type: number): THREE.Group => {
  const [rx, ry, rz, lift] = REST[PARTS[type]!.key];
  return once(`r${type}`, () => put(group(PARTS[type]!.key === 'track' ? coil() : SHAPES[PARTS[type]!.key]()), 0, lift, 0, rx, ry, rz));
};

/** Ta sama bryła jako przezroczysty cień w miejscu, w którym czegoś brakuje. */
export function ghost(type: number, material: THREE.Material): THREE.Group {
  const model = mounted(type);
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    Object.assign(o, { material, castShadow: false, receiveShadow: false, renderOrder: 4 });
  });
  return model;
}

/** Klucz francuski, uchwytem w dół. */
export const wrenchParts = (): THREE.Group => group(
  put(box(0.075, 0.44, 0.035, LOOK.red, 'shiny'), 0, -0.05, 0), put(box(0.05, 0.36, 0.045, '#e8606a', 'shiny'), 0, -0.06, 0), put(box(0.13, 0.13, 0.05, LOOK.steel, 'shiny'), 0, 0.2, 0),
  put(box(0.05, 0.16, 0.055, LOOK.steel, 'shiny'), -0.075, 0.31, 0, 0, 0, 0.16), put(box(0.05, 0.12, 0.055, LOOK.iron, 'shiny'), 0.065, 0.29, 0, 0, 0, -0.1), put(tube(0.03, 0.03, 0.07, LOOK.brass, 'shiny', 8), 0.03, 0.2, 0, PI / 2),
);
export const wrenchModel = (): THREE.Group => once('wrench', wrenchParts);

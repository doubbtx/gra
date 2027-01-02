import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, part, put, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';
import type { BlockKind, Loot } from '../data/rules.ts';

const { dark, red, white, gold, iron, brass, wood, army, leaf, trunk, wall, roof } = LOOK;
const only = (root: THREE.Object3D): THREE.BufferGeometry => (bake(root, { only: 'matte' }).children[0] as THREE.Mesh).geometry as THREE.BufferGeometry;

/** Działo na dwóch kołach. Lufa patrzy w +Z, a pas na niej ma kolor munduru. */
export function gunModel(color: string): { root: THREE.Group; barrel: THREE.Group; wheels: THREE.Group[] } {
  const body = bake(group(
    put(box(0.95, 0.34, 1.1, army[0]), 0, 0.72, 0), limb([-0.3, 0.62, -0.3], [-0.62, 0.14, -1.55], 0.1, army[1]), limb([0.3, 0.62, -0.3], [0.62, 0.14, -1.55], 0.1, army[1]),
    put(box(0.5, 0.1, 0.3, iron), -0.62, 0.1, -1.6), put(box(0.5, 0.1, 0.3, iron), 0.62, 0.1, -1.6), limb([-0.95, 0.62, 0], [0.95, 0.62, 0], 0.08, iron),
    // Tarcza z namalowanymi zębami.
    put(box(1.5, 0.78, 0.09, color), 0, 1.15, 0.55, -0.16), put(box(1.5, 0.1, 0.12, dark), 0, 1.53, 0.49, -0.16), ...[-0.45, -0.15, 0.15, 0.45].map((x) => put(part(new THREE.ConeGeometry(0.13, 0.24, 4).rotateX(Math.PI), white), x, 0.9, 0.66)),
  ), { vary: 0.03 });
  const barrel = bake(group(
    put(tube(0.2, 0.27, 2, iron, 'matte', 12), 0, 0, 0.85, Math.PI / 2), put(tube(0.27, 0.27, 0.26, color, 'matte', 12), 0, 0, 1.75, Math.PI / 2), put(tube(0.285, 0.285, 0.34, dark, 'matte', 12), 0, 0, 0.35, Math.PI / 2),
    put(ball(0.3, dark), 0, 0, -0.18), put(ball(0.1, brass), 0, 0, -0.5), put(tube(0.17, 0.17, 0.04, '#0f0e12', 'matte', 12), 0, 0, 1.885, Math.PI / 2),
  ), { vary: 0.03 });
  barrel.position.set(0, 1.12, 0.1);
  const wheels = [-1, 1].map((s) => {
    const wheel = bake(group(
      put(tube(0.62, 0.62, 0.15, dark, 'matte', 16), 0, 0, 0, 0, 0, Math.PI / 2), put(tube(0.5, 0.5, 0.17, wood[0], 'matte', 16), 0, 0, 0, 0, 0, Math.PI / 2), put(tube(0.15, 0.15, 0.3, iron, 'matte', 10), 0, 0, 0, 0, 0, Math.PI / 2),
      ...[0, 1, 2, 3].map((i) => put(box(0.2, 0.96, 0.1, wood[1]), 0, 0, 0, (i * Math.PI) / 4)),
    ), { vary: 0.03 });
    wheel.position.set(s * 0.92, 0.62, 0);
    return wheel;
  });
  return { root: group(body, barrel, ...wheels), barrel, wheels };
}

/** Balon z koszem. Początek układu to podłoga kosza, a generał stoi w środku. */
export function balloonModel(color: string): THREE.Group {
  const strips = Array.from({ length: 8 }, (_, i) => {
    const mesh = part(new THREE.SphereGeometry(2.1, 3, 12, (i * Math.PI) / 4, Math.PI / 4), i % 2 ? white : color);
    return put(mesh, 0, 5.4, 0);
  });
  return bake(group(
    ...strips, put(tube(1.15, 0.62, 1.15, color, 'matte', 12), 0, 3.35, 0), ...[0, 1, 2, 3].map((i) => limb([i % 2 ? 0.62 : -0.62, 0.9, i < 2 ? 0.62 : -0.62], [i % 2 ? 0.5 : -0.5, 2.85, i < 2 ? 0.5 : -0.5], 0.035, trunk)),
    put(box(1.5, 0.95, 0.12, wood[0]), 0, 0.45, 0.72), put(box(1.5, 0.95, 0.12, wood[0]), 0, 0.45, -0.72), put(box(0.12, 0.95, 1.5, wood[1]), 0.72, 0.45, 0), put(box(0.12, 0.95, 1.5, wood[1]), -0.72, 0.45, 0),
    put(box(1.64, 0.14, 1.64, wood[2]), 0, 0.92, 0), put(box(1.5, 0.1, 1.5, wood[1]), 0, 0, 0), put(ball(0.24, '#b9a27c'), 0.9, 0.5, 0.3), put(ball(0.24, '#b9a27c'), -0.9, 0.45, -0.3),
  ), { vary: 0.03 });
}

const PAINT: Record<Loot, string> = { salvo: red, big: dark, oil: gold };
/** Skrzynia ze znakiem tego, co w niej jest. */
export function crateModel(kind: Loot): THREE.Group {
  const mark = {
    salvo: [-0.3, 0, 0.3].map((x) => put(tube(0.02, 0.13, 0.5, dark, 'matte', 8), x, 1.35, 0)),
    big: [put(ball(0.42, dark), 0, 1.45, 0), put(tube(0.1, 0.1, 0.2, brass), 0, 1.92, 0)],
    oil: [put(tube(0.26, 0.3, 0.5, gold), 0, 1.35, 0), limb([0.1, 1.6, 0], [0.5, 1.8, 0], 0.05, iron)],
  }[kind];
  return bake(group(put(box(1.25, 1, 1.25, wood[0]), 0, 0.55, 0), put(box(1.34, 0.16, 1.34, PAINT[kind]), 0, 0.3, 0), put(box(1.34, 0.16, 1.34, PAINT[kind]), 0, 0.86, 0), ...mark));
}
/** Czasza spadochronu z linkami. Początek układu to skrzynia pod nią. */
export function chuteModel(): THREE.Group {
  const top = Array.from({ length: 8 }, (_, i) => put(part(new THREE.SphereGeometry(1.7, 3, 6, (i * Math.PI) / 4, Math.PI / 4, 0, Math.PI * 0.42), i % 2 ? white : red), 0, 2.5, 0));
  return bake(group(...top, ...[0, 1, 2, 3].map((i) => limb([0, 1, 0], [Math.sin((i * Math.PI) / 2) * 1.55, 2.95, Math.cos((i * Math.PI) / 2) * 1.55], 0.03, trunk))), { vary: 0.02 });
}

/** To, co stoi na poligonie. Szczyty wystają z mgły, więc po nich poznaje się miejsce. `r` to promień w zasadach. */
export function blockModel(kind: BlockKind, r: number, seed: number): THREE.Group {
  const pick = (i: number) => leaf[(seed + i) % leaf.length]!;
  if (kind === 'trees') {
    const spots = [[0, 0, 1.15], [0.62, 0.35, 0.95], [-0.55, 0.45, 1], [0.1, -0.68, 0.9], [-0.6, -0.4, 0.8]] as const;
    return bake(group(...spots.flatMap(([x, z, s], i) => {
      const [px, pz] = [x * r * 0.95, z * r * 0.95];
      if ((seed + i) % 3) return [put(tube(0.14, 0.22, 2 * s, trunk, 'matte', 6), px, s, pz), ...[0, 1, 2].map((k) => put(tube(0, (1.25 - k * 0.3) * s, 1.9 * s, pick(i + k), 'matte', 7), px, (2 + k * 1.15) * s, pz))];
      return [put(tube(0.16, 0.24, 2.6 * s, trunk, 'matte', 6), px, 1.3 * s, pz), put(ball(1.15 * s, pick(i), 'matte', [1, 1.05, 1], 1), px, 3.5 * s, pz), put(ball(0.8 * s, pick(i + 1), 'matte', [1, 0.9, 1], 1), px + 0.6 * s, 2.9 * s, pz + 0.3)];
    })));
  }
  if (kind === 'hay') return bake(group(lathe([[r * 0.98, 0], [r, 0.7], [r * 0.82, 1.6], [r * 0.4, 2.6], [0, 3.2]], LOOK.hay[seed % 2]!, 'matte', 10), limb([0, 2.6, 0], [0, 3.9, 0], 0.07, trunk)));
  if (kind === 'pond') {
    const reeds = Array.from({ length: 11 }, (_, i) => {
      const a = i * 0.571 + seed;
      const [x, z] = [Math.sin(a) * r * 0.9, Math.cos(a) * r * 0.9];
      return [limb([x, 0, z], [x + Math.sin(i) * 0.15, 2.7 + (i % 3) * 0.35, z], 0.045, leaf[2]), put(tube(0.1, 0.1, 0.5, trunk, 'matte', 6), x + Math.sin(i) * 0.15, 2.9 + (i % 3) * 0.35, z)];
    }).flat();
    return bake(group(put(tube(r * 1.02, r * 1.05, 0.12, LOOK.dirt, 'matte', 18), 0, 0.03, 0), put(tube(r * 0.9, r * 0.9, 0.14, LOOK.water, 'matte', 18), 0, 0.05, 0), ...reeds));
  }
  const w = r * 1.5;
  const side = wall[seed % wall.length]!;
  const top = roof[seed % roof.length]!;
  const gable = (wide: number, long: number, high: number, at: number, z: number) => {
    const shape = new THREE.Shape([new THREE.Vector2(-wide / 2, 0), new THREE.Vector2(wide / 2, 0), new THREE.Vector2(0, high)]);
    return put(part(new THREE.ExtrudeGeometry(shape, { depth: long, bevelEnabled: false }).translate(0, 0, -long / 2), top), 0, at, z);
  };
  if (kind === 'house') {
    return bake(group(
      put(box(w, 3.4, w * 1.1, side), 0, 1.7, 0), gable(w * 1.2, w * 1.25, 1.9, 3.35, 0), put(box(0.5, 1.3, 0.5, roof[2]), w * 0.28, 4.9, -w * 0.25), put(box(0.62, 0.16, 0.62, dark), w * 0.28, 5.58, -w * 0.25),
      put(box(0.7, 1.3, 0.1, wood[1]), 0, 0.65, w * 0.56), ...[-1, 1].map((s) => put(box(0.55, 0.6, 0.1, '#5f93b5'), s * w * 0.3, 1.5, w * 0.56)),
    ));
  }
  return bake(group(
    put(box(w * 0.95, 3.7, w * 1.1, white), 0, 1.85, -w * 0.2), gable(w * 1.1, w * 1.2, 1.7, 3.65, -w * 0.2), put(box(w * 0.56, 5.6, w * 0.56, white), 0, 2.8, w * 0.5),
    put(part(new THREE.ConeGeometry(w * 0.5, 3, 4).rotateY(Math.PI / 4), top), 0, 7, w * 0.5), limb([0, 8.3, w * 0.5], [0, 9.5, w * 0.5], 0.06, gold), limb([-0.3, 9.05, w * 0.5], [0.3, 9.05, w * 0.5], 0.06, gold),
    ...[-1, 1].map((s) => put(box(0.1, 0.8, 0.5, dark), s * w * 0.285, 4.6, w * 0.5)), put(box(0.5, 0.8, 0.1, dark), 0, 4.6, w * 0.785), put(tube(0.42, 0.42, 0.06, white, 'matte', 14), 0, 3.5, w * 0.79, Math.PI / 2),
  ));
}

/** Płotek dookoła poligonu: wystaje z mgły, więc widać, gdzie jest brzeg. */
export function fenceModel(w: number, h: number): THREE.Group {
  const root = group();
  const posts: [number, number][] = [];
  const [nx, nz] = [Math.round(w / 5), Math.round(h / 5)];
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) posts.push([(i / nx - 0.5) * (w + 1.2), s * (h / 2 + 0.6)]);
  for (let i = 1; i < nz; i++) for (const s of [-1, 1]) posts.push([s * (w / 2 + 0.6), (i / nz - 0.5) * (h + 1.2)]);
  for (const [x, z] of posts) root.add(put(box(0.36, 3.9, 0.36, white), x, 1.95, z), put(box(0.42, 0.6, 0.42, red), x, 3.7, z), put(box(0.42, 0.6, 0.42, red), x, 2.5, z));
  return bake(root, { shadows: false });
}

export const shellGeometry = (): THREE.BufferGeometry => only(group(put(ball(0.34, dark, 'matte', [1, 1, 1.5], 1), 0, 0, 0), put(tube(0.35, 0.35, 0.14, brass, 'matte', 10), 0, 0, -0.2, Math.PI / 2)));
export const sackGeometry = (): THREE.BufferGeometry => only(group(put(ball(0.5, '#b9a27c', 'matte', [1, 0.8, 0.8], 1), 0, 0, 0), put(ball(0.16, trunk), 0.48, 0.1, 0)));

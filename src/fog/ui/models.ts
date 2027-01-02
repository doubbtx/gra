import * as THREE from 'three';
import { sackWall } from '../../ui/field.ts';
import { bake, ball, box, group, lathe, limb, paintLast, part, put, sign, tube } from '../../ui/kit.ts';
import { dice, pine } from '../../ui/yard.ts';
import { LOOK } from '../data/look.ts';
import type { MarkKind } from '../data/rules.ts';
import { NIGHT } from './night.ts';

const { dark, red, white, gold, iron, brass, wood, army, leaf, trunk, wall, roof } = LOOK;
const only = (root: THREE.Object3D): THREE.BufferGeometry => (bake(root, { only: 'matte' }).children[0] as THREE.Mesh).geometry as THREE.BufferGeometry;

export type Gun = { root: THREE.Group; top: THREE.Group; barrel: THREE.Group; wheels: THREE.Group[]; crank: THREE.Group };
/** Korba celownicza po stronie generała: środek koła i promień, na którym trzyma się rączkę. */
export const CRANK = { x: 0.78, y: 1.12, z: -0.05, r: 0.2 } as const;

/** Działo na dwóch kołach. Lufa patrzy w +Z, a `top` to wszystko, co obraca się za celownikiem. */
export function gunModel(color: string): Gun {
  const body = bake(group(
    put(box(0.95, 0.3, 1.1, army[0]), 0, 0.68, 0), limb([-0.3, 0.62, -0.3], [-0.62, 0.14, -1.75], 0.1, army[1]), limb([0.3, 0.62, -0.3], [0.62, 0.14, -1.75], 0.1, army[1]),
    put(box(0.5, 0.1, 0.3, iron), -0.62, 0.1, -1.8), put(box(0.5, 0.1, 0.3, iron), 0.62, 0.1, -1.8), limb([-0.95, 0.62, 0], [0.95, 0.62, 0], 0.08, iron), put(tube(0.42, 0.46, 0.16, dark, 'matte', 14), 0, 0.88, 0),
  ), { vary: 0.03 });
  const shield = bake(group(
    // Tarcza z namalowanymi zębami i wycięciem na lufę.
    put(box(0.6, 0.9, 0.09, color), -0.5, 1.28, 0.55, -0.16), put(box(0.6, 0.9, 0.09, color), 0.5, 1.28, 0.55, -0.16), put(box(0.42, 0.34, 0.09, color), 0, 0.99, 0.6, -0.16), put(box(1.6, 0.1, 0.12, dark), 0, 1.73, 0.47, -0.16),
    ...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => put(part(new THREE.ConeGeometry(0.13, 0.24, 4).rotateX(Math.PI), white), x, 0.95, 0.7)),
    put(box(0.16, 0.5, 0.3, army[1]), -0.34, 1.05, 0), put(box(0.16, 0.5, 0.3, army[1]), 0.34, 1.05, 0), limb([0.34, CRANK.y, CRANK.z], [CRANK.x, CRANK.y, CRANK.z], 0.05, iron),
  ), { vary: 0.03 });
  const barrel = bake(group(
    put(tube(0.17, 0.25, 2.5, iron, 'matte', 12), 0, 0, 1.1, Math.PI / 2), put(tube(0.25, 0.25, 0.28, color, 'matte', 12), 0, 0, 2.28, Math.PI / 2), put(tube(0.28, 0.28, 0.34, dark, 'matte', 12), 0, 0, 0.3, Math.PI / 2),
    put(ball(0.29, dark), 0, 0, -0.18), put(ball(0.1, brass), 0, 0, -0.5), put(tube(0.15, 0.15, 0.04, '#0f0e12', 'matte', 12), 0, 0, 2.425, Math.PI / 2),
  ), { vary: 0.03 });
  barrel.position.set(0, 1.18, 0);
  const crank = bake(group(
    put(tube(CRANK.r + 0.06, CRANK.r + 0.06, 0.05, dark, 'matte', 14), 0, 0, 0, 0, 0, Math.PI / 2), put(tube(CRANK.r, CRANK.r, 0.06, iron, 'matte', 14), 0, 0, 0, 0, 0, Math.PI / 2), put(tube(0.035, 0.035, 0.2, wood[2], 'matte', 8), 0.1, CRANK.r, 0, 0, 0, Math.PI / 2),
  ), { vary: 0.03 });
  crank.position.set(CRANK.x, CRANK.y, CRANK.z);
  const wheels = [-1, 1].map((s) => {
    const wheel = bake(group(
      put(tube(0.62, 0.62, 0.15, dark, 'matte', 16), 0, 0, 0, 0, 0, Math.PI / 2), put(tube(0.5, 0.5, 0.17, wood[0], 'matte', 16), 0, 0, 0, 0, 0, Math.PI / 2), put(tube(0.15, 0.15, 0.3, iron, 'matte', 10), 0, 0, 0, 0, 0, Math.PI / 2),
      ...[0, 1, 2, 3].map((i) => put(box(0.2, 0.96, 0.1, wood[1]), 0, 0, 0, (i * Math.PI) / 4)),
    ), { vary: 0.03 });
    wheel.position.set(s * 0.92, 0.62, 0);
    return wheel;
  });
  const top = group(shield, barrel, crank);
  return { root: group(body, top, ...wheels), top, barrel, wheels, crank };
}

/** Skrzynia z łuskami, a na niej rozłożona mapa i latarnia. Latarnia wisi osobno, bo buja się od huku. */
export function kitModel(): { root: THREE.Group; lamp: THREE.Group } {
  const crate = bake(group(
    put(box(1.3, 0.75, 0.85, wood[0]), 0, 0.4, 0), put(box(1.38, 0.12, 0.93, wood[1]), 0, 0.2, 0), put(box(1.38, 0.12, 0.93, wood[1]), 0, 0.7, 0), put(box(1, 0.02, 0.66, LOOK.paper), -0.05, 0.785, 0, 0, 0.14), put(box(0.3, 0.03, 0.03, red), 0.1, 0.8, 0.06, 0, 0.6),
    ...[0, 1, 2].map((i) => put(tube(0.1, 0.11, 0.62, brass, 'matte', 10), -1 - (i % 2) * 0.24, 0.31, 0.2 - i * 0.24)), put(tube(0.11, 0.11, 0.66, brass, 'matte', 10), -0.95, 0.11, 0.75, 0, 0.7, Math.PI / 2),
    limb([0.78, 0, -0.2], [0.78, 2.1, -0.2], 0.05, trunk), limb([0.78, 2.05, -0.2], [0.42, 2.05, -0.2], 0.04, trunk),
  ), { vary: 0.04 });
  const lamp = group(bake(group(put(tube(0.13, 0.15, 0.06, dark), 0, -0.5, 0), put(tube(0.05, 0.14, 0.1, dark), 0, -0.2, 0), limb([0, 0, 0], [0, -0.16, 0], 0.015, dark)), { vary: 0 }), put(tube(0.1, 0.1, 0.24, '#ffd58a', 'glow', 10), 0, -0.35, 0));
  lamp.position.set(0.42, 2.03, -0.2);
  return { root: group(crate, lamp), lamp };
}

/** Stanowisko: podkowa z worków otwarta do tyłu i wydeptana ziemia. */
export const nestGeometry = (): THREE.BufferGeometry => only(group(sackWall(3.1, -1.9, 1.9, 2, 11), put(tube(2.9, 3, 0.05, LOOK.dirt[0], 'matte', 18), 0, 0.02, 0)));
export const pineGeometry = (): THREE.BufferGeometry => only(pine(dice(4), 7));
export const shellGeometry = (): THREE.BufferGeometry => only(group(put(ball(0.24, dark, 'matte', [1, 1, 1.6], 1), 0, 0, 0), put(tube(0.25, 0.25, 0.12, brass, 'matte', 10), 0, 0, -0.16, Math.PI / 2)));

/** Ziemia w łaty, od razu z lasem dookoła. Środek układu to środek mapy. */
export function groundModel(w: number, h: number): THREE.Mesh {
  const shape = new THREE.PlaneGeometry(w + 320, h + 320, Math.round((w + 320) / 3.4), Math.round((h + 320) / 3.4)).rotateX(-Math.PI / 2).toNonIndexed();
  const at = shape.getAttribute('position');
  const colors = new Float32Array(at.count * 3);
  const random = dice(3);
  const tint = NIGHT.grass.map((c) => new THREE.Color(c));
  const c = new THREE.Color();
  for (let i = 0; i < at.count; i += 3) {
    const wave = Math.sin(at.getX(i) * 0.11) + Math.cos(at.getZ(i) * 0.13) + random() * 1.4;
    c.copy(tint[Math.abs(Math.floor(wave * 1.4 + 6)) % tint.length]!);
    for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  const mesh = new THREE.Mesh(shape, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  return paintLast(mesh);
}

const gable = (wide: number, long: number, high: number, at: number, z: number, color: string) => {
  const shape = new THREE.Shape([new THREE.Vector2(-wide / 2, 0), new THREE.Vector2(wide / 2, 0), new THREE.Vector2(0, high)]);
  return put(part(new THREE.ExtrudeGeometry(shape, { depth: long, bevelEnabled: false }).translate(0, 0, -long / 2), color), 0, at, z);
};
/** Okno, w którym ktoś jeszcze nie śpi. */
const pane = (x: number, y: number, z: number, turn = 0) => put(box(0.6, 0.7, 0.1, '#ffcf7a', 'glow'), x, y, z, 0, turn);

/** To, co jest na mapie i po czym poznaje się okolicę. */
export function markModel(kind: MarkKind, seed: number): THREE.Group {
  const pick = (i: number) => leaf[(seed + i) % leaf.length]!;
  if (kind === 'trees') {
    return bake(group(...[[0, 0, 1.3], [2.1, 1.1, 1], [-1.9, 1.4, 1.1], [0.4, -2.2, 1], [-2, -1.3, 0.9]].flatMap(([x, z, s], i) => [
      put(tube(0.16, 0.24, 2.6 * s!, trunk, 'matte', 6), x!, 1.3 * s!, z!), put(ball(1.35 * s!, pick(i), 'matte', [1, 1.05, 1], 1), x!, 3.6 * s!, z!), put(ball(0.95 * s!, pick(i + 1), 'matte', [1, 0.9, 1], 1), x! + 0.7 * s!, 2.9 * s!, z! + 0.3),
    ])));
  }
  if (kind === 'pond') {
    return bake(group(put(tube(4, 4.2, 0.1, LOOK.dirt[0], 'matte', 18), 0, 0.03, 0), put(tube(3.6, 3.6, 0.12, LOOK.water, 'matte', 18), 0, 0.05, 0), ...Array.from({ length: 12 }, (_, i) => {
      const a = i * 0.53 + seed;
      return limb([Math.sin(a) * 3.7, 0, Math.cos(a) * 3.7], [Math.sin(a) * 3.8, 1.5 + (i % 3) * 0.3, Math.cos(a) * 3.8], 0.05, leaf[2]);
    })));
  }
  if (kind === 'house') {
    return bake(group(
      put(box(5, 3.2, 6, wall[0]), 0, 1.6, 0), gable(6, 6.8, 2.4, 3.15, 0, roof[0]), put(box(0.6, 1.5, 0.6, roof[2]), 1.5, 5, -1.4), put(box(0.9, 1.9, 0.1, wood[1]), 0, 0.95, 3.02),
      pane(-1.5, 1.8, 3.02), pane(1.5, 1.8, 3.02), pane(2.52, 1.8, 1, Math.PI / 2), pane(-2.52, 1.8, -1, Math.PI / 2),
    ));
  }
  if (kind === 'mill') {
    const sails = [0, 1, 2, 3].map((i) => group(put(box(0.16, 4.6, 0.1, wood[1]), 0, 2.3, 0), put(box(0.9, 3.4, 0.06, white), 0.5, 2.7, 0)).rotateZ((i * Math.PI) / 2 + 0.4));
    const wheel = bake(group(...sails, put(ball(0.35, dark), 0, 0, 0.1)));
    wheel.position.set(0, 6.3, 2.5);
    wheel.name = 'sails';
    return group(bake(group(lathe([[2.5, 0], [2.2, 2.6], [1.7, 6.2], [1.75, 6.4], [0, 8.4]], wall[1], 'matte', 10), put(part(new THREE.ConeGeometry(2.1, 2.4, 10), roof[1]), 0, 7.5, 0), put(box(0.9, 1.8, 0.2, wood[1]), 0, 0.9, 2.4, -0.1), pane(0, 3.9, 2.06), limb([0, 6.3, 0], [0, 6.3, 2.5], 0.14, dark))), wheel);
  }
  return bake(group(
    put(box(4.6, 4.4, 6.4, white), 0, 2.2, -1.4), gable(5.4, 7, 2.4, 4.35, -1.4, roof[0]), put(box(2.7, 7.4, 2.7, white), 0, 3.7, 2.6), put(part(new THREE.ConeGeometry(2.4, 4.2, 4).rotateY(Math.PI / 4), roof[0]), 0, 9.5, 2.6),
    limb([0, 11.3, 2.6], [0, 12.8, 2.6], 0.08, gold), limb([-0.45, 12.3, 2.6], [0.45, 12.3, 2.6], 0.08, gold), put(box(0.9, 1.9, 0.1, wood[1]), 0, 0.95, 3.98), pane(0, 5.6, 3.96), pane(1.37, 5.6, 2.6, Math.PI / 2), pane(-1.37, 5.6, 2.6, Math.PI / 2), pane(2.32, 2.3, -1, Math.PI / 2), pane(-2.32, 2.3, -1, Math.PI / 2),
  ));
}

/** Tabliczka z literą klawisza przy sąsiednim stanowisku. */
export const keySign = (letter: string): THREE.Group => group(limb([0, 0, 0], [0, 1.7, 0], 0.07, trunk), put(sign(1.15, 1.15, gold, LOOK.ink, [[letter, 0.8]]), 0, 2.2, 0.05));

import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, paintLast, path, put, sign, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';

/** Bunkier: betonowa ściana z rurami, skrzynki i plakaty. Ściana stoi za generałami. */
export function bunkerModel(): THREE.Group {
  const root = new THREE.Group();
  const walls = group(put(box(26, 9, 0.2, LOOK.wall), 0, 2.4, 0), put(box(26, 2.7, 0.26, LOOK.dado), 0, 0, 0), put(box(26, 0.1, 0.32, LOOK.trim), 0, 1.38, 0));
  for (let i = -6; i <= 6; i++) walls.add(put(box(0.07, 9, 0.24, LOOK.wallDark), i * 2, 2.4, 0));
  root.add(paintLast(bake(walls, { vary: 0.02 })));
  const things = group();
  for (const [y, r, color] of [[3.05, 0.11, LOOK.steelDark], [2.78, 0.07, LOOK.brass]] as const) {
    things.add(put(tube(r, r, 26, color, 'shiny', 12), 0, y, 0.3, 0, 0, Math.PI / 2));
    for (let i = -4; i <= 4; i++) things.add(put(tube(r * 1.45, r * 1.45, 0.14, LOOK.gun, 'shiny', 12), i * 2.7 + r * 4, y, 0.3, 0, 0, Math.PI / 2));
  }
  things.add(path([[-3.3, 3.05, 0.3], [-3.3, 2.4, 0.34], [-3.3, 0.6, 0.34]], 0.09, LOOK.steelDark, 'shiny'), put(tube(0.2, 0.2, 0.05, LOOK.red, 'shiny', 18), -3.3, 1.75, 0.5, Math.PI / 2));
  // Pancerne drzwi z kołem.
  things.add(put(box(1.9, 3.3, 0.24, LOOK.steelDark), 6.4, 0.9, 0.16), put(box(1.6, 3, 0.14, LOOK.steel, 'shiny'), 6.4, 0.9, 0.28), put(new THREE.Group().add(put(tube(0.36, 0.36, 0.06, LOOK.gun, 'shiny', 24), 0, 0, 0, Math.PI / 2)), 6.4, 1.1, 0.4));
  root.add(bake(things, { vary: 0.04 }));
  root.add(
    put(sign(1.7, 1.1, LOOK.gold, LOOK.ink, [['SAPER MYLI SIĘ', 0.19], ['dwa razy', 0.24], ['drugi raz przy wyborze żony', 0.1]]), -1.1, 2.05, 0.16),
    put(sign(1.2, 1.2, LOOK.cream, LOOK.redDark, [['DNI BEZ', 0.15], ['WYBUCHU', 0.15], ['0', 0.42]]), 2.3, 2.1, 0.16),
  );
  return root;
}

/** Długa ława, przy której siedzą rywale. */
export function benchModel(): THREE.Group {
  const root = group(put(box(26, 0.12, 0.95, LOOK.bench), 0, 0, 0), put(box(26, 5, 0.12, LOOK.benchDark), 0, -2.55, 0.34), put(box(26, 0.12, 0.2, LOOK.bench), 0, -1.7, 0.36));
  for (let i = -8; i <= 8; i++) root.add(put(box(0.05, 5, 0.14, LOOK.bench), i * 1.5, -2.55, 0.35));
  return bake(root, { vary: 0.04 });
}

/** Mała bomba rywala. Lampki na dachu mówią, ile klapek już ma. */
export function smallBomb(): { root: THREE.Group; lamps: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] } {
  const root = group(bake(group(put(box(0.56, 0.36, 0.42, LOOK.case), 0, 0.18, 0), put(box(0.6, 0.05, 0.46, LOOK.caseDark), 0, 0.36, 0), put(box(0.6, 0.05, 0.46, LOOK.caseDark), 0, 0.02, 0), put(box(0.34, 0.2, 0.02, LOOK.back), 0, 0.19, 0.215), put(box(0.24, 0.15, 0.14, LOOK.red), 0, 0.46, -0.06), put(ball(0.06, LOOK.brass, 'shiny'), -0.07, 0.57, -0.06), put(ball(0.06, LOOK.brass, 'shiny'), 0.07, 0.57, -0.06)), { vary: 0 }));
  const lamps = [0, 1, 2, 3].map((i) => {
    const lamp = put(new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(new THREE.SphereGeometry(0.036, 10, 8), new THREE.MeshBasicMaterial({ color: LOOK.off })), -0.195 + i * 0.13, 0.41, 0.17);
    root.add(lamp);
    return lamp;
  });
  return { root, lamps };
}

/** Własne biurko z matą, kubkiem i narzędziami. Zero to środek blatu. */
export function deskModel(): THREE.Group {
  const root = group(put(box(13, 0.2, 5.2, LOOK.desk), 0, -0.1, 0.4), put(box(13, 1.4, 0.16, LOOK.deskDark), 0, -0.9, 2.9));
  for (let i = -4; i <= 4; i++) root.add(put(box(0.03, 0.012, 5.2, LOOK.deskDark), i * 1.4 + 0.5, 0.004, 0.4));
  root.add(put(box(4.4, 0.03, 3, LOOK.mat), 0, 0.015, 0.4), put(box(4.5, 0.02, 3.1, LOOK.ink), 0, 0.008, 0.4));
  // Kubek z herbatą, taśma i to, co zostało z poprzedniej bomby.
  root.add(
    put(lathe([[0, 0], [0.17, 0], [0.19, 0.36], [0.16, 0.36], [0.15, 0.28], [0, 0.28]], LOOK.white, 'shiny', 18), -2.75, 0, -0.55),
    put(tube(0.15, 0.15, 0.01, '#8a4b20', 'shiny', 16), -2.75, 0.29, -0.55),
    path([[-2.94, 0.3, -0.5], [-3.08, 0.24, -0.45], [-3.04, 0.1, -0.45], [-2.92, 0.07, -0.5]], 0.03, LOOK.white, 'shiny'),
    put(tube(0.16, 0.16, 0.1, LOOK.gold, 'matte', 20), 2.75, 0.05, -0.7),
    put(tube(0.09, 0.09, 0.11, LOOK.ink, 'matte', 16), 2.75, 0.052, -0.7),
    limb([1.95, 0.04, -1.1], [2.4, 0.04, -1.35], 0.03, '#2f6fd0', 'shiny'),
    limb([-2.05, 0.04, -1.2], [-2.45, 0.04, -1], 0.03, LOOK.red, 'shiny'),
  );
  return bake(root, { vary: 0.03 });
}

/** Obrotnica pod bombą. */
export const turntableModel = (): THREE.Group => bake(group(put(tube(1.28, 1.34, 0.09, LOOK.steelDark, 'matte', 40), 0, 0.045, 0), put(tube(1.16, 1.16, 0.02, LOOK.gun, 'matte', 40), 0, 0.1, 0)), { vary: 0 });

export const smokeModel = (): THREE.Group =>
  bake(group(...Array.from({ length: 11 }, (_, i) => put(ball(0.2 + ((i * 37) % 10) * 0.022, LOOK.smoke[i % 3]!, 'matte', [1, 1, 1], 1), Math.sin(i * 2.4) * 0.09 * i ** 0.75, ((i * 53) % 10) * 0.055, Math.cos(i * 2.4) * 0.07 * i ** 0.75))), { shadows: false });
/** Iskry po pomyłce. */
export const sparksModel = (): THREE.Group =>
  bake(group(...Array.from({ length: 6 }, (_, i) => {
    const a = i * 1.047 + 0.3;
    const at = (r: number, off: number) => [Math.cos(a + off) * r, Math.sin(a + off) * r * 0.62, (i % 2) * 0.05] as const;
    return path([at(0.2, 0), at(0.36, 0.3), at(0.44, -0.12), at(0.66, 0.12)], 0.018, i % 2 ? '#ffe36b' : '#ffffff', 'glow', 6);
  })), { shadows: false });
export const flashModel = (): THREE.Group =>
  bake(group(ball(0.4, '#fff3c0', 'glow'), ...Array.from({ length: 11 }, (_, i) => put(tube(0, 0.13, 1, i % 2 ? '#ffb23e' : '#ffe38a', 'glow', 5), Math.cos(i * 0.571) * 0.5, Math.sin(i * 0.571) * 0.5, 0, 0, 0, i * 0.571 - Math.PI / 2))), { shadows: false });

import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { bake, ball, box, group, limb, paintLast, put, tube } from '../../ui/kit.ts';
import { sackWall } from '../../ui/field.ts';
import { hatMesh } from '../../ui/model.ts';
import { dice } from '../../ui/yard.ts';
import { LOOK } from '../data/look.ts';

/** Dziura w okopie, obłożona workami. Z przodu worki są niżej, żeby widzieć twarz. */
export function holeModel(seed: number): THREE.Group {
  const random = dice(seed * 13 + 3);
  const pit = paintLast(new THREE.Mesh(new THREE.CircleGeometry(1.06, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: LOOK.hole })), 2);
  pit.position.y = 0.025;
  const rim = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.95, 22).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: LOOK.mud }));
  rim.position.y = 0.02;
  rim.receiveShadow = true;
  const still = group(sackWall(1.22, 0, Math.PI * 2, 1, seed), sackWall(1.28, 2.1, Math.PI * 2 - 2.1, 2, seed + 4));
  for (let i = 0; i < 5; i++) {
    const a = random() * Math.PI * 2;
    still.add(put(ball(0.12 + random() * 0.1, LOOK.dirt[i % 3]!, 'matte', [1.2, 0.6, 1], 1), Math.sin(a) * (1.7 + random() * 0.3), 0.04, Math.cos(a) * (1.7 + random() * 0.3)));
  }
  return group(rim, pit, bake(still, { vary: 0.07 }));
}

/** Zasieki i deski między rzędami. */
export function wireModel(wide: number, seed: number): THREE.Group {
  const random = dice(seed + 77);
  const g = group();
  const posts = Math.round(wide / 2.6);
  for (let i = 0; i <= posts; i++) {
    const x = -wide / 2 + (i / posts) * wide;
    g.add(limb([x - 0.3, 0, 0.25], [x + 0.26, 1.05, -0.2], 0.055, LOOK.plankDark), limb([x + 0.3, 0, 0.25], [x - 0.26, 1.05, -0.2], 0.055, LOOK.plank));
    if (i === posts) continue;
    const next = x + wide / posts;
    for (const y of [0.42, 0.82]) {
      const sag = y - 0.12 - random() * 0.1;
      const half = (x + next) / 2;
      g.add(limb([x, y, 0], [half, sag, 0], 0.016, LOOK.wire), limb([half, sag, 0], [next, y, 0], 0.016, LOOK.wire));
      for (const k of [0.25, 0.5, 0.75]) g.add(put(box(0.14, 0.015, 0.015, LOOK.wire), x + (next - x) * k, y - 0.07, 0, 0, 0, 0.8), put(box(0.14, 0.015, 0.015, LOOK.wire), x + (next - x) * k, y - 0.07, 0, 0, 0, -0.8));
    }
  }
  return bake(g, { vary: 0.05 });
}

/** Łopata: trzonek ma długość 1 wzdłuż +z i się rozciąga, a płat siedzi na końcu osobno. */
export function shovelModel(): { root: THREE.Group; pole: THREE.Group; blade: THREE.Group } {
  const pole = bake(group(put(tube(0.055, 0.065, 1, LOOK.wood, 'matte', 8), 0, 0, 0.5, Math.PI / 2)), { vary: 0 });
  const face = new THREE.Shape();
  face.moveTo(-0.34, -0.1);
  face.lineTo(0.34, -0.1);
  face.quadraticCurveTo(0.44, 0.45, 0, 0.92);
  face.quadraticCurveTo(-0.44, 0.45, -0.34, -0.1);
  const plate = new THREE.ExtrudeGeometry(face, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 1 });
  const sheet = new THREE.Mesh(plate.rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: LOOK.steel, metalness: 0.25, roughness: 0.45 }));
  sheet.castShadow = true;
  const blade = group(sheet, put(tube(0.075, 0.1, 0.34, LOOK.steelDark, 'shiny', 9), 0, 0.02, -0.14, Math.PI / 2));
  blade.scale.setScalar(1.35);
  return { root: group(pole, blade), pole, blade };
}

/** Czapka na kiju z workiem zamiast twarzy. */
export function decoyModel(general: number): THREE.Group {
  const hat = hatMesh(GENERALS[general]!);
  hat.position.y = 1.92;
  return group(bake(group(
    limb([0, -1.6, 0], [0, 1.5, 0], 0.06, LOOK.wood), limb([-0.62, 1.05, 0], [0.62, 1.05, 0], 0.05, LOOK.wood),
    put(ball(0.38, LOOK.cloth, 'matte', [1, 1.08, 0.95]), 0, 1.66, 0), put(tube(0.2, 0.24, 0.1, LOOK.rope, 'matte', 10), 0, 1.3, 0),
    ...[-0.14, 0.14].map((x) => put(ball(0.05, LOOK.ink), x, 1.74, 0.34)), limb([-0.16, 1.55, 0.34], [0.16, 1.55, 0.34], 0.022, LOOK.ink),
  ), { vary: 0.03 }), hat);
}

/** Garnek ze sklepu, dnem do góry. */
export const potModel = (): THREE.Group => bake(group(put(tube(0.5, 0.54, 0.5, LOOK.pan, 'shiny', 16), 0, 0.2, 0), put(tube(0.57, 0.57, 0.06, LOOK.steelDark, 'shiny', 16), 0, -0.04, 0), put(box(0.7, 0.07, 0.12, LOOK.pan), 0.85, 0, 0)), { vary: 0.02 });

/** Trzy gwiazdki, które krążą nad ogłuszonym. */
export function starsModel(): THREE.Group {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = i % 2 ? 0.09 : 0.22;
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r);
  }
  const star = new THREE.ShapeGeometry(shape);
  const paint = new THREE.MeshBasicMaterial({ color: LOOK.gold, side: THREE.DoubleSide });
  return group(...[0, 1, 2].map((i) => put(new THREE.Mesh(star, paint), Math.sin(i * 2.094) * 0.75, 0, Math.cos(i * 2.094) * 0.75)));
}

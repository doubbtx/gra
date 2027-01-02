import * as THREE from 'three';
import { posePrivate, privateModel } from '../../nail/ui/models.ts';
import { sackWall } from '../../ui/field.ts';
import { bake, ball, box, group, lathe, limb, part, path, put, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';

/** Kij: uchwyt w początku układu, gruby koniec w górze. Ze sklepu jest dłuższy i okuty. */
export function batModel(fat: boolean): THREE.Group {
  const bat = bake(group(
    lathe([[0, -0.2], [0.075, -0.19], [0.07, -0.14], [0.045, -0.1], [0.05, 0.25], [0.09, 0.62], [0.115, 0.95], [0.105, 1.14], [0, 1.2]], LOOK.wood, 'matte', 10),
    put(tube(0.056, 0.053, 0.26, LOOK.tape, 'matte', 10), 0, 0.05, 0), put(tube(0.117, 0.11, 0.07, fat ? LOOK.lever : LOOK.red, fat ? 'shiny' : 'matte', 10), 0, 0.84, 0),
    ...(fat ? [put(tube(0.112, 0.12, 0.08, LOOK.lever, 'shiny', 10), 0, 1.06, 0)] : []),
  ), { vary: 0.03 });
  if (fat) bat.scale.y = 1.35;
  return bat;
}

/** Granat: karbowane jajo z łyżką, zawleczką i palącym się lontem. */
export function grenadeModel(): THREE.Group {
  const r = 0.3;
  const rows = [-0.19, -0.065, 0.065, 0.19];
  return bake(group(
    ball(r * 0.94, LOOK.ironDark, 'matte', [1, 1.2, 1], 2),
    ...rows.flatMap((y, row) => Array.from({ length: 7 }, (_, i) => {
      const a = ((i + (row % 2) * 0.5) / 7) * Math.PI * 2;
      const wide = r * (row === 0 || row === 3 ? 0.77 : 0.97);
      return put(box(0.17, 0.105, 0.09, LOOK.iron), Math.sin(a) * wide, y * 1.12, Math.cos(a) * wide, 0, a, 0);
    })),
    put(tube(0.1, 0.13, 0.12, LOOK.lever, 'matte', 9), 0, r * 1.22, 0), limb([0.08, r * 1.36, 0], [0.33, r * 0.55, 0], 0.035, LOOK.lever),
    put(part(new THREE.TorusGeometry(0.085, 0.02, 5, 12), LOOK.gold), -0.18, r * 1.3, 0), path([[0, r * 1.3, 0], [0.02, r * 1.62, 0.05], [-0.07, r * 1.85, 0.02]], 0.022, '#e9dfc8'),
  ), { vary: 0.03 });
}

/** Dołek na środku: worki, skrzynka granatów i szeregowy, który je podaje. */
export function pitModel() {
  const wall = bake(group(sackWall(0.98, 0, Math.PI * 2, 1, 9), put(tube(0.85, 0.85, 0.04, '#5b442c', 'matte', 18), 0, 0.03, 0), put(box(0.5, 0.22, 0.34, '#7a5a34'), 0.36, 0.14, 0.34, 0, 0.5, 0)), { vary: 0.07 });
  const helper = privateModel();
  helper.root.position.set(-0.05, 0.42, 0);
  helper.root.scale.setScalar(1.15);
  const hand = bake(group(limb([0, 0, 0], [0, 0.62, 0], 0.09, LOOK.helmet), put(ball(0.12, '#ffffff'), 0, 0.7, 0)));
  hand.position.set(0.36, 0.1, 0.05);
  return { root: group(wall, helper.root, hand), helper, hand };
}
export { posePrivate };

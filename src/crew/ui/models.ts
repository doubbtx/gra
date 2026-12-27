import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { recruitParts } from '../../parade/ui/models.ts';
import { dented, driverMesh, shellModel, vehicleModel, type VehicleModel } from '../../rally/ui/vehicles.ts';
import type { Models } from '../../ui/figure.ts';
import { bake, ball, box, group, limb, put, tube } from '../../ui/kit.ts';
import { LOOK, PAINTS } from '../data/look.ts';

const one = (root: THREE.Object3D): THREE.Mesh => bake(root, { only: 'matte' }).children[0] as THREE.Mesh;
/** Czołg z Rajdu, trochę większy, bo mieszczą się w nim dwie osoby. */
export const TANK_SCALE = 1.12;
/** Gdzie siedzi kierowca, w miarach czołgu, i o ile się schyla, gdy lufa przechodzi mu nad głową. */
export const HATCH = { x: 0.42, y: -0.14, z: 0.98, scale: 0.74, duck: 0.92 } as const;

const plain = new Map<number, VehicleModel>();
const burnt = new Map<number, THREE.BufferGeometry[]>();

export const tankModel = (index: number): VehicleModel => {
  let model = plain.get(index);
  if (!model) plain.set(index, (model = vehicleModel('tank', PAINTS[index]!.paint, PAINTS[index]!.trim)));
  return model;
};

/** Kadłub i wieża po kolejnych trafieniach: od całych do wraka. */
export function hulls(index: number): THREE.BufferGeometry[] {
  let list = burnt.get(index);
  if (!list) {
    const { body, turret } = tankModel(index);
    list = [0, 1, 2, 3].flatMap((stage) => [body, turret.mesh].map((mesh) => (stage ? dented(mesh.geometry as THREE.BufferGeometry, stage) : (mesh.geometry as THREE.BufferGeometry))));
    burnt.set(index, list);
  }
  return list;
}

let recruit: THREE.Mesh | null = null;
/** Rekrut od pasa w górę, w hełmie o dwa numery za dużym. */
function recruitMesh(): THREE.Mesh {
  if (!recruit) {
    const { torso, head, helmet, arm } = recruitParts();
    const at = (mesh: THREE.Mesh, x: number, y: number, z: number, turn = 0) => (mesh.geometry as THREE.BufferGeometry).clone().applyMatrix4(new THREE.Matrix4().makeRotationZ(turn).setPosition(x, y, z));
    recruit = new THREE.Mesh(mergeGeometries([at(torso, 0, 0.62, 0), at(head, 0, 1.4, 0), at(helmet, 0, 1.97, 0), at(arm, 0.38, 1.24, 0, 0.35), at(arm, -0.38, 1.24, 0, -0.35)])!, torso.material as THREE.Material);
    recruit.castShadow = recruit.receiveShadow = true;
  }
  return recruit.clone();
}

/** Ktoś z załogi od pasa w górę. Numer -1 to rekrut. */
export const crewMesh = (art: Models, general: number): THREE.Mesh => (general < 0 ? recruitMesh() : driverMesh(art, general));

/** Właz kierowcy, żeby było widać, skąd wystaje. */
export const hatchMesh = (index: number): THREE.Mesh => one(group(
  put(tube(0.42, 0.46, 0.14, PAINTS[index]!.trim, 'matte', 12), 0, 1.16, 0), put(tube(0.34, 0.34, 0.03, LOOK.dark, 'matte', 12), 0, 1.24, 0),
  put(tube(0.4, 0.4, 0.07, PAINTS[index]!.paint, 'matte', 12), 0.44, 1.42, -0.05, 0, 0, -1.25),
));

export { shellModel };

/** Skrzynie: zielona z pociskami i czerwona z narzędziami. */
export const crateMesh = (kind: 'ammo' | 'repair'): THREE.Mesh => {
  const g = group();
  if (kind === 'ammo') {
    g.add(put(box(1.5, 0.75, 1.05, '#5d7a3c'), 0, 0.42, 0), ...[-0.5, 0.5].map((x) => put(box(0.12, 0.82, 1.12, '#46602c'), x, 0.42, 0)), put(box(0.5, 0.3, 0.04, LOOK.white), 0, 0.45, 0.54));
    for (let i = 0; i < 4; i++) g.add(put(tube(0.13, 0.13, 0.62, LOOK.gold, 'matte', 9), -0.48 + i * 0.32, 1, 0), put(tube(0.015, 0.13, 0.26, '#c9552f', 'matte', 9), -0.48 + i * 0.32, 1.44, 0));
  } else {
    g.add(put(box(1.45, 0.68, 0.85, LOOK.red), 0, 0.42, 0), put(box(1.5, 0.12, 0.9, '#8a1f28'), 0, 0.78, 0), limb([-0.36, 0.84, 0], [-0.36, 1.12, 0], 0.05, LOOK.dark), limb([0.36, 0.84, 0], [0.36, 1.12, 0], 0.05, LOOK.dark), limb([-0.36, 1.12, 0], [0.36, 1.12, 0], 0.06, LOOK.dark));
    // Klucz oparty o skrzynkę, z daleka widać, że to naprawa.
    g.add(put(group(put(box(0.2, 1.25, 0.12, LOOK.steel), 0, 0, 0), put(box(0.52, 0.2, 0.13, LOOK.steel), 0, 0.68, 0), ...[-1, 1].map((s) => put(box(0.16, 0.36, 0.13, LOOK.steel), s * 0.18, 0.86, 0)), put(ball(0.18, LOOK.steel, 'matte', [1, 1, 0.5], 1), 0, -0.64, 0)), 0, 0.9, 0.56, -0.25, 0, 0.65));
  }
  return one(g);
};

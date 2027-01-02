import * as THREE from 'three';
import { HIP, ANKLE, THIGH } from './moves.ts';
import { FACE, type EyeParts, type FaceParts } from './face.ts';
import { put, skinFor } from './kit.ts';
import type { GeneralModel } from './model.ts';

// Te same numery wpisujemy przy sklejaniu geometrii i przy zakładaniu jej na szkielet.
// Trzy kolejne części kończyny sąsiadują w tablicy kości.
export const JOINT = { body: 0, head: 1, rightLeg: 2, leftLeg: 5, rightArm: 8, leftArm: 11, eyes: 14, mouth: 26, lips: 27, teeth: 28, decorations: 29 } as const;
/** Części oka, 0 to prawe generała. */
export const eyeJoints = (i: number) => {
  const at = JOINT.eyes + i * 6;
  return { white: at, pupil: at + 1, lid: at + 2, brow: at + 3, stache: at + 4, arc: at + 5 } as const;
};
export const NECK = 1.45;
export const SHOULDER = 1.23;
export const armPoints = (s: number, fat: number) => ({
  elbow: [s * 0.77 * fat, 0.97, 0.04] as const,
  hand: [s * 0.62 * fat, 0.74, 0.34] as const,
});

function pivot(parent: THREE.Object3D, x: number, y: number, z: number) {
  const bone = put(new THREE.Bone(), x, y, z);
  parent.add(bone);
  return bone;
}

/** Tylko Figure dostaje ruchome stawy. Portrety składane z samych brył nadal mogą kopiować zwykłe siatki. */
export function rig(model: GeneralModel) {
  const fat = model.general.girth;
  const { root, upper, free } = model;
  const body = pivot(upper, 0, 0, 0);
  const head = pivot(upper, 0, NECK, 0);
  const bones = [body, head];
  // Punkty obrotu są tam, gdzie części leżą w `faceParts`. Łuki oczu i usta z zębami spoczywają w środku głowy.
  const skull = put(new THREE.Object3D(), 0, FACE.y - NECK, FACE.z);
  head.add(skull);
  const eyes = [-1, 1].map((s, i): EyeParts => {
    const ids = eyeJoints(i);
    const at = { white: [0.118, 0.07, 0.238], pupil: [0.1, 0.062, 0.302], lid: [0.118, 0.128, 0.262], brow: [0.125, 0.168, 0.29], stache: [0, -0.135, 0.325], arc: [0, 0, 0] } as const;
    const eye = Object.fromEntries((Object.keys(at) as (keyof typeof at)[]).map((key) => [key, (bones[ids[key]] = pivot(skull, s * at[key][0], at[key][1], at[key][2]))]));
    return { s, ...eye } as EyeParts;
  });
  const lips = (bones[JOINT.lips] = pivot(skull, 0, 0, 0));
  const face: FaceParts = { eyes, lips, teeth: (bones[JOINT.teeth] = pivot(lips, 0, 0, 0)), mouth: (bones[JOINT.mouth] = pivot(skull, 0, -0.235, 0.275)) };
  const legs = model.legs.map((leg, i) => {
    const thigh = pivot(leg, 0, 0, 0);
    const knee = pivot(thigh, 0, -THIGH, 0);
    const ankle = pivot(knee, 0, THIGH + ANKLE - HIP, 0);
    const id = i ? JOINT.leftLeg : JOINT.rightLeg;
    bones[id] = thigh;
    bones[id + 1] = knee;
    bones[id + 2] = ankle;
    return { leg, knee, ankle };
  });
  const arms = [-1, 1].map((s, i) => {
    const { elbow: e, hand: h } = armPoints(s, fat);
    const x = s * 0.41 * fat;
    // Prawa ręka wciąż należy do grupy „arm” obracanej przez minigry.
    const shoulder = pivot(i ? upper : free, x, i ? SHOULDER : 0, 0);
    const elbow = pivot(shoulder, e[0] - x, e[1] - SHOULDER, e[2]);
    const wrist = pivot(elbow, h[0] - e[0], h[1] - e[1], h[2] - e[2]);
    const id = i ? JOINT.leftArm : JOINT.rightArm;
    bones[id] = shoulder;
    bones[id + 1] = elbow;
    bones[id + 2] = wrist;
    return { shoulder, elbow, wrist, s };
  });

  const decorations = model.mounts.map(({ kind, x, y, z, angle }, i) => {
    const bone = bones[JOINT.decorations + i] = pivot(upper, x, y, z);
    // Lokalna oś Z orderu biegnie na zewnątrz munduru.
    if (kind === 'medal') bone.rotation.set(0, angle, 0, 'YXZ');
    return { kind, bone, side: Math.sign(angle) };
  });

  // Jeden szkielet dla wszystkich materiałów. Każda kopia używa tej samej geometrii.
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const meshes: { mesh: THREE.Mesh; geometry: THREE.BufferGeometry }[] = [];
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const geometry = skinFor(o.geometry);
    if (geometry) meshes.push({ mesh: o, geometry });
  });
  for (const { mesh, geometry } of meshes) {
    const skin = new THREE.SkinnedMesh(geometry, mesh.material);
    skin.castShadow = mesh.castShadow;
    skin.receiveShadow = mesh.receiveShadow;
    skin.bind(skeleton, mesh.matrixWorld);
    // Zapas na wymach, bez liczenia obwiedni każdego wierzchołka przy każdej klatce.
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    skin.boundingSphere = geometry.boundingSphere!.clone();
    skin.boundingSphere!.radius += 1.5;
    mesh.parent!.add(skin);
    mesh.removeFromParent();
  }
  return { legs, arms, head, face, decorations };
}

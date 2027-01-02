import * as THREE from 'three';
import { horizon, skyOf } from '../handcar/ui/scenery.ts';
import { bake, ball, box, group, limb, paintLast, part, put } from './kit.ts';
import { birch, dice, flagpole, pine } from './yard.ts';

/** Światło i kolory łąki za koszarami. */
export type FieldMood = {
  top: string; middle: string; haze: string; sun: string; power: number; from: readonly [number, number, number]; above: string; below: string; fill: number; peaks: readonly [string, string, string];
  grass: readonly string[]; dirt: string;
};

const PATCH = 1.1;

/** Trawa w trójkątne łaty, a w środku wydeptany krąg. */
function ground(inner: number, outer: number, far: number, { grass, dirt }: FieldMood, seed: number): THREE.Mesh {
  const size = Math.round((far * 2) / PATCH);
  const shape = new THREE.PlaneGeometry(far * 2, far * 2, size, size).rotateX(-Math.PI / 2).toNonIndexed();
  const at = shape.getAttribute('position');
  const colors = new Float32Array(at.count * 3);
  const random = dice(seed);
  const tint = grass.map((c) => new THREE.Color(c));
  const mud = new THREE.Color(dirt);
  const c = new THREE.Color();
  for (let i = 0; i < at.count; i += 3) {
    const [x, z] = [(at.getX(i) + at.getX(i + 1) + at.getX(i + 2)) / 3, (at.getZ(i) + at.getZ(i + 1) + at.getZ(i + 2)) / 3];
    const r = Math.hypot(x, z) + (random() - 0.5) * 0.7;
    const wave = Math.sin(x * 0.21 + seed) + Math.cos(z * 0.27 + seed) + random() * 1.3;
    c.copy(tint[Math.abs(Math.floor(wave * 1.4 + 6)) % tint.length]!).lerp(tint[0]!, 0.45);
    if (r > inner && r < outer) c.lerp(mud, 0.82 + random() * 0.18);
    for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  const mesh = new THREE.Mesh(shape, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  return paintLast(mesh);
}

const SACKS = ['#c2a878', '#b3986a', '#cdb58a'];
/** Jeden worek z piaskiem, długi w osi x. */
export const sack = (random: () => number): THREE.Mesh => ball(0.34, SACKS[Math.floor(random() * 3)]!, 'matte', [1.25 + random() * 0.15, 0.58, 0.8], 1);

/** Mur z worków po łuku o promieniu `r`. Kąt 0 to przód (+z), a `rows` to liczba warstw. */
export function sackWall(r: number, from: number, to: number, rows: number, seed = 5): THREE.Group {
  const random = dice(seed);
  const g = group();
  const count = Math.max(1, Math.round(((to - from) * r) / 0.8));
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < count; i++) {
      const a = from + ((i + (row % 2 ? 0.5 : 0) + 0.5) / count) * (to - from);
      if (row && random() < 0.06) continue;
      g.add(put(sack(random), Math.sin(a) * r, 0.17 + row * 0.33, Math.cos(a) * r, (random() - 0.5) * 0.1, a + (random() - 0.5) * 0.12, (random() - 0.5) * 0.08));
    }
  }
  return g;
}

/** Namiot z plandeki, wejściem do +z. */
function tent(color: string, dark: string): THREE.Group {
  const side = (way: number) => put(box(0.08, 2.9, 4.2, color), way * 1.02, 1.12, 0, 0, 0, way * 0.78);
  const end = (z: number) => put(part(new THREE.CylinderGeometry(0.01, 2.02, 2.06, 3, 1), dark), 0, 1.02, z, 0, 0, 0);
  const back = end(-1.9);
  back.scale.z = 0.05;
  return group(side(-1), side(1), back, limb([0, 0, 2.1], [0, 2.3, 2.1], 0.05, '#8a6238'), limb([0, 2.14, -2.2], [0, 2.14, 2.3], 0.05, '#8a6238'),
    ...[-1, 1].flatMap((way) => [limb([way * 1.9, 0.02, 1.9], [way * 2.8, 0, 2.3], 0.02, '#e7dcc4'), limb([way * 1.9, 0.02, -1.9], [way * 2.8, 0, -2.3], 0.02, '#e7dcc4')]));
}

export type Field = { root: THREE.Group; flag: THREE.Mesh };

/** Łąka za koszarami: krąg, drzewa, namioty, maszt i góry. `r` to promień tego, co ma zostać wolne. */
export function fieldModel(r: number, mood: FieldMood, seed: number, ring: readonly [inner: number, outer: number]): Field {
  const random = dice(seed * 7 + 11);
  const still = group();
  const far = r + 34;
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + random() * 0.1;
    const d = r + 13 + random() * 17;
    // Od strony kamery drzewa zasłaniałyby plac.
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.85) continue;
    const tall = 4.5 + random() * 3.2;
    still.add(put(random() < 0.45 ? birch(random, tall) : pine(random, tall * 1.15), Math.sin(a) * d, 0, Math.cos(a) * d));
  }
  for (const [a, d] of [[2.55, 8.5], [2.95, 9.5], [-2.45, 8.2]] as const) still.add(put(tent(a > 0 ? '#76813f' : '#6a7540', '#4d572f'), Math.sin(a) * (r + d), 0, Math.cos(a) * (r + d), 0, a + Math.PI + 0.25));
  for (let i = 0; i < 26; i++) {
    const a = 0.9 + random() * 4.5;
    const d = r + 4.5 + random() * 12;
    still.add(put(ball(0.22 + random() * 0.4, ['#a39c94', '#8f8982', '#b3aca2'][i % 3]!, 'matte', [1.2, 0.7, 1], 1), Math.sin(a) * d, 0.08, Math.cos(a) * d, random(), random() * 3, 0));
  }
  for (let i = 0; i < 120; i++) {
    const a = random() * Math.PI * 2;
    const d = ring[1] + 0.8 + random() * 18;
    const blade = put(part(new THREE.ConeGeometry(0.07, 0.3 + random() * 0.3, 4), mood.grass[i % mood.grass.length]!), Math.sin(a) * d, 0.12, Math.cos(a) * d, (random() - 0.5) * 0.5, random() * 3, (random() - 0.5) * 0.5);
    still.add(blade);
    if (i % 5 === 0) still.add(put(ball(0.07, ['#ffffff', '#ffd84d', '#e05a4e'][i % 3]!, 'matte', [1, 0.7, 1], 1), Math.sin(a) * d + 0.1, 0.34, Math.cos(a) * d));
  }
  const pole = flagpole(0, 0, 0);
  const mast = group(pole.mast, pole.flag);
  mast.position.set(Math.sin(-2.8) * (r + 4.6), 0, Math.cos(-2.8) * (r + 4.6));
  const root = group(ground(ring[0], ring[1], far, mood, seed), bake(still, { vary: 0.08 }), mast, horizon(mood));
  return { root, flag: pole.flag };
}

/** Ustawia słońce i niebo. `reach` to promień, w którym coś rzuca cień. */
export function lightField(sun: THREE.DirectionalLight, sky: THREE.HemisphereLight, mood: FieldMood, reach: number): void {
  sun.color.set(mood.sun);
  sun.intensity = mood.power;
  sun.position.set(...mood.from).normalize().multiplyScalar(reach * 2.4);
  sun.castShadow = true;
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 5 });
  sun.shadow.camera.updateProjectionMatrix();
  sky.color.set(mood.above);
  sky.groundColor.set(mood.below);
  sky.intensity = mood.fill;
}

/** Flaga faluje, gdy ruch nie jest ograniczony. */
export function waveFlag(flag: THREE.Mesh, time: number): void {
  const at = flag.geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i) + 1.45;
    at.setZ(i, Math.sin(x * 2.2 - time / 260) * 0.13 * x);
  }
  at.needsUpdate = true;
}

export const fieldSky = (mood: FieldMood): THREE.CanvasTexture => skyOf(mood);

export const FIELD_MOODS = {
  noon: { top: '#3f8fd6', middle: '#9fd3ee', haze: '#dcedea', sun: '#fff2d2', power: 2.7, from: [-9, 15, 8], above: '#e6f3ff', below: '#7f8a4e', fill: 1.5, peaks: ['#8fa9bd', '#a8bfce', '#f6fafc'], grass: ['#7fa043', '#8cac4c', '#739640', '#98b455'], dirt: '#b99a68' },
  evening: { top: '#5a5ea6', middle: '#f2a872', haze: '#ffd6a6', sun: '#ffcf96', power: 2.7, from: [12, 9, 7], above: '#ffe6d4', below: '#7c6a4e', fill: 1.4, peaks: ['#8d7193', '#b08a98', '#ffe6cf'], grass: ['#8b9a45', '#98a54c', '#7f8e40', '#a9ad56'], dirt: '#bd9765' },
  grey: { top: '#6d8296', middle: '#b9c6cb', haze: '#dfe2dc', sun: '#fff0da', power: 2.1, from: [-7, 15, 9], above: '#eef3f6', below: '#77705a', fill: 1.75, peaks: ['#8d9aa3', '#aab4b8', '#f1f3f1'], grass: ['#7d8f4c', '#89995a', '#708244', '#95a163'], dirt: '#9a8160' },
} as const satisfies Record<string, FieldMood>;

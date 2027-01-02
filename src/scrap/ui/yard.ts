import * as THREE from 'three';
import { bake, ball, box, group, limb, put, sign, tube } from '../../ui/kit.ts';
import { YARDS } from '../data/yards.ts';
import { halfOf, wholeOf } from '../sim/scrap.ts';
import type { ScrapState } from '../sim/types.ts';
import type { Beams, Bits } from './bits.ts';
import { dice, ground } from './ground.ts';
import { barrelModel, MachineView } from './machines.ts';
import { MOODS, type Mood } from './moods.ts';

const PAINTS = ['#c0532f', '#3f6f8f', '#d9a441', '#6b7a3f', '#8a4a6a', '#9aa3ad', '#b8443a', '#4f8f7a', '#e0d2b8'];
const DARK = '#332e38';
const STEEL = '#8d939c';
const TYRE = '#26232b';
const YELLOW = '#f2b632';
const WHITE = '#f4eee2';
const RED = '#c32633';
const pick = <T>(random: () => number, list: readonly T[]): T => list[Math.floor(random() * list.length)]!;

/** Auto zgniecione w kostkę. */
function cube(random: () => number, size = 2): THREE.Group {
  const g = group(put(box(size, size * 0.86, size, pick(random, PAINTS)), 0, size * 0.43, 0));
  for (let i = 0; i < 4; i++) {
    const [w, h] = [size * (0.3 + random() * 0.5), size * (0.12 + random() * 0.2)];
    const plate = put(box(w, h, 0.14, [DARK, STEEL, pick(random, PAINTS)][i % 3]!), 0, size * (0.15 + random() * 0.6), size * 0.5, (random() - 0.5) * 0.3, 0, (random() - 0.5) * 0.6);
    g.add(put(group(plate), 0, 0, 0, 0, Math.floor(random() * 4) * (Math.PI / 2)));
  }
  if (random() < 0.5) g.add(put(tube(0.36, 0.36, 0.22, TYRE, 'matte', 10), size * 0.1, size * 0.5, size * 0.52, Math.PI / 2 + 0.2));
  return g;
}

/** Auto sprasowane na płasko, bokiem do widza. Z takich układa się stosy. */
function flat(random: () => number): THREE.Group {
  const paint = pick(random, PAINTS);
  const [nose, tail] = [0.5 + random() * 0.14, 0.44 + random() * 0.16];
  const roof = 0.3 + random() * 0.28;
  const g = group(
    put(box(4.3, 0.5, 1.9, paint), 0, 0.42, 0), put(box(1.3, 0.16, 1.8, paint), 1.45, 0.68 + nose * 0.1, 0, 0, 0, -0.05 - random() * 0.08), put(box(1, 0.14, 1.8, paint), -1.6, 0.68 + tail * 0.1, 0, 0, 0, 0.06),
    put(box(1.9, roof, 1.66, DARK), -0.15, 0.68 + roof / 2, 0), put(box(1.8, 0.12, 1.72, paint), -0.15, 0.74 + roof, 0, 0, 0, (random() - 0.5) * 0.14), put(box(0.12, roof, 1.72, paint), -0.1, 0.68 + roof / 2, 0),
    put(box(4.44, 0.16, 1.7, STEEL), 0, 0.24, 0), put(box(0.06, 0.16, 0.34, random() < 0.5 ? '#fff1c4' : DARK), 2.16, 0.5, 0.62), put(box(0.06, 0.14, 0.3, RED), -2.16, 0.5, 0.62),
  );
  for (const x of [-1.35, 1.35]) {
    g.add(put(tube(0.4, 0.4, 0.1, DARK, 'matte', 10), x, 0.36, 0.94, Math.PI / 2));
    if (random() < 0.45) g.add(put(tube(0.36, 0.36, 0.2, TYRE, 'matte', 10), x, 0.34, 0.96, Math.PI / 2), put(tube(0.16, 0.16, 0.22, STEEL, 'matte', 8), x, 0.34, 0.97, Math.PI / 2));
  }
  if (random() < 0.5) g.add(put(box(0.8 + random() * 0.7, 0.26, 0.05, '#7a3f22'), (random() - 0.5) * 2, 0.45, 0.96, 0, 0, (random() - 0.5) * 0.3));
  return g;
}

/** Sterta złomu, w którą lepiej nie wjeżdżać. */
function heap(r: number, seed: number): THREE.Group {
  const random = dice(seed);
  const g = group(put(tube(r * 0.5, r * 1.02, 0.9, '#6a5443', 'matte', 11), 0, 0.4, 0));
  for (let i = 0; i < 10 + r * 6; i++) {
    const a = random() * Math.PI * 2;
    const far = Math.sqrt(random()) * r * 0.82;
    const y = 0.35 + (1 - far / r) * r * 1.15 + random() * 0.3;
    const color = pick(random, PAINTS);
    const kind = i % 6;
    const thing = kind === 0 ? tube(0.46, 0.46, 0.34, TYRE, 'matte', 12) : kind === 1 ? box(1.5, 0.12, 1, color) : kind === 2 ? tube(0.14, 0.14, 1.9, STEEL, 'matte', 7) : kind === 3 ? box(0.8, 0.7, 0.8, color) : kind === 4 ? tube(0.34, 0.34, 0.9, color, 'matte', 10) : box(1.1, 0.5, 0.1, '#7a3f22');
    g.add(put(thing, Math.sin(a) * far, y, Math.cos(a) * far, (random() - 0.5) * 1.6, random() * 6, (random() - 0.5) * 1.6));
  }
  // Na wierzchu coś, po czym poznaje się stertę z daleka
  const crown = seed % 3;
  if (crown === 0) {
    const car = put(flat(random), 0, r * 0.95, 0, 0.12, seed, 0.2);
    car.scale.setScalar(r / 2.3);
    g.add(car);
  }
  else if (crown === 1) g.add(put(cube(random, 1.5), 0, r * 1.05, 0, 0.3, seed, 0.3));
  else for (let i = 0; i < 3; i++) g.add(put(tube(0.62, 0.62, 0.36, i % 2 ? '#3a3641' : TYRE, 'matte', 14), 0.1 * i, r * 1.1 + i * 0.37, 0.06 * i));
  return bake(g);
}

/** Jedna ściana prasy: stalowe zęby, a za nimi sprasowane auta. Środek boku jest w zerze, plac od strony +z. */
function press(seed: number, half: number): THREE.Group {
  const random = dice(seed);
  const long = half * 2 + 8;
  const g = group(put(box(long, 1.5, 0.4, STEEL), 0, 0.75, -0.2), put(box(long, 0.16, 0.5, DARK), 0, 1.52, -0.2), put(box(long, 0.2, 0.5, DARK), 0, 0.1, -0.2));
  for (let x = -long / 2 + 1; x < long / 2; x += 1.5) g.add(put(box(0.5, 1.2, 0.06, YELLOW), x, 0.76, 0.02, 0, 0, 0.5));
  for (let x = -long / 2 + 2.4; x < long / 2; x += 4.7) {
    // Stos: im dalej od środka, tym wyższy, więc plac wygląda jak dno miski.
    const high = 1 + Math.floor(random() * 2.2 + Math.abs(x) / 22);
    let y = 0;
    for (let i = 0; i < high; i++) {
      const car = flat(random);
      g.add(put(car, x + (random() - 0.5) * 0.7, y, -1.9 - random() * 0.5, 0, (random() < 0.5 ? 0 : Math.PI) + (random() - 0.5) * 0.24, (random() - 0.5) * 0.05));
      y += 1.16;
    }
    if (random() < 0.3) g.add(put(cube(random, 1.7), x, y, -2, 0, random()));
    else if (random() < 0.4) for (let i = 0; i < 3; i++) g.add(put(tube(0.6, 0.6, 0.36, i % 2 ? '#3a3641' : TYRE, 'matte', 12), x + 0.8, y + 0.2 + i * 0.37, -1.9));
  }
  for (const k of [-0.7, -0.23, 0.23, 0.7]) {
    const x = half * k;
    g.add(put(tube(0.5, 0.5, 30, STEEL, 'matte', 10), x, 1.1, -19, Math.PI / 2), put(tube(0.8, 0.8, 3, DARK, 'matte', 10), x, 1.1, -5.4, Math.PI / 2));
  }
  return bake(g);
}

// ——— To, co stoi za prasą i się nie rusza ———

/** Trybuna: schodki z ławkami i dach z chorągiewkami. Widownia siedzi na nich osobno. Plac jest od strony +z. */
const ROWS = 6;
const standOf = (half: number): number => half * 1.3;
function stand(seed: number, STAND: number): THREE.Group {
  const g = group();
  for (let i = 0; i < ROWS; i++) g.add(put(box(STAND, 3 + i * 1.1, 1.5, i % 2 ? '#7b6a5c' : '#8a7868'), 0, (3 + i * 1.1) / 2, -i * 1.5), put(box(STAND, 0.16, 0.6, '#b98a55'), 0, 3.3 + i * 1.1, -i * 1.5 - 0.3));
  g.add(put(box(STAND + 0.6, 1, 0.2, WHITE), 0, 3.4, 0.9));
  for (let x = -STAND / 2 + 1; x < STAND / 2; x += 2) g.add(put(box(1, 1.02, 0.22, RED), x, 3.4, 0.9));
  for (let x = -STAND / 2; x <= STAND / 2; x += STAND / 4) g.add(limb([x, 8, -ROWS * 1.5], [x, 15.4, -ROWS * 1.5], 0.2, DARK), limb([x, 15, -ROWS * 1.5], [x, 15.9, -1], 0.13, DARK));
  for (let i = 0; i < 11; i++) g.add(put(box(STAND / 11, 0.2, 10, i % 2 ? WHITE : seed ? '#3f6f8f' : RED), -STAND / 2 + (i + 0.5) * (STAND / 11), 15.9, -5.6, 0.07));
  // Chorągiewki na brzegu dachu
  for (let i = 0; i < 24; i++) g.add(put(tube(0.42, 0, 0.9, pick(dice(seed + i), ['#d9a441', RED, WHITE, '#4f8f7a']), 'matte', 3), -STAND / 2 + (i + 0.5) * (STAND / 24), 15 - Math.sin(((i % 6) / 5) * Math.PI) * 0.5, -0.6, 0, 0, 0));
  return bake(g, { shadows: false });
}

const SEATS = 150;
/** Widownia: mundury z różnymi czapkami. Skacze, gdy ktoś idzie na złom. */
class Crowd {
  readonly root = new THREE.Group();
  private readonly kinds: THREE.InstancedMesh[] = [];
  private readonly spots: { x: number; y: number; z: number; turn: number; beat: number }[][];
  private joy = 0;
  private frame = 0;

  constructor(stands: readonly { x: number; z: number; turn: number }[], long: number) {
    const random = dice(77);
    const LOOKS = [['#5d6b3a', '#4a5630', '#e9b48f'], ['#7a7f4a', '#c32633', '#c98f6c'], ['#3f5f7f', '#2f4560', '#f0c3a0'], ['#8a5a3a', '#d9a441', '#dba27c']] as const;
    for (const [i, [coat, cap, skin]] of LOOKS.entries()) {
      const arms = i % 2 ? [limb([-0.34, 1, 0], [-0.5, 1.75, 0.1], 0.1, coat), limb([0.34, 1, 0], [0.5, 1.75, 0.1], 0.1, coat)] : [limb([-0.34, 1, 0], [-0.3, 0.6, 0.34], 0.1, coat), limb([0.34, 1, 0], [0.3, 0.6, 0.34], 0.1, coat)];
      const body = bake(group(put(tube(0.3, 0.42, 1.1, coat, 'matte', 8), 0, 0.55, 0), put(ball(0.33, skin), 0, 1.38, 0), put(box(0.36, 0.1, 0.1, '#5a3a26'), 0, 1.3, 0.3), put(tube(0.42, 0.34, 0.24, cap, 'matte', 9), 0, 1.68, 0), put(tube(0.36, 0.36, 0.05, DARK, 'matte', 9), 0, 1.57, 0.1), ...arms), { only: 'matte', shadows: false }).children[0] as THREE.Mesh;
      const mesh = new THREE.InstancedMesh(body.geometry, body.material, SEATS);
      mesh.frustumCulled = false;
      this.kinds.push(mesh);
      this.root.add(mesh);
    }
    this.spots = LOOKS.map(() => []);
    for (let i = 0; i < SEATS * LOOKS.length; i++) {
      const { x, z, turn } = stands[i % stands.length]!;
      const row = Math.floor(random() * ROWS);
      const [side, back] = [(random() - 0.5) * (long - 2), -row * 1.5 - 0.2];
      this.spots[i % LOOKS.length]!.push({ x: x + Math.cos(turn) * side + Math.sin(turn) * back, y: 3.1 + row * 1.1, z: z - Math.sin(turn) * side + Math.cos(turn) * back, turn: turn + (random() - 0.5) * 0.6, beat: random() * 6 });
    }
  }

  cheer(how: number): void {
    this.joy = Math.min(1.6, this.joy + how);
  }

  update(time: number, dt: number): void {
    this.joy = Math.max(0.1, this.joy - dt * 0.5);
    if (this.frame++ % 2) return;
    const one = new THREE.Object3D();
    this.kinds.forEach((mesh, k) => {
      this.spots[k]!.forEach(({ x, y, z, turn, beat }, i) => {
        one.position.set(x, y + Math.abs(Math.sin(time / 170 + beat)) * 0.55 * this.joy, z);
        one.rotation.set(0, turn + Math.sin(time / 420 + beat) * 0.2, Math.sin(time / 260 + beat) * 0.07 * (1 + this.joy));
        one.updateMatrix();
        mesh.setMatrixAt(i, one.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }
}

/** Hala z dachem w zęby, kominy, suwnica, kontenery i wzgórza. Przy dużym placu wszystko stoi o tyle dalej, ile wynosi `out`. */
function town(mood: Mood, out: number): THREE.Group {
  const random = dice(5);
  const g = group();
  const glass = mood.lit ? '#ffd98a' : '#a9cbd6';
  const light = group();
  // Hala na wschodzie
  const hall = group(put(box(60, 13, 24, '#9c5a43'), 0, 6.5, -12), put(box(60.6, 1.4, 24.6, '#6d3f33'), 0, 0.7, -12));
  for (let i = 0; i < 6; i++) hall.add(put(tube(0, 7.1, 24.4, '#5f5664', 'matte', 3), -25 + i * 10, 14.6, -12, Math.PI / 2, 0, 0));
  for (let i = 0; i < 11; i++) {
    hall.add(put(box(3.8, 4.6, 0.3, '#6d3f33'), -27 + i * 5.4, 7.6, 0.05));
    light.add(put(box(3.2, 4, 0.34, glass, 'glow'), -27 + i * 5.4, 7.6, 0.1));
    hall.add(put(box(0.2, 4.2, 0.4, '#6d3f33'), -27 + i * 5.4, 7.6, 0.14), put(box(3.4, 0.2, 0.4, '#6d3f33'), -27 + i * 5.4, 7.9, 0.14));
  }
  const spot = (thing: THREE.Object3D) => put(thing, 62 + out, 0, 0, 0, -Math.PI / 2);
  g.add(spot(hall));
  for (const [x, z, high] of [[78, 20, 34], [84, 8, 42], [78, -24, 30]] as const) g.add(put(tube(1.7, 2.6, high, '#b8644a', 'matte', 12), x + out, high / 2, z), put(tube(1.95, 1.95, 2.6, WHITE, 'matte', 12), x + out, high - 4, z), put(tube(1.85, 1.85, 2.2, RED, 'matte', 12), x + out, high - 1, z));
  // Kontenery i stosy na zachodzie
  for (let i = 0; i < 9; i++) for (let k = 0; k < 1 + Math.floor(random() * 3.4); k++) {
    const color = pick(random, PAINTS);
    const at = group(put(box(10.6, 3.4, 4, color), 0, 1.7, 0));
    for (let r = 0; r < 9; r++) at.add(put(box(0.16, 3, 0.16, DARK), -4.8 + r * 1.2, 1.7, 2));
    g.add(put(at, -54 - out - (i % 3) * 5, k * 3.44, -46 + i * 11.4 + random() * 2, 0, Math.PI / 2 + (random() - 0.5) * 0.1));
  }
  // Suwnica nad kontenerami i dwa dźwigi
  const gantry = group();
  for (const z of [-38, 36]) gantry.add(limb([-52, 0, z], [-52, 24, z + 3], 0.5, YELLOW), limb([-52, 0, z + 6], [-52, 24, z + 3], 0.5, YELLOW), limb([-78, 0, z], [-78, 24, z + 3], 0.5, YELLOW), limb([-78, 0, z + 6], [-78, 24, z + 3], 0.5, YELLOW), put(box(30, 2, 2.4, YELLOW), -65, 24.4, z + 3));
  g.add(put(gantry, -out, 0, 0));
  for (const [x, z, turn] of [[-44, -66, 0.4], [48, 66, 2.6]] as const) {
    const crane = group(put(box(3.4, 1.4, 4.4, DARK), 0, 0.7, 0), put(box(3, 2.6, 3.4, YELLOW), 0, 2.7, 0), put(box(1, 1.4, 0.1, '#bcd6de'), 0.8, 3.1, 1.75), limb([0, 3, 1], [0, 29, 15], 0.4, YELLOW), limb([0, 4, -1], [0, 29, 15], 0.14, DARK), limb([0, 29, 15], [0, 15, 15], 0.1, DARK), put(tube(1.5, 1.5, 0.6, DARK, 'matte', 12), 0, 14.6, 15), put(flat(random), 0, 12.8, 15, 0.2, 0.6, 0.1));
    g.add(put(crane, x + Math.sign(x) * out, 0, z + Math.sign(z) * out, 0, turn));
  }
  // Słupy z drutami za trybunami
  for (const z of [-74 - out, 76 + out]) for (let i = 0; i < 5; i++) {
    const x = -60 + i * 30;
    g.add(limb([x, 0, z], [x, 17, z], 0.26, '#5b4634'), put(box(5, 0.3, 0.3, '#5b4634'), x, 16, z));
    if (i) for (const dx of [-2.2, 2.2]) g.add(limb([x - 30 + dx, 16.2, z], [x - 15 + dx, 14.6, z], 0.05, DARK), limb([x - 15 + dx, 14.6, z], [x + dx, 16.2, z], 0.05, DARK));
  }
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + random() * 0.1;
    const far = 128 + out + random() * 46;
    const size = 20 + random() * 18;
    g.add(put(ball(size, mood.hill, 'matte', [1.6, 0.5 + random() * 0.45, 1.2], 1), Math.sin(a) * far, -3, Math.cos(a) * far, 0, random() * 6));
  }
  g.add(spot(light));
  return bake(g, { shadows: false, vary: 0.04 });
}

/** Maszty z reflektorami w rogach. W nocy świecą i widać snopy światła. */
function towers(mood: Mood, far: number): THREE.Group {
  const g = group();
  const root = new THREE.Group();
  for (const [x, z] of [[-far, -far], [far, -far], [far, far], [-far, far]] as const) {
    const turn = Math.atan2(-x, -z);
    const mast = group(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => limb([a!, 0, b!], [a! * 0.4, 21, b! * 0.4], 0.14, DARK)));
    for (let i = 0; i < 6; i++) mast.add(limb([-0.95 + i * 0.08, i * 3.4, 0.9], [0.95 - i * 0.08, i * 3.4 + 3, 0.9], 0.07, DARK), put(box(1.9 - i * 0.18, 0.1, 1.9 - i * 0.18, DARK), 0, i * 3.4, 0));
    mast.add(put(box(6.4, 3.6, 0.5, DARK), 0, 22, 0.3, 0.35));
    for (let i = 0; i < 8; i++) mast.add(put(tube(0.66, 0.66, 0.3, mood.lit ? '#fffbe2' : '#d8d2c4', mood.lit ? 'glow' : 'matte', 12), -2.35 + (i % 4) * 1.57, 21.2 + Math.floor(i / 4) * 1.6, 0.62 - Math.floor(i / 4) * 0.5, Math.PI / 2 + 0.35));
    g.add(put(mast, x, 0, z, 0, turn));
    if (!mood.lit) continue;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(13, 46, 20, 1, true).translate(0, -23, 0), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    cone.position.set(x, 22, z);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-x * 0.62, -22, -z * 0.62).normalize());
    root.add(cone);
  }
  root.add(bake(g, { shadows: false }));
  return root;
}

function clouds(mood: Mood): THREE.Group {
  const random = dice(21);
  const g = group();
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2 + random() * 0.3;
    const far = 190 + random() * 60;
    const cloud = group();
    for (let k = 0; k < 5; k++) cloud.add(put(ball(9 + random() * 8, mood.cloud, 'matte', [1.5, 0.55, 1], 1), (k - 2) * 11, random() * 3 - Math.abs(k - 2) * 1.6, random() * 6));
    g.add(put(cloud, Math.sin(a) * far, 62 + random() * 52, Math.cos(a) * far, 0, a));
  }
  const baked = bake(g, { shadows: false, vary: 0.02 });
  for (const mesh of baked.children) if (mesh instanceof THREE.Mesh) mesh.material = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: mood.cloud, emissiveIntensity: 0.32 });
  return baked;
}

/** Prasa, trybuny i widownia. Są takie same na każdym placu tej samej wielkości. */
type Frame = { root: THREE.Group; walls: THREE.Group[]; lamps: THREE.Mesh[]; crowd: Crowd };
/** Wszystko, co jest inne na każdym placu. Buduje się dopiero, gdy ktoś na niego wjedzie. */
type Place = { root: THREE.Group; heaps: { mesh: THREE.Group; x: number; y: number }[]; machines: MachineView[] };

/** Czy coś w tym miejscu zasłania auto, które się właśnie składa. */
function blocks({ from, to }: { from: THREE.Vector3; to: THREE.Vector3 }, x: number, z: number, near = 4.2): boolean {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const t = Math.max(0, Math.min(1, ((x - from.x) * dx + (z - from.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(from.x + dx * t - x, from.z + dz * t - z) < near;
}

/** Plac, sterty, maszyny, prasa i cała okolica. */
export class Yard {
  readonly root = new THREE.Group();
  private readonly frames = new Map<number, Frame>();
  private readonly places = new Map<number, Place>();
  private readonly barrel = barrelModel();
  private readonly pool: THREE.Object3D[] = [];
  private readonly lit = new THREE.MeshBasicMaterial({ color: '#ff5a48' });
  private readonly dark = new THREE.MeshLambertMaterial({ color: '#6e2a2a' });

  private frame(half: number): Frame {
    const ready = this.frames.get(half);
    if (ready) return ready;
    const [root, walls, lamps] = [new THREE.Group(), [] as THREE.Group[], [] as THREE.Mesh[]];
    const lamp = new THREE.SphereGeometry(0.34, 10, 8);
    for (let i = 0; i < 4; i++) {
      const wall = press(i + 20, half);
      wall.rotation.y = (i * Math.PI) / 2;
      for (const k of [-2, -1, 0, 1, 2]) {
        const one = put(new THREE.Mesh(lamp, this.dark), k * half * 0.44, 1.85, -0.2);
        lamps.push(one);
        wall.add(one);
      }
      walls.push(wall);
      root.add(wall);
    }
    const sides = [{ x: 0, z: -half - 12, turn: 0 }, { x: 0, z: half + 12, turn: Math.PI }];
    sides.forEach(({ x, z, turn }, i) => root.add(put(stand(i, standOf(half)), x, 0, z, 0, turn)));
    const crowd = new Crowd(sides, standOf(half));
    root.add(crowd.root);
    for (const [i, { x, z, turn }] of sides.entries()) {
      const title = sign(15, 3.6, i ? '#7b2b2b' : '#35493f', WHITE, i ? [['Kupujemy wraki', 0.42], ['z kierowcą lub bez', 0.25]] : [['Skup złomu', 0.5], ['płacimy byle czym', 0.26]]);
      title.position.set(x, 18.4, z + (i ? 1 : -1));
      title.rotation.y = turn;
      root.add(title);
    }
    this.root.add(root);
    const frame = { root, walls, lamps, crowd };
    this.frames.set(half, frame);
    return frame;
  }

  cheer(how: number): void {
    for (const { crowd } of this.frames.values()) crowd.cheer(how);
  }

  private place(yard: number): Place {
    let place = this.places.get(yard);
    if (place) return place;
    const mood = MOODS[yard % MOODS.length]!;
    const { half, piles, machines } = YARDS[yard]!;
    const root = group(ground(yard, mood), town(mood, half - 34), towers(mood, half + 12), clouds(mood));
    place = {
      root, machines: machines.map((machine) => new MachineView(machine)),
      heaps: piles.map(([x, y, r], i) => ({ mesh: put(heap(r, yard * 100 + i * 7 + 3), x, 0, -y), x, y })),
    };
    root.add(...place.heaps.map(({ mesh }) => mesh), ...place.machines.map((m) => m.root));
    this.places.set(yard, place);
    this.root.add(root);
    return place;
  }

  /** Ustawia ściany, sterty i maszyny. Co prasa zgarnęła, znika pod nią. */
  update(state: ScrapState, time: number, dt: number, bits: Bits, beams: Beams, clear: { from: THREE.Vector3; to: THREE.Vector3 } | null): void {
    const half = halfOf(state);
    const moving = state.phase === 'fight' && half < wholeOf(state);
    const frame = this.frame(wholeOf(state));
    for (const one of this.frames.values()) one.root.visible = one === frame;
    const now = this.place(state.yard);
    for (const place of this.places.values()) place.root.visible = place === now;
    frame.walls.forEach((wall, i) => {
      const a = (i * Math.PI) / 2;
      const far = half + (moving ? Math.sin(time / 23 + i) * 0.03 : 0);
      wall.position.set(-Math.sin(a) * far, 0, -Math.cos(a) * far);
    });
    for (const [i, lamp] of frame.lamps.entries()) lamp.material = moving && Math.sin(time / 90 + i) > 0 ? this.lit : this.dark;
    for (const { mesh, x, y } of now.heaps) {
      const free = half - Math.max(Math.abs(x), Math.abs(y));
      mesh.visible = free > -1.5 && !(clear && blocks(clear, x, -y));
      mesh.scale.y = free > 0 ? 1 : 1 + free * 0.6;
    }
    now.machines.forEach((machine, k) => {
      machine.update(state, k, time, dt, bits, beams);
      const { x, y } = YARDS[state.yard]!.machines[k]!;
      machine.root.visible = !(clear && blocks(clear, x, -y, 6.5));
    });
    state.barrels.forEach((barrel, i) => {
      const mesh = (this.pool[i] ??= this.root.add(this.barrel.clone()).children.at(-1)!);
      mesh.visible = !(clear && blocks(clear, barrel.x, -barrel.y, 5));
      const hot = barrel.at > 0;
      mesh.position.set(barrel.x, 0, -barrel.y);
      mesh.scale.setScalar(hot ? 1.1 + Math.sin(time / 12) * 0.12 : 1);
      if (hot && dt) bits.add(new THREE.Vector3(barrel.x, 1.4, -barrel.y), [0, 4, 0], '#ffe07a', { life: 0.3, from: 0.3, to: 0.05 });
    });
    for (let i = state.barrels.length; i < this.pool.length; i++) this.pool[i]!.visible = false;
    frame.crowd.update(time, dt);
  }
}

/** Złom z dźwigu. */
export const JUNK: readonly (() => THREE.Group)[] = [
  () => bake(group(put(box(1.4, 2.4, 1.3, WHITE), 0, 0, 0), put(box(1.42, 0.06, 1.34, DARK), 0, 0.35, 0), limb([0.5, 0.6, 0.68], [0.5, 1, 0.68], 0.05, STEEL), limb([0.5, -0.5, 0.68], [0.5, 0.1, 0.68], 0.05, STEEL))),
  () => bake(cube(dice(3), 2.4)),
  () => bake(group(put(tube(1.1, 1.1, 1.7, '#3f6f8f', 'matte', 14), 0, 0, 0), ...[-0.5, 0.5].map((y) => put(tube(1.16, 1.16, 0.12, DARK, 'matte', 14), 0, y, 0)), put(tube(0.2, 0.2, 0.3, YELLOW, 'matte', 8), 0.5, 0.95, 0))),
  () => bake(group(...[-0.9, -0.3, 0.3, 0.9].map((y, i) => put(tube(1.05, 1.05, 0.55, i % 2 ? '#34303a' : TYRE, 'matte', 14), (i % 2) * 0.16, y, 0)))),
];

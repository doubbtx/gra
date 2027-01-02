import * as THREE from 'three';
import { bake, ball, box, group, limb, paintLast, part, path, put, sign, tube } from '../../ui/kit.ts';
import { dice } from '../../ui/yard.ts';
import { FIELD, HILL, INDOOR, LANE, LOOK, PIT, TOWER } from '../data/look.ts';
import { BIKE, HORSE, SPRINT, type SportKey, SWIM, VAULT, WALK } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Kształt widziany z boku, wyciągnięty w głąb od `near` do `far`. */
function side(points: readonly (readonly [x: number, y: number])[], near: number, far: number, color: string): THREE.Mesh {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => shape[i ? 'lineTo' : 'moveTo'](x, y));
  return put(part(new THREE.ExtrudeGeometry(shape, { depth: near - far, bevelEnabled: false }), color), 0, 0, far);
}

/** Wysokość drogi na składakach. Zakręty terenu są zaokrąglone, żeby rower nie podskakiwał. */
export function roadAt(course: readonly number[], x: number): number {
  const slope = [0.2, 0.1, 0, -0.1, -0.2];
  let y = 0;
  for (let i = 0; i < course.length; i++) y += slope[course[i]!]! * clamp(x - i * BIKE.part, 0, i === course.length - 1 ? 999 : BIKE.part);
  return y;
}
export const roadSlope = (course: readonly number[], x: number): number => (roadAt(course, x + 1.2) - roadAt(course, x - 1.2)) / 2.4;

/** Skocznia z boku: rozbieg, próg w zerze, zeskok i wypłaszczenie. */
export function hillAt(x: number): number {
  if (x <= 0) {
    const k = clamp(-x / -HILL.start);
    return HILL.top * k * k * (1.6 - 0.6 * k) - x * 0.03;
  }
  const bend = 22;
  const from = HILL.flat - bend;
  const run = Math.min(x, from);
  const rest = clamp(x - from, 0, bend);
  return -HILL.lip - HILL.slope * (run + rest - (rest * rest) / (2 * bend));
}
export const hillSlope = (x: number): number => (hillAt(x + 0.6) - hillAt(x < 0 ? x - 0.6 : Math.max(0.01, x - 0.6))) / 1.2;

/** Trybuna wzdłuż toru: cztery stopnie i szeregowi, których nikt nie pytał, czy chcą oglądać. */
function stand(from: number, to: number, z: number, y = 0, rows = 4): { solid: THREE.Group; crowd: THREE.InstancedMesh[] } {
  const random = dice(41);
  const solid = group();
  const middle = (from + to) / 2;
  for (let row = 0; row < rows; row++) solid.add(put(box(to - from, 0.8 + row * 0.8, 1.3, row % 2 ? LOOK.concrete : LOOK.concreteDark), middle, y + (0.8 + row * 0.8) / 2, z - row * 1.3));
  const back = z - rows * 1.3;
  for (let x = from; x <= to; x += 6) solid.add(put(box(0.24, 3.4, 0.24, LOOK.steelDark), x, y + rows * 0.8 + 1, back));
  solid.add(put(box(to - from + 1, 0.18, rows * 1.5 + 1, LOOK.red), middle, y + rows * 0.8 + 2.9, z - rows * 0.6, 0.1));
  solid.add(put(box(to - from, 1.1, 0.12, LOOK.white), middle, y + 0.55, z + 0.72));
  const who = bake(
    group(put(ball(0.34, '#86a565', 'matte', [1, 1.1, 0.8], 0), 0, 0, 0), put(ball(0.25, LOOK.skin, 'matte', [1, 1, 1], 1), 0, 0.5, 0.02), put(ball(0.285, LOOK.helmet, 'matte', [1, 0.72, 1], 1), 0, 0.63, -0.02), ...[-1, 1].map((s) => put(ball(0.035, LOOK.ink, 'matte', [1, 1, 1], 0), s * 0.09, 0.5, 0.25))),
    { shadows: false, only: 'matte' },
  ).children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  const spots: THREE.Matrix4[][] = [[], [], []];
  for (let row = 0; row < rows; row++) {
    for (let x = from + 0.6; x < to - 0.4; x += 0.92) {
      if (random() < 0.12) continue;
      spots[Math.floor(random() * 3)]!.push(new THREE.Matrix4().makeRotationY((random() - 0.5) * 0.4).setPosition(x + random() * 0.25, y + 1.25 + row * 0.8 + random() * 0.1, z - row * 1.3 - 0.05));
    }
  }
  const tint = new THREE.Color();
  const crowd = spots.map((list) => {
    const mesh = new THREE.InstancedMesh(who.geometry, who.material, list.length);
    list.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, tint.set(['#ffffff', '#ecdcc8', '#d3e6c4'][i % 3]!));
    });
    mesh.computeBoundingSphere();
    return mesh;
  });
  return { solid, crowd };
}
const flag = (x: number, y: number, z: number, color: string): THREE.Group => group(put(tube(0.05, 0.06, 5, LOOK.white), x, y + 2.5, z), put(box(1.3, 0.8, 0.04, color), x + 0.68, y + 4.5, z), put(ball(0.1, LOOK.gold, 'shiny'), x, y + 5.05, z));
/** Brama z napisem nad metą, w poprzek wszystkich torów. */
function gate(x: number, near: number, far: number, y: number): THREE.Group {
  const wide = near - far;
  const board = put(sign(wide, 0.9, LOOK.red, LOOK.white, [[TEXTS.finish, 0.6]], false), x - 0.13, y + 3.9, (near + far) / 2, 0, -Math.PI / 2);
  return group(...[near, far].map((z) => put(tube(0.12, 0.14, 4.3, LOOK.white), x, y + 2.15, z)), put(box(0.2, 0.96, wide + 0.3, LOOK.redDark), x, y + 3.9, (near + far) / 2), board);
}
const post = (x: number, y: number, z: number, text: string, color: string = LOOK.white): THREE.Group => group(put(tube(0.045, 0.045, 1.1, LOOK.steelDark), x, y + 0.55, z), put(box(1.5, 0.62, 0.06, LOOK.ink), x, y + 1.3, z), put(sign(1.44, 0.56, color, LOOK.ink, [[text, 0.56]], false), x, y + 1.3, z + 0.04));

/** Drążek albo rów z dwoma drążkami. Strąca się go osobno na każdym torze. */
export const RAIL = { high: 0.62, wide: 1.25 };
export function railModel(): THREE.Mesh {
  const bar = group();
  for (let i = 0; i < 5; i++) bar.add(put(tube(0.07, 0.07, RAIL.wide / 5, i % 2 ? LOOK.white : LOOK.red), 0, 0, (i - 2) * (RAIL.wide / 5), Math.PI / 2));
  return bake(bar, { only: 'matte' }).children[0] as THREE.Mesh;
}

export type Scenery = {
  root: THREE.Group;
  crowd: THREE.InstancedMesh[];
  /** To, co gra rusza sama. */
  water?: THREE.Mesh;
  tape?: THREE.Object3D;
};

/** Miejsce jednej konkurencji: `lanes` torów w głąb, własny najbliżej kamery, a ruch w prawo. */
export function scenery(sport: SportKey, lanes: number, course: readonly number[]): Scenery {
  const lane = LANE[sport];
  const far = -lanes * lane + lane / 2;
  const near = lane / 2;
  const solid = group();
  const ground = group();
  const extra: THREE.Object3D[] = [];
  let crowd: THREE.InstancedMesh[] = [];
  let water: THREE.Mesh | undefined;
  let tape: THREE.Object3D | undefined;
  const seats = (from: number, to: number, y = 0, gap = 2.6) => {
    const made = stand(from, to, far - gap, y);
    solid.add(made.solid);
    crowd = made.crowd;
  };
  const lines = (from: number, to: number, y: number, color: string = LOOK.line, wide = 0.07) => {
    for (let i = 0; i <= lanes; i++) ground.add(put(box(to - from, 0.02, wide, color), (from + to) / 2, y, near - i * lane));
  };
  const flat = (color: string, from: number, to: number, y = 0.02) => ground.add(put(box(to - from, 0.1, near - far + 0.6, color), (from + to) / 2, y - 0.05, (near + far) / 2));
  const grass = (y = -0.06) => {
    ground.add(put(box(420, 0.1, 260, LOOK.grass), 60, y - 0.05, -60));
    for (let i = 0; i < 26; i++) ground.add(put(box(7, 0.02, 2.2, LOOK.grassDark), -30 + i * 14, y + 0.005, near + 2.4 + (i % 3) * 1.6));
  };

  if (sport === 'sprint' || sport === 'walk') {
    const length = sport === 'sprint' ? SPRINT.length : WALK.length;
    grass();
    flat(sport === 'sprint' ? LOOK.track : LOOK.asphalt, -8, length + 22);
    lines(-8, length + 22, 0.03);
    for (let x = 0; x <= length; x += 10) if (x) solid.add(post(x, 0, far - 0.9, `${x} m`));
    ground.add(put(box(0.3, 0.02, near - far, LOOK.line), 0, 0.035, (near + far) / 2), put(box(0.5, 0.02, near - far, LOOK.line), length, 0.035, (near + far) / 2));
    solid.add(gate(length, near + 0.3, far - 0.3, 0));
    tape = put(box(0.05, 0.12, near - far + 0.5, LOOK.red), length - 0.1, 1.15, (near + far) / 2);
    extra.push(tape);
    seats(-12, length + 26);
    for (let x = -6; x < length + 20; x += 17) solid.add(flag(x, 0, far - 1.9, LOOK.paper[Math.abs(Math.round(x / 17)) % 5]!));
  } else if (sport === 'horse') {
    grass();
    flat(LOOK.dirt, -8, HORSE.length + 22);
    for (let i = 0; i <= lanes; i++) for (let x = -7; x < HORSE.length + 20; x += 3) ground.add(put(box(1.1, 0.03, 0.06, LOOK.line), x, 0.03, near - i * lane));
    for (let i = 0; i < course.length; i += 2) {
      const [x, wide] = [course[i]!, course[i + 1]!];
      for (let k = 0; k < lanes; k++) {
        const z = -k * lane;
        for (const at of wide ? [0, HORSE.wide] : [0]) for (const s of [-1, 1]) solid.add(put(box(0.12, 0.95, 0.1, wide ? LOOK.blue : LOOK.white), x + at, 0.47, z + s * 0.7));
        if (wide) ground.add(put(box(HORSE.wide - 0.3, 0.03, 1.3, LOOK.water), x + HORSE.wide / 2, 0.035, z));
      }
      solid.add(post(x + (wide ? HORSE.wide / 2 : 0), 0, far - 0.8, wide ? 'RÓW' : 'HOP', wide ? '#bfe3f5' : LOOK.white));
    }
    solid.add(gate(HORSE.length, near + 0.3, far - 0.3, 0));
    seats(-12, HORSE.length + 26);
    const random = dice(9);
    for (let x = -4; x < HORSE.length + 18; x += 9) solid.add(put(tube(0.55, 0.55, 1, LOOK.straw, 'matte', 9), x + random() * 3, 0.5, near + 1.1 + random() * 0.3, Math.PI / 2, 0, random() * 0.6));
  } else if (sport === 'bike') {
    const end = BIKE.length + 24;
    const steps: [number, number][] = [];
    for (let x = -10; x <= end; x += 2) steps.push([x, roadAt(course, x)]);
    const low = Math.min(...steps.map(([, y]) => y)) - 14;
    const strip = (lift: number, a: number, b: number, color: string) => ground.add(side([[-10, low], ...steps.map(([x, y]) => [x, y + lift] as const), [end, low]], a, b, color));
    strip(-0.12, near + 30, near + 0.5, LOOK.grass);
    strip(0, near + 0.5, far - 0.5, LOOK.asphalt);
    strip(-0.12, far - 0.5, far - 60, LOOK.grass);
    for (let i = 1; i < lanes; i++) for (let x = -8; x < end; x += 4) ground.add(put(box(1.6, 0.03, 0.07, LOOK.line), x, roadAt(course, x) + 0.02, near - i * lane, 0, 0, Math.atan(roadSlope(course, x))));
    course.forEach((land, i) => solid.add(post(i * BIKE.part + 1.2, roadAt(course, i * BIKE.part + 1.2), far - 0.9, TEXTS.signs[land]!, ['#ff9d8a', '#ffc4b3', LOOK.white, '#cdeeb6', '#9fdd80'][land]!)));
    solid.add(gate(BIKE.length, near + 0.3, far - 0.3, roadAt(course, BIKE.length)));
    const random = dice(5);
    for (let x = -6; x < end; x += 3.4) {
      const z = far - 4 - random() * 16;
      const tall = 2.4 + random() * 2.2;
      const y = roadAt(course, x);
      solid.add(put(tube(0.16, 0.2, 1.2, LOOK.woodDark, 'matte', 6), x, y + 0.5, z), put(ball(tall * 0.36, random() < 0.5 ? '#5f9142' : '#6fa24b', 'matte', [1, 1.25, 1], 1), x, y + 0.9 + tall * 0.42, z));
    }
  } else if (sport === 'vault') {
    grass();
    flat(LOOK.track, -5, VAULT.runway + 0.8);
    lines(-5, VAULT.runway + 0.8, 0.03);
    for (let k = 0; k < lanes; k++) {
      const z = -k * lane;
      const x = VAULT.runway + PIT.box;
      solid.add(put(box(0.7, 0.08, 0.5, LOOK.ink), x - 0.1, 0.03, z), put(box(4.6, PIT.mat, lane - 0.5, k % 2 ? LOOK.mat : '#44709f'), x + 2.9, PIT.mat / 2, z), put(box(4.64, 0.1, lane - 0.46, LOOK.white), x + 2.9, PIT.mat * 0.5, z));
      // Miarka: czerwono-biały słup, na którym sędzia zaznacza wynik.
      for (let i = 0; i < 12; i++) solid.add(put(box(0.1, 0.5, 0.16, i % 2 ? LOOK.white : LOOK.red), x + 1.1, 0.25 + i * 0.5, z - lane / 2 + 0.18));
    }
    for (const y of [2, 3, 4, 5]) extra.push(put(sign(0.62, 0.34, LOOK.white, LOOK.ink, [[`${y} m`, 0.66]], false), VAULT.runway + PIT.box + 1.1, y, -lane / 2 + 0.32));
    seats(-14, VAULT.runway + 22);
    for (let x = -10; x < VAULT.runway + 20; x += 9) solid.add(flag(x, 0, far - 1.9, LOOK.paper[Math.abs(Math.round(x / 9)) % 5]!));
  } else if (sport === 'hammer') {
    grass();
    const reach = 76 * FIELD;
    for (let k = 0; k < lanes; k++) ground.add(put(tube(1.35, 1.35, 0.08, LOOK.concrete, 'matte', 24), 0, 0, -k * lane), put(part(new THREE.TorusGeometry(1.35, 0.05, 5, 30), LOOK.white), 0, 0.05, -k * lane, Math.PI / 2));
    for (let m = 10; m <= 70; m += 10) {
      ground.add(put(box(0.1, 0.02, near - far, LOOK.line), m * FIELD, 0.01, (near + far) / 2));
      solid.add(post(m * FIELD, 0, far - 0.7, `${m} m`));
    }
    // Siatka za kręcącymi: słupki i liny.
    for (let k = 0; k <= lanes; k++) solid.add(put(tube(0.05, 0.05, 3.2, LOOK.steelDark), -2.2, 1.6, near - k * lane));
    for (const y of [0.6, 1.4, 2.2, 3]) solid.add(limb([-2.2, y, near], [-2.2, y, near - lanes * lane], 0.018, LOOK.steel, 'matte', 4));
    seats(-10, reach + 14);
    for (let x = -6; x < reach + 12; x += 11) solid.add(flag(x, 0, far - 1.9, LOOK.paper[Math.abs(Math.round(x / 11)) % 5]!));
  } else if (sport === 'ski') {
    const steps: [number, number][] = [];
    for (let x = HILL.start - 3; x <= 0; x += 1.5) steps.push([x, hillAt(x)]);
    const after: [number, number][] = [];
    for (let x = 0.01; x <= HILL.flat + 46; x += 2) after.push([x, hillAt(x)]);
    const low = hillAt(HILL.flat + 40);
    ground.add(put(box(520, 0.2, 320, LOOK.snow), 60, low - 0.3, -60));
    // Zeskok jest z ziemi, a rozbieg z desek na kozłach.
    ground.add(side([[0, low - 2], ...after, [HILL.flat + 46, low - 2]], near + 3, far - 3, LOOK.snow));
    ground.add(side([...steps, ...[...steps].reverse().map(([x, y]) => [x, y - 0.7] as const)], near + 0.2, far - 0.2, LOOK.snowShade));
    for (let i = 0; i <= lanes; i++) for (const [x, y] of steps.filter((_, n) => n % 2 === 0 && n < steps.length - 2)) solid.add(put(box(3.1, 0.34, 0.08, i % 2 ? LOOK.blue : LOOK.red), x + 1.5, hillAt(Math.min(0, x + 1.5)) + 0.16, near - i * lane, 0, 0, Math.atan2(hillAt(Math.min(0, x + 3)) - y, 3)));
    for (let x = HILL.start + 2; x < -3; x += 7) for (const z of [near, (near + far) / 2, far]) solid.add(limb([x, hillAt(x) - 0.6, z], [x + 1.4, low, z], 0.22, LOOK.wood, 'matte', 5), limb([x + 1.4, hillAt(x) - 0.8, z], [x - 1.4, hillAt(x) * 0.4 + low * 0.6, z], 0.12, LOOK.woodDark, 'matte', 4));
    // Kreski co dziesięć metrów, a punkt K jest czerwony.
    for (let m = 60; m <= 140; m += 10) {
      const x = m * HILL.scale;
      ground.add(put(box(0.16, 0.05, near - far + 5, m === 110 ? LOOK.red : LOOK.blue), x, hillAt(x) + 0.04, (near + far) / 2, 0, 0, Math.atan(hillSlope(x))));
      solid.add(post(x, hillAt(x), far - 2.2, `${m} m`));
    }
    const random = dice(23);
    for (let i = 0; i < 70; i++) {
      const x = HILL.start + 10 + i * 2.6;
      const z = far - 8 - random() * 26;
      const y = Math.max(low, x > 0 ? hillAt(x) - 3 : low);
      const tall = 3 + random() * 4;
      for (let k = 0; k < 3; k++) solid.add(put(part(new THREE.ConeGeometry(tall * (0.34 - k * 0.07), tall * 0.5, 7), k === 2 ? LOOK.snow : '#3f6b4e'), x, y + tall * (0.35 + k * 0.26), z));
    }
    seats(HILL.flat - 16, HILL.flat + 44, low, 5);
  } else {
    // Basen: woda na zerze, kafelki i trybuna pod oknami.
    const dive = sport === 'dive';
    const [from, to] = dive ? [-0.6, 19] : [-1.5, SWIM.length + 1];
    const middle = (from + to) / 2;
    const wide = near - far;
    const deck = (x: number, z: number, w: number, d: number) => ground.add(put(box(w, 2.2, d, LOOK.tile), x, -0.75, z));
    deck(middle, near + 5.5, to - from + 40, 11);
    deck(middle, far - 3.2, to - from + 40, 6.4);
    deck(from - 10, (near + far) / 2, 20, wide);
    deck(to + 10, (near + far) / 2, 20, wide);
    for (const z of [near + 0.16, far - 0.16]) ground.add(put(box(to - from + 0.6, 0.12, 0.32, LOOK.blue), middle, 0.38, z));
    ground.add(put(box(to - from, 0.1, wide, LOOK.waterDeep), middle, -2.2, (near + far) / 2));
    for (let i = 0; i < lanes; i++) ground.add(put(box(to - from - 3, 0.03, 0.3, '#186a96'), middle, -2.12, -i * lane));
    if (!dive) {
      for (let i = 1; i < lanes; i++) for (let x = from + 0.5; x < to; x += 0.62) solid.add(put(ball(0.11, Math.floor(x / 5) % 2 ? LOOK.white : LOOK.red, 'matte', [1.5, 0.9, 0.9], 0), x, 0.03, near - i * lane));
      for (let k = 0; k < lanes; k++) solid.add(put(box(0.9, 0.6, 0.9, LOOK.white), from - 0.6, 0.64, -k * lane), put(box(0.96, 0.1, 0.96, LOOK.blue), from - 0.6, 0.95, -k * lane));
      for (let m = 10; m < SWIM.length; m += 10) solid.add(post(m, 0.34, far - 0.9, `${m} m`));
    } else {
      // Wieża z desek na rusztowaniu.
      solid.add(put(box(4.4, 0.24, wide, LOOK.wood), -2.4, TOWER - 0.12, (near + far) / 2), put(box(0.5, 0.26, wide + 0.02, LOOK.blue), -0.42, TOWER - 0.12, (near + far) / 2));
      for (let k = 0; k <= lanes; k += 1) {
        const z = near - k * lane;
        solid.add(put(tube(0.1, 0.1, TOWER, LOOK.white), -1, TOWER / 2, z), put(tube(0.1, 0.1, TOWER, LOOK.white), -4.3, TOWER / 2, z));
        if (k < lanes) solid.add(limb([-1, 0.4, z], [-4.3, TOWER * 0.5, z], 0.05, LOOK.steel, 'matte', 4), limb([-4.3, TOWER * 0.5, z], [-1, TOWER - 0.3, z], 0.05, LOOK.steel, 'matte', 4));
      }
      for (const y of [1, 1.9]) solid.add(limb([-4.5, TOWER + y * 0.5, near], [-4.5, TOWER + y * 0.5, far], 0.05, LOOK.red, 'matte', 5));
    }
    seats(from - 14, to + 16, 0.34, 2.8);
    // Ściana z oknami.
    const wall = far - 12;
    solid.add(put(box(to - from + 60, 20, 0.5, LOOK.tileDark), middle, 9, wall), put(box(to - from + 60, 1, 0.56, LOOK.blue), middle, 5.6, wall + 0.02));
    for (let x = from - 18; x < to + 20; x += 7) solid.add(put(box(4.6, 5.6, 0.2, '#eafaff', 'glow'), x, 10, wall + 0.3), put(box(0.16, 5.6, 0.3, LOOK.white), x, 10, wall + 0.36), put(box(4.6, 0.16, 0.3, LOOK.white), x, 10, wall + 0.36));
    water = new THREE.Mesh(new THREE.PlaneGeometry(to - from, wide, Math.round((to - from) * 1.2), Math.max(4, lanes * 2)).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: LOOK.water, emissive: LOOK.waterDeep, emissiveIntensity: 0.35, transparent: true, opacity: 0.8, flatShading: true }));
    water.position.set(middle, 0, (near + far) / 2);
    water.receiveShadow = true;
    extra.push(water);
  }
  const root = group(paintLast(bake(ground, { vary: 0.03, shadows: true })), bake(solid, { vary: 0.04 }), ...crowd, ...extra);
  return { root, crowd, ...(water && { water }), ...(tape && { tape }) };
}

/** Plac przed trybuną: tu się przebierają, tu stoi podium i tu są sporty, w których nikt nigdzie nie biegnie. */
export const PODIUM = [{ x: 0, y: 1.3 }, { x: -2, y: 0.85 }, { x: 2, y: 0.5 }] as const;
export function plaza(): Scenery & { podium: THREE.Object3D; steps: THREE.Object3D } {
  const ground = group(put(box(420, 0.1, 260, LOOK.grass), 0, -0.1, -60), put(box(21, 0.3, 6.6, LOOK.wood), 0, -0.13, 0.5), put(box(21.2, 0.12, 0.2, LOOK.gold), 0, -0.02, 3.82));
  for (let x = -10; x <= 10; x += 0.7) ground.add(put(box(0.04, 0.02, 6.6, LOOK.woodDark), x, 0.025, 0.5));
  const solid = group();
  const made = stand(-19, 19, -11.5, 1.2, 4);
  solid.add(made.solid);
  const banner = group(put(sign(11, 1.5, LOOK.red, LOOK.white, [[TEXTS.banner, 0.5]]), 0, 4.6, -9.2), put(box(11.4, 1.86, 0.1, LOOK.goldDark), 0, 4.6, -9.3));
  for (const s of [-1, 1]) {
    solid.add(limb([s * 5.8, 0, -9.3], [s * 5.8, 7.2, -9.3], 0.1, LOOK.steelDark), flag(s * 8.6, 0, -8.6, s < 0 ? LOOK.white : LOOK.red), flag(s * 10.4, 0, -7.6, s < 0 ? LOOK.gold : LOOK.blue));
    // Znicz, czyli kocioł po grochówce.
    solid.add(put(tube(0.5, 0.36, 2.2, LOOK.concrete, 'matte', 8), s * 7.4, 1.1, -5.6), put(ball(0.72, LOOK.ink, 'shiny', [1, 0.8, 1], 1), s * 7.4, 2.5, -5.6), put(ball(0.5, '#ff8a2e', 'glow', [1, 1.3, 1], 1), s * 7.4, 3, -5.6), put(ball(0.3, '#ffd84d', 'glow', [1, 1.6, 1], 1), s * 7.4, 3.3, -5.5));
    solid.add(path([[s * 5.8, 6.9, -9.2], [s * 8, 5.6, -8.8], [s * 10.4, 5.1, -7.6]], 0.03, LOOK.ink));
    for (let i = 1; i < 7; i++) solid.add(put(box(0.34, 0.4, 0.03, LOOK.paper[i % 5]!), s * (5.8 + i * 0.68), 6.75 - i * 0.25, -9.1 + i * 0.2, 0, 0, s * -0.3));
  }
  // Stopnie dla tych, którzy stoją z tyłu.
  const steps = bake(group(put(box(17, STEP, 2.3, LOOK.white), 0, STEP / 2, ROWS[1]! - 0.1), put(box(17.1, 0.1, 2.32, LOOK.red), 0, STEP - 0.05, ROWS[1]! - 0.1), put(box(19, STEP * 2, 2.3, LOOK.white), 0, STEP, ROWS[2]! - 0.1), put(box(19.1, 0.1, 2.32, LOOK.red), 0, STEP * 2 - 0.05, ROWS[2]! - 0.1)));
  const podium = group();
  PODIUM.forEach(({ x, y }, i) => podium.add(put(box(1.9, y, 1.7, [LOOK.gold, LOOK.silver, LOOK.bronze][i]!), x, y / 2, 0.6), put(box(1.96, 0.1, 1.76, LOOK.white), x, y - 0.04, 0.6)));
  const steady = bake(podium);
  PODIUM.forEach(({ x, y }, i) => steady.add(put(sign(0.5, 0.5, [LOOK.gold, LOOK.silver, LOOK.bronze][i]!, LOOK.ink, [[String(i + 1), 0.9]], false), x, y / 2, 1.47)));
  return { root: group(paintLast(bake(ground, { vary: 0.03 })), bake(solid, { vary: 0.04 }), banner, steps, steady, ...made.crowd), crowd: made.crowd, podium: steady, steps };
}
/** Wysokość jednego stopnia i jak głęboko stoją kolejne rzędy. */
export const STEP = 1.05;
export const ROWS = [-0.9, -3.3, -5.7] as const;
/** Gdzie stoi kto na scenie: własny generał z przodu pośrodku, a reszta rzędami za nim. */
export function seatsOf(players: number, me: number): { x: number; y: number; z: number; size: number }[] {
  const slots = [2.75, -2.75, 5.35, -5.35].map((x) => ({ x, row: 0 })).concat([1.45, -1.45, 4.15, -4.15, 6.9, -6.9].map((x) => ({ x, row: 1 })), [2.8, -2.8, 0, 5.6, -5.6, 8.2, -8.2].map((x) => ({ x, row: 2 })));
  let next = 0;
  return Array.from({ length: players }, (_, id) => {
    if (id === me) return { x: 0, y: 0.02, z: 1.5, size: 1 };
    const { x, row } = slots[next++]!;
    return { x, y: 0.02 + row * STEP, z: ROWS[row]!, size: 0.86 };
  });
}

/** Kukła na sprężynie i szeregowy z białą flagą. */
export function dummyModel(): THREE.Group {
  return bake(group(
    put(tube(0.05, 0.05, 0.6, LOOK.steel), 0, 0.3, 0), put(ball(0.42, LOOK.straw, 'matte', [0.85, 1.25, 0.75], 1), 0, 1, 0), put(ball(0.27, LOOK.straw, 'matte', [1, 1, 1], 1), 0, 1.68, 0),
    put(tube(0.26, 0.26, 0.05, LOOK.white, 'matte', 14), 0, 1.02, 0.31, Math.PI / 2), put(tube(0.18, 0.18, 0.06, LOOK.red, 'matte', 14), 0, 1.02, 0.325, Math.PI / 2), put(tube(0.08, 0.08, 0.07, LOOK.gold, 'matte', 12), 0, 1.02, 0.34, Math.PI / 2),
    put(box(1.2, 0.09, 0.09, LOOK.wood), 0, 1.28, 0), put(box(0.32, 0.05, 0.03, LOOK.ink), 0, 1.58, 0.25), ...[-1, 1].map((s) => put(box(0.1, 0.1, 0.03, LOOK.ink), s * 0.1, 1.73, 0.24, 0, 0, Math.PI / 4)),
    put(tube(0.02, 0.3, 0.16, LOOK.strawDark, 'matte', 7), 0, 1.97, 0),
  ));
}
/** `side` to strona, po której trzyma flagę: zawsze dalsza od generała. */
export function privateModel(side: number): THREE.Group {
  return bake(group(
    put(tube(0.05, 0.05, 0.6, LOOK.steel), 0, 0.3, 0), put(ball(0.4, LOOK.helmet, 'matte', [0.9, 1.2, 0.75], 1), 0, 1, 0), put(ball(0.27, LOOK.skin, 'matte', [1, 1, 1], 1), 0, 1.66, 0), put(ball(0.31, '#465c33', 'matte', [1, 0.7, 1], 1), 0, 1.8, -0.02),
    put(ball(0.07, '#d98a6a', 'matte', [1, 1, 1], 1), 0, 1.63, 0.27), ...[-1, 1].map((s) => put(ball(0.07, LOOK.white, 'matte', [1, 1.2, 0.5], 1), s * 0.1, 1.72, 0.23)), ...[-1, 1].map((s) => put(ball(0.03, LOOK.ink, 'matte', [1, 1, 1], 0), s * 0.1, 1.72, 0.27)),
    ...[-1, 1].map((s) => limb([s * 0.3, 1.25, 0], [s * 0.52, 1.95, 0.1], 0.08, LOOK.helmet)), put(tube(0.03, 0.03, 1, LOOK.wood), side * 0.54, 2.15, 0.1), put(box(0.86, 0.62, 0.03, LOOK.ink), side * 0.95, 2.4, 0.1), put(box(0.78, 0.54, 0.05, '#ffffff'), side * 0.95, 2.4, 0.1),
  ));
}
/** Sędzia od chodu: wysokie krzesło na kółkach i gazeta, zza której nic nie widać. */
export function judgeModel(): { root: THREE.Group; paper: THREE.Object3D; whistle: THREE.Object3D } {
  const body = bake(group(
    ...[-1, 1].flatMap((s) => [-1, 1].map((f) => limb([s * 0.35, 1.5, f * 0.3], [s * 0.55, 0.1, f * 0.5], 0.05, LOOK.white))), put(box(0.9, 0.1, 0.8, LOOK.red), 0, 1.5, 0), put(box(0.9, 0.9, 0.08, LOOK.red), 0, 1.95, -0.38),
    put(ball(0.5, LOOK.ink, 'matte', [1, 1.15, 0.85], 2), 0, 2.1, 0), put(ball(0.33, LOOK.skin, 'matte', [1, 1, 1], 2), 0, 2.85, 0.03), put(ball(0.09, '#d86a5a', 'matte', [1, 1, 1], 1), 0, 2.8, 0.36),
    put(tube(0.3, 0.36, 0.2, LOOK.white, 'matte', 12), 0, 3.12, 0), put(tube(0.48, 0.5, 0.04, LOOK.red, 'matte', 14), 0, 3.03, 0.08), put(box(0.34, 0.08, 0.06, LOOK.ink), 0, 2.66, 0.33),
    ...[-1, 1].map((s) => put(ball(0.075, LOOK.white, 'matte', [1, 1, 0.6], 1), s * 0.12, 2.9, 0.3)), ...[-1, 1].map((s) => put(ball(0.035, LOOK.ink, 'matte', [1, 1, 1], 0), s * 0.12, 2.9, 0.36)),
    ...[-1, 1].map((s) => limb([s * 0.25, 1.6, 0.2], [s * 0.25, 1.05, 0.5], 0.11, LOOK.ink)),
  ));
  const sheet = bake(group(put(box(0.72, 0.86, 0.03, LOOK.white), -0.36, 0, 0, 0, 0.28), put(box(0.72, 0.86, 0.03, '#ece6d6'), 0.36, 0, 0, 0, -0.28), put(box(0.5, 0.12, 0.05, LOOK.ink), -0.36, 0.28, 0, 0, 0.28), ...[0, 1, 2].map((i) => put(box(0.5, 0.04, 0.05, '#8d8794'), 0.36, 0.2 - i * 0.16, 0, 0, -0.28)), ...[-1, 1].map((s) => put(ball(0.1, LOOK.white, 'matte', [1, 1, 1], 1), s * 0.66, -0.1, 0.02))));
  const paper = group(put(sheet, 0, 0.5, 0.62));
  paper.position.set(0, 2.25, 0);
  const whistle = put(bake(group(put(ball(0.09, LOOK.gold, 'shiny'), 0, 0, 0), put(box(0.07, 0.05, 0.14, LOOK.gold, 'shiny'), 0, 0.03, -0.1))), 0, 2.66, 0.46);
  return { root: group(body, paper, whistle), paper, whistle };
}
export const isIndoor = INDOOR;

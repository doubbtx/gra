import * as THREE from 'three';
import { bake, ball, box, group, limb, paintLast, part, put, sign, tube } from '../../ui/kit.ts';
import { LOOK, PLACES, type Place } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { LEDGE, placeOf } from '../data/track.ts';
import { isGapRamp } from '../sim/race.ts';
import { pointAt } from '../sim/track.ts';
import type { Track } from '../sim/types.ts';
import { intoBands } from './bands.ts';
import { Relief } from './relief.ts';
import { randomFrom, Sheet } from './sheet.ts';
import { BANK_FOOT, openNear, terrainMesh, terrainOf } from './terrain.ts';

const { dark, red, white, gold, steel, army, wood } = LOOK;
const matte = (root: THREE.Object3D, grounded = false): THREE.Mesh => bake(root, { only: 'matte', grounded }).children[0] as THREE.Mesh;

/** Hopka: tyle metrów przed progiem zaczyna się podjazd i tak jest wysoka. */
export const RAMP = { long: 3.2, high: 0.62 };
/** Tak wysoko nad drogą stoi działo przy torze. */
export const POST_HIGH = 1.7;

const pick = <T>(list: readonly T[], random: () => number): T => list[Math.floor(random() * list.length)]!;

/** Droga, tarki, pobocza, a za nimi wał albo urwisko. Wszystko dokładnie tam, gdzie widzą to zasady. */
function groundMesh(track: Track, place: Place, hilly: boolean): THREE.Mesh {
  const { marks, half, verge, step, gaps, end } = track;
  const sheet = new Sheet();
  const random = randomFrom(11);
  const edge = half + verge;
  const curb = half - 0.5;
  const bottom = -place.deep - 2;
  const grass = () => pick(place.grass, random);
  const bank = () => pick(place.bank, random);
  const dirt = () => pick(place.dirt, random);
  const rock = () => pick(place.rock, random);
  const stripe = (i: number) => LOOK.curb[Math.floor(i / 2) % 2]!;
  // Przekrój drogi od lewej do prawej: gdzie i jaki kolor ma pas za tym punktem.
  const road: { side: number; up: number; paint: (i: number) => string }[] = [
    { side: -half, up: 0, paint: stripe },
    { side: -curb, up: 0.012, paint: dirt },
    { side: -half * 0.53, up: 0, paint: () => place.rut },
    { side: -half * 0.41, up: 0, paint: dirt },
    { side: -half * 0.06, up: 0, paint: dirt },
    { side: half * 0.32, up: 0, paint: () => place.rut },
    { side: half * 0.44, up: 0, paint: dirt },
    { side: curb, up: 0.012, paint: stripe },
    { side: half, up: 0, paint: grass },
  ];
  // To samo na zewnątrz, od pobocza: wał z podnóżem albo ściana w dół. Punktów jest tyle samo, więc jedno przechodzi w drugie.
  const wall = [[edge, 0], [edge + 0.35, 1.1], [edge + 1, 1.05], [edge + BANK_FOOT, 0]] as const;
  const drop = [[half + LEDGE, 0], [half + LEDGE + 0.12, -0.9], [half + LEDGE + 0.4, -3.4], [half + LEDGE + 0.7, -6]] as const;
  const paints = [bank, () => place.bankTop, bank, () => place.field];
  const outside = (i: number, side: -1 | 1, k: number) => {
    const m = marks[i]!;
    const open = m[side < 0 ? 'left' : 'right'];
    // Skarpa pod wałem jest potrzebna tylko tam, gdzie obok zaczyna się urwisko.
    const [far, up] = k < 4 ? (open ? drop : wall)[k]! : open ? [half + LEDGE + 1, bottom] : [edge + BANK_FOOT + 0.3, openNear(track, i, side, 4) ? bottom : hilly ? -2 : -0.02];
    const rough = open && k > 0 ? Math.sin(i * 12.9 + k * 4.1) * 0.25 : 0;
    return new THREE.Vector3(m.x - m.ty * side * (far! + rough), up!, m.y + m.tx * side * (far! + rough));
  };
  const spot = (i: number, k: number) => {
    const m = marks[i]!;
    const { side, up } = road[k]!;
    return new THREE.Vector3(m.x - m.ty * side, up, m.y + m.tx * side);
  };
  const n = marks.length;
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    // Trasa bez okrążeń gdzieś się kończy.
    if (end && next === Math.round(end / step)) continue;
    if (gaps.some((g) => i * step > g.from - 0.1 && next * step < g.to + 0.1)) continue;
    for (let k = 0; k + 1 < road.length; k++) sheet.quad(spot(i, k), spot(i, k + 1), spot(next, k + 1), spot(next, k), road[k]!.paint(i), 0.95 + random() * 0.1);
    for (const side of [-1, 1] as const) {
      const open = marks[i]![side < 0 ? 'left' : 'right'] || marks[next]![side < 0 ? 'left' : 'right'];
      const strip = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, paint: string) => (side > 0 ? sheet.quad(a, b, c, d, paint, 0.95 + random() * 0.1) : sheet.quad(b, a, d, c, paint, 0.95 + random() * 0.1));
      strip(spot(i, side < 0 ? 0 : road.length - 1), outside(i, side, 0), outside(next, side, 0), spot(next, side < 0 ? 0 : road.length - 1), grass());
      for (let k = 0; k < 4; k++) strip(outside(i, side, k), outside(i, side, k + 1), outside(next, side, k + 1), outside(next, side, k), open ? rock() : paints[k]!());
    }
  }
  // Ściany wyrwy: urwana droga widziana od środka.
  for (const g of gaps) for (const meters of [g.from, g.to]) {
    const m = marks[Math.round(meters / step) % n]!;
    const at = (side: number, up: number) => new THREE.Vector3(m.x - m.ty * side, up, m.y + m.tx * side);
    const wide = half + LEDGE;
    for (let k = 0; k < 8; k++) {
      const [l, r] = [-wide + (k * wide) / 4, -wide + ((k + 1) * wide) / 4];
      sheet.quad(at(l, 0), at(r, 0), at(r, -0.7), at(l, -0.7), dirt(), 0.8);
      sheet.quad(at(l, -0.7), at(r, -0.7), at(r, bottom), at(l, bottom), rock(), 0.75 + random() * 0.2);
    }
  }
  const mesh = sheet.mesh();
  mesh.castShadow = true;
  return mesh;
}

function mudMesh(track: Track): THREE.Mesh {
  const sheet = new Sheet();
  const random = randomFrom(5);
  for (const m of track.mud) {
    const ring = (r: number, up: number) => Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const far = r * (0.94 + random() * 0.12);
      return new THREE.Vector3(m.x + Math.cos(a) * far, up, m.y + Math.sin(a) * far);
    });
    for (const [r, up, paint] of [[m.r + 0.25, 0.03, LOOK.mudRim], [m.r - 0.1, 0.045, LOOK.mud]] as const) {
      const points = ring(r, up);
      const middle = new THREE.Vector3(m.x, up, m.y);
      points.forEach((p, i) => sheet.triangle(middle, points[(i + 1) % points.length]!, p, paint, 0.9 + random() * 0.2));
    }
  }
  return sheet.mesh();
}

/** Zeskok za progiem skoczni: kreska co dziesięć metrów i tablice z odległością. Nad rozbiegiem wisi napis. */
function hillScale(track: Track): THREE.Object3D {
  const root = new THREE.Group();
  const lines = new Sheet();
  for (let meters = 20; meters <= 80; meters += 10) {
    const [wide, thick] = [track.half - 0.7, meters % 50 ? 0.28 : 0.55];
    for (let k = 0; k < 6; k++) {
      const at = (along: number, part: number) => {
        const p = pointAt(track, track.goal + meters + along, -wide + (part * wide) / 3);
        return new THREE.Vector3(p.x, 0.05, p.y);
      };
      lines.quad(at(-thick, k), at(-thick, k + 1), at(thick, k + 1), at(thick, k), meters % 50 ? white : red);
    }
    const m = track.marks[Math.round((track.goal + meters) / track.step)]!;
    for (const side of [-1, 1]) {
      const p = pointAt(track, track.goal + meters, side * (track.half + 0.9));
      const board = new THREE.Group();
      const post = matte(group(put(box(0.12, 1.5, 0.12, dark), 0, 0.75, 0)));
      const plate = sign(1.5, 0.9, meters % 50 ? white : red, meters % 50 ? dark : white, [[String(meters), 0.62]]);
      plate.position.set(0, 1.75, -0.08);
      plate.rotation.y = Math.PI;
      board.add(post, plate);
      board.position.set(p.x, 0, p.y);
      board.rotation.y = Math.atan2(m.tx, m.ty);
      root.add(board);
    }
  }
  root.add(lines.mesh());
  // Brama stoi trochę przed progiem, tam gdzie po bokach jest jeszcze ziemia.
  const meters = track.goal - 26;
  const reach = track.half + track.verge + 1.6;
  const beams = group(put(box(reach * 2, 0.35, 0.35, dark), 0, 6.45, 0), put(box(reach * 2, 0.25, 0.25, dark), 0, 4.75, 0));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) beams.add(put(box(0.7, 1.1, 0.7, i % 2 ? white : red), s * reach, 0.55 + i * 1.1, 0));
    beams.add(put(ball(0.5, gold), s * reach, 6.9, 0));
  }
  const gate = new THREE.Group();
  const plate = sign(9.5, 1.5, red, white, [['META I SKOCZNIA', 0.5]]);
  plate.position.set(0, 5.6, -0.22);
  plate.rotation.y = Math.PI;
  const frame = matte(beams);
  frame.castShadow = true;
  gate.add(frame, plate);
  const [p, m] = [pointAt(track, meters, 0), track.marks[Math.round(meters / track.step)]!];
  gate.position.set(p.x, 0, p.y);
  gate.rotation.y = Math.atan2(m.tx, m.ty);
  root.add(gate);
  return root;
}

/** Szachownica na starcie i bramka z napisem nad drogą. */
function startGate(track: Track): THREE.Object3D {
  const root = new THREE.Group();
  const size = track.half / 5;
  const board = group();
  for (let i = 0; i < 10; i++) for (let k = 0; k < 2; k++) board.add(put(part(new THREE.PlaneGeometry(size, size), (i + k) % 2 ? dark : white), (i - 4.5) * size, 0.02, (k - 0.5) * size, -Math.PI / 2));
  root.add(matte(board));
  const reach = track.half + track.verge + 1.6;
  const beams = group();
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) beams.add(put(box(0.7, 1.1, 0.7, i % 2 ? white : red), s * reach, 0.55 + i * 1.1, 0));
    beams.add(put(ball(0.5, gold), s * reach, 6.9, 0));
  }
  beams.add(put(box(reach * 2, 0.35, 0.35, dark), 0, 6.45, 0), put(box(reach * 2, 0.25, 0.25, dark), 0, 4.75, 0));
  const frame = matte(beams);
  frame.castShadow = true;
  root.add(frame);
  // Napis z obu stron, żeby dało się go przeczytać także na mecie.
  for (const turn of [0, Math.PI]) {
    const plate = sign(9.5, 1.5, red, white, [['RAJD POJAZDÓW WOJSKOWYCH', 0.42]]);
    plate.position.set(0, 5.6, turn ? -0.22 : 0.22);
    plate.rotation.y = turn;
    root.add(plate);
  }
  const m = track.marks[0]!;
  root.position.set(m.x, 0, m.y);
  root.rotation.y = Math.atan2(m.tx, m.ty);
  return root;
}

function rampMesh(track: Track): THREE.Mesh {
  const sheet = new Sheet();
  const random = randomFrom(3);
  for (const s of track.ramps) {
    const boards = 9;
    // Hopka przed wyrwą zajmuje też pobocze, tak samo jak w zasadach.
    const reach = track.half + (isGapRamp(track, s) ? LEDGE : 0);
    for (let b = 0; b < boards; b++) {
      const [l, r] = [-reach + 0.1 + (b * (reach * 2 - 0.2)) / boards, -reach + 0.02 + ((b + 1) * (reach * 2 - 0.2)) / boards];
      const at = (back: number, side: number, up: number) => {
        const p = pointAt(track, s - back, side);
        return new THREE.Vector3(p.x, up, p.y);
      };
      const paint = b % 3 === 1 ? gold : pick(wood, random);
      const { long, high } = RAMP;
      sheet.quad(at(long, l, 0.02), at(long, r, 0.02), at(0, r, high), at(0, l, high), paint, 0.94 + random() * 0.12);
      sheet.quad(at(0, l, high), at(0, r, high), at(0, r, 0), at(0, l, 0), dark);
      if (b === 0) sheet.triangle(at(long, l, 0), at(0, l, high), at(0, l, 0), wood[1]!);
      if (b === boards - 1) sheet.triangle(at(long, r, 0), at(0, r, 0), at(0, r, high), wood[1]!);
    }
  }
  const mesh = sheet.mesh();
  mesh.castShadow = true;
  return mesh;
}

/** Punkt naprawy: pole na poboczu dokładnie tam, gdzie widzą je zasady, tablica nad nim i zapas kół za wałem. */
function pitStop(track: Track, pit: Track['pits'][number], r: number): THREE.Object3D {
  const root = new THREE.Group();
  const m = track.marks[Math.round(pit.meters / track.step) % track.marks.length]!;
  const field = group();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    field.add(put(part(new THREE.RingGeometry(r - 0.45, r, 3, 1, a, Math.PI / 12), i % 2 ? white : red), 0, 0.034, 0, -Math.PI / 2));
  }
  // Klucz namalowany na trawie. Zostaje w tym pasie, którego najszybsi nie używają.
  const paint = (w: number, h: number, x: number, z: number, turn = 0) => field.add(put(part(new THREE.PlaneGeometry(w, h), gold), x, 0.036, z, -Math.PI / 2, 0, turn));
  paint(0.55, 2.5, 0, 0);
  for (const z of [-1.45, 1.45]) for (const x of [-0.42, 0.42]) paint(0.42, 0.95, x, z + Math.sign(z) * 0.12, -Math.sign(z) * Math.sign(x) * 0.35);
  root.add(matte(field));
  // Po prawej od kierunku jazdy jest ujemne x, więc słup i zapasy stoją za wałem.
  const out = pit.side > 0 ? -1 : 1;
  const pole = out * (track.half + track.verge + 1.3 - Math.abs(pit.side));
  const stand = group(
    limb([pole, 0.6, 0], [pole, 4.9, 0], 0.13, dark), limb([pole, 4.7, 0], [-out * 1.6, 4.7, 0], 0.1, dark), limb([pole, 3.4, 0], [pole - out * 1.5, 4.7, 0], 0.07, dark),
    ...[0, 1, 2, 3].map((i) => put(tube(0.5, 0.5, 0.3, i % 2 ? '#26232b' : '#322e38', 'matte', 12), pole + out * 0.9, 1.15 + i * 0.31, 1.5)),
    ...[0, 1, 2].map((i) => put(tube(0.5, 0.5, 0.3, i % 2 ? '#322e38' : '#26232b', 'matte', 12), pole + out * 0.9, 1.15 + i * 0.31, -1.4)),
    put(box(1.0, 0.7, 0.8, red), pole + out * 0.8, 1.35, 0.1), put(box(0.5, 0.1, 0.1, steel), pole + out * 0.8, 1.76, 0.1),
  );
  const frame = matte(stand);
  frame.castShadow = true;
  root.add(frame);
  for (const turn of [0, Math.PI]) {
    const plate = sign(3.4, 1.05, gold, dark, [['NAPRAWA', 0.52]]);
    plate.position.set(0, 4.05, turn ? -0.1 : 0.1);
    plate.rotation.y = turn;
    root.add(plate);
  }
  root.position.set(pit.x, 0, pit.y);
  root.rotation.y = Math.atan2(m.tx, m.ty);
  return root;
}

/** Strzałki na wale po zewnętrznej stronie ciasnych zakrętów. Widać po nich zakręt, zanim się w niego wjedzie. */
function arrows(track: Track): THREE.InstancedMesh {
  const board = group(put(box(2.1, 1.05, 0.12, red), 0, 1.75, 0), limb([-0.7, -9, 0], [-0.7, 1.4, 0], 0.09, dark), limb([0.7, -9, 0], [0.7, 1.4, 0], 0.09, dark));
  for (const x of [-0.55, 0.15]) board.add(put(box(0.62, 0.2, 0.06, white), x + 0.18, 1.94, 0.08, 0, 0, -0.75), put(box(0.62, 0.2, 0.06, white), x + 0.18, 1.56, 0.08, 0, 0, 0.75));
  const { marks } = track;
  const places: { x: number; z: number; turn: number; flip: number }[] = [];
  for (let i = 0; i < marks.length; i += 3) {
    const [a, b] = [marks[(i - 4 + marks.length) % marks.length]!, marks[(i + 4) % marks.length]!];
    const bend = (a.tx * b.ty - a.ty * b.tx) / (8 * track.step);
    if (Math.abs(bend) < 1 / 30) continue;
    // Skręt w prawo ma strzałki po lewej stronie, na zewnątrz łuku.
    const out = bend > 0 ? -1 : 1;
    const m = marks[i]!;
    // Nad przepaścią tablice wiszą na słupach tuż za krawędzią.
    const side = out * (track.half + ((out < 0 ? m.left : m.right) ? LEDGE + 1.6 : track.verge + 0.8));
    const x = m.x - m.ty * side;
    const z = m.y + m.tx * side;
    // Tablica patrzy trochę pod prąd, w oczy nadjeżdżającym.
    const nx = m.ty * out - m.tx * 0.9;
    const nz = -m.tx * out - m.ty * 0.9;
    places.push({ x, z, turn: Math.atan2(nx, nz), flip: bend > 0 ? 1 : -1 });
  }
  const source = matte(board);
  (source.material as THREE.Material).side = THREE.FrontSide;
  const mesh = new THREE.InstancedMesh(source.geometry as THREE.BufferGeometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), places.length);
  const dummy = new THREE.Object3D();
  places.forEach((p, i) => {
    dummy.position.set(p.x, 0.45, p.z);
    dummy.rotation.set(0, p.turn, 0);
    dummy.scale.set(p.flip, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.castShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

const PROPS: Record<'pine' | 'oak' | 'tent' | 'crates' | 'tower' | 'barrack' | 'hay' | 'hedgehog' | 'bush', () => THREE.Object3D> = {
  pine: () => group(put(tube(0.16, 0.24, 1.2, wood[1]!, 'matte', 6), 0, 0.6, 0), put(tube(0, 1.7, 2.4, LOOK.leaf[0], 'matte', 7), 0, 2.2, 0), put(tube(0, 1.3, 2.1, LOOK.leaf[1], 'matte', 7), 0, 3.5, 0, 0, 0.4), put(tube(0, 0.85, 1.7, LOOK.leaf[1], 'matte', 7), 0, 4.7, 0, 0, 0.8)),
  oak: () => group(put(tube(0.2, 0.3, 1.8, wood[1]!, 'matte', 6), 0, 0.9, 0), put(ball(1.5, LOOK.leaf[2], 'matte', [1, 0.85, 1], 1), 0, 2.9, 0), put(ball(1.0, LOOK.leaf[3], 'matte', [1, 0.9, 1], 1), 0.95, 2.4, 0.4), put(ball(0.9, LOOK.leaf[1], 'matte', [1, 0.9, 1], 1), -0.8, 3.4, -0.4)),
  tent: () => {
    const roof = new THREE.CylinderGeometry(2.2, 2.2, 5, 3, 1);
    return group(put(part(roof, army[2]!), 0, 1.05, 0, Math.PI / 2, 0, 0).rotateY(Math.PI / 6), put(box(1.1, 1.7, 0.1, dark), 0, 0.85, 2.46), put(box(0.7, 0.7, 0.06, white), 0, 2.1, 2.52), put(box(0.5, 0.16, 0.08, red), 0, 2.1, 2.55), put(box(0.16, 0.5, 0.08, red), 0, 2.1, 2.55));
  },
  crates: () => group(put(box(1.1, 0.9, 1.1, wood[0]!), 0, 0.45, 0), put(box(1.1, 0.9, 1.1, wood[2]!), 1.2, 0.45, 0.2, 0, 0.2), put(box(1.0, 0.8, 1.0, army[2]!), 0.5, 1.3, 0.1, 0, 0.5), put(tube(0.4, 0.4, 1.1, red, 'matte', 10), -1.1, 0.55, 0.3), put(tube(0.4, 0.4, 1.1, army[0]!, 'matte', 10), -1.0, 0.55, -0.6)),
  tower: () => {
    const root = group(put(box(2.8, 0.2, 2.8, wood[1]!), 0, 5.2, 0), put(box(3.4, 0.25, 3.4, army[0]!), 0, 8.0, 0), put(tube(0, 2.3, 0.9, army[1]!, 'matte', 4), 0, 8.5, 0, 0, Math.PI / 4));
    for (const x of [-1, 1]) for (const z of [-1, 1]) root.add(limb([x * 1.7, 0, z * 1.7], [x * 1.25, 8, z * 1.25], 0.13, wood[0]!));
    for (const z of [-1.35, 1.35]) root.add(put(box(2.8, 0.9, 0.12, wood[2]!), 0, 5.8, z), limb([-1.6, 0.6, z * 1.15], [1.35, 4.6, z], 0.07, wood[1]!));
    for (const x of [-1.35, 1.35]) root.add(put(box(0.12, 0.9, 2.8, wood[2]!), x, 5.8, 0));
    return root;
  },
  barrack: () => {
    const root = group(put(box(14, 3.2, 5.5, '#d8c7a4'), 0, 1.6, 0), put(box(14.2, 0.7, 5.7, '#8c6a4a'), 0, 0.35, 0), put(part(new THREE.CylinderGeometry(3.7, 3.7, 14.8, 3, 1), '#a3442f'), 0, 4.3, 0, 0, 0, Math.PI / 2));
    for (let i = 0; i < 5; i++) for (const z of [-2.78, 2.78]) root.add(put(box(1.2, 1.2, 0.1, i === 2 ? '#5b3a2a' : '#6c8ba0'), -5.2 + i * 2.6, 1.95, z), put(box(1.5, 0.14, 0.2, white), -5.2 + i * 2.6, 1.28, z));
    return root;
  },
  hay: () => group(put(tube(0.85, 0.85, 1.4, '#d9b45a', 'matte', 12), 0, 0.85, 0, 0, 0, Math.PI / 2), put(tube(0.5, 0.5, 1.44, '#c39a45', 'matte', 10), 0, 0.85, 0, 0, 0, Math.PI / 2)),
  hedgehog: () => group(...[[1, 1, 0.3], [-1, 1, 0.5], [0.2, 1, -1]].map(([x, y, z]) => limb([-x! * 0.8, 0.05, -z! * 0.8], [x! * 0.8, y! * 1.4, z! * 0.8], 0.11, steel, 'matte', 4))),
  bush: () => group(put(ball(0.7, LOOK.leaf[1], 'matte', [1.2, 0.7, 1], 1), 0, 0.35, 0), put(ball(0.5, LOOK.leaf[3], 'matte', [1, 0.8, 1], 1), 0.6, 0.3, 0.3)),
};

/** Rekrut z trybuny: hełm, mundur i ręce w górze. */
const recruit = () => group(put(tube(0.24, 0.3, 0.8, '#ffffff', 'matte', 7), 0, 0.75, 0), put(ball(0.24, '#e0a07a', 'matte', [1, 1, 1], 1), 0, 1.36, 0), put(ball(0.29, army[0]!, 'matte', [1, 0.7, 1], 1), 0, 1.5, 0), limb([-0.25, 1.05, 0], [-0.5, 1.65, 0.1], 0.08, '#ffffff'), limb([0.25, 1.05, 0], [0.5, 1.65, 0.1], 0.08, '#ffffff'));

export type Scenery = { root: THREE.Group; relief: Relief; /** Chowa drobiazgi, które i tak giną we mgle. */ near: (eye: THREE.Vector3) => void; /** Wysokość terenu obok drogi. */ height(x: number, z: number): number; /** Rusza kibicami. `wild` od 0 do 1. */ cheer(time: number, wild: number): void; dispose(): void };

export function buildScenery(track: Track, course: number): Scenery {
  const place = PLACES[placeOf(course)]!;
  const relief = new Relief(track);
  const height = terrainOf(track, place, !relief.flat);
  const root = new THREE.Group();
  const { marks } = track;
  const middle = marks.reduce((sum, m) => sum.add(new THREE.Vector3(m.x, 0, m.y)), new THREE.Vector3()).divideScalar(marks.length);
  const random = randomFrom(77);
  // Poligon mieści się w kwadracie, a Zjazd ciągnie się pół kilometra, więc i okolicy trzeba więcej.
  const [spanX, spanZ] = (['x', 'y'] as const).map((axis) => Math.max(...marks.map((m) => m[axis])) - Math.min(...marks.map((m) => m[axis])));
  const [roomX, roomZ] = [Math.max(220, spanX! + 90), Math.max(170, spanZ! + 60)];
  const large = roomX * roomZ > 90_000;
  const more = Math.min(3, (roomX * roomZ) / (220 * 170));

  // Teren podnosi się sam, a cała reszta na końcu.
  const land = paintLast(terrainMesh(track, place, height, relief), 2);
  root.add(paintLast(groundMesh(track, place, !relief.flat)), mudMesh(track), rampMesh(track), startGate(track), arrows(track), ...track.pits.map((pit) => pitStop(track, pit, RULES.pit.r)));
  if (track.end) root.add(hillScale(track));

  // Łaty trawy, żeby pole nie było jednym kolorem.
  const patches = new Sheet();
  for (let i = 0; i < (relief.flat ? 170 : 0); i++) {
    const at = new THREE.Vector3(middle.x + (random() - 0.5) * 330, -0.015, middle.z + (random() - 0.5) * 280);
    const r = 2 + random() * 7;
    const points = Array.from({ length: 7 }, (_, k) => new THREE.Vector3(at.x + Math.cos((k / 7) * Math.PI * 2) * r * (0.7 + random() * 0.5), at.y, at.z + Math.sin((k / 7) * Math.PI * 2) * r * (0.7 + random() * 0.5)));
    if ([at, ...points].some((p) => height(p.x, p.z) < -0.1)) continue;
    const paint = pick(place.patches, random);
    points.forEach((p, k) => patches.triangle(at, points[(k + 1) % 7]!, p, paint));
  }
  root.add(patches.mesh());

  // Wzgórza na horyzoncie
  const hills = new Sheet();
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + random() * 0.1;
    const out = random() * 60;
    const [x, z] = [middle.x + Math.cos(a) * (Math.max(270, spanX! / 2 + 190) + out), middle.z + Math.sin(a) * (Math.max(270, spanZ! / 2 + 190) + out)];
    const foot = relief.near(Math.max(middle.x - roomX / 2, Math.min(middle.x + roomX / 2, x)), Math.max(middle.z - roomZ / 2, Math.min(middle.z + roomZ / 2, z)));
    const [w, h] = [40 + random() * 40, 14 + random() * 26];
    const top = new THREE.Vector3(x, foot + h * (relief.flat ? 1 : 2.4), z);
    const paint = pick(place.hills, random);
    for (let k = 0; k < 7; k++) {
      const [p, q] = [k, k + 1].map((n) => new THREE.Vector3(x + Math.cos((n / 7) * Math.PI * 2) * w, foot - 1, z + Math.sin((n / 7) * Math.PI * 2) * w));
      hills.triangle(top, q!, p!, paint, 0.9 + (k % 3) * 0.08);
    }
  }
  const far = hills.mesh(false);

  // Przy działach nic nie rośnie, żeby było stamtąd widać drogę.
  const clear = (x: number, z: number, need: number, open = 9) => height(x, z) > -0.1 && relief.steep(x, z) < 0.5 && marks.every((m) => (m.x - x) * (m.x - x) + (m.y - z) * (m.y - z) > need * need) && track.posts.every((p) => (p.x - x) * (p.x - x) + (p.y - z) * (p.y - z) > open * open);
  const edge = track.half + track.verge;
  const dummy = new THREE.Object3D();
  const scatter = (kind: keyof typeof PROPS | THREE.Object3D, places: readonly { x: number; z: number; turn: number; size: number }[]) => {
    const source = matte(typeof kind === 'string' ? PROPS[kind]() : kind, true);
    const mesh = new THREE.InstancedMesh(source.geometry as THREE.BufferGeometry, source.material as THREE.Material, places.length);
    places.forEach((p, i) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, p.turn, 0);
      dummy.scale.setScalar(p.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    root.add(mesh);
  };
  const wild = (count: number, need: number, spread: number, size: number, open = 9) => {
    const places = [];
    for (let tries = 0; places.length < count * more && tries < count * more * 30; tries++) {
      const x = middle.x + (random() - 0.5) * (roomX + spread);
      const z = middle.z + (random() - 0.5) * (roomZ + spread);
      if (clear(x, z, edge + need, open)) places.push({ x, z, turn: random() * 7, size: size * (0.75 + random() * 0.6) });
    }
    return places;
  };
  scatter('pine', wild(150, 4.5, 90, 1.25, 22));
  scatter('oak', wild(60, 5, 70, 1.15, 22));
  scatter('bush', wild(110, 3.4, 40, 1));
  scatter('hay', wild(16, 4, 0, 1));

  /** Miejsce obok trasy: który kawałek okrążenia i ile metrów za wałem. Ujemne jest po lewej. */
  const level = (p: { x: number; z: number }) => relief.steep(p.x, p.z, 6) < 0.07;
  const beside = (part: number, out: number, turn = 0, size = 1) => {
    const s = part * track.length;
    const { x, y } = pointAt(track, s, out + Math.sign(out) * edge);
    const m = marks[Math.round(s / track.step) % marks.length]!;
    return { x, z: y, turn: Math.atan2(m.tx, m.ty) + turn, size };
  };
  const right = Math.PI / 2;
  scatter('barrack', [beside(0.02, 12, right), beside(0.075, 12, right), beside(0.63, -13, right), beside(0.2, -16, right)].filter((p) => clear(p.x, p.z, edge + 5, 24) && level(p)));
  scatter('tent', [0.955, 0.975, 0.34, 0.36, 0.56, 0.7].map((part) => beside(part, 8, right)).concat([0.29, 0.31, 0.46, 0.8].map((part) => beside(part, -8, -right))).filter((p) => clear(p.x, p.z, edge + 4) && level(p)));
  scatter('tower', [beside(0.1, 7), beside(0.4, 7), beside(0.555, -8), beside(0.76, 7), beside(0.88, -7)].filter((p) => clear(p.x, p.z, edge + 3.4, 14)));
  scatter('crates', Array.from({ length: 22 }, (_, i) => beside(i / 22 + 0.01, (i % 2 ? 1 : -1) * 4.4, random() * 6)).filter((p) => clear(p.x, p.z, edge + 3)));
  scatter('hedgehog', Array.from({ length: 34 }, (_, i) => beside(i / 34, (i % 2 ? -1 : 1) * 3.4, random() * 6, 1.1)).filter((p) => clear(p.x, p.z, edge + 2.6)));

  // Stanowiska dział: kopiec, worki dookoła i chorągiewka.
  const nest = group(put(tube(3.6, 5, POST_HIGH, LOOK.bankTop, 'matte', 14), 0, POST_HIGH / 2, 0), put(tube(3.3, 3.3, 0.08, LOOK.dirt[0]!, 'matte', 14), 0, POST_HIGH + 0.02, 0), put(tube(0.05, 0.06, 4.4, white, 'matte', 6), -2.9, POST_HIGH + 2.2, 0), put(box(1.2, 0.35, 0.05, white), -2.3, POST_HIGH + 4.1, 0), put(box(1.2, 0.35, 0.05, red), -2.3, POST_HIGH + 3.75, 0));
  for (let i = 0; i < 18; i++) for (const row of [0, 1]) nest.add(put(ball(0.42, row ? '#c2a878' : '#b29768', 'matte', [1.35, 0.6, 0.85], 1), Math.cos(((i + row * 0.5) / 18) * Math.PI * 2) * 3.4, POST_HIGH + 0.2 + row * 0.38, Math.sin(((i + row * 0.5) / 18) * Math.PI * 2) * 3.4, 0, Math.PI / 2 - ((i + row * 0.5) / 18) * Math.PI * 2));
  scatter(nest, track.posts.map((p) => ({ x: p.x, z: p.y, turn: 0, size: 1 })));

  // Kibice na wale przy starcie, hopkach i agrafkach
  const crowd: { x: number; y: number; z: number; turn: number; beat: number }[] = [];
  const part = (meters: number) => (track.goal + meters) / track.length;
  const jump = [[0, 0.02, -1], [0, 0.012, 1], [part(-90), part(-24), -1], [part(-60), part(-24), 1], [part(56), part(104), -1], [part(56), part(104), 1]] as const;
  for (const [from, to, side] of track.end ? jump : [[0.965, 1.0, -1], [0.0, 0.05, -1], [0.0, 0.03, 1], [0.48, 0.51, -1], [0.655, 0.69, 1], [0.375, 0.41, 1]] as const) {
    for (let s = from * track.length; s < to * track.length; s += 1.25 + random() * 0.6) {
      const row = 1.5 + random() * 0.9;
      if (openNear(track, Math.round(s / track.step) % marks.length, side, 3)) continue;
      const p = pointAt(track, s, side * (edge + row));
      const m = marks[Math.round(s / track.step) % marks.length]!;
      crowd.push({ x: p.x, y: relief.at(p.x, p.y), z: p.y, turn: Math.atan2(m.ty * side, -m.tx * side), beat: random() * 7 });
    }
  }
  const body = matte(recruit());
  const fans = new THREE.InstancedMesh(body.geometry as THREE.BufferGeometry, body.material as THREE.Material, crowd.length);
  fans.frustumCulled = false;
  const shades = [army[2]!, '#8c9464', '#a89a6a', '#7f8a58'].map((c) => new THREE.Color(c));
  crowd.forEach((_, i) => fans.setColorAt(i, shades[i % shades.length]!));
  relief.raise(root);
  root.add(land);
  const near = large ? intoBands(root) : () => {};
  root.add(far, fans);

  const cheer = (time: number, wildness: number) => {
    crowd.forEach((c, i) => {
      const hop = Math.max(0, Math.sin(time / (150 - wildness * 50) + c.beat)) * (0.12 + wildness * 0.4);
      dummy.position.set(c.x, c.y + 0.6 + hop, c.z);
      dummy.rotation.set(0, c.turn, Math.sin(time / 210 + c.beat) * 0.12);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      fans.setMatrixAt(i, dummy.matrix);
    });
    fans.instanceMatrix.needsUpdate = true;
  };
  cheer(0, 0);
  const dispose = () => root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const material of [o.material].flat() as THREE.MeshLambertMaterial[]) {
      material.map?.dispose();
      material.dispose();
    }
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
  return { root, relief, height, cheer, near, dispose };
}

/** Niebo: gradient od góry do horyzontu. */
export function skyTexture(place: Place): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const fade = ctx.createLinearGradient(0, 0, 0, 256);
  fade.addColorStop(0, place.skyTop);
  fade.addColorStop(0.24, place.skyMid);
  fade.addColorStop(0.42, place.haze);
  fade.addColorStop(1, place.haze);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 4, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, paintLast, part, put, sign, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';
import { TEXTS } from '../data/texts.ts';
import type { Order, Pose } from '../sim/types.ts';

// Wymiary w metrach. Kolumna maszeruje w stronę kamery, czyli w stronę rosnącego z.

export const ROAD = 19;
/** Po tylu metrach ulica się powtarza. */
export const BLOCK = 66;
export const HIP = 0.62;
export const SHOULDER = 1.24;
export const ARM = 0.62;

const one = (root: THREE.Object3D): THREE.Mesh => bake(root, { only: 'matte' }).children[0] as THREE.Mesh;

/** Części rekruta. Każda jest jedną bryłą, bo cały szereg rysuje się nią naraz. */
export function recruitParts(): { leg: THREE.Mesh; torso: THREE.Mesh; head: THREE.Mesh; helmet: THREE.Mesh; arm: THREE.Mesh } {
  const leg = one(group(
    put(tube(0.15, 0.13, 0.34, LOOK.trousers, 'matte', 7), 0, -0.14, 0),
    put(tube(0.14, 0.12, 0.26, LOOK.boots, 'matte', 7), 0, -0.4, 0),
    put(ball(0.14, LOOK.boots, 'matte', [0.95, 0.7, 1.55], 1), 0, -HIP + 0.09, 0.08),
  ));
  // Mundur z magazynu, o numer za duży.
  const torso = one(group(
    lathe([[0.2, 0], [0.38, 0.02], [0.36, 0.14], [0.31, 0.24], [0.35, 0.42], [0.33, 0.6], [0.2, 0.74], [0.13, 0.78]], LOOK.uniform, 'matte', 10),
    put(lathe([[0.33, 0], [0.35, 0.04], [0.33, 0.09]], LOOK.belt, 'matte', 10), 0, 0.18, 0),
    put(box(0.12, 0.1, 0.04, '#e0b04a'), 0, 0.225, 0.33),
    put(box(0.15, 0.13, 0.05, LOOK.trousers), -0.15, 0.48, 0.29, 0, -0.45),
    put(box(0.15, 0.13, 0.05, LOOK.trousers), 0.15, 0.48, 0.29, 0, 0.45),
  ));
  // Głowa zaczyna się przy szyi. Uszy odstają, bo hełm je wypycha.
  const head = one(group(
    put(tube(0.1, 0.11, 0.14, LOOK.skin, 'matte', 7), 0, 0.02, 0),
    put(ball(0.27, LOOK.skin, 'matte', [0.95, 1.05, 0.95], 2), 0, 0.29, 0),
    put(ball(0.25, LOOK.hair, 'matte', [1, 0.7, 1], 1), 0, 0.42, -0.04),
    ...[-1, 1].flatMap((s) => [
      put(ball(0.085, LOOK.skin, 'matte', [0.5, 1.1, 0.9], 1), s * 0.28, 0.27, 0),
      put(ball(0.075, '#ffffff', 'matte', [1, 1.15, 0.5], 1), s * 0.1, 0.33, 0.215),
      put(ball(0.036, LOOK.ink, 'matte', [1, 1, 0.6], 1), s * 0.092, 0.325, 0.25),
      put(ball(0.05, LOOK.blush, 'matte', [1.2, 0.8, 0.5], 1), s * 0.17, 0.21, 0.19),
    ]),
    put(ball(0.065, LOOK.blush, 'matte', [1, 1, 1], 1), 0, 0.25, 0.27),
    put(box(0.13, 0.03, 0.03, '#8a4236'), 0, 0.135, 0.235),
  ));
  // Punkt (0, 0, 0) hełmu to czubek głowy.
  const helmet = one(group(
    put(lathe([[0.4, -0.17], [0.41, -0.14], [0.33, -0.09], [0.31, 0.02], [0.24, 0.14], [0.12, 0.2], [0.001, 0.215]], LOOK.helmet, 'matte', 10), 0, 0, 0),
    put(lathe([[0.32, 0], [0.335, 0.04], [0.32, 0.08]], LOOK.helmetBand, 'matte', 10), 0, -0.085, 0),
  ));
  // Ręka zwisa z barku. Biała rękawiczka z daleka pokazuje, dokąd sięga.
  const arm = one(group(
    limb([0, -0.02, 0], [0, -ARM + 0.14, 0], 0.095, LOOK.uniform),
    put(tube(0.115, 0.125, 0.07, LOOK.white, 'matte', 7), 0, -ARM + 0.12, 0),
    put(ball(0.135, LOOK.glove, 'matte', [1, 1, 1], 1), 0, -ARM, 0),
  ));
  return { leg, torso, head, helmet, arm };
}

const BOARD = { w: 6.6, h: 2.5 };

/** Rysunek na tablicy: strzałka i jedno słowo. Zmyłkę zdradza krzyż i inne słowo, nie kolor. */
function drawBoard(pose: Pose, trick: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1056;
  canvas.height = 400;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = trick ? '#3a3342' : LOOK.white;
  ctx.fillRect(0, 0, 1056, 400);
  ctx.strokeStyle = trick ? LOOK.white : LOOK.ink;
  ctx.lineWidth = 16;
  ctx.strokeRect(20, 20, 1016, 360);
  ctx.fillStyle = ctx.strokeStyle;
  const word = trick ? TEXTS.trick : TEXTS.board[pose]!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (pose) {
    ctx.save();
    // Strzałka stoi po tej stronie, w którą pokazuje.
    ctx.translate(pose === 2 ? 846 : 210, 200);
    ctx.rotate({ 1: Math.PI, 2: 0, 3: -Math.PI / 2, 4: Math.PI / 2 }[pose]);
    ctx.beginPath();
    for (const [x, y] of [[-118, -44], [8, -44], [8, -112], [132, 0], [8, 112], [8, 44], [-118, 44]] as const) ctx.lineTo(x, y);
    ctx.fill();
    ctx.restore();
  }
  ctx.font = '900 150px Rubik, sans-serif';
  ctx.fillText(word, pose === 2 ? 390 : pose ? 660 : 528, 210, pose ? 610 : 940);
  if (trick) {
    ctx.strokeStyle = '#ff6a5c';
    ctx.lineWidth = 34;
    ctx.beginPath();
    const x = pose === 2 ? 846 : 210;
    ctx.moveTo(x - 120, 80);
    ctx.lineTo(x + 120, 320);
    ctx.moveTo(x + 120, 80);
    ctx.lineTo(x - 120, 320);
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** Ciężarówka, która jedzie za kolumną i trzyma tablicę na zderzaku. Kierowca nic nie widzi. */
export class Truck {
  readonly root: THREE.Group;
  private readonly board: THREE.Group;
  private readonly face: THREE.MeshBasicMaterial;
  private readonly pictures = new Map<string, THREE.CanvasTexture>();

  constructor() {
    const wheel = (x: number, z: number) => put(tube(0.62, 0.62, 0.5, LOOK.ink, 'matte', 12), x, 0.62, z, 0, 0, Math.PI / 2);
    const cab = group(
      put(box(3.2, 1.5, 2, LOOK.uniform), 0, 1.75, 0.4),
      put(box(3, 1.1, 1.5, LOOK.uniform), 0, 3, 0.1),
      put(box(2.5, 0.72, 0.06, '#8fc3cf', 'shiny'), 0, 3.02, 0.87),
      put(box(0.09, 0.72, 0.09, LOOK.uniform), 0, 3.02, 0.88),
      put(box(2, 0.7, 0.08, LOOK.boots), 0, 1.75, 1.42),
      ...[-0.6, -0.2, 0.2, 0.6].map((x) => put(box(0.1, 0.62, 0.1, '#9aa08a'), x, 1.75, 1.45)),
      put(box(3.5, 0.34, 0.3, LOOK.white), 0, 0.92, 1.5),
      ...[-1.3, 0, 1.3].map((x) => put(box(0.5, 0.35, 0.31, LOOK.red), x, 0.92, 1.505)),
      ...[-1.25, 1.25].flatMap((x) => [put(tube(0.27, 0.27, 0.12, '#fff3c4', 'glow', 10), x, 1.85, 1.44, Math.PI / 2), put(tube(0.33, 0.33, 0.1, LOOK.helmetBand, 'matte', 10), x, 1.85, 1.41, Math.PI / 2)]),
      put(box(3.4, 0.4, 5, LOOK.trousers), 0, 1.2, -2.6),
      wheel(-1.5, 0.5), wheel(1.5, 0.5), wheel(-1.5, -3.6), wheel(1.5, -3.6),
      ...[-2.4, 2.4].map((x) => limb([x * 0.5, 1, 1.62], [x, 3.4, 1.72], 0.09, LOOK.trunk)),
    );
    this.face = new THREE.MeshBasicMaterial({ toneMapped: false });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w, BOARD.h), this.face);
    front.position.z = 0.09;
    this.board = put(group(bake(group(box(BOARD.w + 0.24, BOARD.h + 0.24, 0.14, LOOK.trunk))), front), 0, 3.62, 1.86);
    this.root = group(bake(cab), this.board);
  }

  /** `now` to tick z ułamkiem. Tablica przekręca się tak szybko, żeby nie zabierać czasu na czytanie. */
  show(order: Order, now: number, calm: boolean): void {
    const key = `${order.pose}${order.trick}`;
    let map = this.pictures.get(key);
    if (!map) this.pictures.set(key, (map = drawBoard(order.pose, order.trick)));
    if (this.face.map !== map) {
      this.face.map = map;
      this.face.needsUpdate = true;
    }
    const t = Math.min(1, Math.max(0, (now - order.at) / 8));
    this.board.rotation.x = calm || !order.number ? 0 : (1 - t) * (1 - t) * -1.3;
    const pop = calm || !order.number ? 0 : Math.max(0, 1 - (now - order.at) / 16);
    this.board.scale.setScalar(1 + pop * 0.12);
  }

  /** Rogi tablicy, które mają się zmieścić na ekranie. */
  static readonly top = 3.62 + BOARD.h / 2;
  static readonly half = BOARD.w / 2;
}

/** Kostka z ziarnem, żeby ulica za każdym razem wyglądała tak samo. */
function dice(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function house(w: number, h: number, color: string, shop: readonly [string, string], random: () => number): THREE.Group {
  const g = group(
    put(box(w, h, 5, color), 0, h / 2, -2.5),
    put(box(w + 0.3, 0.35, 5.3, LOOK.curb), 0, h, -2.5),
    put(box(w + 0.1, 0.22, 0.2, LOOK.curb), 0, 3.5, 0.08),
    put(box(w * 0.7, 2.1, 0.08, '#5d6f7c'), -w * 0.1, 1.35, 0.02),
    put(box(1.1, 2.5, 0.1, LOOK.trunk), w * 0.36, 1.25, 0.03),
  );
  const columns = Math.floor(w / 1.9);
  for (let floor = 0; floor < Math.floor((h - 4) / 2.6); floor++) for (let i = 0; i < columns; i++) {
    const x = (i - (columns - 1) / 2) * 1.9;
    const y = 5.1 + floor * 2.6;
    g.add(put(box(1.15, 1.6, 0.1, LOOK.curb), x, y, 0.02), put(box(0.9, 1.35, 0.1, random() < 0.3 ? '#f3d58b' : '#5d7484'), x, y, 0.05));
    if (random() < 0.24) g.add(put(limb([0, 0, 0], [0, 1.2, 0.7], 0.03, LOOK.trunk), x, y - 0.5, 0.1), put(box(0.72, 0.26, 0.03, LOOK.white), x + 0.36, y + 0.72, 0.82), put(box(0.72, 0.26, 0.03, LOOK.red), x + 0.36, y + 0.46, 0.82));
  }
  const root = group(bake(g));
  root.add(put(sign(Math.min(w * 0.72, 4.6), 0.92, '#3c3547', '#ffe9b8', [[shop[0], 0.44], [shop[1], 0.27]], false), -w * 0.1, 2.95, 0.09));
  return root;
}

/** Ktoś, kto przyszedł popatrzeć. Stoi nieruchomo i ma płaszcz w zgaszonym kolorze, żeby nie odciągać oczu od kolumny. */
function onlooker(random: () => number): THREE.Group {
  const coat = LOOK.coats[Math.floor(random() * LOOK.coats.length)]!;
  const tall = 0.85 + random() * 0.25;
  const g = group(
    lathe([[0.3, 0], [0.33, 0.3], [0.27, 0.9], [0.14, 1.15]], coat, 'matte', 7),
    put(ball(0.21, LOOK.skin, 'matte', [1, 1.1, 1], 1), 0, 1.36, 0),
    put(ball(0.23, random() < 0.5 ? '#6b5a56' : '#a8a2a0', 'matte', [1, 0.75, 1], 1), 0, 1.48, -0.04),
  );
  if (random() < 0.4) g.add(limb([0.24, 1, 0], [0.42, 1.55, 0.12], 0.06, coat), limb([0.42, 1.5, 0.12], [0.46, 2, 0.14], 0.018, LOOK.trunk), put(box(0.4, 0.13, 0.02, LOOK.white), 0.66, 1.94, 0.14), put(box(0.4, 0.13, 0.02, LOOK.red), 0.66, 1.81, 0.14));
  g.scale.setScalar(tall);
  return g;
}

function tree(random: () => number): THREE.Group {
  const g = group(limb([0, 0, 0], [0.05, 2.2, 0], 0.13, LOOK.trunk));
  for (let i = 0; i < 4; i++) g.add(put(ball(0.7 + random() * 0.35, LOOK.leaf, 'matte', [1, 0.9, 1], 1), (random() - 0.5) * 1.1, 2.8 + random() * 1, (random() - 0.5) * 1.1));
  return g;
}

/** Jeden kwartał ulicy, od z = 0 w głąb. Dwa takie same jadą jeden za drugim. */
export function blockModel(): THREE.Group {
  const random = dice(77);
  const root = group();
  const flat = group();
  const slab = 3.3;
  for (let z = 0; z < BLOCK - 0.1; z += slab) {
    for (let x = -ROAD / 2; x < ROAD / 2 - 0.1; x += ROAD / 5) flat.add(put(part(new THREE.PlaneGeometry(ROAD / 5 - 0.07, slab - 0.07).rotateX(-Math.PI / 2), random() < 0.16 ? LOOK.roadDark : LOOK.road), x + ROAD / 10, 0.01, -z - slab / 2));
    for (const s of [-1, 1]) flat.add(
      put(box(0.4, 0.2, slab - 0.05, LOOK.curb), s * (ROAD / 2 + 0.2), 0.1, -z - slab / 2),
      put(box(5, 0.16, slab, LOOK.pavement), s * (ROAD / 2 + 2.9), 0.08, -z - slab / 2),
    );
  }
  flat.add(put(part(new THREE.PlaneGeometry(ROAD, BLOCK).rotateX(-Math.PI / 2), '#a8977c'), 0, 0, -BLOCK / 2));
  for (const s of [-1, 1]) {
    for (let z = 5; z < BLOCK; z += 11) flat.add(put(tree(random), s * (ROAD / 2 + 1.1), 0.15, -z));
    for (let z = 1; z < BLOCK; z += 1 + random() * 1.5) flat.add(put(onlooker(random), s * (ROAD / 2 + 1.5 + random() * 1.9), 0.16, -z, 0, -s * (Math.PI / 2 - 0.4)));
    let z = 0;
    for (let i = 0; i < 6; i++) {
      const w = 11;
      const home = house(w - 0.15, 8.5 + Math.floor(random() * 3) * 1.4, LOOK.houses[(i * 2 + (s > 0 ? 1 : 0) + (i > 2 ? 1 : 0)) % 6]!, TEXTS.shops[(i + (s > 0 ? 3 : 0)) % 6]!, random);
      root.add(put(home, s * (ROAD / 2 + 5.4), 0, -z - w / 2, 0, -s * Math.PI / 2));
      z += w;
    }
    const cloth = sign(8, 1.7, LOOK.red, '#fff3dc', [[TEXTS.banner[0], 0.42], [TEXTS.banner[1], 0.26]], false);
    root.add(put(cloth, s * (ROAD / 2 + 5.2), 5.1, s > 0 ? -27.5 : -49.5, 0, -s * Math.PI / 2));
  }
  root.add(paintLast(bake(flat, { vary: 0.03 })));
  return root;
}

/** Obwódka na jezdni pod Twoim rekrutem. */
export function ringModel(gold: string): THREE.Group {
  const flat = (inner: number, outer: number, color: string, y: number) => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    mesh.position.y = y;
    return mesh;
  };
  return group(flat(0.5, 0.76, LOOK.ink, 0.04), flat(0.54, 0.72, gold, 0.05));
}


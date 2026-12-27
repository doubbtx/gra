import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, paintLast, part, put, sign, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';
import { TEXTS } from '../data/texts.ts';
import type { Pose, Show } from '../sim/types.ts';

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

const W = 1056;
const H = 400;
/** W którą stronę obraca się strzałkę narysowaną w prawo. */
const TURN: Record<Pose, number> = { 0: 0, 1: Math.PI, 2: 0, 3: -Math.PI / 2, 4: Math.PI / 2 };

function arrow(ctx: CanvasRenderingContext2D, pose: Pose, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(TURN[pose]);
  ctx.scale(size, size);
  ctx.beginPath();
  for (const [px, py] of [[-118, -44], [8, -44], [8, -112], [132, 0], [8, 112], [8, 44], [-118, 44]] as const) ctx.lineTo(px, py);
  ctx.closePath();
  ctx.restore();
}

/** Co jest na tablicy. Z tych pól wynika cały rysunek, więc taki sam rysuje się raz. */
type Sheet = { pose: Pose; trick: boolean; next: Pose; done: Pose; chalk: boolean; kind: number; title: boolean };

function sheetOf({ order, chalk, kind, phase }: Show): Sheet {
  if (chalk) return { pose: chalk.pose, trick: false, next: 0, done: 0, chalk: true, kind: 0, title: false };
  return { pose: order.pose, trick: order.trick, next: order.next, done: order.done, chalk: false, kind, title: phase === 'countdown' };
}

/** Rysunek na tablicy: strzałka i jedno słowo. Zmyłkę zdradza krzyż i inne słowo, nie kolor. */
function drawBoard(sheet: Sheet): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (sheet.chalk) drawChalk(ctx, sheet.pose);
  else drawOrder(ctx, sheet);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function drawOrder(ctx: CanvasRenderingContext2D, { pose, trick, next, done, kind, title }: Sheet): void {
  const { name, rule, strip } = TEXTS.kinds[kind]!;
  ctx.fillStyle = trick ? '#3a3342' : LOOK.white;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = trick ? LOOK.white : LOOK.ink;
  ctx.lineWidth = 16;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.fillStyle = ctx.strokeStyle;
  if (title) {
    ctx.font = '900 138px Rubik, sans-serif';
    ctx.fillText(name, W / 2, 152, 940);
    ctx.font = '700 62px Rubik, sans-serif';
    ctx.fillText(rule, W / 2, 288, 950);
    return;
  }
  if (next || done) {
    // Para: jedynka z lewej, dwójka z prawej. Świeci ta, która teraz obowiązuje.
    for (const [i, one] of [done || pose, next || pose].entries()) {
      const left = 28 + i * (W / 2 - 28);
      const now = done ? i === 1 : i === 0;
      ctx.fillStyle = now ? LOOK.ink : LOOK.white;
      if (now) ctx.fillRect(left, 28, W / 2 - 28, H - 56);
      ctx.fillStyle = now ? '#ffbf3a' : '#b7ab9d';
      ctx.font = '900 92px Rubik, sans-serif';
      ctx.fillText(String(i + 1), left + 60, 108);
      ctx.fillStyle = now ? LOOK.white : '#b7ab9d';
      arrow(ctx, one, left + 270, 158, 0.86);
      ctx.fill();
      ctx.font = '900 78px Rubik, sans-serif';
      ctx.fillText(TEXTS.board[one]!, left + 250, 318, 440);
    }
    return;
  }
  // Pasek z zasadą zabiera dół tablicy, więc komenda jest wtedy trochę mniejsza.
  const y = strip ? 164 : 200;
  const size = strip ? 0.84 : 1;
  const at = pose === 2 ? 846 : 210;
  if (pose) {
    // Strzałka stoi po tej stronie, w którą pokazuje.
    arrow(ctx, pose, at, y, size);
    ctx.fill();
  }
  ctx.font = `900 ${Math.round(150 * size)}px Rubik, sans-serif`;
  ctx.fillText(trick ? TEXTS.trick : TEXTS.board[pose]!, pose === 2 ? 390 : pose ? 660 : W / 2, y + 10, pose ? 610 : 940);
  if (trick) {
    ctx.strokeStyle = '#ff6a5c';
    ctx.lineWidth = 34;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(at - s * 120 * size, y - 120 * size);
      ctx.lineTo(at + s * 120 * size, y + 120 * size);
    }
    ctx.stroke();
  }
  if (!strip) return;
  ctx.fillStyle = LOOK.red;
  ctx.fillRect(28, 296, W - 56, 76);
  ctx.fillStyle = LOOK.white;
  ctx.font = '800 56px Rubik, sans-serif';
  ctx.fillText(strip, W / 2, 336, 960);
}

/** Napis kredą na szkolnej tablicy: krzywo, cienką kreską, z błędem. */
function drawChalk(ctx: CanvasRenderingContext2D, pose: Pose): void {
  const random = dice(31 + pose);
  ctx.fillStyle = '#2f4a3f';
  ctx.fillRect(0, 0, W, H);
  // Ślady po gąbce
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = `rgba(233, 240, 226, ${0.02 + random() * 0.035})`;
    ctx.beginPath();
    ctx.ellipse(random() * W, random() * H, 120 + random() * 170, 22 + random() * 34, (random() - 0.5) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  const at = pose === 2 ? 836 : 214;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(244, 246, 236, 0.62)';
  ctx.font = '700 132px Rubik, sans-serif';
  // Każda kreska idzie kilka razy, za każdym trochę obok.
  for (let i = 0; i < 5; i++) {
    const [dx, dy] = [(random() - 0.5) * 9, (random() - 0.5) * 9];
    ctx.save();
    ctx.translate(at + dx, 200 + dy);
    ctx.rotate((random() - 0.5) * 0.05 - 0.06);
    arrow(ctx, pose, 0, 0, 0.98);
    ctx.lineWidth = 5 + random() * 3;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate((pose === 2 ? 392 : 662) + dx * 0.7, 214 + dy * 0.7);
    ctx.rotate(-0.06);
    ctx.lineWidth = 4;
    ctx.strokeText(TEXTS.chalk[pose]!, 0, 0, 600);
    ctx.fillStyle = 'rgba(244, 246, 236, 0.17)';
    ctx.fillText(TEXTS.chalk[pose]!, 0, 0, 600);
    ctx.restore();
  }
  // Kreda się sypie
  ctx.fillStyle = '#2f4a3f';
  for (let i = 0; i < 900; i++) ctx.fillRect(random() * W, random() * H, 2 + random() * 4, 2 + random() * 3);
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
  show(show: Show, now: number, calm: boolean): void {
    const { order, chalk } = show;
    const sheet = sheetOf(show);
    const key = Object.values(sheet).join();
    let map = this.pictures.get(key);
    if (!map) this.pictures.set(key, (map = drawBoard(sheet)));
    if (this.face.map !== map) {
      this.face.map = map;
      this.face.needsUpdate = true;
    }
    const since = now - (chalk?.at ?? order.at);
    const t = Math.min(1, Math.max(0, since / 8));
    this.board.rotation.x = calm || !order.number ? 0 : (1 - t) * (1 - t) * -1.3;
    const pop = calm || !order.number ? 0 : Math.max(0, 1 - since / 16);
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

/** Oficer na inspekcji: brzuch, wąsy, białe rękawiczki i tabliczka, żeby nikt nie zapomniał o czapce. */
export class Inspector {
  readonly root: THREE.Group;
  /** Dywan zaczyna się przy oficerze i idzie w głąb. Długość ustawia się skalą. */
  readonly carpet: THREE.Group;
  private readonly body: THREE.Group;
  private readonly legs: THREE.Group[];

  constructor() {
    const coat = '#8f2430';
    const gold = '#e0b04a';
    const leg = () => bake(group(put(tube(0.13, 0.11, 0.5, '#2f3a55', 'matte', 8), 0, -0.25, 0), put(tube(0.12, 0.11, 0.3, LOOK.ink, 'shiny', 8), 0, -0.6, 0), put(ball(0.15, LOOK.ink, 'shiny', [0.9, 0.6, 1.6], 1), 0, -0.74, 0.08)));
    this.legs = [-1, 1].map((s) => put(group(leg()), s * 0.17, 0.82, 0));
    const torso = bake(group(
      lathe([[0.26, 0], [0.48, 0.1], [0.52, 0.34], [0.42, 0.62], [0.34, 0.78], [0.14, 0.9]], coat, 'matte', 12),
      put(lathe([[0.5, 0], [0.53, 0.05], [0.5, 0.1]], LOOK.white, 'matte', 12), 0, 0.26, 0),
      put(box(0.16, 0.13, 0.05, gold, 'shiny'), 0, 0.31, 0.52),
      ...[-1, 1].flatMap((s) => [
        put(box(0.3, 0.07, 0.2, gold, 'shiny'), s * 0.36, 0.78, 0, 0, 0, -s * 0.25),
        put(ball(0.035, gold, 'shiny'), s * 0.12, 0.6, 0.41), put(ball(0.035, gold, 'shiny'), s * 0.13, 0.46, 0.49),
      ]),
      ...[0, 1, 2].map((i) => put(box(0.08, 0.11, 0.03, [gold, LOOK.red, '#5b8bd0'][i]!), 0.16 + i * 0.09, 0.64, 0.36 - i * 0.05)),
      put(ball(0.27, LOOK.skin, 'matte', [1, 1.05, 0.95], 2), 0, 1.14, 0),
      put(ball(0.09, '#e07a5c', 'matte', [1, 0.9, 1], 1), 0, 1.12, 0.27),
      ...[-1, 1].flatMap((s) => [
        put(ball(0.05, LOOK.ink, 'matte', [1, 1.2, 0.5], 1), s * 0.1, 1.22, 0.23),
        put(ball(0.13, '#6b5a56', 'matte', [1.5, 0.45, 0.6], 1), s * 0.14, 1.03, 0.24, 0, 0, -s * 0.35),
      ]),
      // Czapka z wielkim denkiem
      put(tube(0.29, 0.28, 0.16, coat, 'matte', 14), 0, 1.38, 0), put(tube(0.46, 0.32, 0.14, coat, 'matte', 14), 0, 1.52, 0), put(tube(0.44, 0.46, 0.04, '#a5303d', 'matte', 14), 0, 1.6, 0),
      put(ball(0.27, LOOK.ink, 'shiny', [1.05, 0.12, 0.8], 1), 0, 1.31, 0.2), put(ball(0.07, gold, 'shiny', [1, 1.2, 0.6], 1), 0, 1.42, 0.3),
      // Ręce za plecami, jak to na inspekcji
      limb([-0.4, 0.72, 0], [-0.5, 0.34, -0.24], 0.1, coat), limb([-0.5, 0.34, -0.24], [-0.08, 0.24, -0.5], 0.09, coat), put(ball(0.11, LOOK.glove, 'matte', [1, 1, 1], 1), -0.04, 0.24, -0.52),
      limb([0.4, 0.72, 0], [0.62, 0.98, 0.1], 0.1, coat), put(ball(0.12, LOOK.glove, 'matte', [1, 1, 1], 1), 0.66, 1.06, 0.12),
    ));
    this.body = group(put(torso, 0, 0.78, 0), ...this.legs);
    // Tabliczka zawsze patrzy w kamerę, choćby oficer stał do niej tyłem.
    const plate = group(bake(group(limb([0, -0.75, 0], [0, 0.4, 0], 0.035, LOOK.trunk), put(box(1.5, 0.56, 0.06, LOOK.trunk), 0, 0.62, -0.01))), put(sign(1.42, 0.48, LOOK.white, LOOK.red, [[TEXTS.hats, 0.62]], false), 0, 0.62, 0.03));
    this.root = group(this.body, put(plate, 0.68, 2.05, 0));
    this.root.scale.setScalar(0.92);
    this.carpet = group();
    for (const [w, color, y] of [[1.5, '#e0b04a', 0], [1.32, '#b3202c', 0.006]] as const) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, 1).rotateX(-Math.PI / 2).translate(0, y, -0.5), new THREE.MeshLambertMaterial({ color }));
      strip.receiveShadow = true;
      this.carpet.add(strip);
    }
  }

  /** `way` to −1 w lewo, 1 w prawo, a 0, gdy stoi przodem do kolumny. */
  pose(way: number, now: number, calm: boolean): void {
    this.body.rotation.y = way ? (way * Math.PI) / 2 : Math.PI;
    const step = way && !calm ? Math.sin(now / 4.6) : 0;
    this.legs.forEach((leg, i) => (leg.rotation.x = (i ? 1 : -1) * step * 0.6));
    this.root.position.y = way && !calm ? Math.abs(Math.cos(now / 4.6)) * 0.05 : 0;
  }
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


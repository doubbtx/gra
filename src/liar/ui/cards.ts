import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CARD, LOOK, SUITS } from '../data/look.ts';
import { COOK } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';

const W = CARD.px;
const H = Math.round((W * CARD.h) / CARD.w);
const INK = '#241f2b';
/** Pole atlasu z odwrotem karty. */
const BACK = 4;

function sheet(back: string): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, W, H);
  ctx.lineJoin = ctx.lineCap = 'round';
  return [canvas, ctx];
}

function edge(ctx: CanvasRenderingContext2D): void {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.roundRect(4, 4, W - 8, H - 8, 26);
  ctx.stroke();
}

/** Przód karty: naramiennik z dystynkcjami, a u kucharza czapka i chochla. */
function face(rank: number): HTMLCanvasElement {
  const { cloth, back } = SUITS[rank]!;
  const [canvas, ctx] = sheet(back);
  const line = (width: number, color: string, points: readonly (readonly [number, number])[]) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };
  const mid = W / 2;
  ctx.fillStyle = cloth;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 11;
  if (rank === COOK) {
    line(24, INK, [[196, 88], [82, 268]]);
    line(12, LOOK.steel, [[196, 88], [82, 268]]);
    ctx.fillStyle = LOOK.steel;
    ctx.lineWidth = 11;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.ellipse(74, 272, 33, 26, 0.5, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(78, 216);
    ctx.lineTo(74, 156);
    ctx.bezierCurveTo(26, 146, 38, 78, 88, 90);
    ctx.bezierCurveTo(102, 42, 156, 42, 170, 90);
    ctx.bezierCurveTo(220, 78, 230, 146, 182, 156);
    ctx.lineTo(178, 216);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    line(9, INK, [[80, 188], [176, 188]]);
  } else {
    // Naramiennik zwężony u góry, z guzikiem.
    ctx.beginPath();
    ctx.moveTo(62, 274);
    ctx.lineTo(62, 92);
    ctx.lineTo(mid, 42);
    ctx.lineTo(W - 62, 92);
    ctx.lineTo(W - 62, 274);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = LOOK.brass;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(mid, 86, 15, 0, 7);
    ctx.fill();
    ctx.stroke();
    if (rank === 1) for (const y of [246, 206, 166]) for (const [width, color] of [[24, INK], [12, LOOK.brass]] as const) line(width, color, [[84, y], [mid, y - 30], [W - 84, y]]);
    if (rank === 2) {
      const wave = Array.from({ length: 9 }, (_, i) => [78 + i * 12.5, i % 2 ? 224 : 252] as const);
      for (const [width, color] of [[20, INK], [10, LOOK.brass]] as const) line(width, color, wave);
      for (const [x, y, r] of [[mid, 140, 25], [101, 187, 20], [155, 187, 20]] as const) star(ctx, x, y, r);
    }
  }
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.font = '800 37px Rubik, sans-serif';
  ctx.fillText(TEXTS.cards[rank]!, mid, H - 34, W - 40);
  edge(ctx);
  return canvas;
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const far = i % 2 ? r * 0.46 : r;
    ctx.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
  }
  ctx.closePath();
  ctx.fillStyle = LOOK.brass;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.fill();
}

/** Odwrót: bordowa krata i gwiazda, bez śladu tego, co jest po drugiej stronie. */
function reverse(): HTMLCanvasElement {
  const [canvas, ctx] = sheet('#a32a30');
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(28, 28, W - 56, H - 56, 14);
  ctx.fillStyle = '#c23a3a';
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = '#e9b04c';
  ctx.lineWidth = 5;
  for (let i = -12; i < 22; i++) for (const way of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(i * 34, way > 0 ? 0 : H);
    ctx.lineTo(i * 34 + H * 0.7, way > 0 ? H : 0);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#f7eedf';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(28, 28, W - 56, H - 56, 14);
  ctx.stroke();
  ctx.fillStyle = '#f7eedf';
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 58, 0, 7);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.stroke();
  star(ctx, W / 2, H / 2 + 3, 42);
  edge(ctx);
  return canvas;
}

export type CardArt = {
  /** Obrazki na kartki na ekranie, w kolejności stopni. */
  pictures: string[];
  /** Karta do świata: przód patrzy w +z, a tył w -z. `blank` ma z obu stron odwrót. */
  faces: THREE.BufferGeometry[];
  blank: THREE.BufferGeometry;
  material: THREE.Material;
};

/** Cała talia na jednym obrazku, żeby karty nie kosztowały po osobnej teksturze. */
export function drawCards(): CardArt {
  const tiles = [0, 1, 2, COOK].map(face).concat(reverse());
  const atlas = document.createElement('canvas');
  atlas.width = W * tiles.length;
  atlas.height = H;
  const ctx = atlas.getContext('2d')!;
  tiles.forEach((tile, i) => ctx.drawImage(tile, i * W, 0));
  const map = new THREE.CanvasTexture(atlas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const { w, h, round } = CARD;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + round, -h / 2).lineTo(w / 2 - round, -h / 2).absarc(w / 2 - round, -h / 2 + round, round, -Math.PI / 2, 0, false);
  shape.lineTo(w / 2, h / 2 - round).absarc(w / 2 - round, h / 2 - round, round, 0, Math.PI / 2, false);
  shape.lineTo(-w / 2 + round, h / 2).absarc(-w / 2 + round, h / 2 - round, round, Math.PI / 2, Math.PI, false);
  shape.lineTo(-w / 2, -h / 2 + round).absarc(-w / 2 + round, -h / 2 + round, round, Math.PI, Math.PI * 1.5, false);
  const side = (tile: number, turned: boolean) => {
    const geometry = new THREE.ShapeGeometry(shape, 4);
    const at = geometry.attributes.position!;
    const uv = geometry.attributes.uv!;
    for (let i = 0; i < at.count; i++) uv.setXY(i, (tile + (at.getX(i) + w / 2) / w) / tiles.length, (at.getY(i) + h / 2) / h);
    geometry.translate(0, 0, 0.003);
    return turned ? geometry.rotateY(Math.PI) : geometry;
  };
  const card = (tile: number) => mergeGeometries([side(tile, false), side(BACK, true)])!;
  return { pictures: tiles.slice(0, 4).map((tile) => tile.toDataURL()), faces: [0, 1, 2, COOK].map(card), blank: card(BACK), material: new THREE.MeshLambertMaterial({ map }) };
}

import * as THREE from 'three';
import type { Place } from '../data/look.ts';
import { edgeAt } from '../sim/track.ts';
import type { Point, Track } from '../sim/types.ts';
import { randomFrom, Sheet } from './sheet.ts';

/** Oczko siatki terenu w metrach i o tyle metrów wystaje ona poza trasę. */
const CELL = 2.5;
const MARGIN = 52;
/** Pole poza trasą leży odrobinę niżej niż droga, żeby się z nią nie zlewało. */
const FLAT = -0.03;
/** Szerokość wału razem z podnóżem. */
export const BANK_FOOT = 2.4;

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Czy przy tym punkcie trasy, o tyle punktów w przód i w tył, z tej strony jest przepaść. */
export function openNear(track: Track, i: number, side: -1 | 1, reach: number): boolean {
  const n = track.marks.length;
  for (let k = -reach; k <= reach; k++) if (track.marks[(i + k + n) % n]![side < 0 ? 'left' : 'right']) return true;
  return false;
}

/** Wysokość terenu obok drogi. Przepaść zaczyna się przy krawędzi urwiska, a kończy łagodnym brzegiem przed najbliższym wałem albo stanowiskiem działa. */
export function terrainOf(track: Track, place: Place): (x: number, z: number) => number {
  const { marks, half, verge, step } = track;
  const firm: (Point & { r: number })[] = track.posts.map((p) => ({ ...p, r: 6 }));
  const brink: (Point & { nx: number; ny: number; whole: boolean })[] = [];
  marks.forEach((m, i) => {
    const inGap = track.gaps.some((g) => i * step > g.from - 0.1 && i * step < g.to + 0.1);
    if (inGap) brink.push({ x: m.x, y: m.y, nx: 0, ny: 0, whole: true });
    for (const side of [-1, 1] as const) {
      const [nx, ny] = [-m.ty * side, m.tx * side];
      if (m[side < 0 ? 'left' : 'right']) {
        const e = edgeAt(track, i, side);
        brink.push({ x: m.x + nx * e, y: m.y + ny * e, nx, ny, whole: false });
      } else if (!openNear(track, i, side, 3)) for (const e of [half, half + verge + BANK_FOOT]) firm.push({ x: m.x + nx * e, y: m.y + ny * e, r: 1 });
    }
  });
  return (x, z) => {
    let pit = Infinity;
    for (const b of brink) {
      const [dx, dy] = [x - b.x, z - b.y];
      const far = dx * dx + dy * dy;
      // Pod samą drogą też jest pusto, ale za drogą, po drugiej stronie, zostaje zwykłe pole.
      if (far < pit && (b.whole || dx * b.nx + dy * b.ny > -4.5)) pit = far;
    }
    const cut = 1 - smooth(place.wide * 0.65, place.wide, Math.sqrt(pit));
    if (cut <= 0) return FLAT;
    let near = Infinity;
    for (const f of firm) near = Math.min(near, Math.sqrt((x - f.x) * (x - f.x) + (z - f.y) * (z - f.y)) - f.r);
    return FLAT - place.deep * cut * smooth(0.5, 8, near);
  };
}

/** Teren z wyrobiskami, woda na dnie i pole aż po horyzont. */
export function terrainMesh(track: Track, place: Place, height: (x: number, z: number) => number): THREE.Object3D {
  const root = new THREE.Group();
  const sheet = new Sheet();
  const random = randomFrom(29);
  const [xs, ys] = [track.marks.map((m) => m.x), track.marks.map((m) => m.y)];
  const [left, top] = [Math.min(...xs) - MARGIN, Math.min(...ys) - MARGIN];
  const [columns, rows] = [Math.ceil((Math.max(...xs) + MARGIN - left) / CELL), Math.ceil((Math.max(...ys) + MARGIN - top) / CELL)];
  const at: number[][] = [];
  for (let j = 0; j <= rows; j++) {
    at.push([]);
    for (let i = 0; i <= columns; i++) {
      const edge = i === 0 || j === 0 || i === columns || j === rows;
      const y = edge ? FLAT : height(left + i * CELL, top + j * CELL);
      // Skarpa jest poszarpana, a płaskie pole zostaje płaskie.
      at[j]!.push(y > FLAT - 0.05 ? FLAT : y + (random() - 0.5) * Math.min(1.6, -y * 0.3));
    }
  }
  const spot = (i: number, j: number) => new THREE.Vector3(left + i * CELL, at[j]![i]!, top + j * CELL);
  const paint = (y: number) => (y > -0.5 ? place.field : place.water !== null && y < place.water - 0.4 ? place.bed : place.rock[Math.floor(random() * place.rock.length)]!);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const flat = (k: number) => at[j]![k] === FLAT && at[j]![k + 1] === FLAT && at[j + 1]![k] === FLAT && at[j + 1]![k + 1] === FLAT;
      // Płaskie oczka w jednym rzędzie to jeden długi prostokąt.
      let end = i;
      while (end < columns && flat(end)) end++;
      if (end > i) {
        sheet.quad(spot(i, j), spot(i, j + 1), spot(end, j + 1), spot(end, j), place.field);
        i = end - 1;
        continue;
      }
      const [a, b, c, d] = [spot(i, j), spot(i, j + 1), spot(i + 1, j + 1), spot(i + 1, j)];
      sheet.triangle(a, b, c, paint((a.y + b.y + c.y) / 3), 0.92 + random() * 0.14);
      sheet.triangle(a, c, d, paint((a.y + c.y + d.y) / 3), 0.92 + random() * 0.14);
    }
  }
  const [right, bottom, far] = [left + columns * CELL, top + rows * CELL, 520];
  const strip = (x0: number, z0: number, x1: number, z1: number) => sheet.quad(new THREE.Vector3(x0, FLAT, z0), new THREE.Vector3(x0, FLAT, z1), new THREE.Vector3(x1, FLAT, z1), new THREE.Vector3(x1, FLAT, z0), place.field);
  strip(left - far, top - far, right + far, top);
  strip(left - far, bottom, right + far, bottom + far);
  strip(left - far, top, left, bottom);
  strip(right, top, right + far, bottom);
  root.add(sheet.mesh());
  if (place.water !== null) {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(right - left, bottom - top).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: place.sea, transparent: true, opacity: 0.86 }));
    water.position.set((left + right) / 2, place.water, (top + bottom) / 2);
    root.add(water);
  }
  return root;
}

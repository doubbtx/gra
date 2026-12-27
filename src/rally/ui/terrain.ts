import * as THREE from 'three';
import type { Place } from '../data/look.ts';
import { edgeAt } from '../sim/track.ts';
import type { Point, Track } from '../sim/types.ts';
import type { Relief } from './relief.ts';
import { randomFrom, Sheet } from './sheet.ts';

/** Oczko siatki terenu w metrach i o tyle metrów wystaje ona poza trasę. */
const CELL = 2.5;
/** Na bardzo długiej trasie oczka są większe, żeby nie zrobiło się ich za dużo. */
const WIDE_CELL = 3.4;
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
export function terrainOf(track: Track, place: Place, hilly: boolean): (x: number, z: number) => number {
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
  // Na zboczu teren chowa się głębiej pod drogę, bo na górkach grubsza siatka przebiłaby się przez nią.
  const base = (x: number, z: number) => {
    if (!hilly) return FLAT;
    let least = Infinity;
    for (const m of marks) least = Math.min(least, (m.x - x) * (m.x - x) + (m.y - z) * (m.y - z));
    return FLAT - 0.8 * (1 - smooth(half + verge + 0.6, half + verge + 3.4, Math.sqrt(least)));
  };
  return (x, z) => {
    let pit = Infinity;
    for (const b of brink) {
      const [dx, dy] = [x - b.x, z - b.y];
      const far = dx * dx + dy * dy;
      // Pod samą drogą też jest pusto, ale za drogą, po drugiej stronie, zostaje zwykłe pole.
      if (far < pit && (b.whole || dx * b.nx + dy * b.ny > -4.5)) pit = far;
    }
    const cut = 1 - smooth(place.wide * 0.65, place.wide, Math.sqrt(pit));
    if (cut <= 0) return base(x, z);
    let near = Infinity;
    for (const f of firm) near = Math.min(near, Math.sqrt((x - f.x) * (x - f.x) + (z - f.y) * (z - f.y)) - f.r);
    return base(x, z) - place.deep * cut * smooth(0.5, 8, near);
  };
}

/** Teren z wyrobiskami, woda na dnie i pole aż po horyzont. */
export function terrainMesh(track: Track, place: Place, height: (x: number, z: number) => number, relief: Relief): THREE.Object3D {
  const root = new THREE.Group();
  const sheet = new Sheet();
  const random = randomFrom(29);
  const [xs, ys] = [track.marks.map((m) => m.x), track.marks.map((m) => m.y)];
  const [left, top] = [Math.min(...xs) - MARGIN, Math.min(...ys) - MARGIN];
  const [wide, long] = [Math.max(...xs) + MARGIN - left, Math.max(...ys) + MARGIN - top];
  const cell = wide * long > 120_000 ? WIDE_CELL : CELL;
  const [columns, rows] = [Math.ceil(wide / cell), Math.ceil(long / cell)];
  const at: number[][] = [];
  for (let j = 0; j <= rows; j++) {
    at.push([]);
    for (let i = 0; i <= columns; i++) {
      const edge = i === 0 || j === 0 || i === columns || j === rows;
      const y = edge ? FLAT : height(left + i * cell, top + j * cell);
      // Skarpa jest poszarpana, a płaskie pole zostaje płaskie.
      at[j]!.push(y > FLAT - 0.05 ? FLAT : y > -1 ? y : y + (random() - 0.5) * Math.min(1.6, -y * 0.3));
    }
  }
  const spot = (i: number, j: number) => new THREE.Vector3(left + i * cell, at[j]![i]!, top + j * cell);
  // Na zboczu pole ma łaty, a tam, gdzie jest naprawdę stromo, wychodzi skała.
  const blotch = (x: number, z: number) => Math.sin(x * 0.071 + Math.sin(z * 0.05) * 1.7) + Math.sin(z * 0.083 + Math.sin(x * 0.043) * 2.1);
  const slope = (x: number, z: number) => {
    if (relief.steep(x, z, 4) > 0.6) return place.rock[Math.floor(random() * place.rock.length)]!;
    const b = blotch(x, z);
    return b > 1 ? place.patches[0]! : b < -1.1 ? place.patches[1]! : b > 0.35 && b < 0.5 ? place.patches[2]! : place.field;
  };
  const paint = (y: number, x: number, z: number) => (y > -1 && !relief.flat ? slope(x, z) : y > -0.5 ? place.field : place.water !== null && y < place.water - 0.4 ? place.bed : place.rock[Math.floor(random() * place.rock.length)]!);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const flat = (k: number) => at[j]![k] === FLAT && at[j]![k + 1] === FLAT && at[j + 1]![k] === FLAT && at[j + 1]![k + 1] === FLAT;
      // Płaskie oczka w jednym rzędzie to jeden długi prostokąt.
      let end = i;
      while (relief.flat && end < columns && flat(end)) end++;
      if (end > i) {
        sheet.quad(spot(i, j), spot(i, j + 1), spot(end, j + 1), spot(end, j), place.field);
        i = end - 1;
        continue;
      }
      const [a, b, c, d] = [spot(i, j), spot(i, j + 1), spot(i + 1, j + 1), spot(i + 1, j)];
      sheet.triangle(a, b, c, paint((a.y + b.y + c.y) / 3, (a.x + c.x) / 2, (a.z + c.z) / 2), 0.92 + random() * 0.14);
      sheet.triangle(a, c, d, paint((a.y + c.y + d.y) / 3, (a.x + c.x) / 2, (a.z + c.z) / 2), 0.92 + random() * 0.14);
    }
  }
  const [right, bottom, far] = [left + columns * cell, top + rows * cell, 520];
  const strip = (x0: number, z0: number, x1: number, z1: number) => sheet.quad(new THREE.Vector3(x0, FLAT, z0), new THREE.Vector3(x0, FLAT, z1), new THREE.Vector3(x1, FLAT, z1), new THREE.Vector3(x1, FLAT, z0), place.field);
  if (relief.flat) {
    strip(left - far, top - far, right + far, top);
    strip(left - far, bottom, right + far, bottom + far);
    strip(left - far, top, left, bottom);
    strip(right, top, right + far, bottom);
  }
  root.add(sheet.mesh());
  relief.raise(root);
  if (!relief.flat) {
    // Dalej zbocze ciągnie się na boki tak, jak się urwało, a góra i dół zostają płaskie.
    const rim = new Sheet();
    const side = (x: number, z: number, dx: number, dz: number) => new THREE.Vector3(x + dx * far, relief.near(x, z) + FLAT, z + dz * far);
    const steps = Math.ceil((bottom - top) / 20);
    for (let k = 0; k < steps; k++) {
      const [a, b] = [top + ((bottom - top) * k) / steps, top + ((bottom - top) * (k + 1)) / steps];
      rim.quad(side(left, a, -1, 0), side(left, b, -1, 0), side(left, b, 0, 0), side(left, a, 0, 0), place.field, 0.97 + random() * 0.05);
      rim.quad(side(right, a, 0, 0), side(right, b, 0, 0), side(right, b, 1, 0), side(right, a, 1, 0), place.field, 0.97 + random() * 0.05);
    }
    for (const [z, way] of [[top, -1], [bottom, 1]] as const) {
      const y = relief.near((left + right) / 2, z) - 0.6;
      const at = (x: number, out: number) => new THREE.Vector3(x, y, z + way * out);
      const [a, b, c, d] = [at(left - far, 0), at(right + far, 0), at(right + far, far), at(left - far, far)];
      if (way > 0) rim.quad(a, d, c, b, place.field);
      else rim.quad(a, b, c, d, place.field);
    }
    root.add(rim.mesh());
  }
  if (place.water !== null) {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(right - left, bottom - top).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: place.sea, transparent: true, opacity: 0.86 }));
    water.position.set((left + right) / 2, place.water, (top + bottom) / 2);
    root.add(water);
  }
  return root;
}

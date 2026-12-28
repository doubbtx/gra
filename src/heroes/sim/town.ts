import { CHUNK, townOf, type Building } from '../data/town.ts';
import type { HeroesState } from './types.ts';

export type Vec = { x: number; y: number; z: number };
export const long = (x: number, y: number, z = 0): number => Math.sqrt(x * x + y * y + z * z);

export const bitOf = (b: Building, ix: number, iy: number, iz: number): number => ix + iy * b.w + iz * b.w * b.d;
/** Środek klocka. */
export const chunkAt = (b: Building, bit: number): Vec => {
  const floor = b.w * b.d;
  const [iz, on] = [Math.floor(bit / floor), bit % floor];
  return { x: b.x + ((on % b.w) - (b.w - 1) / 2) * CHUNK.wide, y: b.y + (Math.floor(on / b.w) - (b.d - 1) / 2) * CHUNK.wide, z: (iz + 0.5) * CHUNK.tall };
};

export type Touch = { b: number; bit: number; nx: number; ny: number; nz: number; deep: number };

/** Klocek, w który najgłębiej wchodzi kula, razem z kierunkiem, w którym trzeba ją wypchnąć. */
export function touch(state: HeroesState, x: number, y: number, z: number, r: number): Touch | null {
  let best: Touch | null = null;
  const { buildings } = townOf(state.town);
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i]!;
    const [left, front] = [b.x - (b.w * CHUNK.wide) / 2, b.y - (b.d * CHUNK.wide) / 2];
    if (!state.masks[i] || x < left - r || y < front - r || x > left + b.w * CHUNK.wide + r || y > front + b.d * CHUNK.wide + r || z > b.h * CHUNK.tall + r) continue;
    const from = (v: number, size: number) => Math.max(0, Math.floor((v - r) / size));
    const to = (v: number, size: number, most: number) => Math.min(most - 1, Math.floor((v + r) / size));
    for (let iz = from(z, CHUNK.tall); iz <= to(z, CHUNK.tall, b.h); iz++) for (let iy = from(y - front, CHUNK.wide); iy <= to(y - front, CHUNK.wide, b.d); iy++) for (let ix = from(x - left, CHUNK.wide); ix <= to(x - left, CHUNK.wide, b.w); ix++) {
      const bit = bitOf(b, ix, iy, iz);
      if (!(state.masks[i]! & (1 << bit))) continue;
      const half = CHUNK.wide / 2;
      const [dx, dy, dz] = [x - (left + ix * CHUNK.wide + half), y - (front + iy * CHUNK.wide + half), z - (iz + 0.5) * CHUNK.tall];
      const [ox, oy, oz] = [Math.abs(dx) - half, Math.abs(dy) - half, Math.abs(dz) - CHUNK.tall / 2];
      let found: Touch;
      if (ox < 0 && oy < 0 && oz < 0) {
        // Środek jest w klocku: wychodzi najbliższą ścianą.
        const side = ox > oy && ox > oz ? 0 : oy > oz ? 1 : 2;
        found = { b: i, bit, nx: side === 0 ? (dx < 0 ? -1 : 1) : 0, ny: side === 1 ? (dy < 0 ? -1 : 1) : 0, nz: side === 2 ? (dz < 0 ? -1 : 1) : 0, deep: r - Math.max(ox, oy, oz) };
      } else {
        const [cx, cy, cz] = [Math.max(0, ox) * (dx < 0 ? -1 : 1), Math.max(0, oy) * (dy < 0 ? -1 : 1), Math.max(0, oz) * (dz < 0 ? -1 : 1)];
        const d = long(cx, cy, cz);
        if (d >= r) continue;
        found = { b: i, bit, nx: cx / d, ny: cy / d, nz: cz / d, deep: r - d };
      }
      if (!best || found.deep > best.deep) best = found;
    }
  }
  return best;
}

/** Pierwszy klocek na drodze promienia i odległość do niego. */
export function look(state: HeroesState, from: Vec, way: Vec, reach: number): { b: number; bit: number; far: number } | null {
  for (let far = 0.8; far < reach; far += 0.8) {
    const z = from.z + way.z * far;
    if (z < 0) return null;
    const hit = touch(state, from.x + way.x * far, from.y + way.y * far, z, 0.15);
    if (hit) return { b: hit.b, bit: hit.bit, far };
  }
  return null;
}

/** Wybija klocek, a z nim wszystko, co nie ma już na czym stać. Zwraca, ile klocków poszło. */
export function crush(state: HeroesState, b: number, bit: number, way: Vec): number {
  const building = townOf(state.town).buildings[b]!;
  const before = state.masks[b]!;
  let mask = before & ~(1 << bit);
  const floor = building.w * building.d;
  // Klocek stoi, gdy ma coś pod sobą albo trzyma się sąsiada, który ma.
  for (let iz = 1; iz < building.h; iz++) {
    const held = (on: number) => Boolean(mask & (1 << (on + iz * floor))) && Boolean(mask & (1 << (on + (iz - 1) * floor)));
    const firm = Array.from({ length: floor }, (_, on) => {
      const [ix, iy] = [on % building.w, Math.floor(on / building.w)];
      return held(on) || (ix > 0 && held(on - 1)) || (ix < building.w - 1 && held(on + 1)) || (iy > 0 && held(on - building.w)) || (iy < building.d - 1 && held(on + building.w));
    });
    firm.forEach((ok, on) => {
      if (!ok) mask &= ~(1 << (on + iz * floor));
    });
  }
  state.masks[b] = mask;
  let count = 0;
  for (let gone = before & ~mask; gone; gone &= gone - 1) count++;
  if (count) state.events.push({ type: 'break', b, count, ...chunkAt(building, bit), vx: way.x, vy: way.y, vz: way.z });
  return count;
}

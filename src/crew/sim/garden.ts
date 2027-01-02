import { nextRandom } from '../../sim/rng.ts';
import { HEIGHTS, LOTS_BOOK, type Bed, type Junk, type Solid } from '../data/lots.ts';
import { LOTS, RULES } from '../data/rules.ts';
import type { Vec } from './types.ts';

/** Rzecz, którą czołg rozjeżdża. Płot ma kierunek: `along` mówi, czy idzie wzdłuż osi x. */
export type Thing = Junk | { kind: 'fence'; x: number; y: number; along: boolean };
export type Garden = {
  width: number;
  height: number;
  solids: Solid[];
  things: Thing[];
  beds: Bed[];
  /** Skrzyżowania alejek: tu leżą skrzynie i stąd ruszają czołgi. */
  crossings: Vec[];
  /** Siatka do szukania drogi: 1 tam, gdzie środek czołgu się nie zmieści. */
  cols: number;
  rows: number;
  blocked: Uint8Array;
};

export const CELL = 2;
/** Promień, w którym rozjeżdża się rzecz. */
export const SPREAD: Readonly<Record<Thing['kind'], number>> = { fence: 1.3, glass: 1.9, gnome: 0.45, flamingo: 0.45, pool: 1.7, bench: 0.9 };

const cache = new Map<string, Garden>();

/** Ogródki na tę partię. Sąsiednie ziarna dają różne, a stan pamięta tylko ziarno. */
export function gardenOf(seed: number, tanks: number): Garden {
  // Im więcej czołgów, tym dłuższe ogródki: kolumna działek na czołg.
  const columns = Math.max(3, Math.min(8, tanks));
  const key = `${seed}:${columns}`;
  let garden = cache.get(key);
  if (!garden) {
    garden = grow(seed, columns);
    if (cache.size > 12) cache.clear();
    cache.set(key, garden);
  }
  return garden;
}

function grow(seed: number, columns: number): Garden {
  const dice = { rng: (seed ^ 0x2f6e2b1) | 0 };
  for (let i = 0; i < 4; i++) nextRandom(dice);
  const below = (count: number) => Math.min(count - 1, Math.floor(nextRandom(dice) * count));
  const { size, alley, rows: lines, fence } = LOTS;
  const pitch = size + alley;
  const width = columns * pitch + alley;
  const height = lines * pitch + alley;
  const garden: Garden = { width, height, solids: [], things: [], beds: [], crossings: [], cols: Math.ceil(width / CELL), rows: Math.ceil(height / CELL), blocked: new Uint8Array(0) };

  // Każda działka z książki trafia się co najwyżej dwa razy, a w największych ogródkach trzy.
  const deck = Array.from({ length: columns * lines > 2 * LOTS_BOOK.length ? 3 : 2 }, () => [...LOTS_BOOK.keys()]).flat();
  for (let row = 0; row < lines; row++) {
    for (let col = 0; col < columns; col++) {
      const lot = LOTS_BOOK[deck.splice(below(deck.length), 1)[0]!]!;
      const turn = below(4);
      const mirror = below(2) === 1;
      const left = alley + col * pitch;
      const top = alley + row * pitch;
      const place = ({ x, y }: Vec): Vec => {
        let a = mirror ? size - x : x;
        let b = y;
        for (let i = 0; i < turn; i++) [a, b] = [size - b, a];
        return { x: left + a, y: top + b };
      };
      const lay = <T extends Vec & { w: number; h: number }>(item: T): T => ({ ...item, ...place(item), ...(turn % 2 ? { w: item.h, h: item.w } : {}) });
      for (const solid of lot.solids) garden.solids.push('r' in solid ? { ...solid, ...place(solid) } : lay(solid));
      for (const item of lot.junk) garden.things.push({ ...item, ...place(item) });
      for (const item of lot.beds) garden.beds.push(lay(item));
      // Płot z furtką w środku jednego boku.
      const gate = below(4);
      for (let side = 0; side < 4; side++) {
        for (let i = 0; i < 6; i++) {
          if (side === gate && (i === 2 || i === 3)) continue;
          const at = (i + 0.5) * fence;
          const along = side < 2;
          garden.things.push({ kind: 'fence', along, x: left + (along ? at : side === 2 ? 0 : size), y: top + (along ? (side ? size : 0) : at) });
        }
      }
    }
  }
  for (let row = 0; row <= lines; row++) for (let col = 0; col <= columns; col++) garden.crossings.push({ x: alley / 2 + col * pitch, y: alley / 2 + row * pitch });

  garden.blocked = new Uint8Array(garden.cols * garden.rows);
  for (let row = 0; row < garden.rows; row++) {
    for (let col = 0; col < garden.cols; col++) {
      const x = (col + 0.5) * CELL;
      const y = (row + 0.5) * CELL;
      const r = RULES.tank.radius + 0.15;
      if (x < r || y < r || x > width - r || y > height - r || garden.solids.some((s) => gapTo(s, x, y) < r)) garden.blocked[row * garden.cols + col] = 1;
    }
  }
  return garden;
}

/** Odległość punktu od rzeczy, która stoi. W środku wychodzi zero. */
export function gapTo(solid: Solid, x: number, y: number): number {
  if ('r' in solid) return Math.max(0, Math.sqrt((x - solid.x) * (x - solid.x) + (y - solid.y) * (y - solid.y)) - solid.r);
  const dx = Math.max(0, Math.abs(x - solid.x) - solid.w / 2);
  const dy = Math.max(0, Math.abs(y - solid.y) - solid.h / 2);
  return Math.sqrt(dx * dx + dy * dy);
}

/** Jaką część odcinka przeleci pocisk na wysokości `z`, zanim w coś uderzy. Jeden, gdy droga jest wolna. */
export function flightTo({ solids, width, height }: Garden, x: number, y: number, toX: number, toY: number, z = 0): number {
  let best = 1;
  const dx = toX - x;
  const dy = toY - y;
  if (toX < 0) best = Math.min(best, -x / dx);
  if (toX > width) best = Math.min(best, (width - x) / dx);
  if (toY < 0) best = Math.min(best, -y / dy);
  if (toY > height) best = Math.min(best, (height - y) / dy);
  for (const s of solids) {
    if (HEIGHTS[s.kind] < z) continue;
    if ('r' in s) {
      const fx = x - s.x;
      const fy = y - s.y;
      const a = dx * dx + dy * dy;
      const b = fx * dx + fy * dy;
      const c = fx * fx + fy * fy - s.r * s.r;
      const root = b * b - a * c;
      if (c <= 0) return 0;
      if (b >= 0 || root < 0 || !a) continue;
      best = Math.min(best, (-b - Math.sqrt(root)) / a);
      continue;
    }
    let from = 0;
    let to = best;
    for (const [start, move, middle, half] of [[x, dx, s.x, s.w / 2], [y, dy, s.y, s.h / 2]] as const) {
      if (Math.abs(move) < 1e-9) {
        if (Math.abs(start - middle) > half) from = 2;
        continue;
      }
      const a = (middle - half - start) / move;
      const b = (middle + half - start) / move;
      from = Math.max(from, Math.min(a, b));
      to = Math.min(to, Math.max(a, b));
    }
    if (from <= to) best = Math.min(best, from);
  }
  return Math.max(0, best);
}

// Pole na całe największe ogródki. Za krótka lista zapętlałaby szukanie.
const queue = new Int32Array(16384);
const steps = new Int16Array(16384);

/** Następny punkt drogi do celu, omijającej altanki i drzewa. */
export function wayTo(garden: Garden, x: number, y: number, goalX: number, goalY: number): Vec {
  const { cols, rows, blocked } = garden;
  const cell = (px: number, py: number) => Math.max(0, Math.min(rows - 1, Math.floor(py / CELL))) * cols + Math.max(0, Math.min(cols - 1, Math.floor(px / CELL)));
  const start = cell(x, y);
  const goal = cell(goalX, goalY);
  if (start === goal) return { x: goalX, y: goalY };
  steps.fill(-1, 0, cols * rows);
  steps[goal] = 0;
  queue[0] = goal;
  let tail = 1;
  for (let head = 0; head < tail && steps[start]! < 0; head++) {
    const at = queue[head]!;
    const col = at % cols;
    for (const next of [col > 0 ? at - 1 : -1, col < cols - 1 ? at + 1 : -1, at - cols, at + cols]) {
      // Z zablokowanego pola wolno wyjechać, bo czołg bywa dosunięty do muru.
      if (next < 0 || next >= cols * rows || steps[next]! >= 0 || (blocked[next] && next !== start)) continue;
      steps[next] = steps[at]! + 1;
      queue[tail++] = next;
    }
  }
  if (steps[start]! < 0) return { x: goalX, y: goalY };
  // Idzie po drodze tak daleko, jak da się jechać prosto.
  let at = start;
  let best: Vec = { x: goalX, y: goalY };
  for (let i = 0; i < 9 && at !== goal; i++) {
    const col = at % cols;
    for (const next of [col > 0 ? at - 1 : -1, col < cols - 1 ? at + 1 : -1, at - cols, at + cols]) {
      if (next < 0 || next >= cols * rows || steps[next] !== steps[at]! - 1) continue;
      at = next;
      break;
    }
    const spot = { x: ((at % cols) + 0.5) * CELL, y: (Math.floor(at / cols) + 0.5) * CELL };
    if (i && !fits(garden, x, y, spot.x, spot.y)) break;
    best = spot;
  }
  return best;
}

/** Czy czołg przejedzie prosto między tymi punktami. */
export function fits(garden: Garden, x: number, y: number, toX: number, toY: number): boolean {
  const length = Math.sqrt((toX - x) * (toX - x) + (toY - y) * (toY - y));
  const count = Math.ceil(length / 1.2);
  for (let i = 1; i <= count; i++) {
    const px = x + ((toX - x) * i) / count;
    const py = y + ((toY - y) * i) / count;
    if (garden.solids.some((s) => gapTo(s, px, py) < RULES.tank.radius)) return false;
  }
  return true;
}

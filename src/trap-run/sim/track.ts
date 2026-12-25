import type { Arena } from '../../sim/types.ts';
import { isFree } from '../../sim/geometry.ts';
import { RULES, TRAP_SIZE } from '../data/rules.ts';
import type { Block, Track, Trap, TrapKind } from './types.ts';

/** Wysokość muru. Żaden skok jej nie przekracza. */
export const WALL_HEIGHT = 130;

const arenas = new WeakMap<Track, Arena>();

/** Mury toru w postaci, którą rozumie wspólna geometria. */
export function arenaOf(track: Track): Arena {
  let arena = arenas.get(track);
  if (!arena) {
    const { cell } = track;
    arena = {
      width: track.cols * cell,
      height: track.rows * cell,
      solids: track.walls.map((w) => ({
        kind: 'rect', look: 'crates', x: w.col * cell, y: w.row * cell, w: w.cols * cell, h: w.rows * cell, height: WALL_HEIGHT,
      })),
      spawns: [],
    };
    arenas.set(track, arena);
  }
  return arena;
}

/** Numer rowu, nad którym jest dany punkt, albo -1. */
export function ditchAt(track: Track, x: number): number {
  return track.ditches.findIndex((col) => x > col * track.cell && x < (col + 1) * track.cell);
}

function overlaps(a: Block, b: Block): boolean {
  return a.col < b.col + b.cols && b.col < a.col + a.cols && a.row < b.row + b.rows && b.row < a.row + a.rows;
}

/** Pole, w które celuje gracz, jest środkiem pułapki. Przy brzegu pułapka sama się przesuwa, żeby się zmieścić. */
export function footprint(track: Track, kind: TrapKind, col: number, row: number): Block {
  const { cols, rows } = TRAP_SIZE[kind];
  const fit = (at: number, size: number, min: number, max: number) =>
    Math.max(min, Math.min(max - size + 1, Math.floor(at) - Math.floor((size - 1) / 2)));
  return {
    col: fit(col, cols, track.firstTrapCol, track.lastTrapCol),
    row: fit(row, rows, 0, track.rows - 1),
    cols,
    rows,
  };
}

export function blockOf(trap: Trap): Block {
  return { col: trap.col, row: trap.row, ...TRAP_SIZE[trap.kind] };
}

export function canBuild(track: Track, traps: readonly Trap[], block: Block): boolean {
  if (track.walls.some((wall) => overlaps(wall, block))) return false;
  if (track.ditches.some((col) => col >= block.col && col < block.col + block.cols)) return false;
  return !traps.some((trap) => overlaps(blockOf(trap), block));
}

/** Gdzie w danym ticku jest kuchnia polowa. Zwalnia przy końcach szyn. `dir` to kierunek jazdy. */
export function kettleAt(track: Track, trap: Trap, tick: number): { x: number; y: number; dir: number } {
  const half = RULES.kettlePeriod / 2;
  // Każda kuchnia rusza w innej chwili, żeby nie jeździły równo.
  const phase = (tick + trap.id * 47) % RULES.kettlePeriod;
  const t = phase < half ? phase / half : 2 - phase / half;
  const eased = t * t * (3 - 2 * t);
  const from = trap.row * track.cell + RULES.kettleRadius + 4;
  const to = (trap.row + TRAP_SIZE.kettle.rows) * track.cell - RULES.kettleRadius - 4;
  return { x: (trap.col + 0.5) * track.cell, y: from + (to - from) * eased, dir: phase < half ? 1 : -1 };
}

/** Mapa odległości do mety z omijaniem murów. Bot pyta ją, w którą stronę jest dalej. */
export type Way = { size: number; cols: number; rows: number; toFinish: number[] };

const STRAIGHT = 10;
const DIAGONAL = 14;
const FAR = 1e9;

export function buildWay(track: Track): Way {
  const size = track.cell / 2;
  const cols = track.cols * 2;
  const rows = track.rows * 2;
  const arena = arenaOf(track);
  const open: boolean[] = [];
  for (let i = 0; i < cols * rows; i++) {
    open.push(isFree(arena, ((i % cols) + 0.5) * size, (Math.floor(i / cols) + 0.5) * size, RULES.playerRadius));
  }
  const toFinish = new Array<number>(cols * rows).fill(FAR);
  let edge: number[] = [];
  for (let i = 0; i < cols * rows; i++) {
    if (((i % cols) + 0.5) * size < track.finishX) continue;
    toFinish[i] = 0;
    edge.push(i);
  }
  while (edge.length) {
    const next: number[] = [];
    for (const i of edge) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const c = col + dc;
        const r = row + dr;
        if ((!dc && !dr) || c < 0 || r < 0 || c >= cols || r >= rows) continue;
        const j = r * cols + c;
        // Na ukos tylko wtedy, gdy oba pola obok są wolne. Inaczej bot zahaczałby o narożnik.
        if (!open[j] || !open[row * cols + c] || !open[r * cols + col]) continue;
        const cost = toFinish[i]! + (dc && dr ? DIAGONAL : STRAIGHT);
        if (cost >= toFinish[j]!) continue;
        toFinish[j] = cost;
        next.push(j);
      }
    }
    edge = next;
  }
  return { size, cols, rows, toFinish: toFinish.map((v) => (v >= FAR ? FAR : (v * size) / STRAIGHT)) };
}

/** Odległość do mety z dowolnego punktu, wygładzona między środkami pól. */
export function distanceToFinish(way: Way, x: number, y: number): number {
  const gx = x / way.size - 0.5;
  const gy = y / way.size - 0.5;
  const c0 = Math.floor(gx);
  const r0 = Math.floor(gy);
  let sum = 0;
  let weight = 0;
  for (let dr = 0; dr <= 1; dr++) for (let dc = 0; dc <= 1; dc++) {
    const c = c0 + dc;
    const r = r0 + dr;
    if (c < 0 || r < 0 || c >= way.cols || r >= way.rows) continue;
    const value = way.toFinish[r * way.cols + c]!;
    if (value >= FAR) continue;
    const w = (dc ? gx - c0 : 1 - gx + c0) * (dr ? gy - r0 : 1 - gy + r0) + 0.0001;
    sum += value * w;
    weight += w;
  }
  return weight ? sum / weight : FAR;
}

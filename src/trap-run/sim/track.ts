import type { Arena } from '../../sim/types.ts';
import { isFree } from '../../sim/geometry.ts';
import { RULES, TRAP_SIZE } from '../data/rules.ts';
import type { Block, Site, Track, Trap, TrapPhase } from './types.ts';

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

export function blockOf(site: Site): Block {
  return { col: site.col, row: site.row, ...TRAP_SIZE[site.kind] };
}

/** Środek pola pułapki. */
export function middleOf(track: Track, site: Site): { x: number; y: number } {
  const { col, row, cols, rows } = blockOf(site);
  return { x: (col + cols / 2) * track.cell, y: (row + rows / 2) * track.cell };
}

/** Czy punkt leży na polu pułapki. `margin` je poszerza. */
export function isOn(track: Track, site: Site, x: number, y: number, margin = 0): boolean {
  const { col, row, cols, rows } = blockOf(site);
  const { cell } = track;
  return x > col * cell - margin && y > row * cell - margin && x < (col + cols) * cell + margin && y < (row + rows) * cell + margin;
}

/** Co pułapka robi w danym ticku. Pole minowe w chwili odpalenia mruga, a dopiero potem wybucha. */
export function phaseOf(trap: Trap, tick: number): TrapPhase {
  if (trap.firedAt < 0) return 'idle';
  const since = tick - trap.firedAt - RULES.warnTicks;
  if (since < 0) return 'warning';
  if (since < RULES.activeTicks[trap.kind]) return 'active';
  return since < RULES.activeTicks[trap.kind] + RULES.restTicks ? 'resting' : 'idle';
}

/** Gdzie w danym ticku jest kuchnia polowa. Stoi za brzegiem toru, a odpalona jedzie do środka i wraca. `dir` to kierunek jazdy. */
export function kettleAt(track: Track, trap: Trap, tick: number): { x: number; y: number; dir: number } {
  const { cell, rows } = track;
  const inward = trap.row === 0 ? 1 : -1;
  const parked = inward > 0 ? -RULES.kettlePark : rows * cell + RULES.kettlePark;
  const far = inward > 0 ? (trap.row + TRAP_SIZE.kettle.rows) * cell - RULES.kettleRadius - 4 : trap.row * cell + RULES.kettleRadius + 4;
  const x = (trap.col + 0.5) * cell;
  if (phaseOf(trap, tick) !== 'active') return { x, y: parked, dir: 0 };
  const t = (2 * (tick - trap.firedAt - RULES.warnTicks)) / RULES.activeTicks.kettle;
  const way = t < 1 ? t : 2 - t;
  const eased = way * way * (3 - 2 * way);
  return { x, y: parked + (far - parked) * eased, dir: t < 1 ? inward : -inward };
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

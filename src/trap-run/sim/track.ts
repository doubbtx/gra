import type { Arena } from '../../sim/types.ts';
import { isFree } from '../../sim/geometry.ts';
import { RULES, TRAP_SIZE } from '../data/rules.ts';
import type { Block, Gap, Site, Track, Trap, TrapPhase } from './types.ts';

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

const within = (track: Track, b: Block, x: number, y: number, margin = 0) =>
  x > b.col * track.cell - margin && y > b.row * track.cell - margin && x < (b.col + b.cols) * track.cell + margin && y < (b.row + b.rows) * track.cell + margin;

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
  const { cols, rows } = TRAP_SIZE[site.kind];
  const { cell } = track;
  return x > site.col * cell - margin && y > site.row * cell - margin && x < (site.col + cols) * cell + margin && y < (site.row + rows) * cell + margin;
}

/** Czy w tym miejscu leży kopny śnieg. */
export function isSnow(track: Track, x: number, y: number): boolean {
  return track.snow.some((b) => within(track, b, x, y));
}

/** Tick, w którym odpalona pułapka zadziała. */
export const springsAt = (trap: Trap) => trap.firedAt + RULES.warnTicks[trap.kind];

/** Co pułapka robi w danym ticku. */
export function phaseOf(trap: Trap, tick: number): TrapPhase {
  if (trap.firedAt < 0) return 'idle';
  const since = tick - springsAt(trap);
  if (since < 0) return 'warning';
  return since < RULES.activeTicks[trap.kind] ? 'active' : 'spent';
}

/** Która fala wybuchów obejmuje to miejsce na polu minowym: pierwsza (0) czy druga (1). Pola mają po dwie kratki. */
export function mineWave(track: Track, site: Site, x: number, y: number): 0 | 1 {
  const size = track.cell * 2;
  return ((Math.floor((x - site.col * track.cell) / size) + Math.floor((y - site.row * track.cell) / size)) & 1) as 0 | 1;
}

/** Czy fala wybuchów numer `wave` właśnie trwa. */
export function mineBlasts(trap: Trap, wave: number, tick: number): boolean {
  const since = tick - springsAt(trap) - wave * RULES.mineGapTicks;
  return since >= 0 && since < RULES.mineBlastTicks;
}

/** Gdzie w danym ticku jest ciężar na dźwigu. Przelatuje nad torem cztery razy. `dir` to kierunek lotu. */
export function ballAt(track: Track, trap: Trap, tick: number): { x: number; y: number; dir: number } {
  const x = (trap.col + 0.5) * track.cell;
  const near = -RULES.ballPark;
  if (phaseOf(trap, tick) !== 'active') return { x, y: near, dir: 0 };
  const passes = 4;
  const at = ((tick - springsAt(trap)) * passes) / RULES.activeTicks.ball;
  const pass = Math.floor(at);
  const t = at - pass;
  const eased = t * t * (3 - 2 * t);
  const way = pass % 2 ? 1 - eased : eased;
  return { x, y: near + (track.rows * track.cell + 2 * RULES.ballPark) * way, dir: pass % 2 ? -1 : 1 };
}

/** Gdzie jest bal numer `i`. Null, gdy jeszcze nie spadł albo już się stoczył. Toczą się w stronę startu. */
export function logAt(track: Track, trap: Trap, i: number, tick: number): { x: number; from: number; to: number } | null {
  const since = tick - springsAt(trap) - i * RULES.logGapTicks;
  if (trap.firedAt < 0 || since < 0) return null;
  const { cell, rows } = track;
  const gone = since * RULES.logSpeed;
  if (gone > TRAP_SIZE.logs.cols * cell) return null;
  const from = i % 2 ? (rows - RULES.logRows) * cell : 0;
  return { x: (trap.col + TRAP_SIZE.logs.cols) * cell - gone, from, to: from + RULES.logRows * cell };
}

/** Czy pułapka uderza w kogoś, kto jest w tym miejscu. Dziury i lód liczą się osobno, w `holeAt` i w ruchu. */
export function strikes(track: Track, trap: Trap, x: number, y: number, z: number, tick: number): boolean {
  if (phaseOf(trap, tick) !== 'active') return false;
  if (trap.kind === 'mine') return z < RULES.mineHeight && isOn(track, trap, x, y) && mineBlasts(trap, mineWave(track, trap, x, y), tick);
  if (trap.kind === 'ball') {
    const reach = RULES.ballRadius + RULES.playerRadius;
    const dx = x - (trap.col + 0.5) * track.cell;
    if (dx > reach || dx < -reach) return false;
    const dy = y - ballAt(track, trap, tick).y;
    return dx * dx + dy * dy < reach * reach;
  }
  if (trap.kind === 'logs') {
    if (z >= RULES.logHeight || !isOn(track, trap, x, y, 40)) return false;
    for (let i = 0; i < RULES.logCount; i++) {
      const log = logAt(track, trap, i, tick);
      if (log && Math.abs(x - log.x) < RULES.logReach && y > log.from - 12 && y < log.to + 12) return true;
    }
  }
  return false;
}

/** Pod nogami jest ziemia. */
export const SOLID = -2;
/** Dziura, której nikt nie odpalił: rów albo rozpadlina. */
export const PIT = -1;

/** Co jest pod nogami: `SOLID`, `PIT` albo numer pułapki, która otworzyła dziurę. */
export function holeAt(track: Track, traps: readonly Trap[], x: number, y: number, tick: number): number {
  const gap = gapAt(track, x);
  const stone = gap?.stones.find((s) => within(track, s, x, y, RULES.stoneEdge));
  if (stone && !stone.loose) return SOLID;
  for (const trap of traps) {
    if (trap.kind !== 'trapdoor' && trap.kind !== 'bridge' && trap.kind !== 'stones') continue;
    if (!isOn(track, trap, x, y)) continue;
    if (trap.kind === 'stones' && !stone) return PIT;
    const open = phaseOf(trap, tick) === 'active';
    if (trap.kind === 'trapdoor') return open ? trap.id : SOLID;
    // Kto wejdzie w dziurę długo po zawaleniu, ten sam jest sobie winien.
    return !open ? SOLID : tick - springsAt(trap) < RULES.collapseTicks ? trap.id : PIT;
  }
  return gap && !stone ? PIT : SOLID;
}

/** Rów albo przepaść w tym miejscu toru. */
export function gapAt(track: Track, x: number): Gap | undefined {
  const col = x / track.cell;
  return track.gaps.find((g) => col >= g.col && col < g.col + g.cols);
}

/** Czy to miejsce leży na czymś, na czym da się stanąć nad tą dziurą. */
export const isStone = (track: Track, gap: Gap, x: number, y: number): boolean => gap.stones.some((s) => within(track, s, x, y));

/** Mapa odległości do mety z omijaniem murów. Bot pyta ją, w którą stronę jest dalej. */
export type Way = { size: number; cols: number; rows: number; toFinish: number[] };

const STRAIGHT = 10;
const DIAGONAL = 14;
const FAR = 1e9;

/** `noBridge` to mapa po zawaleniu mostu, a `avoid` to numery skrótów, których bot nie chce. */
export function buildWay(track: Track, noBridge = false, avoid: readonly number[] = []): Way {
  const size = track.cell / 2;
  const cols = track.cols * 2;
  const rows = track.rows * 2;
  const arena = arenaOf(track);
  const bridges = noBridge ? [] : track.traps.filter((t) => t.kind === 'bridge');
  /** Ile razy drożej idzie się przez to pole. 0, gdy się nie da. */
  const price: number[] = [];
  for (let i = 0; i < cols * rows; i++) {
    const x = ((i % cols) + 0.5) * size;
    const y = (Math.floor(i / cols) + 0.5) * size;
    let cost = isFree(arena, x, y, RULES.playerRadius) ? 1 : 0;
    const gap = gapAt(track, x);
    // Rów i klocki się przeskakuje, a po moście i belce trzeba przejść.
    const bridge = gap && bridges.find((b) => b.col === gap.col);
    if (bridge) cost *= isOn(track, bridge, x, y) ? 1 : 0;
    else if (gap && !gap.hop && gap.stones.length && !isStone(track, gap, x, y)) cost = 0;
    if (isSnow(track, x, y)) cost *= 1 / RULES.snowSpeed;
    if (avoid.some((n) => within(track, track.shortcuts[n]!, x, y))) cost *= 6;
    price.push(cost);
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
        if (!price[j] || !price[row * cols + c] || !price[r * cols + col]) continue;
        const cost = toFinish[i]! + (dc && dr ? DIAGONAL : STRAIGHT) * price[j]!;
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

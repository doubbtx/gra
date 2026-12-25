import { distance, isFree } from '../../sim/geometry.ts';
import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import { canShove, IDLE_INPUT, isArmed, mayBuild } from './race.ts';
import { arenaOf, blockOf, canBuild, ditchAt, footprint, kettleAt, distanceToFinish, type Way } from './track.ts';
import type { Block, Input, Player, RunState, Track, Trap } from './types.ts';

export type BotSkill = {
  /** Co ile ticków wybiera kierunek na nowo. */
  thinkTicks: number;
  /** Szansa, że w ogóle zauważy daną pułapkę w danym biegu. */
  notice: number;
  /** Jak daleko patrzy przed siebie. */
  sight: number;
  /** O ile najwyżej myli się w miejscu wybicia. */
  jumpError: number;
  /** Szansa na pchnięcie w każdym ticku, w którym ma kogo pchnąć. */
  shoveChance: number;
  /** Ile miejsc na pułapkę rozważa. */
  buildTries: number;
};

/** Pamięć bota. Leży poza stanem gry, bo tak samo poza nim leży głowa człowieka. */
export type BotMind = {
  skill: BotSkill;
  rng: number;
  round: number;
  heading: number;
  thinkAt: number;
  noticed: Record<number, boolean>;
  jumpError: number;
  buildAt: number;
  /** Ile razy ktoś był na danym polu. Tam warto stawiać. */
  traffic: number[];
};

export function createBot(skill: BotSkill, seed: number): BotMind {
  return { skill, rng: seed | 0, round: -1, heading: 0, thinkAt: 0, noticed: {}, jumpError: 0, buildAt: -1, traffic: [] };
}

/** Kierunki, w które bot potrafi biec: prosto, coraz bardziej w bok i trochę do tyłu. */
const HEADINGS = [0, 0.2, -0.2, 0.45, -0.45, 0.8, -0.8, 1.4, -1.4, 3, -3, 40, -40].map((side) => {
  const d = Math.sqrt(1 + side * side);
  return { x: 1 / d, y: side / d };
});
HEADINGS.push({ x: -0.5, y: Math.sqrt(0.75) }, { x: -0.5, y: -Math.sqrt(0.75) });

const SAMPLE = 22;
/** Tyle drogi po lodzie mija, zanim ktoś się wywróci, z małym zapasem. */
const ICE_EDGE = (RULES.iceSlipTicks - 1) * RULES.runSpeed;
const JUMP_LENGTH = ((2 * RULES.jumpSpeed) / RULES.gravity) * RULES.runSpeed;

export function botInput(mind: BotMind, state: RunState, id: number, track: Track, way: Way): Input {
  const me = state.players[id]!;
  if (state.round !== mind.round) {
    mind.round = state.round;
    mind.noticed = {};
    mind.buildAt = -1;
    mind.thinkAt = 0;
    mind.jumpError = roll(mind);
  }
  if (state.phase === 'race' && state.tick % 6 === 0) watch(mind, state, track);
  if (mayBuild(state, me)) return chooseSpot(mind, state, me, track);
  if (state.phase !== 'race' || me.finishedAt >= 0) return IDLE_INPUT;
  if (state.tick < me.ditchUntil) {
    // Następnym razem wybije się inaczej. Bez tego powtarzałby tę samą pomyłkę.
    mind.jumpError = roll(mind);
    mind.thinkAt = 0;
    return IDLE_INPUT;
  }

  if (state.tick >= mind.thinkAt) {
    mind.thinkAt = state.tick + mind.skill.thinkTicks;
    mind.heading = bestHeading(mind, state, me, track, way);
  }
  if (needsRunUp(state, me, track)) return { ...IDLE_INPUT, moveX: -1 };
  const dir = HEADINGS[mind.heading]!;
  const jump = wantsJump(mind, state, me, dir, track);
  if (jump) mind.jumpError = roll(mind);
  const target = state.tick >= me.shoveReadyAt && state.players.some((p) => p !== me && p.finishedAt < 0 && canShove(state, me, p));
  return { ...IDLE_INPUT, moveX: dir.x, moveY: dir.y, jump, shove: target && nextRandom(mind) < mind.skill.shoveChance };
}

function roll(mind: BotMind): number {
  return (nextRandom(mind) * 2 - 1) * mind.skill.jumpError;
}

function notices(mind: BotMind, trap: Trap, me: Player): boolean {
  if (trap.owner === me.id) return true;
  return (mind.noticed[trap.id] ??= nextRandom(mind) < mind.skill.notice);
}

function bestHeading(mind: BotMind, state: RunState, me: Player, track: Track, way: Way): number {
  const arena = arenaOf(track);
  const traps = state.traps.filter((t) => {
    const x = (t.col + 0.5) * track.cell;
    return isArmed(state, t) && x > me.x - 150 && x < me.x + mind.skill.sight + 150 && notices(mind, t, me);
  });
  const start = distanceToFinish(way, me.x, me.y);
  let best = mind.heading;
  let bestScore = -Infinity;
  HEADINGS.forEach((dir, i) => {
    let danger = 0;
    let x = me.x;
    let y = me.y;
    const met = new Set<number>();
    for (let far = SAMPLE; far <= mind.skill.sight; far += SAMPLE) {
      const nextX = me.x + dir.x * far;
      const nextY = me.y + dir.y * far;
      if (!isFree(arena, nextX, nextY, RULES.playerRadius - 2)) break;
      x = nextX;
      y = nextY;
      for (const trap of traps) {
        if (met.has(trap.id)) continue;
        const cost = trapCost(state, trap, x, y, far / RULES.runSpeed, track);
        if (!cost) continue;
        met.add(trap.id);
        // Dalsze zagrożenie zdąży jeszcze ominąć.
        danger += cost * (1 - (0.5 * far) / mind.skill.sight);
      }
    }
    // Przez rów skacze się prosto, bo na ukos jest szerszy.
    const crosses = track.ditches.some((col) => col * track.cell > me.x && col * track.cell < me.x + 150);
    if (crosses && dir.x < 0.85) danger += 60;
    const score = start - distanceToFinish(way, x, y) - danger + (i === mind.heading ? 12 : 0) + nextRandom(mind) * 4;
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}

/** Ile drogi warto nadłożyć, żeby ominąć pułapkę w tym punkcie. */
function trapCost(state: RunState, trap: Trap, x: number, y: number, ticks: number, track: Track): number {
  const { cell } = track;
  if (trap.kind === 'mine') {
    return distance({ x, y }, { x: (trap.col + 0.5) * cell, y: (trap.row + 0.5) * cell }) < RULES.mineTrigger + 14 ? 420 : 0;
  }
  if (trap.kind === 'kettle') {
    return distance({ x, y }, kettleAt(track, trap, state.tick + Math.round(ticks))) < RULES.kettleRadius + RULES.playerRadius + 24 ? 320 : 0;
  }
  const { col, row, cols, rows } = blockOf(trap);
  const inside = x > col * cell - 8 && y > row * cell - 12 && x < (col + cols) * cell + 8 && y < (row + rows) * cell + 12;
  if (!inside) return 0;
  // Pułapka tuż przed rowem zabiera rozbieg, więc jest dużo gorsza.
  return (trap.kind === 'wire' ? 80 : 130) + (track.ditches.includes(col + cols) ? 200 : 0);
}

/** Tuż przed rowem i bez rozpędu: skok się nie uda, więc trzeba się cofnąć. */
function needsRunUp(state: RunState, me: Player, track: Track): boolean {
  if (me.z > 0 || state.tick < Math.max(me.stunnedUntil, me.stuckUntil)) return false;
  return track.ditches.some((col) => {
    const before = col * track.cell - me.x;
    // Kto już się cofa, cofa się dalej, aż będzie miał miejsce.
    return before > 0 && before < (me.vx < 0 ? 75 : 40) && me.vx < RULES.runSpeed * 0.62;
  });
}

function wantsJump(mind: BotMind, state: RunState, me: Player, dir: { x: number; y: number }, track: Track): boolean {
  if (me.z > 0 || dir.x < 0.3 || state.tick < me.stunnedUntil) return false;
  // Skok sięga tak daleko, jak szybko się biegnie. Bez rozpędu lepiej podbiec, choćby do samej krawędzi.
  const reach = JUMP_LENGTH * Math.min(1, Math.max(0, me.vx) / RULES.runSpeed);
  const due = (near: number, width: number) => {
    const before = near - me.x;
    const spare = (reach - width) / 2;
    return before > 0 && before <= spare + mind.jumpError * Math.min(1, Math.max(0.1, spare / 50));
  };
  if (track.ditches.some((col) => due(col * track.cell, track.cell))) return true;
  // Skok przez pułapkę prosto do rowu niczego nie daje.
  if (ditchAt(track, me.x + reach) >= 0) return false;
  return state.traps.some((trap) => {
    if ((trap.kind !== 'wire' && trap.kind !== 'ice') || !isArmed(state, trap) || !notices(mind, trap, me)) return false;
    const { col, cols, row, rows } = blockOf(trap);
    if (me.y < row * track.cell - 20 || me.y > (row + rows) * track.cell + 20) return false;
    if (trap.kind === 'wire') return due((trap.col + 0.5) * track.cell - RULES.wireDepth / 2, RULES.wireDepth);
    // Lód jest szerszy niż skok, ale na obu brzegach da się chwilę ustać.
    return due(col * track.cell + ICE_EDGE, cols * track.cell - 2 * ICE_EDGE);
  });
}

function watch(mind: BotMind, state: RunState, track: Track): void {
  if (!mind.traffic.length) mind.traffic = new Array<number>(track.cols * track.rows).fill(0);
  for (const p of state.players) {
    if (p.finishedAt >= 0) continue;
    const i = Math.floor(p.y / track.cell) * track.cols + Math.floor(p.x / track.cell);
    if (i >= 0 && i < mind.traffic.length) mind.traffic[i]!++;
  }
}

function crowd(mind: BotMind, track: Track, block: Block): number {
  let sum = 0;
  for (let r = block.row; r < block.row + block.rows; r++) for (let c = block.col; c < block.col + block.cols; c++) {
    sum += mind.traffic[r * track.cols + c] ?? 0;
  }
  return sum;
}

function chooseSpot(mind: BotMind, state: RunState, me: Player, track: Track): Input {
  if (mind.buildAt < 0) mind.buildAt = state.tick + 40 + Math.floor(nextRandom(mind) * 150);
  if (state.tick < mind.buildAt) return IDLE_INPUT;
  let best = { col: me.aimCol, row: me.aimRow };
  let bestScore = -1;
  for (let i = 0; i < mind.skill.buildTries; i++) {
    const col = track.firstTrapCol + Math.floor(nextRandom(mind) * (track.lastTrapCol - track.firstTrapCol + 1));
    const row = Math.floor(nextRandom(mind) * track.rows);
    const block = footprint(track, me.hand!, col, row);
    if (!canBuild(track, state.traps, block)) continue;
    const score = crowd(mind, track, block);
    if (score <= bestScore) continue;
    best = { col, row };
    bestScore = score;
  }
  // Gdy pole jest zajęte, próbuje za chwilę jeszcze raz.
  mind.buildAt = state.tick + 20;
  return { ...IDLE_INPUT, ...best, place: bestScore >= 0 };
}

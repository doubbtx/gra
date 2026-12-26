import { distance, isFree } from '../../sim/geometry.ts';
import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import { canFire, canShove, IDLE_INPUT, isRunning } from './race.ts';
import { arenaOf, blockOf, distanceToFinish, ditchAt, isOn, kettleAt, phaseOf, type Way } from './track.ts';
import type { Input, Player, RunState, Track, Trap } from './types.ts';

export type BotSkill = {
  /** Co ile ticków wybiera kierunek na nowo. */
  thinkTicks: number;
  /** Szansa, że w ogóle zauważy, że pułapka została odpalona. */
  notice: number;
  /** Po tylu tickach od odpalenia dociera do niego, że coś mruga. */
  reactTicks: number;
  /** Jak daleko patrzy przed siebie. */
  sight: number;
  /** O ile najwyżej myli się w miejscu wybicia. */
  jumpError: number;
  /** Szansa na pchnięcie w każdym ticku, w którym ma kogo pchnąć. */
  shoveChance: number;
  /** Tyle najwyżej zwleka z następnym odpaleniem, gdy detonator jest już gotowy. */
  waitTicks: number;
  /** O ile najwyżej myli się, zgadując, dokąd dobiegnie rywal. */
  aimError: number;
};

/** Pamięć bota. Leży poza stanem gry, bo tak samo poza nim leży głowa człowieka. */
export type BotMind = {
  skill: BotSkill;
  rng: number;
  round: number;
  heading: number;
  thinkAt: number;
  /** Czy zauważył dane odpalenie. Klucz to pułapka. */
  noticed: Record<number, { firedAt: number; yes: boolean }>;
  jumpError: number;
  /** Od tego ticku rozgląda się, co odpalić. -1, gdy detonator się ładuje. */
  fireAt: number;
};

export function createBot(skill: BotSkill, seed: number): BotMind {
  return { skill, rng: seed | 0, round: -1, heading: 0, thinkAt: 0, noticed: {}, jumpError: 0, fireAt: -1 };
}

/** Kierunki, w które bot potrafi biec: prosto, coraz bardziej w bok i trochę do tyłu. */
const HEADINGS = [0, 0.2, -0.2, 0.45, -0.45, 0.8, -0.8, 1.4, -1.4, 3, -3, 40, -40].map((side) => {
  const d = Math.sqrt(1 + side * side);
  return { x: 1 / d, y: side / d };
});
// Na końcu stanie w miejscu: czasem najlepiej poczekać, aż wybuchnie.
HEADINGS.push({ x: -0.5, y: Math.sqrt(0.75) }, { x: -0.5, y: -Math.sqrt(0.75) }, { x: -1, y: 0 }, { x: 0, y: 0 });

const SAMPLE = 22;
/** Tyle drogi po lodzie mija, zanim ktoś się wywróci, z małym zapasem. */
const ICE_EDGE = (RULES.iceSlipTicks - 1) * RULES.runSpeed;
const JUMP_LENGTH = ((2 * RULES.jumpSpeed) / RULES.gravity) * RULES.runSpeed;

export function botInput(mind: BotMind, state: RunState, id: number, track: Track, way: Way): Input {
  const me = state.players[id]!;
  if (state.round !== mind.round) {
    mind.round = state.round;
    mind.noticed = {};
    mind.thinkAt = 0;
    mind.fireAt = -1;
    mind.jumpError = roll(mind) * mind.skill.jumpError;
  }
  if (state.phase !== 'race') return IDLE_INPUT;
  const target = chooseTrap(mind, state, me, track);
  const shot = target < 0 ? {} : { target, fire: true };
  if (!isRunning(me)) return { ...IDLE_INPUT, ...shot };
  if (state.tick < me.ditchUntil) {
    // Następnym razem wybije się inaczej. Bez tego powtarzałby tę samą pomyłkę.
    mind.jumpError = roll(mind) * mind.skill.jumpError;
    mind.thinkAt = 0;
    return { ...IDLE_INPUT, ...shot };
  }

  if (state.tick >= mind.thinkAt) {
    mind.thinkAt = state.tick + mind.skill.thinkTicks;
    mind.heading = bestHeading(mind, state, me, track, way);
  }
  if (needsRunUp(state, me, track)) return { ...IDLE_INPUT, moveX: -1, ...shot };
  const dir = HEADINGS[mind.heading]!;
  const jump = wantsJump(mind, state, me, dir, track);
  if (jump) mind.jumpError = roll(mind) * mind.skill.jumpError;
  const near = state.tick >= me.shoveReadyAt && state.players.some((p) => p !== me && isRunning(p) && canShove(state, me, p));
  return { ...IDLE_INPUT, moveX: dir.x, moveY: dir.y, jump, shove: near && nextRandom(mind) < mind.skill.shoveChance, ...shot };
}

/** Losowa liczba od -1 do 1. */
function roll(mind: BotMind): number {
  return nextRandom(mind) * 2 - 1;
}

/** Czy bot wie, że ta pułapka zaraz zadziała albo już działa. */
function sees(mind: BotMind, state: RunState, trap: Trap, me: Player): boolean {
  const phase = phaseOf(trap, state.tick);
  if (phase !== 'warning' && phase !== 'active') return false;
  if (trap.by === me.id) return true;
  if (state.tick - trap.firedAt < mind.skill.reactTicks) return false;
  let seen = mind.noticed[trap.id];
  if (seen?.firedAt !== trap.firedAt) seen = mind.noticed[trap.id] = { firedAt: trap.firedAt, yes: nextRandom(mind) < mind.skill.notice };
  return seen.yes;
}

function bestHeading(mind: BotMind, state: RunState, me: Player, track: Track, way: Way): number {
  const arena = arenaOf(track);
  const traps = state.traps.filter((t) => {
    const x = (t.col + 0.5) * track.cell;
    return x > me.x - 250 && x < me.x + mind.skill.sight + 150 && sees(mind, state, t, me);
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
        danger += cost * (1 - (0.4 * far) / mind.skill.sight);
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

/** Ile drogi warto nadłożyć, żeby nie być w tym punkcie za tyle ticków. */
function trapCost(state: RunState, trap: Trap, x: number, y: number, ticks: number, track: Track): number {
  const then = state.tick + Math.round(ticks);
  if (trap.kind === 'mine') {
    const left = trap.firedAt + RULES.warnTicks - then;
    return left > -7 && left < 9 && isOn(track, trap, x, y, 14) ? 480 : 0;
  }
  if (phaseOf(trap, then) !== 'active') return 0;
  if (trap.kind === 'kettle') return distance({ x, y }, kettleAt(track, trap, then)) < RULES.kettleRadius + RULES.playerRadius + 24 ? 420 : 0;
  if (!isOn(track, trap, x, y, 10)) return 0;
  // Pułapka tuż przed rowem zabiera rozbieg, więc jest dużo gorsza.
  const { col, cols } = blockOf(trap);
  return { wire: 80, ice: 130, trapdoor: 150 }[trap.kind] + (track.ditches.includes(col + cols) ? 200 : 0);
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
    if (trap.kind === 'mine' || trap.kind === 'kettle' || !sees(mind, state, trap, me)) return false;
    const { col, cols, row, rows } = blockOf(trap);
    if (me.y < row * track.cell - 20 || me.y > (row + rows) * track.cell + 20) return false;
    if (phaseOf(trap, state.tick + 14) !== 'active') return false;
    if (trap.kind === 'trapdoor') return due(col * track.cell, track.cell);
    if (trap.kind === 'wire') return due((col + 0.5) * track.cell - RULES.wireDepth / 2, RULES.wireDepth);
    // Lód jest szerszy niż skok, ale na obu brzegach da się chwilę ustać.
    return due(col * track.cell + ICE_EDGE, cols * track.cell - 2 * ICE_EDGE);
  });
}

/** Która pułapka złapie teraz najwięcej rywali. -1, gdy lepiej poczekać. */
function chooseTrap(mind: BotMind, state: RunState, me: Player, track: Track): number {
  if (state.tick < me.triggerReadyAt) {
    mind.fireAt = -1;
    return -1;
  }
  if (mind.fireAt < 0) mind.fireAt = state.tick + Math.floor(nextRandom(mind) * mind.skill.waitTicks);
  // Rozgląda się co kilka ticków, a nie bez przerwy.
  if (state.tick < mind.fireAt || (state.tick + me.id) % 5) return -1;
  const top = Math.max(...state.players.map((p) => p.points));
  let best = -1;
  let bestWorth = 0.9;
  for (const trap of state.traps) {
    if (!canFire(state, me, trap, track)) continue;
    let worth = 0;
    for (const p of state.players) {
      if (!isRunning(p) || state.tick < p.ditchUntil) continue;
      const error = p === me ? 0 : roll(mind) * mind.skill.aimError;
      if (!willCatch(trap, p, error, track)) continue;
      // Kto prowadzi, tego łapie się najchętniej.
      const prize = RULES.trapPoints[trap.kind] * (p.points === top ? 1.5 : 1);
      worth += p === me ? -4 : prize;
    }
    if (worth <= bestWorth) continue;
    best = trap.id;
    bestWorth = worth;
  }
  return best;
}

/** Czy ten gracz będzie przy pułapce, gdy ta zadziała. Lód, drut i zapadnia czekają na niego jeszcze chwilę. */
function willCatch(trap: Trap, p: Player, error: number, track: Track): boolean {
  const { cell } = track;
  const { col, row, cols, rows } = blockOf(trap);
  const x = p.x + p.vx * RULES.warnTicks + error;
  const y = p.y + p.vy * RULES.warnTicks;
  if (y < row * cell || y > (row + rows) * cell) return false;
  const wait = trap.kind === 'mine' ? 0 : trap.kind === 'kettle' ? 170 : 190;
  return x > col * cell - wait && x < (col + cols) * cell - (wait ? 40 : 0);
}

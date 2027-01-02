import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import type { Arm, Input, Player, SzlabanState } from './types.ts';

export const IDLE_INPUT: Input = { jump: false, duck: false };
const frac = (v: number): number => v - Math.floor(v);
/** Różnica kątów od -0,5 do 0,5. */
export const turnBy = (v: number): number => frac(v + 0.5) - 0.5;
const between = (a: number, b: number, t: number): number => a + (b - a) * Math.max(0, Math.min(1, t));

export function createSzlaban(players: number, seed: number): SzlabanState {
  const state: SzlabanState = {
    tick: 0, phase: 'ready', phaseAt: 0, phaseEndsAt: RULES.ready, rng: seed, round: 0,
    players: Array.from({ length: players }, (): Player => ({
      in: true, jumpAt: -99, landAt: 0, wantAt: -99, duck: false, duckAt: 0, outAt: -1, crankAt: 0, points: 0, gain: 0, close: 0, passed: 0, cranked: 0, rounds: 0, helmet: false,
    })),
    angle: 0, way: 1, power: 0, arms: [], flipAt: 0, flipBy: -1, flipUntil: 0, jerkAt: 0, jerkUntil: 0, trickAt: 0, freeAt: 0, events: [],
  };
  setUp(state);
  return state;
}

/** Oś stoi tak, żeby pierwsze ramię wypadło między ludźmi. */
function setUp(state: SzlabanState): void {
  const n = state.players.length;
  state.way = nextRandom(state) < 0.5 ? 1 : -1;
  state.angle = (Math.floor(nextRandom(state) * n) + 0.5) / n;
  Object.assign(state, { power: 0, arms: [], flipAt: 0, flipBy: -1, flipUntil: 0, jerkAt: 0, jerkUntil: 0, freeAt: 0 });
  for (const p of state.players) Object.assign(p, { in: true, jumpAt: -99, landAt: 0, wantAt: -99, duckAt: state.tick, outAt: -1, gain: 0 });
  addArms(state, 0, state.phaseEndsAt);
}

/** Ramiona, które mają już być w tej chwili rundy. */
function addArms(state: SzlabanState, played: number, from: number): void {
  const due = RULES.arms.at[state.round]!;
  while (state.arms.length < due.length && played >= due[state.arms.length]!) {
    const id = state.arms.length;
    // Pierwsze dwa są różne, a dalej losowo, byle nie same jednakowe.
    const low = id === 0 ? nextRandom(state) < 0.5 : id === 1 ? !state.arms[0]!.low : nextRandom(state) < 0.5;
    const at = RULES.slots.at[id]! + (id > 1 ? (nextRandom(state) - 0.5) * 2 * RULES.slots.stray : 0);
    state.arms.push({ id, at, low, from, swapAt: 0, by: -1, byUntil: 0 });
    state.events.push({ type: 'arm', arm: id });
  }
}

/** Ticki na pełny obrót w tej chwili rundy. */
export function periodOf(state: SzlabanState): number {
  const played = state.phase === 'play' ? state.tick - state.phaseAt : 0;
  const { first, last, by } = RULES.turn;
  const t = Math.min(1.15, played / by);
  return first[state.round]! + (last - first[state.round]!) * t * (1.55 - 0.55 * Math.min(1, t));
}
/** O ile obróci się oś w jednym ticku, ze znakiem. */
export const paceOf = (state: SzlabanState): number => state.power / periodOf(state);
export const placeOf = (state: SzlabanState, arm: Arm): number => frac(state.angle + arm.at);
export const spotOf = (id: number, players: number): number => id / players;

export const isAir = (state: SzlabanState, p: Player): boolean => state.tick < p.landAt;
/** Nogi są nad niskim szlabanem. */
export const isOver = (state: SzlabanState, p: Player): boolean => isAir(state, p) && state.tick - p.jumpAt >= RULES.jump.low && p.landAt - state.tick >= RULES.jump.low;
/** Głowa jest pod wysokim szlabanem. */
export const isUnder = (state: SzlabanState, p: Player): boolean => p.duck && !isAir(state, p) && state.tick - Math.max(p.duckAt, p.landAt) >= RULES.duck;

/** Za ile ticków to ramię dojdzie do gracza, przy obecnym kierunku. */
export function arrives(state: SzlabanState, arm: Arm, id: number): number {
  const way = frac((spotOf(id, state.players.length) - placeOf(state, arm)) * state.way);
  return way * periodOf(state);
}
export const standing = (state: SzlabanState): number => state.players.reduce((n, p) => n + (p.in ? 1 : 0), 0);

/** Ramię najbliżej korby gracza: to przestawi. */
export function armNear(state: SzlabanState, id: number): Arm | null {
  let best: Arm | null = null;
  let near = 1;
  for (const arm of state.arms) {
    const far = Math.abs(turnBy(placeOf(state, arm) - spotOf(id, state.players.length)));
    if (state.tick >= arm.from && !arm.swapAt && far < near) [near, best] = [far, arm];
  }
  return best;
}
export const canCrank = (state: SzlabanState, id: number): boolean => state.phase === 'play' && !state.players[id]!.in && state.tick >= state.players[id]!.crankAt && state.tick >= state.freeAt;

export function step(state: SzlabanState, inputs: readonly Input[]): void {
  state.tick++;
  state.events = [];
  state.players.forEach((p, id) => move(state, p, id, inputs[id] ?? IDLE_INPUT));
  if (state.phase === 'play') play(state);
  else if (state.tick >= state.phaseEndsAt) turnPage(state);
}

function turnPage(state: SzlabanState): void {
  if (state.phase === 'ready') {
    Object.assign(state, { phase: 'play', phaseAt: state.tick, phaseEndsAt: state.tick + RULES.limit, trickAt: state.tick + RULES.trick.first });
    state.events.push({ type: 'go' });
  } else if (state.phase === 'show') {
    if (state.round + 1 >= RULES.rounds) {
      Object.assign(state, { phase: 'over', phaseAt: state.tick, phaseEndsAt: Infinity });
      state.events.push({ type: 'over' });
      return;
    }
    Object.assign(state, { phase: 'ready', round: state.round + 1, phaseAt: state.tick, phaseEndsAt: state.tick + RULES.again });
    setUp(state);
    state.events.push({ type: 'round', round: state.round });
  }
}

function move(state: SzlabanState, p: Player, id: number, input: Input): void {
  const pressed = input.duck && !p.duck;
  if (!p.in) {
    p.duck = input.duck;
    if (input.jump || pressed) crank(state, p, id, input.jump);
    return;
  }
  const { jump } = RULES;
  if (input.jump) p.wantAt = state.tick;
  if (state.tick === p.landAt) state.events.push({ type: 'land', player: id, slam: false });
  if (input.duck !== p.duck) Object.assign(p, { duck: input.duck, duckAt: state.tick });
  // Kucnięcie w powietrzu ściąga na ziemię, żeby zdążyć pod następny.
  if (pressed && p.landAt - state.tick > jump.slam) {
    p.landAt = state.tick + jump.slam;
    state.events.push({ type: 'land', player: id, slam: true });
  }
  if (!p.duck && !isAir(state, p) && state.tick - p.wantAt < jump.early) {
    Object.assign(p, { jumpAt: state.tick, landAt: state.tick + jump.air, wantAt: -99 });
    state.events.push({ type: 'jump', player: id });
  }
}

/** Odpadli mieszają: skok zawraca oś, a kucnięcie przestawia najbliższe ramię. */
function crank(state: SzlabanState, p: Player, id: number, flip: boolean): void {
  if (!canCrank(state, id)) return;
  const arm = flip ? null : armNear(state, id);
  if (!flip && !arm) return;
  const out = state.players.length - standing(state);
  p.crankAt = state.tick + Math.max(RULES.crank.every, out * RULES.crank.each);
  trick(state, flip ? 'flip' : 'lift', arm, id);
}

function trick(state: SzlabanState, what: 'flip' | 'lift' | 'jerk', arm: Arm | null, by: number): void {
  const at = state.tick + RULES.trick.warn;
  state.freeAt = state.tick + RULES.trick.gap;
  if (what === 'flip') Object.assign(state, { flipAt: at, flipBy: by });
  else if (what === 'jerk') state.jerkAt = at;
  else Object.assign(arm!, { swapAt: at, by });
  state.events.push({ type: 'warn', trick: what, arm: arm?.id ?? -1, by });
}

function play(state: SzlabanState): void {
  const { trick: T } = RULES;
  const played = state.tick - state.phaseAt;
  addArms(state, played, state.tick + RULES.arms.rise);
  for (const arm of state.arms) {
    if (arm.swapAt !== state.tick) continue;
    Object.assign(arm, { low: !arm.low, swapAt: 0, byUntil: arm.by >= 0 ? state.tick + RULES.crank.credit : 0 });
    state.events.push({ type: 'trick', trick: 'lift', arm: arm.id, by: arm.by });
  }
  if (state.flipAt === state.tick) {
    Object.assign(state, { way: -state.way, flipAt: 0, flipUntil: state.flipBy >= 0 ? state.tick + RULES.crank.credit : 0 });
    state.events.push({ type: 'trick', trick: 'flip', arm: -1, by: state.flipBy });
  }
  if (state.jerkAt === state.tick) {
    Object.assign(state, { jerkAt: 0, jerkUntil: state.tick + T.lasts });
    state.events.push({ type: 'trick', trick: 'jerk', arm: -1, by: -1 });
  }
  if (state.tick >= state.trickAt && state.tick >= state.freeAt) {
    const roll = nextRandom(state);
    const ready = state.arms.filter((a) => state.tick >= a.from && !a.swapAt);
    const arm = ready[Math.floor(nextRandom(state) * ready.length)] ?? null;
    trick(state, roll < 0.4 && arm ? 'lift' : roll < 0.75 ? 'flip' : 'jerk', arm, -1);
    state.trickAt = state.tick + Math.round(between(T.first, T.last, played / RULES.turn.by) * (0.75 + nextRandom(state) * 0.5));
  }

  const want = state.way * (state.tick < state.jerkUntil ? T.jerk : 1);
  const ease = played < RULES.start.lasts ? RULES.start.ease : RULES.ease;
  state.power += Math.max(-ease, Math.min(ease, want - state.power));
  const by = paceOf(state);
  const before = state.angle;
  state.angle = frac(state.angle + by);
  for (const arm of state.arms) if (state.tick >= arm.from) sweep(state, arm, frac(before + arm.at), by);

  const left = standing(state);
  if (left <= 1 || state.tick >= state.phaseEndsAt) finish(state);
}

function sweep(state: SzlabanState, arm: Arm, before: number, by: number): void {
  if (!by) return;
  const n = state.players.length;
  state.players.forEach((p, id) => {
    if (!p.in) return;
    const from = turnBy(before - spotOf(id, n));
    const to = from + by;
    if (!((from < 0 && to >= 0) || (from > 0 && to <= 0))) return;
    const began = arm.low ? p.jumpAt : Math.max(p.duckAt, p.landAt);
    if (arm.low ? isOver(state, p) : isUnder(state, p)) {
      const close = state.tick - began <= (arm.low ? RULES.close.jump : RULES.close.duck);
      p.passed++;
      if (close) {
        p.close++;
        p.gain += RULES.points.close;
      }
      state.events.push({ type: 'pass', player: id, arm: arm.id, low: arm.low, close });
      return;
    }
    if (p.helmet && !arm.low) {
      p.helmet = false;
      state.events.push({ type: 'helmet', player: id });
      return;
    }
    // Ruch zrobiony za późno widać po tym, że już trwa, ale nogi są za nisko albo głowa za wysoko.
    const late = arm.low ? isAir(state, p) && state.tick - p.jumpAt < RULES.jump.low : p.duck && !isAir(state, p);
    const culprit = state.tick < arm.byUntil ? arm.by : state.tick < state.flipUntil ? state.flipBy : -1;
    Object.assign(p, { in: false, outAt: state.tick, duck: false, landAt: 0, crankAt: state.tick + RULES.crank.first });
    if (culprit >= 0 && culprit !== id) {
      const q = state.players[culprit]!;
      q.cranked++;
      q.gain += RULES.points.crank;
    }
    state.events.push({ type: 'hit', player: id, arm: arm.id, low: arm.low, by: culprit === id ? -1 : culprit, way: by > 0 ? 1 : -1, off: late ? (arm.low ? RULES.jump.low : RULES.duck) - (state.tick - began) : -1 });
  });
}

/** Koniec rundy: za każdego, kogo się przetrwało, po równym kawałku z dziesięciu punktów. */
function finish(state: SzlabanState): void {
  const { players } = state;
  const last = (p: Player) => (p.in ? Infinity : p.outAt);
  players.forEach((p) => {
    const beaten = players.reduce((n, q) => n + (last(q) < last(p) ? 1 : 0), 0);
    p.gain += Math.round((RULES.points.round * beaten) / (players.length - 1));
    if (p.in) p.rounds++;
  });
  for (const p of players) p.points += p.gain;
  Object.assign(state, { phase: 'show', phaseAt: state.tick, phaseEndsAt: state.tick + RULES.show, flipAt: 0, jerkAt: 0, jerkUntil: 0 });
  for (const arm of state.arms) arm.swapAt = 0;
  state.events.push({ type: 'score', gains: players.map((p) => p.gain), last: players.findIndex((p) => p.in) });
}

/** Miejsca: punkty, a przy remisie wygrane rundy i skoki na styk. */
export function placesOf(state: SzlabanState): number[] {
  const worth = state.players.map((p) => p.points * 1e6 + p.rounds * 1e4 + p.close);
  return worth.map((v) => 1 + worth.filter((o) => o > v).length);
}

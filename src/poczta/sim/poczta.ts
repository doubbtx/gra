import { nextRandom } from '../../sim/rng.ts';
import { KINDS, type Kind, LOOKS, RULES } from '../data/rules.ts';
import type { Input, Pack, Player, PocztaState } from './types.ts';

export const IDLE_INPUT: Input = { grab: false, pick: 0, stamp: false, mark: 0 };
const NAMES = Object.keys(KINDS) as Kind[];

export function createPoczta(players: number, seed: number): PocztaState {
  return {
    tick: 0, phase: 'ready', phaseAt: 0, phaseEndsAt: RULES.ready, rng: seed,
    players: Array.from({ length: players }, (): Player => ({
      points: 0, run: 0, runUntil: 0, busyUntil: 0, stunUntil: 0, stampAt: RULES.ready + RULES.stamp.first, reach: null, good: 0, bad: 0, dark: 0, late: 0, fooled: 0, best: 0, gear: false,
    })),
    packs: [], next: 1, due: 0, lane: 0, way: 1, pace: 1, rolled: 0, events: [],
  };
}

export const lanesOf = (players: number): number => RULES.belt.lanes.find(([most]) => players <= most)![1];
export const timesOf = (p: Player): number => 1 + RULES.streak.steps.filter((n) => p.run >= n).length;
export const isLast = (state: PocztaState): boolean => state.phase === 'play' && state.phaseEndsAt - state.tick <= RULES.last.from;
export const isFree = (state: PocztaState, p: Player): boolean => state.phase === 'play' && state.tick >= p.busyUntil && state.tick >= p.stunUntil;
export const canStamp = (state: PocztaState, p: Player): boolean => isFree(state, p) && state.tick >= p.stampAt;
/** Można ją jeszcze złapać: jedzie po taśmie i nikt jej nie ma w łapie. */
export const isOpen = (pack: Pack): boolean => pack.x > 0.02 && pack.x < 0.98;

export function step(state: PocztaState, inputs: readonly Input[]): void {
  state.tick++;
  state.events = [];
  if (state.phase === 'play') play(state, inputs);
  else if (state.phase !== 'over' && state.tick >= state.phaseEndsAt) {
    const ready = state.phase === 'ready';
    Object.assign(state, { phase: ready ? 'play' : 'over', phaseAt: state.tick, phaseEndsAt: ready ? state.tick + RULES.time : Infinity });
    state.events.push({ type: ready ? 'go' : 'over' });
  }
}

function play(state: PocztaState, inputs: readonly Input[]): void {
  const { belt, last } = RULES;
  const played = state.tick - state.phaseAt;
  const left = state.phaseEndsAt - state.tick;
  if (left === last.from) {
    state.way = -1;
    state.events.push({ type: 'last' });
  }
  const shift = RULES.time / belt.paces.length;
  if (played === shift) state.events.push({ type: 'shift' });
  // Przed ostatnią dostawą taśma na chwilę staje, a potem rusza w drugą stronę.
  const still = left <= last.from && left > last.from - last.stop;
  const [slow, fast] = belt.paces[Math.min(belt.paces.length - 1, Math.floor(played / shift))]!;
  state.pace = still ? 0 : slow + (fast - slow) * ((played % shift) / shift);
  const by = (state.way * state.pace) / belt.cross;
  state.rolled += by;
  for (const pack of state.packs) {
    const before = pack.x;
    pack.x += by;
    if (!pack.seenAt && (before - RULES.scan) * (pack.x - RULES.scan) <= 0 && by) {
      pack.seenAt = state.tick;
      state.events.push({ type: 'scan', pack: pack.id, good: KINDS[pack.kind].good });
    }
  }
  state.packs = state.packs.filter((pack) => pack.by >= 0 || (pack.x > -0.04 && pack.x < 1.04));
  if (!still) load(state, played);

  // Najpierw dochodzą łapy, które już leciały, a potem nowe kliknięcia.
  for (const pack of state.packs) if (pack.by >= 0 && pack.takeAt === state.tick) take(state, pack);
  state.packs = state.packs.filter((pack) => pack.by < 0 || pack.takeAt > state.tick);
  state.players.forEach((p, id) => {
    if (p.reach?.way === 'stamp' && p.reach.at + RULES.stamp.fly === state.tick) {
      const pack = state.packs.find((it) => it.id === p.reach!.pack);
      if (pack && !pack.seenAt && pack.by < 0) {
        pack.fake = id;
        state.events.push({ type: 'stamp', player: id, pack: pack.id });
      }
    }
    if (p.reach && state.tick >= p.busyUntil) p.reach = null;
    if (p.run && state.tick >= p.runUntil) p.run = 0;
  });
  // Kto kliknie w tym samym ticku, ma równe szanse, więc kolejność się losuje.
  const order = state.players.map((_, id) => ({ id, at: nextRandom(state) })).sort((a, b) => a.at - b.at);
  for (const { id } of order) act(state, state.players[id]!, id, inputs[id] ?? IDLE_INPUT);

  if (!left) {
    Object.assign(state, { phase: 'end', phaseAt: state.tick, phaseEndsAt: state.tick + RULES.end, packs: state.packs.filter((pack) => pack.by < 0) });
    for (const p of state.players) p.reach = null;
    state.events.push({ type: 'end' });
  }
}

/** Nowe paczki: tyle na sekundę, ile osób, w kolejnych rzędach na zmianę. */
function load(state: PocztaState, played: number): void {
  const { flow, plain } = RULES;
  const n = state.players.length;
  state.due += ((flow.base + flow.each * n) / 60) * (1 + state.pace) / 2;
  if (state.due < 1) return;
  state.due--;
  const lanes = lanesOf(n);
  state.lane = (state.lane + 1 + Math.floor(nextRandom(state) * (lanes - 1))) % lanes;
  const whole = NAMES.reduce((sum, name) => sum + KINDS[name].often, 0);
  let roll = nextRandom(state) * whole;
  const kind = NAMES.find((name) => (roll -= KINDS[name].often) < 0) ?? 'mum';
  const dull = plain[0] + (plain[1] - plain[0]) * (played / RULES.time);
  state.packs.push({
    id: state.next++, kind, look: kind === 'bomb' ? Math.floor(nextRandom(state) * LOOKS.bomb) : 0, plain: nextRandom(state) < dull,
    x: state.way > 0 ? -0.03 : 1.03, lane: state.lane, born: state.tick, seenAt: 0, fake: -1, by: -1, takeAt: 0,
  });
}

function act(state: PocztaState, p: Player, id: number, input: Input): void {
  if (!(input.grab || input.stamp) || !isFree(state, p)) return;
  const pack = state.packs.find((it) => it.id === (input.grab ? input.pick : input.mark));
  if (!pack || !isOpen(pack)) return;
  const reach = { pack: pack.id, at: state.tick, x: pack.x, lane: pack.lane };
  if (!input.grab) {
    if (state.tick < p.stampAt || pack.seenAt || pack.fake >= 0 || pack.by >= 0) return;
    Object.assign(p, { reach: { ...reach, way: 'stamp' }, busyUntil: state.tick + RULES.stamp.fly * 2, stampAt: state.tick + RULES.stamp.every });
    return;
  }
  state.events.push({ type: 'reach', player: id });
  if (pack.by >= 0) {
    // Ktoś był szybszy, więc wieko zatrzaskuje się na palcach.
    const late = state.tick - (pack.takeAt - RULES.grab.fly);
    Object.assign(p, { reach: { ...reach, way: 'late' }, busyUntil: state.tick + RULES.grab.slap, late: p.late + 1 });
    state.events.push({ type: 'late', player: id, by: pack.by, late });
    return;
  }
  Object.assign(pack, { by: id, takeAt: state.tick + RULES.grab.fly });
  Object.assign(p, { reach: { ...reach, way: 'grab' }, busyUntil: state.tick + RULES.grab.fly + RULES.grab.back });
}

function take(state: PocztaState, pack: Pack): void {
  const p = state.players[pack.by]!;
  const { points: worth, good } = KINDS[pack.kind];
  const dark = !pack.seenAt;
  const more = isLast(state) ? RULES.last.times : 1;
  let points = worth * more;
  let times = 1;
  if (good) {
    p.run++;
    p.good++;
    if (dark) p.dark++;
    p.best = Math.max(p.best, p.run);
    times = timesOf(p);
    points = (worth + (dark ? RULES.dark : 0)) * times * more;
    p.runUntil = state.tick + RULES.streak.fade;
  } else {
    p.bad++;
    if (!p.gear || pack.kind !== 'bomb') p.run = 0;
    if (pack.kind === 'bomb') points -= Math.floor(Math.max(0, p.points) * RULES.blast);
    p.stunUntil = state.tick + RULES.stun[pack.kind as 'bomb'];
  }
  p.points += points;
  const reward = RULES.stamp.reward * more;
  const fake = pack.fake >= 0 && pack.fake !== pack.by && !good ? pack.fake : -1;
  if (fake >= 0) {
    const q = state.players[fake]!;
    q.fooled++;
    q.points += reward;
  }
  state.events.push({ type: 'take', player: pack.by, pack: pack.id, kind: pack.kind, points, reward, times, dark, fake, x: pack.x, lane: pack.lane });
}

/** Miejsca: punkty, a przy remisie mniej paskudztw. */
export function placesOf(state: PocztaState): number[] {
  const worth = state.players.map((p) => p.points * 1000 - p.bad);
  return worth.map((v) => 1 + worth.filter((o) => o > v).length);
}

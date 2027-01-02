import { nextRandom } from '../../sim/rng.ts';
import { BODY, RULES, TRICKS, type Trick } from '../data/rules.ts';
import type { CyrkState, GameEvent, Input, Player, Wheel } from './types.ts';

export const IDLE_INPUT: Input = { throw: false };
/** Noże trafiają w dół koła, więc pod celownikiem jest to, co akurat zjechało na szóstą. */
const AIM = 180;

const norm = (a: number): number => ((a % 360) + 360) % 360;
/** Ile stopni dzieli dwa miejsca na kole, ze znakiem. */
export const apart = (a: number, b: number): number => norm(a - b + 180) - 180;
const between = (state: { rng: number }, from: number, to: number): number => from + (to - from) * nextRandom(state);
function shuffle<T>(state: { rng: number }, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(nextRandom(state) * (i + 1)));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/** Które miejsce na kole jest teraz pod celownikiem. */
export const underAim = (wheel: Pick<Wheel, 'angle'>): number => norm(AIM - wheel.angle);
export const wheelsFor = (players: number): number => (players >= RULES.twoWheels ? 2 : 1);
export const isLast = (state: CyrkState): boolean => state.round === RULES.rounds - 1;
const timesOf = (state: CyrkState): number => (isLast(state) ? RULES.last : 1);
export const hasTrick = (state: CyrkState, trick: Trick): boolean => state.tricks[state.round]!.includes(trick);
/** Tyle stopni od najbliższego kawałka szeregowego. Poniżej zera to trafienie w niego. */
export function margin(at: number): { far: number; part: (typeof BODY)[number]['part'] } {
  let [far, part]: [number, (typeof BODY)[number]['part']] = [999, 'head'];
  for (const one of BODY) {
    const d = Math.abs(apart(at, one.at)) - one.half;
    if (d < far) [far, part] = [d, one.part];
  }
  return { far, part };
}
export const appleIs = (state: CyrkState, wheel: Wheel): boolean => wheel.appleAt >= 0 && state.tick >= wheel.appleAt;

export type Outcome = { what: 'plain' | 'close' | 'jewels' | 'apple' | 'balloon' | 'ouch' | 'clash' | 'split'; points: number; /** Numer noża albo balonu, w który trafił. */ hit: number };
/** Co się stanie, gdy ten gracz trafi w to miejsce na kole. */
export function outcome(state: CyrkState, wheel: Wheel, player: number, at: number): Outcome {
  const times = timesOf(state);
  const { near, far, hurt, jewels, apple, balloons, gap, split } = RULES;
  if (appleIs(state, wheel) && Math.abs(apart(at, 0)) <= apple.half) return { what: 'apple', points: apple.points * times, hit: -1 };
  const edge = margin(at).far;
  if (edge < 0) return { what: 'ouch', points: hurt * times, hit: -1 };
  let [close, hit]: [number, number] = [state.players[player]!.gear ? RULES.gear.gap : gap, -1];
  wheel.knives.forEach((knife, i) => {
    const d = Math.abs(apart(at, knife.at));
    if (d < close) [close, hit] = [d, i];
  });
  const centre = Math.abs(apart(at, jewels.at)) <= jewels.half;
  const points = (centre ? jewels.points : (near.find(({ within }) => edge <= within)?.points ?? far)) * times;
  if (hit >= 0) return close <= split && wheel.knives[hit]!.by !== player ? { what: 'split', points, hit } : { what: 'clash', points: 0, hit };
  const balloon = wheel.balloons.findIndex((b) => b.by < 0 && Math.abs(apart(at, b.at)) <= balloons.half);
  if (balloon >= 0) return { what: 'balloon', points: points + balloons.points * times, hit: balloon };
  return { what: centre ? 'jewels' : edge <= near[0].within ? 'close' : 'plain', points, hit: -1 };
}

export function createCyrk(players: number, seed: number): CyrkState {
  const state: CyrkState = {
    tick: 0, phase: 'intro', phaseAt: 0, phaseEndsAt: RULES.introTicks, round: 0, tricks: [], ring: [], wheels: [], rng: seed | 0, events: [],
    players: Array.from({ length: players }, (): Player => ({ wheel: 0, left: 0, readyAt: 0, points: 0, round: 0, stuck: 0, close: 0, clashed: 0, split: 0, lost: 0, ouch: 0, best: 0, treats: 0, gear: false })),
  };
  state.ring = shuffle(state, state.players.map((_, i) => i));
  const mixed = shuffle<Trick>(state, [...TRICKS]);
  state.tricks = [[], [mixed[0]!], [mixed[1]!], [mixed[2]!], [mixed[3]!, mixed[4]!]];
  deal(state);
  return state;
}

export const knivesFor = (atWheel: number): number => RULES.knives.many[atWheel >= RULES.knives.from[1] ? 1 : 0]!;

/** Stawia koła na nowy numer i dzieli do nich ludzi. */
function deal(state: CyrkState): void {
  const n = state.players.length;
  const count = wheelsFor(n);
  // Przy dwóch kołach co numer stoi się z kimś innym: raz co druga osoba z kółka, raz połówki, raz pary.
  const size = [1, Math.ceil(n / 2), 2][state.round % 3]!;
  state.ring.forEach((id, i) => (state.players[id]!.wheel = Math.floor(i / size) % count));
  const many = Array.from({ length: count }, (_, w) => state.players.filter((p) => p.wheel === w).length);
  for (const p of state.players) Object.assign(p, { round: 0, readyAt: 0, left: knivesFor(Math.max(...many)) });
  const { spin, balloons } = RULES;
  const way = nextRandom(state) < 0.5 ? -1 : 1;
  const speed = way * (spin.base + spin.more * state.round);
  state.wheels = Array.from({ length: count }, () => {
    const wheel: Wheel = { angle: between(state, 0, 360), speed, want: speed, turnAt: state.tick + RULES.introTicks + 60, knives: [], appleAt: hasTrick(state, 'apple') ? 0 : -1, balloons: [] };
    if (hasTrick(state, 'balloons')) {
      // Balony wiszą na desce, a nie na szeregowym, i nie jeden na drugim.
      for (let tries = 0; tries < 400 && wheel.balloons.length < balloons.many; tries++) {
        const at = between(state, 0, 360);
        if (margin(at).far > balloons.half + 1 && wheel.balloons.every((b) => Math.abs(apart(at, b.at)) > balloons.half * 3)) wheel.balloons.push({ at, by: -1 });
      }
    }
    return wheel;
  });
  state.events.push({ type: 'round', round: state.round, tricks: state.tricks[state.round]! });
}

export function step(state: CyrkState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  state.wheels.forEach((wheel, i) => turn(state, wheel, i));
  if (state.phase === 'throw') {
    // Kto pierwszy w tym samym ticku, zmienia się co tick.
    const n = state.players.length;
    for (let i = 0; i < n; i++) {
      const id = (i + state.tick) % n;
      if (inputs[id]?.throw) toss(state, id);
    }
    if (state.players.every((p) => !p.left)) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + RULES.doneTicks);
  }
  if (state.tick < state.phaseEndsAt) return;
  if (state.phase === 'intro') {
    Object.assign(state, { phase: 'throw', phaseAt: state.tick, phaseEndsAt: state.tick + RULES.throwTicks });
    state.events.push({ type: 'go' });
  } else if (state.phase === 'throw') {
    for (const p of state.players) Object.assign(p, { points: p.points + p.round, round: 0, left: 0 });
    Object.assign(state, { phase: 'show', phaseAt: state.tick, phaseEndsAt: state.tick + RULES.showTicks });
    state.events.push({ type: 'score' });
  } else if (isLast(state)) {
    state.phase = 'over';
    state.events.push({ type: 'over' });
  } else {
    state.round++;
    Object.assign(state, { phase: 'intro', phaseAt: state.tick, phaseEndsAt: state.tick + RULES.introTicks });
    deal(state);
  }
}

function turn(state: CyrkState, wheel: Wheel, i: number): void {
  const { spin, turns, jerks, kicks } = RULES;
  const base = spin.base + spin.more * state.round;
  const way = wheel.want < 0 ? -1 : 1;
  const jerky = hasTrick(state, 'jerks');
  if (state.phase === 'throw' && state.tick >= wheel.turnAt && (jerky || hasTrick(state, 'turns'))) {
    let [next, pace] = [way, 1];
    if (hasTrick(state, 'turns')) {
      next = -way;
      state.events.push({ type: 'turn', wheel: i });
    }
    if (jerky) pace = Math.abs(wheel.want) > base ? jerks.slow : jerks.fast;
    const time = jerky ? jerks : turns;
    wheel.turnAt = state.tick + Math.round(between(state, time.from, time.to));
    wheel.want = next * base * pace;
  }
  const push = hasTrick(state, 'kicks') ? Math.min(kicks.most, 1 + kicks.each * wheel.knives.length) : 1;
  const want = wheel.want * push;
  wheel.speed += Math.max(-spin.slew, Math.min(spin.slew, want - wheel.speed));
  wheel.angle = norm(wheel.angle + wheel.speed);
  if (wheel.appleAt > 0 && wheel.appleAt === state.tick) state.events.push({ type: 'apple', wheel: i });
}

function toss(state: CyrkState, id: number): void {
  const p = state.players[id]!;
  if (!p.left || state.tick < p.readyAt) return;
  p.left--;
  p.readyAt = state.tick + RULES.again;
  const wheel = state.wheels[p.wheel]!;
  const at = underAim(wheel);
  const { what, points, hit } = outcome(state, wheel, id, at);
  p.round += points;
  const where = { player: id, wheel: p.wheel, at };
  state.events.push({ type: 'toss', ...where });
  if (what === 'ouch') {
    p.ouch++;
    state.events.push({ type: 'ouch', ...where, part: margin(at).part, points });
    return;
  }
  if (what === 'clash') {
    p.clashed++;
    state.events.push({ type: 'clash', ...where, victim: wheel.knives[hit]!.by });
    return;
  }
  p.best = Math.max(p.best, points);
  if (what === 'apple') {
    // Nóż leci dalej razem z jabłkiem, więc nie zajmuje miejsca.
    p.treats++;
    wheel.appleAt = state.tick + RULES.apple.again;
  } else {
    if (what === 'split') {
      const [old] = wheel.knives.splice(hit, 1);
      const victim = state.players[old!.by]!;
      victim.round -= old!.points;
      victim.lost++;
      p.split++;
      state.events.push({ type: 'split', ...where, victim: old!.by, points, lost: old!.points });
    }
    if (what === 'balloon') {
      wheel.balloons[hit]!.by = id;
      p.treats++;
    }
    wheel.knives.push({ by: id, at, points, tick: state.tick });
    p.stuck++;
    if (margin(at).far <= RULES.near[0].within) p.close++;
  }
  if (what !== 'split') state.events.push({ type: 'stick', ...where, points, what });
}

/** Punkty z poprzednich numerów i te, które teraz siedzą w desce. */
export const pointsOf = (state: CyrkState): number[] => state.players.map((p) => p.points + p.round);
/** Miejsca od 1. Przy równych punktach wyżej jest ten, kto częściej trafiał tuż przy szeregowym. */
export function placesOf(state: CyrkState): number[] {
  const worth = state.players.map((p) => (p.points + p.round) * 1000 + p.close * 10 + p.split);
  return worth.map((mine) => 1 + worth.filter((other) => other > mine).length);
}
export type { GameEvent };

import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import type { Ball, Input, PalantState, Player } from './types.ts';

export const IDLE_INPUT: Input = { hit: false, tap: false, aim: -1 };
/** Tyle po czasie granat jeszcze można odbić. Tick później wybucha. */
export const FUSE = RULES.swing.weak + 1;

export const livesOf = (players: number): number => (players >= RULES.crowded.from ? RULES.crowded.lives : RULES.lives);

export function createPalant(players: number, seed: number): PalantState {
  return {
    tick: 0, phase: 'ready', phaseAt: 0, phaseEndsAt: RULES.ready, rng: seed | 0, balls: [], next: 1, serveAt: RULES.ready, events: [],
    players: Array.from({ length: players }, (): Player => ({
      lives: livesOf(players), aim: -1, swingAt: -99, swung: 0, lockUntil: 0, downUntil: 0, outAt: -1, back: false, throwAt: 0, hits: 0, perfect: 0, run: 0, best: 0, kills: 0, falls: 0, served: 0, gear: false, points: 0,
    })),
  };
}

export const isIn = (p: Player): boolean => p.lives > 0;
export const living = (state: PalantState): number[] => state.players.flatMap((p, id) => (isIn(p) ? [id] : []));
export const since = (state: PalantState): number => state.tick - state.phaseAt;

/** Granat, który doleci do tej osoby najwcześniej. */
export function nextBall(state: PalantState, id: number): Ball | null {
  let best: Ball | null = null;
  for (const ball of state.balls) if (ball.to === id && (!best || ball.land < best.land)) best = ball;
  return best;
}

/** Do kogo naprawdę poleci: wskazana osoba albo najbliższa obok niej, która jeszcze stoi. */
export function targetOf(state: PalantState, id: number, aim: number): number {
  const n = state.players.length;
  const from = aim >= 0 && aim < n ? aim : id;
  for (let far = 0; far <= n; far++) {
    for (const way of [1, -1]) {
      const who = (((from + far * way) % n) + n) % n;
      if (who !== id && isIn(state.players[who]!)) return who;
    }
  }
  return -1;
}

/** Ile granatów ma teraz latać, bez tych zza worków. */
export function ballsWanted(state: PalantState): number {
  const alive = living(state).length;
  const extra = state.phase === 'play' ? RULES.balls.more.filter((at) => since(state) >= at).length : 0;
  return Math.min(Math.ceil(alive * RULES.balls.most), 1 + Math.floor((alive - 1) / RULES.balls.each) + extra);
}
const ofCrowd = (state: PalantState): number => state.balls.filter((ball) => ball.crowd >= 0).length;
/** Ile granatów naraz wolno dorzucić zza worków. */
export const crowdRoom = (state: PalantState): number => 1 + Math.floor((state.players.length - living(state).length) / RULES.crowd.each) - ofCrowd(state);
export const canThrow = (state: PalantState, id: number): boolean => state.phase === 'play' && !isIn(state.players[id]!) && state.tick >= state.players[id]!.throwAt && crowdRoom(state) > 0;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Puszcza granat w drogę. Gdy do tej osoby leci już inny, ten doleci chwilę po nim. */
function launch(state: PalantState, ball: Ball, from: number, to: number, ticks: number): void {
  let land = Math.max(state.tick + Math.round(ticks), state.players[to]!.downUntil + RULES.rise);
  const others = state.balls.filter((other) => other !== ball && other.to === to).map((other) => other.land).sort((a, b) => a - b);
  for (const other of others) if (Math.abs(other - land) < RULES.gap) land = other + RULES.gap;
  Object.assign(ball, { from, to, at: state.tick, land, early: 0 });
}

function fresh(state: PalantState, fly: number, crowd = -1): Ball {
  const ball: Ball = { id: state.next++, from: -1, to: -1, at: state.tick, land: state.tick, fly, hits: 0, tapped: false, by: -1, crowd, early: 0 };
  state.balls.push(ball);
  return ball;
}

/** Granaty przyspieszają też z czasem, nie tylko od odbijania. */
const paceOf = (state: PalantState): number => RULES.fly.first + (RULES.fly.later - RULES.fly.first) * clamp(since(state) / RULES.fly.by, 0, 1);

export function step(state: PalantState, inputs: readonly Input[]): void {
  state.tick++;
  state.events = [];
  if (state.phase === 'over') return;
  state.players.forEach((p, id) => {
    const { aim } = inputs[id] ?? IDLE_INPUT;
    if (aim >= 0 && aim < state.players.length && aim !== id) p.aim = aim;
  });
  if (state.phase !== 'play') {
    if (state.tick < state.phaseEndsAt) return;
    const go = state.phase === 'ready';
    Object.assign(state, { phase: go ? 'play' : 'over', phaseAt: state.tick, phaseEndsAt: state.tick + RULES.time });
    state.events.push({ type: go ? 'go' : 'over' });
    return;
  }
  state.players.forEach((p, id) => {
    const input = inputs[id] ?? IDLE_INPUT;
    if (!input.hit && !input.tap) return;
    if (isIn(p)) swing(state, p, id, input.tap && !input.hit);
    else if (canThrow(state, id)) toss(state, p, id);
  });
  for (const ball of [...state.balls]) if (state.tick >= ball.land + FUSE && state.balls.includes(ball)) blast(state, ball);
  serve(state);
  if (RULES.balls.more.some((at) => at === since(state))) state.events.push({ type: 'more', balls: ballsWanted(state) });
  if (living(state).length < 2 || state.tick >= state.phaseEndsAt) finish(state);
}

function swing(state: PalantState, p: Player, id: number, tap: boolean): void {
  if (state.tick < p.lockUntil || state.tick < p.downUntil) return;
  const { swing: S, fly: F } = RULES;
  const ball = nextBall(state, id);
  const off = ball ? state.tick - ball.land : -999;
  p.swingAt = state.tick;
  if (!ball || off < -S.weak - (p.gear ? RULES.gear.reach : 0)) {
    // Za wcześnie. Kij już poszedł, więc na ten granat może nie zdążyć wrócić.
    const early = ball && off >= -S.care ? -off : 0;
    Object.assign(p, { swung: 0, lockUntil: state.tick + S.whiff + (p.gear ? RULES.gear.slow : 0) });
    if (ball && early) ball.early = early;
    state.events.push({ type: 'whiff', player: id, early });
    return;
  }
  p.lockUntil = state.tick + S.again;
  const miss = Math.abs(off);
  const how = miss <= S.perfect ? 'perfect' : miss <= S.good ? 'good' : 'weak';
  // Podbić można raz. Drugi prawy przycisk zwyczajnie odbija.
  if (tap && !ball.tapped) {
    Object.assign(ball, { tapped: true, crowd: -1, by: id });
    p.swung = 2;
    launch(state, ball, id, id, F.tap);
    state.events.push({ type: 'tap', ball: ball.id, player: id, off });
    return;
  }
  const to = targetOf(state, id, p.aim);
  if (to < 0) return;
  p.swung = 1;
  p.hits++;
  p.run = how === 'perfect' ? p.run + 1 : 0;
  if (how === 'perfect') p.perfect++;
  p.best = Math.max(p.best, p.run);
  ball.fly = clamp(ball.fly * F[how] * (ball.tapped ? F.tapped : 1), F.min, paceOf(state) + 8);
  ball.hits++;
  Object.assign(ball, { by: id, tapped: false, crowd: -1 });
  launch(state, ball, id, to, ball.fly);
  state.events.push({ type: 'hit', ball: ball.id, player: id, to, off, how, fly: ball.land - ball.at, hits: ball.hits });
}

/** Ten, kto odpadł, dorzuca granat zza worków. */
function toss(state: PalantState, p: Player, id: number): void {
  const to = targetOf(state, id, p.aim);
  if (to < 0) return;
  const ball = fresh(state, RULES.fly.crowd, id);
  p.throwAt = state.tick + RULES.crowd.every;
  p.swingAt = state.tick;
  launch(state, ball, id, to, ball.fly);
  state.events.push({ type: 'throw', ball: ball.id, player: id, to });
}

function blast(state: PalantState, ball: Ball): void {
  const id = ball.to;
  const p = state.players[id]!;
  state.balls = state.balls.filter((other) => other !== ball);
  const thrower = ball.crowd;
  const by = ball.by === id ? -1 : ball.by;
  p.lives--;
  p.falls++;
  p.run = 0;
  p.downUntil = state.tick + RULES.down;
  if (by >= 0) state.players[by]!.kills++;
  state.serveAt = Math.max(state.serveAt, state.tick + RULES.serve);
  state.events.push({ type: 'blast', player: id, by: thrower >= 0 ? thrower : by, early: ball.early, lives: p.lives, hits: ball.hits });
  if (!p.lives) {
    p.outAt = state.tick;
    p.throwAt = state.tick + RULES.crowd.first;
    state.events.push({ type: 'out', player: id });
  }
  const q = state.players[thrower];
  if (q && !q.back) {
    // Wysadził kogoś zza worków, więc wraca do koła. Raz na partię.
    Object.assign(q, { back: true, lives: 1, outAt: -1, downUntil: state.tick + RULES.down });
    state.events.push({ type: 'back', player: thrower });
  }
  // Wybuch rozrzuca resztę granatów, które leciały do tej osoby.
  for (const other of state.balls.filter((one) => one.to === id)) {
    const near = living(state).filter((who) => who !== id);
    if (!near.length) break;
    const to = near[Math.floor(nextRandom(state) * near.length)]!;
    Object.assign(other, { tapped: false, by: -1, crowd: -1, fly: Math.max(other.fly, RULES.fly.crowd) });
    launch(state, other, id, to, other.fly);
    state.events.push({ type: 'scatter', ball: other.id, from: id, to });
  }
}

/** Kapral dorzuca granat temu, kto dostał od niego najmniej. */
function serve(state: PalantState): void {
  if (state.tick < state.serveAt || state.balls.length - ofCrowd(state) >= ballsWanted(state)) return;
  const open = living(state).filter((id) => state.tick >= state.players[id]!.downUntil && !state.balls.some((ball) => ball.to === id));
  if (!open.length) return;
  const least = Math.min(...open.map((id) => state.players[id]!.served));
  const few = open.filter((id) => state.players[id]!.served === least);
  const to = few[Math.floor(nextRandom(state) * few.length)]!;
  state.players[to]!.served++;
  const ball = fresh(state, paceOf(state));
  launch(state, ball, -1, to, ball.fly);
  state.serveAt = state.tick + RULES.serve;
  state.events.push({ type: 'serve', ball: ball.id, to });
}

function finish(state: PalantState): void {
  const places = placesOf(state);
  state.players.forEach((p, id) => (p.points = places.filter((place) => place > places[id]!).length));
  Object.assign(state, { phase: 'end', phaseAt: state.tick, phaseEndsAt: state.tick + RULES.end, balls: [] });
  state.events.push({ type: 'end', player: places.indexOf(1) });
}

/** Najpierw ci, którzy stoją, po życiach. Dalej ci, którzy odpadli później. Przy równej liczbie żyć liczą się wysadzeni. */
export function placesOf(state: PalantState): number[] {
  const worth = state.players.map((p) => (isIn(p) ? 1e6 + p.lives * 1000 + p.kills : p.outAt));
  return worth.map((mine) => 1 + worth.filter((other) => other > mine).length);
}

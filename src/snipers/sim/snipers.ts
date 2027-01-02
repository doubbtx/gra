import { nextRandom } from '../../sim/rng.ts';
import { GUNS } from '../data/guns.ts';
import { RULES, TICKS_PER_SECOND, type Kind } from '../data/rules.ts';
import { cowAt, cowsWalk, flightOf, groundAt, gunOf, heldBy, laneOf, slow, swayOf } from './flight.ts';
import type { Bullet, Input, Player, SniperState, Target } from './types.ts';

export const IDLE_INPUT: Input = { x: 0, z: 0, hold: false, fire: false };
const DT = 1 / TICKS_PER_SECOND;
const NEVER = 1e9;

export function createSnipers(players: number, seed: number): SniperState {
  const state: SniperState = {
    version: 1,
    tick: 0,
    phase: 'countdown',
    phaseEndsAt: RULES.countdownTicks,
    rows: [],
    targets: [],
    wind: { now: 0, from: 0, to: 0, since: 0, turnAt: 0 },
    guns: [],
    slot: 0,
    armedAt: 0,
    bullets: [],
    nextBullet: 0,
    players: Array.from({ length: players }, () => ({ x: 0, z: 0, shake: RULES.sway.free, breath: 1, holding: false, winded: false, readyAt: 0, points: 0, hits: 0, shots: 0, farthest: 0, spited: 0, gauge: false })),
    smoke: { by: -1, until: new Array<number>(players).fill(0) },
    cows: { by: -1, since: 0, way: 1 },
    rng: seed | 0,
    events: [],
  };
  // Pierwsze liczby z sąsiednich ziaren są do siebie podobne.
  for (let i = 0; i < 4; i++) nextRandom(state);
  state.rows = RULES.rows.map((row) => Math.round((row.far + between(state, -row.spread, row.spread)) / 10) * 10);
  /** Dokłada cel i od razu szuka mu miejsca. */
  const add = (kind: Kind, row: number, upAt: number, cart = false): void => {
    state.targets.push({ kind, row, cart, x: 0, y: 0, z: 0, vx: 0, mid: 0, roam: 0, upAt });
    if (kind !== 'gold') settle(state, state.targets.length - 1);
  };
  RULES.rows.forEach(({ kind, count, cart }, row) => {
    for (let i = 0; i < count[players >= RULES.bigParty ? 1 : 0]!; i++) add(kind, row, 0, cart > 0 && i === 0);
  });
  const { first } = RULES.spite;
  // Raz pierwsza staje beczka, a raz dzwon.
  const swap = nextRandom(state) < 0.5 ? 1 : 0;
  (['barrel', 'bell'] as const).forEach((kind, i) => add(kind, -1, RULES.countdownTicks + first[i ^ swap]!));
  add('gold', -1, NEVER);
  state.wind.now = state.wind.from = state.wind.to = freshWind(state);
  state.wind.turnAt = RULES.countdownTicks + between(state, RULES.wind.from, RULES.wind.to);
  const rack = GUNS.map((_, gun) => gun);
  state.guns = Array.from({ length: RULES.rearm.guns }, () => rack.splice(Math.floor(nextRandom(state) * rack.length), 1)[0]!).map((gun) => ({ gun, bend: bendOf(state, gun) }));
  return state;
}

/** Jak krzywa jest ta lufa. Zawsze wyraźnie w bok, bo samo w górę albo w dół wyglądałoby jak zła odległość. */
function bendOf(state: SniperState, gun: number): { x: number; z: number } {
  const [least, most] = GUNS[gun]!.bend;
  if (!most) return { x: 0, z: 0 };
  return { x: between(state, least, most) * (nextRandom(state) < 0.5 ? -1 : 1), z: between(state, -0.5, 0.5) * least };
}

const between = (state: SniperState, from: number, to: number): number => from + nextRandom(state) * (to - from);

/** Nowe miejsce dla celu, z dala od reszty rzędu. */
function settle(state: SniperState, index: number): void {
  const target = state.targets[index]!;
  const { spite, fan, apart, size, deep, cart } = RULES;
  target.y = target.row < 0 ? Math.round(between(state, spite.near, spite.far)) : state.rows[target.row]! * (1 + between(state, -deep, deep));
  if (target.cart) {
    target.roam = between(state, cart.roam[0], cart.roam[1]);
    target.vx = between(state, cart.speed[0], cart.speed[1]) * (nextRandom(state) < 0.5 ? -1 : 1);
  }
  const half = target.y * fan - target.roam;
  // Obok siebie widzi się wszystko, co stoi w tę samą stronę, więc miejsca porównujemy jako kąty.
  const room = (x: number) => Math.min(...state.targets.map((other, i) => (i === index || (target.row >= 0 && other.row !== target.row) ? 1 : Math.abs(other.x / other.y - x / target.y))));
  let best = 0;
  let widest = -1;
  for (let i = 0; i < 12 && widest < apart * fan * 2; i++) {
    const x = between(state, -half, half);
    const free = room(x);
    if (free <= widest) continue;
    widest = free;
    best = x;
  }
  target.x = target.mid = best;
  target.z = groundAt(target.y) + size[target.kind].up;
}

function freshWind(state: SniperState): number {
  const { most, least } = RULES.wind;
  // Losuje z całego zakresu bez kawałka wokół obecnej siły, więc zmianę zawsze widać.
  const low = Math.max(0, state.wind.now - least + most);
  const high = Math.max(0, most - state.wind.now - least);
  const pick = nextRandom(state) * (low + high);
  return pick < low ? -most + pick : most - (pick - low);
}

/** Miejsca według punktów. Przy równych lepszy jest ten, kto trafił z dalsza, a pełny remis daje to samo miejsce. */
export const placesOf = ({ players }: Pick<SniperState, 'players'>): number[] =>
  players.map((p) => 1 + players.filter((o) => o.points > p.points || (o.points === p.points && o.farthest > p.farthest)).length);

export const pointsOf = (target: Pick<Target, 'kind' | 'row' | 'cart'>): number => (target.row >= 0 ? RULES.rows[target.row]![target.cart ? 'cart' : 'points'] : target.kind === 'gold' ? RULES.gold.points : RULES.spite.points);

export const reloadOf = (state: Pick<SniperState, 'guns' | 'slot'>, player: Pick<Player, 'gauge'>): number => Math.round(gunOf(state).reload * (player.gauge ? RULES.gaugeReload : 1));

/** Przesuwa grę o jeden tick. `inputs[gracz]` to jego rozkaz. */
export function step(state: SniperState, inputs: readonly (Input | undefined)[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  blow(state);
  state.players.forEach((_, id) => breathe(state, id, inputs[id] ?? IDLE_INPUT));
  if (state.phase === 'countdown') {
    if (state.tick < state.phaseEndsAt) return;
    state.phase = 'shoot';
    state.phaseEndsAt = state.tick + RULES.shootTicks;
    state.events.push({ type: 'go' });
    return;
  }
  const gone = RULES.shootTicks - (state.phaseEndsAt - state.tick);
  if (gone > 0 && gone % RULES.rearm.every === 0 && state.slot < state.guns.length - 1) {
    state.slot++;
    state.armedAt = state.tick + RULES.rearm.ticks;
    state.events.push({ type: 'rearm' });
  }
  callGold(state);
  drive(state);
  state.players.forEach((_, id) => inputs[id]?.fire && shoot(state, id));
  state.bullets = state.bullets.filter((b) => fly(state, b));
  if (state.tick < state.phaseEndsAt) return;
  state.phase = 'over';
  state.bullets = [];
  state.events.push({ type: 'over' });
}

function blow(state: SniperState): void {
  const { wind } = state;
  if (state.tick >= wind.turnAt) {
    wind.from = wind.now;
    wind.to = freshWind(state);
    wind.since = state.tick;
    wind.turnAt = state.tick + Math.round(between(state, RULES.wind.from, RULES.wind.to));
    state.events.push({ type: 'wind' });
  }
  const t = Math.min(1, (state.tick - wind.since) / RULES.wind.turn);
  wind.now = wind.from + (wind.to - wind.from) * t * t * (3 - 2 * t);
}

function breathe(state: SniperState, id: number, input: Input): void {
  const p = state.players[id]!;
  const { aim, breath, sway } = RULES;
  p.x = Math.max(-aim.side, Math.min(aim.side, input.x));
  p.z = Math.max(aim.down, Math.min(aim.up, input.z));
  if (p.winded && p.breath >= breath.again) p.winded = false;
  const holding = input.hold && !p.winded && p.breath > 0;
  if (holding !== p.holding) state.events.push({ type: 'hold', player: id, on: holding });
  p.holding = holding;
  p.breath = Math.max(0, Math.min(1, p.breath + (holding ? -1 / breath.ticks : 1 / breath.back)));
  if (p.breath === 0) p.winded = true;
  const want = (holding ? sway.held : p.winded ? sway.winded : sway.free) * gunOf(state).sway;
  p.shake += (want - p.shake) * sway.ease;
}

function callGold(state: SniperState): void {
  const { last, nearer, roam, speed } = RULES.gold;
  if (state.phaseEndsAt - state.tick !== last) return;
  const gold = state.targets.at(-1)!;
  gold.y = state.rows.at(-1)! - nearer;
  gold.x = between(state, -roam, roam);
  gold.z = groundAt(gold.y) + RULES.size.gold.up;
  gold.vx = nextRandom(state) < 0.5 ? speed : -speed;
  gold.roam = roam;
  gold.upAt = state.tick;
  state.events.push({ type: 'gold' });
}

/** Rusza wózki i złotego krasnala. */
function drive(state: SniperState): void {
  for (const t of state.targets) {
    if (!t.vx || state.tick < t.upAt) continue;
    t.x += t.vx * DT;
    if (Math.abs(t.x - t.mid) > t.roam) t.vx = Math.abs(t.vx) * (t.x > t.mid ? -1 : 1);
  }
}

function shoot(state: SniperState, id: number): void {
  const p = state.players[id]!;
  if (state.tick < p.readyAt || state.tick < state.armedAt) return;
  const sway = swayOf(state, id);
  const { speed, kick } = gunOf(state);
  const { gun, bend } = heldBy(state);
  p.readyAt = state.tick + reloadOf(state, p);
  p.shake += kick;
  p.shots++;
  state.bullets.push({ id: state.nextBullet++, player: id, gun, x: laneOf(id, state.players.length), y: 0, z: RULES.eye, vx: (p.x + sway.x + bend.x / 1000) * speed, vy: speed, vz: (p.z + sway.z + bend.z / 1000 + flightOf(gun).zero) * speed });
  state.events.push({ type: 'shot', player: id });
}

/** Przesuwa pocisk o tick. Fałsz, gdy w coś trafił albo odleciał. */
function fly(state: SniperState, b: Bullet): boolean {
  const { bullet, cows, size } = RULES;
  const before = { x: b.x, y: b.y, z: b.z };
  slow(b, GUNS[b.gun]!, state.wind.now);
  const stride = b.vy * DT;
  b.x += b.vx * DT;
  b.y += stride;
  b.z += b.vz * DT;
  /** Gdzie pocisk mijał tę odległość. Null, gdy nie w tym ticku. */
  const at = (y: number) => {
    if (y <= before.y || y > b.y) return null;
    const t = (y - before.y) / stride;
    return { x: before.x + (b.x - before.x) * t, z: before.z + (b.z - before.z) * t };
  };

  const passing = b.player !== state.cows.by && cowsWalk(state) ? at(cows.far) : null;
  if (passing && passing.z < cows.tall) {
    for (let i = 0; i < cows.count; i++) {
      if (Math.abs(passing.x - cowAt(state, i)) > cows.halfLength) continue;
      state.events.push({ type: 'cow', player: b.player, x: passing.x, z: passing.z });
      return false;
    }
  }

  let nearest = -1;
  state.targets.forEach((t, i) => {
    const spot = state.tick >= t.upAt ? at(t.y) : null;
    if (!spot || (nearest >= 0 && state.targets[nearest]!.y <= t.y)) return;
    const [dx, dz] = [(spot.x - t.x) / size[t.kind].w, (spot.z - t.z) / size[t.kind].h];
    if (dx * dx + dz * dz <= 1) nearest = i;
  });
  if (nearest >= 0) {
    strike(state, b.player, nearest);
    return false;
  }
  if (b.z <= groundAt(b.y)) {
    // Dokładne miejsce uderzenia, żeby kurz wzbił się na ziemi, a nie pod nią.
    let [low, high] = [0, 1];
    for (let i = 0; i < 8; i++) {
      const t = (low + high) / 2;
      if (before.z + (b.z - before.z) * t <= groundAt(before.y + stride * t)) high = t;
      else low = t;
    }
    const y = before.y + stride * high;
    state.events.push({ type: 'ground', player: b.player, x: before.x + (b.x - before.x) * high, y, z: groundAt(y) });
    return false;
  }
  return b.y < bullet.range;
}

function strike(state: SniperState, player: number, index: number): void {
  const target = state.targets[index]!;
  const shooter = state.players[player]!;
  const points = pointsOf(target);
  const { kind, x, y, z } = target;
  shooter.points += points;
  shooter.hits++;
  shooter.farthest = Math.max(shooter.farthest, Math.round(y));
  state.events.push({ type: 'hit', player, target: index, kind, points, x, y, z });
  if (kind === 'gold') {
    target.upAt = NEVER;
    return;
  }
  if (kind === 'barrel') {
    state.smoke = { by: player, until: state.players.map((_, id) => (id === player ? 0 : state.tick + RULES.smoke)) };
    state.events.push({ type: 'smoke', by: player });
  }
  if (kind === 'bell' && !cowsWalk(state)) {
    state.cows = { by: player, since: state.tick, way: nextRandom(state) < 0.5 ? 1 : -1 };
    state.events.push({ type: 'cows', by: player });
  }
  if (target.row < 0) state.players.forEach((p, id) => id !== player && p.spited++);
  const { rearm, spite, countdownTicks } = RULES;
  const [from, to] = target.row < 0 ? [spite.from, spite.to] : RULES.rows[target.row]!.back;
  const wait = Math.round(between(state, from, to));
  // Beczka i dzwon są najwyżej raz na każdą broń, a przy ostatniej już nie wracają.
  const last = state.slot >= state.guns.length - 1;
  target.upAt = target.row >= 0 ? state.tick + wait : last ? NEVER : countdownTicks + rearm.every * (state.slot + 1) + rearm.ticks + wait;
  settle(state, index);
}

export const isUp = (state: Pick<SniperState, 'tick'>, target: Pick<Target, 'upAt'>): boolean => state.tick >= target.upAt;
export type { Kind };

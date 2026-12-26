import { nextRandom } from '../../sim/rng.ts';
import { RULES, TICKS_PER_SECOND, type Kind } from '../data/rules.ts';
import { cowAt, cowsWalk, groundAt, laneOf, STRIDE, swayOf, ZERO } from './flight.ts';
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
  RULES.rows.forEach(({ kind, count }, row) => {
    for (let i = 0; i < count[players >= RULES.bigParty ? 1 : 0]!; i++) {
      state.targets.push({ kind, row, x: 0, y: 0, z: 0, vx: 0, upAt: 0 });
      settle(state, state.targets.length - 1);
    }
  });
  const { first } = RULES.spite;
  // Raz pierwsza staje beczka, a raz dzwon.
  const swap = nextRandom(state) < 0.5 ? 1 : 0;
  (['barrel', 'bell'] as const).forEach((kind, i) => {
    state.targets.push({ kind, row: -1, x: 0, y: 0, z: 0, vx: 0, upAt: RULES.countdownTicks + first[i ^ swap]! });
    settle(state, state.targets.length - 1);
  });
  state.targets.push({ kind: 'gold', row: -1, x: 0, y: 0, z: 0, vx: 0, upAt: NEVER });
  state.wind.now = state.wind.from = state.wind.to = freshWind(state);
  state.wind.turnAt = RULES.countdownTicks + between(state, RULES.wind.from, RULES.wind.to);
  return state;
}

const between = (state: SniperState, from: number, to: number): number => from + nextRandom(state) * (to - from);

/** Nowe miejsce dla celu, z dala od reszty rzędu. */
function settle(state: SniperState, index: number): void {
  const target = state.targets[index]!;
  const { spite, fan, apart, size } = RULES;
  target.y = target.row < 0 ? Math.round(between(state, spite.near, spite.far)) : state.rows[target.row]! + between(state, -3, 3);
  const half = target.y * fan;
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
  target.x = best;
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

export const pointsOf = (target: Pick<Target, 'kind' | 'row'>): number => (target.row >= 0 ? RULES.rows[target.row]!.points : target.kind === 'gold' ? RULES.gold.points : RULES.spite.points);

export const reloadOf = (player: Pick<Player, 'gauge'>): number => Math.round(RULES.reloadTicks * (player.gauge ? RULES.gaugeReload : 1));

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
  walkGold(state);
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
  const want = holding ? sway.held : p.winded ? sway.winded : sway.free;
  p.shake += (want - p.shake) * sway.ease;
}

function walkGold(state: SniperState): void {
  const gold = state.targets.at(-1)!;
  const { last, nearer, roam, speed } = RULES.gold;
  if (state.phaseEndsAt - state.tick === last) {
    gold.y = state.rows.at(-1)! - nearer;
    gold.x = between(state, -roam, roam);
    gold.z = groundAt(gold.y) + RULES.size.gold.up;
    gold.vx = nextRandom(state) < 0.5 ? speed : -speed;
    gold.upAt = state.tick;
    state.events.push({ type: 'gold' });
  }
  if (state.tick < gold.upAt) return;
  gold.x += gold.vx * DT;
  if (Math.abs(gold.x) > roam) gold.vx = gold.x > 0 ? -speed : speed;
}

function shoot(state: SniperState, id: number): void {
  const p = state.players[id]!;
  if (state.tick < p.readyAt) return;
  const sway = swayOf(state, id);
  const { speed } = RULES.bullet;
  p.readyAt = state.tick + reloadOf(p);
  p.shots++;
  state.bullets.push({ id: state.nextBullet++, player: id, x: laneOf(id, state.players.length), y: 0, z: RULES.eye, vx: (p.x + sway.x) * speed, vz: (p.z + sway.z + ZERO) * speed });
  state.events.push({ type: 'shot', player: id });
}

/** Przesuwa pocisk o tick. Fałsz, gdy w coś trafił albo odleciał. */
function fly(state: SniperState, b: Bullet): boolean {
  const { bullet, cows, size } = RULES;
  const before = { x: b.x, y: b.y, z: b.z };
  b.vx += bullet.drift * state.wind.now * DT;
  b.vz -= bullet.gravity * DT;
  b.x += b.vx * DT;
  b.y += STRIDE;
  b.z += b.vz * DT;
  /** Gdzie pocisk mijał tę odległość. Null, gdy nie w tym ticku. */
  const at = (y: number) => {
    if (y <= before.y || y > b.y) return null;
    const t = (y - before.y) / STRIDE;
    return { x: before.x + (b.x - before.x) * t, z: before.z + (b.z - before.z) * t };
  };
  const shooter = state.players[b.player]!;

  const passing = b.player !== state.cows.by && cowsWalk(state) ? at(cows.far) : null;
  if (passing && passing.z < cows.tall) {
    for (let i = 0; i < cows.count; i++) {
      if (Math.abs(passing.x - cowAt(state, i)) > cows.halfLength) continue;
      shooter.points += cows.points;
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
      if (before.z + (b.z - before.z) * t <= groundAt(before.y + STRIDE * t)) high = t;
      else low = t;
    }
    const y = before.y + STRIDE * high;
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
    const { first, last } = RULES.smoke;
    const places = placesOf(state);
    state.smoke = { by: player, until: places.map((place, id) => (id === player ? 0 : state.tick + Math.round(first + ((last - first) * (place - 1)) / Math.max(1, places.length - 1)))) };
    state.events.push({ type: 'smoke', by: player });
  }
  if (kind === 'bell' && !cowsWalk(state)) {
    state.cows = { by: player, since: state.tick, way: nextRandom(state) < 0.5 ? 1 : -1 };
    state.events.push({ type: 'cows', by: player });
  }
  if (target.row < 0) state.players.forEach((p, id) => id !== player && p.spited++);
  const [from, to] = target.row < 0 ? [RULES.spite.from, RULES.spite.to] : RULES.rows[target.row]!.back;
  target.upAt = state.tick + Math.round(between(state, from, to));
  settle(state, index);
}

export const isUp = (state: Pick<SniperState, 'tick'>, target: Pick<Target, 'upAt'>): boolean => state.tick >= target.upAt;
export type { Kind };

import { nextRandom } from '../../sim/rng.ts';
import { CROWD, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import type { CorporalState, Input, Player } from './types.ts';
import { far2, isLit, isWet, layout, settle } from './yard.ts';

export const IDLE_INPUT: Input = { x: 0, y: 0, sneak: false, act: false };
const DT = 1 / TICKS_PER_SECOND;

/** Miejsce gracza w koszarach. */
const bunkOf = (player: number, count: number): { x: number; y: number } => ({ x: 1.3, y: (wideFor(count) * (player + 0.5)) / count });
/** Szerokość placu dla tylu osób. */
const wideFor = (count: number): number => RULES.yard.h[count >= CROWD ? 1 : 0];

export function createCorporal(count: number, seed: number): CorporalState {
  const holder = { rng: seed | 0 };
  const h = wideFor(count);
  const { covers, buckets, puddles } = layout(holder, h);
  return {
    version: 1,
    tick: 0,
    phase: 'ready',
    phaseEndsAt: RULES.readyTicks,
    night: 0,
    h,
    covers,
    puddles,
    buckets,
    loose: [],
    guard: { mode: 'away', since: 0, until: 0, calm: RULES.watch.first, feint: false },
    players: Array.from({ length: count }, (_, id): Player => ({
      ...bunkOf(id, count),
      vx: 0,
      vy: 0,
      dx: 1,
      dy: 0,
      crates: 0,
      loading: 0,
      points: 0,
      delivered: 0,
      caught: 0,
      caughtAt: -1,
      freeAt: 0,
      shoveAt: -999,
      readyAt: 0,
      by: -1,
      blameUntil: 0,
      stunUntil: 0,
      tips: 0,
      shoves: 0,
      shoved: 0,
      felt: false,
    })),
    rng: holder.rng,
    events: [],
  };
}

/** Ile punktów jest za skrzynkę tej nocy. */
export const crateWorth = (state: CorporalState): number => RULES.points.crate[state.night]!;
export const speedOf = (p: { vx: number; vy: number }): number => Math.sqrt(p.vx * p.vx + p.vy * p.vy);
/** Wpadł i nie może się ruszyć: stoi z rękami w górze albo robi pompki. */
export const isJailed = (state: CorporalState, p: Player): boolean => state.tick < p.freeAt;
/** Stoi z rękami w górze tam, gdzie wpadł. */
export const isFrozen = (state: CorporalState, p: Player): boolean => p.caughtAt >= 0 && state.tick < p.caughtAt + RULES.caught.stand;
export const topOf = (p: Player): number => (RULES.run.top - p.crates * RULES.load.top) * (p.felt ? RULES.felt.top : 1);
export const brakeOf = (p: Player): number => (RULES.run.brake - p.crates * RULES.load.brake) * (p.felt ? RULES.felt.brake : 1);
/** Czy kapral właśnie patrzy na plac. */
export const isWatching = (state: CorporalState): boolean => state.guard.mode === 'look';

/** Miejsca: punkty, potem rzadsze wpadki. */
export function placesOf(state: CorporalState): number[] {
  const worth = state.players.map((p) => p.points * 100 - p.caught);
  return worth.map((own) => 1 + worth.filter((other) => other > own).length);
}

export function step(state: CorporalState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'ready') {
    if (state.tick >= state.phaseEndsAt) dusk(state);
    return;
  }
  if (state.phase === 'rest') {
    if (state.tick >= state.phaseEndsAt) dusk(state);
    return;
  }
  state.players.forEach((p, id) => {
    const input = inputs[id] ?? IDLE_INPUT;
    release(state, p, id);
    if (isJailed(state, p)) return;
    move(p, state.tick < p.stunUntil ? IDLE_INPUT : input, isWet(state.puddles, p.x, p.y) ? RULES.puddle.brake : 1);
    if (input.act && state.tick >= p.readyAt && state.tick >= p.stunUntil && p.x > RULES.home) shove(state, id);
  });
  bump(state);
  state.players.forEach((p, id) => {
    if (isJailed(state, p)) return;
    settle(state, p, RULES.radius);
    cargo(state, p, id);
  });
  buckets(state);
  watch(state);
  if (state.tick < state.phaseEndsAt) return;
  if (state.night < RULES.nights - 1) return dawn(state);
  state.phase = 'over';
  state.events.push({ type: 'over' });
}

/** Zaczyna się noc. */
function dusk(state: CorporalState): void {
  state.phase = 'play';
  state.phaseEndsAt = state.tick + RULES.playTicks;
  Object.assign(state.guard, { mode: 'away', since: state.tick, until: 0, calm: RULES.watch.first, feint: false });
  state.events.push({ type: 'start' });
}

/** Koniec nocy: wszyscy wracają do koszar, niedoniesione skrzynki przepadają, a plac jest już inny. */
function dawn(state: CorporalState): void {
  state.night++;
  state.phase = 'rest';
  state.phaseEndsAt = state.tick + RULES.restTicks;
  Object.assign(state, layout(state, state.h, state.night));
  state.loose = [];
  Object.assign(state.guard, { mode: 'away', since: state.tick, until: 0, calm: RULES.watch.first, feint: false });
  state.players.forEach((p, id) => Object.assign(p, bunkOf(id, state.players.length), { vx: 0, vy: 0, dx: 1, dy: 0, crates: 0, loading: 0, caughtAt: -1, freeAt: 0, readyAt: 0, stunUntil: 0, blameUntil: 0 }));
  state.events.push({ type: 'rest' });
}

/** Złapany po chwili trafia do koszar, a potem jeszcze odrabia pompki. */
function release(state: CorporalState, p: Player, id: number): void {
  if (p.caughtAt < 0 || state.tick !== p.caughtAt + RULES.caught.stand) return;
  Object.assign(p, bunkOf(id, state.players.length), { vx: 0, vy: 0, dx: 1, dy: 0 });
}

/** `grip` to przyczepność: w kałuży mniej niż 1. */
function move(p: Player, { x, y, sneak }: Input, grip: number): void {
  const { run } = RULES;
  const size = Math.sqrt(x * x + y * y);
  const brake = brakeOf(p) * grip * DT;
  if (size < 0.1) {
    const speed = speedOf(p);
    const left = speed > brake ? (speed - brake) / speed : 0;
    p.vx *= left;
    p.vy *= left;
  } else {
    const [ux, uy] = [x / size, y / size];
    const top = (sneak ? Math.min(run.sneak, topOf(p)) : topOf(p)) * Math.min(1, size);
    let along = p.vx * ux + p.vy * uy;
    let [sx, sy] = [p.vx - along * ux, p.vy - along * uy];
    const side = Math.sqrt(sx * sx + sy * sy);
    const left = side > brake ? (side - brake) / side : 0;
    [sx, sy] = [sx * left, sy * left];
    if (along > top) along = Math.max(top, along - brake);
    else along = Math.min(top, along + (along < 0 ? brake : 0) + (along < run.quick ? run.start : run.gain) * DT);
    p.vx = ux * along + sx;
    p.vy = uy * along + sy;
    p.dx = ux;
    p.dy = uy;
  }
  p.x += p.vx * DT;
  p.y += p.vy * DT;
}

/** Popycha najbliższego w zasięgu, a gdy nikogo nie ma, kopie wiadro. */
function shove(state: CorporalState, id: number): void {
  const me = state.players[id]!;
  const { reach, push, stun, again, miss, blame } = RULES.shove;
  me.shoveAt = state.tick;
  const whom = preyOf(state, id);
  if (whom >= 0) {
    const other = state.players[whom]!;
    const [gx, gy] = [other.x - me.x, other.y - me.y];
    const far = Math.sqrt(gx * gx + gy * gy) || 1;
    other.vx += (gx / far) * push;
    other.vy += (gy / far) * push;
    other.stunUntil = state.tick + stun;
    other.by = id;
    other.blameUntil = state.tick + blame;
    other.shoved++;
    me.shoves++;
    me.readyAt = state.tick + again;
    [me.dx, me.dy] = [gx / far, gy / far];
    state.events.push({ type: 'shove', player: id, whom });
    return;
  }
  const near = state.buckets.findIndex((b) => far2(b, me) < reach * reach);
  if (near < 0) {
    me.readyAt = state.tick + miss;
    state.events.push({ type: 'swing', player: id });
    return;
  }
  const bucket = state.buckets[near]!;
  const [gx, gy] = [bucket.x - me.x, bucket.y - me.y];
  const far = Math.sqrt(gx * gx + gy * gy) || 1;
  bucket.vx = (gx / far) * RULES.bucket.kick;
  bucket.vy = (gy / far) * RULES.bucket.kick;
  me.readyAt = state.tick + again;
  clang(state, id, near);
}

/** Kogo popchnie gracz, gdy teraz kliknie, albo -1. */
export function preyOf(state: CorporalState, id: number): number {
  const me = state.players[id]!;
  let best = -1;
  let near = RULES.shove.reach * RULES.shove.reach;
  state.players.forEach((p, other) => {
    if (other === id || p.x <= RULES.home || isJailed(state, p)) return;
    const far = far2(p, me);
    if (far < near) [near, best] = [far, other];
  });
  return best;
}

/** Hałas: kapral odwróci się prawie od razu i na pewno nie będzie udawał. */
function clang(state: CorporalState, player: number, bucket: number): void {
  const { guard } = state;
  if (guard.mode === 'away') {
    guard.calm = Math.min(guard.calm, Math.max(5, guard.since + RULES.watch.rest - state.tick));
    guard.feint = false;
    guard.until = -1;
  }
  state.events.push({ type: 'clang', player, bucket });
}

/** Generałowie się nie przenikają, a rozpędzony wytrąca z miejsca tego, w kogo wpadnie. */
function bump(state: CorporalState): void {
  const { players } = state;
  const least = RULES.radius * 2;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const [a, b] = [players[i]!, players[j]!];
      if (isJailed(state, a) || isJailed(state, b)) continue;
      const [gx, gy] = [b.x - a.x, b.y - a.y];
      const far = Math.sqrt(gx * gx + gy * gy);
      if (far >= least) continue;
      const [nx, ny] = far > 1e-6 ? [gx / far, gy / far] : [0, 1];
      const deep = (least - far) / 2;
      a.x -= nx * deep;
      a.y -= ny * deep;
      b.x += nx * deep;
      b.y += ny * deep;
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (closing <= 0) continue;
      const give = closing * 0.75;
      // Za wpadkę potrąconego odpowiada ten, kto biegł.
      if (closing > 2) {
        const [fast, slow, who] = speedOf(a) > speedOf(b) ? [a, b, i] : [b, a, j];
        if (state.tick >= fast.blameUntil) {
          slow.by = who;
          slow.blameUntil = state.tick + RULES.shove.blame;
        }
      }
      a.vx -= nx * give;
      a.vy -= ny * give;
      b.vx += nx * give;
      b.vy += ny * give;
    }
  }
}

/** Skrzynki: oddane w koszarach, wzięte ze sklepu albo podniesione z ziemi. */
function cargo(state: CorporalState, p: Player, id: number): void {
  if (p.x < RULES.home && p.crates) {
    p.delivered += p.crates;
    p.points += p.crates * crateWorth(state);
    state.events.push({ type: 'deliver', player: id, count: p.crates });
    p.crates = 0;
  }
  if (p.x > RULES.shop && p.crates < RULES.load.most) {
    // Gdy kapral patrzy, ręka sama nieruchomieje.
    if (!isWatching(state)) p.loading++;
    if (p.loading >= RULES.load.takeTicks) {
      p.loading = 0;
      p.crates++;
      state.events.push({ type: 'take', player: id });
    }
  } else p.loading = 0;
  if (p.crates >= RULES.load.most) return;
  const found = state.loose.findIndex((c) => far2(c, p) < 0.8);
  if (found < 0) return;
  state.loose.splice(found, 1);
  p.crates++;
  state.events.push({ type: 'pick', player: id });
}

function buckets(state: CorporalState): void {
  const { radius, quiet, slow } = RULES.bucket;
  state.buckets.forEach((b, index) => {
    const speed = speedOf(b);
    if (speed > 0) {
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      const left = Math.max(0, speed - slow * DT) / speed;
      b.vx *= left;
      b.vy *= left;
      if (b.x < RULES.home + 0.6) {
        b.x = RULES.home + 0.6;
        b.vx = Math.abs(b.vx);
      }
    }
    state.players.forEach((p, id) => {
      if (isJailed(state, p)) return;
      const [gx, gy] = [b.x - p.x, b.y - p.y];
      const far = Math.sqrt(gx * gx + gy * gy);
      if (far >= radius + RULES.radius) return;
      const [nx, ny] = far > 1e-6 ? [gx / far, gy / far] : [1, 0];
      b.x = p.x + nx * (radius + RULES.radius);
      b.y = p.y + ny * (radius + RULES.radius);
      const hit = (p.vx - b.vx) * nx + (p.vy - b.vy) * ny;
      if (hit <= quiet) return;
      b.vx = nx * hit * 1.3;
      b.vy = ny * hit * 1.3;
      clang(state, id, index);
    });
    settle(state, b, radius);
  });
}

function watch(state: CorporalState): void {
  const { guard } = state;
  const { watch: w } = RULES;
  const between = ([from, to]: readonly [number, number]) => from + nextRandom(state) * (to - from);
  const turn = (mode: 'away' | 'turn' | 'look' | 'back', ticks: number) => Object.assign(guard, { mode, since: state.tick, until: state.tick + Math.round(ticks) });
  if (guard.mode === 'away') {
    let noise = 0;
    for (const p of state.players) if (!isJailed(state, p) && p.x > RULES.home) noise += (p.crates * speedOf(p) * RULES.noise) / RULES.run.quick;
    guard.calm -= 1 + Math.min(1.5, noise);
    if (guard.calm > 0) return;
    // Po hałasie `until` jest ujemne: wtedy odwraca się naprawdę.
    guard.feint = guard.until !== -1 && nextRandom(state) < w.feints;
    turn('turn', guard.feint ? w.feint : w.warn);
    state.events.push({ type: 'turn' });
    return;
  }
  if (guard.mode === 'look' && state.tick >= guard.since + RULES.seen.grace) {
    state.players.forEach((p, id) => {
      if (!isJailed(state, p) && speedOf(p) > RULES.seen.speed && isLit(state, p.x, p.y)) caught(state, id);
    });
  }
  if (state.tick < guard.until) return;
  if (guard.mode === 'turn' && !guard.feint) {
    turn('look', between(w.look));
    state.events.push({ type: 'look' });
  } else if (guard.mode === 'look') {
    turn('back', w.back);
    state.events.push({ type: 'back' });
  } else {
    if (guard.mode === 'turn') state.events.push({ type: 'feint' });
    // Z każdą chwilą kapral robi się nerwowy, a drugiej nocy od razu jest w połowie drogi.
    const late = (state.night + 1 - Math.max(0, state.phaseEndsAt - state.tick) / RULES.playTicks) / RULES.nights;
    turn('away', 0);
    guard.calm = between(w.calm) * (1 + (w.hurry - 1) * late);
  }
}

function caught(state: CorporalState, id: number): void {
  const p = state.players[id]!;
  const by = state.tick < p.blameUntil && p.by !== id ? p.by : -1;
  p.caught++;
  p.caughtAt = state.tick;
  p.freeAt = state.tick + RULES.caught.stand + RULES.caught.pushups;
  p.vx = p.vy = 0;
  p.blameUntil = 0;
  for (let i = 0; i < p.crates; i++) {
    const spot = { x: p.x + (nextRandom(state) - 0.5) * 1.6, y: p.y + (nextRandom(state) - 0.5) * 1.6, vx: 0, vy: 0 };
    settle(state, spot, 0.35);
    state.loose.push({ x: Math.max(RULES.home + 0.6, spot.x), y: spot.y });
  }
  state.events.push({ type: 'caught', player: id, by, crates: p.crates });
  p.crates = 0;
  p.loading = 0;
  if (by < 0) return;
  state.players[by]!.tips++;
  state.players[by]!.points += RULES.points.tip;
}

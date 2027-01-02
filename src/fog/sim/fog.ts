import { nextRandom, randomDirection } from '../../sim/rng.ts';
import { LOOT, RULES, sizeOf } from '../data/rules.ts';
import { createField, freeSpot } from './field.ts';
import type { Flight, FogState, Input, Player } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, act: false, trick: false, soft: false };

type Spot = { x: number; y: number };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const far = (a: Spot, b: Spot): number => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
export const aliveOf = (state: FogState): number[] => state.players.flatMap((p, id) => (p.out ? [] : [id]));
export const isClear = (state: FogState): boolean => state.phase !== 'ready' && state.tick >= state.clearAt;
/** Jak długo leci pocisk na taką odległość. */
export const flightOf = (meters: number): number => Math.round(RULES.shell.fly + meters * RULES.shell.meter);

/** Czy `eye` widzi to miejsce: przez dziurę we mgle, z bliska albo gdy mgły już nie ma. */
export function sees(state: FogState, eye: number, spot: Spot): boolean {
  const me = state.players[eye];
  if (isClear(state) || state.phase === 'rest' || state.phase === 'over') return true;
  if (me && far(me, spot) < (me.out ? RULES.balloon.sight : RULES.gun.sight)) return true;
  return state.holes.some((hole) => hole.until > state.tick && far(hole, spot) < hole.r);
}

const newPlayer = (): Player => ({
  x: 0, y: 0, vx: 0, vy: 0, ax: 1, ay: 0, hp: RULES.gun.hp, hurtAt: -999, hurtBy: -1, loadAt: 0, stun: 0, crackers: RULES.cracker.start, crackAt: 0, loot: '', oilUntil: 0, sneezeAt: 0, rolled: 0,
  felt: false, sick: 0, out: false, outAt: 0, by: -1, points: 0, gain: 0, kills: 0, grazes: 0, shots: 0, fooled: 0, flares: 0, sacks: 0, crates: 0, sneezes: 0, downs: 0,
});

export function createFog(players: number, seed: number): FogState {
  const state: FogState = {
    tick: 0, phase: 'ready', phaseAt: 0, phaseEndsAt: RULES.ready, rng: seed | 0, round: 0, rounds: RULES.rounds, ...sizeOf(players), clearAt: 0,
    players: Array.from({ length: players }, newPlayer), blocks: [], flights: [], holes: [], cows: [], fakes: [], crate: null, crateAt: 0, events: [],
  };
  startRound(state, 0);
  return state;
}

function startRound(state: FogState, round: number): void {
  const { tick, w, h } = state;
  Object.assign(state, { round, phase: 'ready', phaseAt: tick, phaseEndsAt: tick + RULES.ready, clearAt: tick + RULES.ready + RULES.fight - RULES.clear, flights: [], holes: [], fakes: [], crate: null, crateAt: tick + RULES.ready + RULES.crate.first });
  state.blocks = createField(state, w, h);
  const spots: Spot[] = [];
  for (const p of state.players) {
    const spot = freeSpot(state, w, h, state.blocks, spots);
    spots.push(spot);
    const way = randomDirection(state);
    Object.assign(p, newPlayer(), {
      ...spot, ax: way.x, ay: way.y, felt: p.felt, sick: p.sick, hp: RULES.gun.hp - (p.sick ? 1 : 0), points: p.points, kills: p.kills, grazes: p.grazes, shots: p.shots, fooled: p.fooled, flares: p.flares, sacks: p.sacks, crates: p.crates, sneezes: p.sneezes, downs: p.downs,
      loadAt: tick + RULES.ready, sneezeAt: tick + RULES.ready + RULES.sneeze.after,
    });
  }
  state.cows = Array.from({ length: RULES.cow.many(state.players.length) }, () => {
    const spot = freeSpot(state, w, h, state.blocks, spots, 6);
    return { ...spot, toX: spot.x, toY: spot.y, wait: tick + RULES.ready + Math.floor(nextRandom(state) * 200), rolled: 0, fear: 0 };
  });
  state.events.push({ type: 'ready', round });
}

export function step(state: FogState, inputs: readonly Input[]): void {
  const first = state.tick === 0 ? state.events : [];
  state.events = first;
  state.tick++;
  const { tick, events } = state;
  if (state.phase === 'over') return;
  if (state.phase === 'ready' && tick >= state.phaseEndsAt) {
    Object.assign(state, { phase: 'fight', phaseAt: tick, phaseEndsAt: tick + RULES.fight });
    events.push({ type: 'go' });
  }
  if (state.phase === 'ready') return state.players.forEach((p, id) => aim(p, inputs[id] ?? IDLE_INPUT));
  if (state.phase === 'rest') {
    if (tick < state.phaseEndsAt) return;
    if (state.round + 1 < state.rounds) return startRound(state, state.round + 1);
    state.phase = 'over';
    events.push({ type: 'over' });
    return;
  }

  if (tick === state.clearAt) events.push({ type: 'clear' });
  state.players.forEach((p, id) => (p.out ? float(state, p, id, inputs[id] ?? IDLE_INPUT) : drive(state, p, id, inputs[id] ?? IDLE_INPUT)));
  bump(state);
  graze(state);
  crates(state);
  const landed = state.flights.filter((f) => f.land <= tick);
  state.flights = state.flights.filter((f) => f.land > tick);
  for (const f of landed) land(state, f);
  state.holes = state.holes.filter((hole) => hole.until > tick);
  state.fakes = state.fakes.filter((spot) => spot.until > tick);
  const alive = aliveOf(state).length;
  // Ostatnich dwóch rozstrzyga to bez mgły, na oczach wszystkich.
  if (alive === 2 && state.players.length > 2 && state.clearAt > tick + RULES.duel) Object.assign(state, { clearAt: tick + RULES.duel, phaseEndsAt: tick + RULES.duel + RULES.clear });
  if (alive <= 1 && state.phaseEndsAt > tick + RULES.calm) state.phaseEndsAt = tick + RULES.calm;
  if (tick >= state.phaseEndsAt) finish(state);
}

function aim(p: Player, input: Input): void {
  const [dx, dy] = [input.lookX - p.x, input.lookY - p.y];
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > 0.2) [p.ax, p.ay] = [dx / d, dy / d];
}

/** Kierunek z klawiszy, nie dłuższy niż 1. */
function wayOf(input: Input): Spot {
  const d = Math.sqrt(input.moveX * input.moveX + input.moveY * input.moveY);
  return d > 1 ? { x: input.moveX / d, y: input.moveY / d } : { x: input.moveX, y: input.moveY };
}

function drive(state: FogState, p: Player, id: number, input: Input): void {
  const { tick, events } = state;
  const { gun, cracker, squeak, sneeze } = RULES;
  const free = tick >= p.stun;
  if (free) aim(p, input);
  const way = free ? wayOf(input) : { x: 0, y: 0 };
  const speed = ((input.soft ? (p.felt ? gun.felt : gun.soft) : gun.fast) * (p.hp < gun.hp ? gun.broken : 1)) / 60;
  p.vx += (way.x * speed - p.vx) * gun.grip;
  p.vy += (way.y * speed - p.vy) * gun.grip;
  p.x += p.vx;
  p.y += p.vy;
  settle(state, p);
  // Skrzypi tylko pchane szybko. Po zgubieniu koła skrzypi zawsze, a ze smarem nigdy.
  const loud = (!input.soft || p.hp < gun.hp) && tick >= p.oilUntil;
  p.rolled += Math.sqrt(p.vx * p.vx + p.vy * p.vy) * (loud ? 1 : 0);
  if (p.rolled >= squeak.every) {
    p.rolled = 0;
    events.push({ type: 'squeak', by: id, ...blurred(state, p) });
  }

  if (input.act && free && tick >= p.loadAt) shoot(state, p, id, input);
  else if (input.trick && free && p.crackers > 0 && tick >= p.crackAt) {
    const to = within(state, p, { x: input.lookX, y: input.lookY }, 1, cracker.reach);
    p.crackers--;
    p.crackAt = tick + cracker.again;
    state.flights.push({ what: 'cracker', by: id, x: p.x, y: p.y, toX: to.x, toY: to.y, at: tick, land: tick + cracker.fly, big: false });
    events.push({ type: 'throw', by: id, what: 'cracker' });
  }
  if (tick < p.sneezeAt) return;
  p.sneezeAt = tick + sneeze.again;
  p.sneezes++;
  events.push({ type: 'sneeze', by: id, x: p.x, y: p.y });
}

function shoot(state: FogState, p: Player, id: number, input: Input): void {
  const { tick } = state;
  const { shell, sneeze, crate } = RULES;
  const to = within(state, p, { x: input.lookX, y: input.lookY }, shell.least, 999);
  const big = p.loot === 'big';
  const land = tick + flightOf(far(p, to));
  const fire = (x: number, y: number, late: number) =>
    state.flights.push({ what: 'shell', by: id, x: p.x, y: p.y, toX: clamp(x, 0.5, state.w - 0.5), toY: clamp(y, 0.5, state.h - 0.5), at: tick, land: land + late, big });
  fire(to.x, to.y, 0);
  // Salwa idzie w poprzek strzału, więc łapie tego, kto uciekł w bok.
  if (p.loot === 'salvo') for (const side of [-1, 1]) fire(to.x - p.ay * side * crate.gap * 1.6, to.y + p.ax * side * crate.gap * 1.6, 8);
  if (p.loot === 'big' || p.loot === 'salvo') p.loot = '';
  const fake = state.fakes.find((spot) => spot.by !== id && far(spot, to) < RULES.cracker.near);
  if (fake) {
    state.players[fake.by]!.fooled++;
    state.events.push({ type: 'fooled', by: fake.by, on: id });
  }
  p.loadAt = tick + shell.load;
  p.sneezeAt = tick + sneeze.after;
  p.shots++;
  p.vx -= p.ax * shell.kick;
  p.vy -= p.ay * shell.kick;
  state.events.push({ type: 'shot', by: id, big }, { type: 'flash', by: id, x: p.x, y: p.y, real: true });
}

/** Miejsce celowania przycięte do pola i do odległości od działa. */
function within(state: FogState, p: Player, aim: Spot, least: number, most: number): Spot {
  let [dx, dy] = [aim.x - p.x, aim.y - p.y];
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.05) [dx, dy] = [p.ax * least, p.ay * least];
  else {
    const want = clamp(d, least, most) / d;
    [dx, dy] = [dx * want, dy * want];
  }
  return { x: clamp(p.x + dx, 0.5, state.w - 0.5), y: clamp(p.y + dy, 0.5, state.h - 0.5) };
}

/** Ucho trochę się myli. */
function blurred(state: FogState, spot: Spot): Spot {
  const { blur } = RULES.squeak;
  return { x: spot.x + (nextRandom(state) * 2 - 1) * blur, y: spot.y + (nextRandom(state) * 2 - 1) * blur };
}

/** Działo zostaje na polu i nie wjeżdża w drzewa ani w staw. */
function settle(state: FogState, p: Player): void {
  const { r } = RULES.gun;
  for (const block of state.blocks) {
    const d = far(p, block);
    const gap = block.r + r - 0.35 - d;
    if (gap <= 0 || d < 0.001) continue;
    p.x += ((p.x - block.x) / d) * gap;
    p.y += ((p.y - block.y) / d) * gap;
  }
  p.x = clamp(p.x, r, state.w - r);
  p.y = clamp(p.y, r, state.h - r);
}

/** Dwa działa w jednym miejscu odpychają się z hukiem, który słychać. */
function bump(state: FogState): void {
  const ids = aliveOf(state);
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const [a, b] = [state.players[ids[i]!]!, state.players[ids[j]!]!];
      const d = far(a, b);
      const gap = RULES.gun.r * 2 - d;
      if (gap <= 0) continue;
      const [nx, ny] = d > 0.001 ? [(a.x - b.x) / d, (a.y - b.y) / d] : [1, 0];
      a.x += nx * gap * 0.5;
      a.y += ny * gap * 0.5;
      b.x -= nx * gap * 0.5;
      b.y -= ny * gap * 0.5;
      settle(state, a);
      settle(state, b);
    }
  }
}

/** Krowy chodzą po mgle i dzwonią tak samo, jak skrzypi działo. */
function graze(state: FogState): void {
  const { tick, w, h } = state;
  for (const cow of state.cows) {
    if (tick < cow.wait) continue;
    const d = far(cow, { x: cow.toX, y: cow.toY });
    if (d < 0.3) {
      const to = freeSpot(state, w, h, state.blocks, [], 2);
      Object.assign(cow, { toX: clamp(to.x, cow.x - 9, cow.x + 9), toY: clamp(to.y, cow.y - 9, cow.y + 9), wait: tick + 40 + Math.floor(nextRandom(state) * 240) });
      continue;
    }
    const speed = (RULES.cow.speed * (tick < cow.fear ? 3.4 : 1)) / 60;
    cow.x += ((cow.toX - cow.x) / d) * speed;
    cow.y += ((cow.toY - cow.y) / d) * speed;
    for (const block of state.blocks) {
      const gap = block.r + RULES.cow.r - far(cow, block);
      if (gap <= 0) continue;
      const away = Math.max(0.01, far(cow, block));
      cow.x += ((cow.x - block.x) / away) * gap;
      cow.y += ((cow.y - block.y) / away) * gap;
      // Krowa nie pcha się w stodołę, tylko wybiera inne miejsce.
      Object.assign(cow, { toX: cow.x, toY: cow.y });
    }
    cow.rolled += speed;
    if (cow.rolled < RULES.squeak.every) continue;
    cow.rolled = 0;
    state.events.push({ type: 'squeak', by: -1, ...blurred(state, cow) });
  }
}

function crates(state: FogState): void {
  const { tick, events } = state;
  const { crate: C } = RULES;
  if (!state.crate && tick >= state.crateAt && !isClear(state)) {
    const guns = state.players.filter((p) => !p.out);
    // Spada tam, dokąd mniej więcej każdy ma podobnie daleko.
    const spot = freeSpot(state, state.w, state.h, state.blocks, guns, 6, 4);
    state.crate = { ...spot, kind: LOOT[Math.floor(nextRandom(state) * LOOT.length)]!, landAt: tick + C.fall };
    events.push({ type: 'drop', ...spot, kind: state.crate.kind });
  }
  const { crate } = state;
  if (!crate || tick < crate.landAt) return;
  if (tick > crate.landAt + C.stay) return void Object.assign(state, { crate: null, crateAt: tick + C.every });
  const by = state.players.findIndex((p) => !p.out && far(p, crate) < C.reach);
  if (by < 0) return;
  const p = state.players[by]!;
  if (crate.kind === 'oil') p.oilUntil = tick + C.oil;
  else p.loot = crate.kind;
  p.loadAt = Math.min(p.loadAt, tick + 30);
  p.crates++;
  events.push({ type: 'take', by, x: crate.x, y: crate.y, kind: crate.kind });
  Object.assign(state, { crate: null, crateAt: tick + C.every });
}

/** Balon: lata nad mgłą, a lewy przycisk zrzuca racę, prawy worek. */
function float(state: FogState, p: Player, id: number, input: Input): void {
  const { tick } = state;
  const { balloon } = RULES;
  const way = wayOf(input);
  p.vx += ((way.x * balloon.speed) / 60 - p.vx) * 0.08;
  p.vy += ((way.y * balloon.speed) / 60 - p.vy) * 0.08;
  p.x = clamp(p.x + p.vx, 0, state.w);
  p.y = clamp(p.y + p.vy, 0, state.h);
  // Bez mgły nie ma czego oświetlać, więc zostaje worek.
  const lit = input.act && !isClear(state);
  if (tick < p.loadAt || (!lit && !input.trick) || state.phaseEndsAt - tick < 30) return;
  const what = lit ? 'flare' : 'sack';
  p.loadAt = tick + balloon.again;
  state.flights.push({ what, by: id, x: p.x, y: p.y, toX: p.x, toY: p.y, at: tick, land: tick + balloon.fall, big: false });
  state.events.push({ type: 'throw', by: id, what });
}

function land(state: FogState, f: Flight): void {
  const { tick, events, holes } = state;
  const spot = { x: f.toX, y: f.toY };
  const fake = () => {
    state.fakes.push({ ...spot, by: f.by, until: tick + RULES.cracker.trick });
    events.push({ type: 'flash', by: f.by, ...spot, real: false });
  };
  if (f.what === 'cracker') return fake();
  if (f.what === 'flare') {
    holes.push({ ...spot, r: RULES.balloon.flare, until: tick + RULES.balloon.light, by: f.by, paid: false });
    return void events.push({ type: 'flare', by: f.by, ...spot });
  }
  if (f.what === 'sack') {
    const on = state.players.findIndex((p) => !p.out && far(p, spot) < RULES.balloon.sack);
    const p = state.players[on];
    if (p) {
      p.stun = tick + RULES.balloon.stun;
      p.loadAt = Math.max(p.loadAt, tick) + RULES.balloon.stun;
      state.players[f.by]!.sacks++;
    }
    events.push({ type: 'sack', by: f.by, on, ...spot });
    // Worek, który w nikogo nie trafił, wygląda we mgle jak wystrzał.
    if (!p) fake();
    return;
  }
  blast(state, f);
}

function blast(state: FogState, f: Flight): void {
  const { tick, events, holes } = state;
  const { blast: B, points } = RULES;
  const grow = f.big ? B.big : 1;
  const spot = { x: f.toX, y: f.toY };
  const from = state.players[f.by]!;
  events.push({ type: 'blast', by: f.by, ...spot, big: f.big });
  for (const cow of state.cows) {
    const d = far(cow, spot);
    if (d < B.kill * grow) {
      events.push({ type: 'cow', by: f.by, x: cow.x, y: cow.y });
      const next = freeSpot(state, state.w, state.h, state.blocks, [spot], 4);
      Object.assign(cow, { ...next, toX: next.x, toY: next.y, wait: tick + 400 });
    } else if (d < 9) {
      // Spłoszona ucieka, więc przez chwilę dzwoni jak uciekające działo.
      const to = { x: cow.x + ((cow.x - spot.x) / Math.max(0.1, d)) * 7, y: cow.y + ((cow.y - spot.y) / Math.max(0.1, d)) * 7 };
      Object.assign(cow, { toX: clamp(to.x, 1, state.w - 1), toY: clamp(to.y, 1, state.h - 1), wait: 0, fear: tick + 150 });
    }
  }
  let best = { on: -1, gap: 99 };
  state.players.forEach((p, on) => {
    if (p.out) return;
    const d = far(p, spot);
    if (on !== f.by && d < best.gap) best = { on, gap: d };
    if (d >= B.graze * grow) return;
    const away = Math.max(0.2, d);
    p.vx += ((p.x - spot.x) / away) * B.push;
    p.vy += ((p.y - spot.y) / away) * B.push;
    p.hp -= d < B.kill * grow ? B.direct : 1;
    Object.assign(p, { hurtAt: tick, hurtBy: f.by });
    const paid = on !== f.by;
    if (paid) helped(state, p, on, f.by);
    if (p.hp <= 0) {
      Object.assign(p, { out: true, outAt: tick, by: f.by, vx: 0, vy: 0, loot: '', loadAt: tick + RULES.balloon.rise, stun: 0, downs: p.downs + 1 });
      if (paid) from.kills++;
      events.push({ type: 'kill', by: f.by, on });
    } else {
      if (paid) from.grazes++;
      events.push({ type: 'graze', by: f.by, on });
    }
    if (!paid) return;
    from.gain += p.out ? points.kill : points.graze;
    from.points += p.out ? points.kill : points.graze;
    from.crackers = Math.min(RULES.cracker.most, from.crackers + 1);
  });
  if (best.on >= 0) events.push({ type: 'near', by: f.by, on: best.on, gap: best.gap });
  holes.push({ ...spot, r: B.hole * grow, until: tick + B.light, by: -1, paid: false });
}

/** Punkt dla balonu, jeśli trafiony stał w świetle jego racy. */
function helped(state: FogState, p: Player, on: number, by: number): void {
  const hole = state.holes.find((h) => h.by >= 0 && h.by !== by && h.by !== on && !h.paid && h.until > state.tick && far(h, p) < h.r + 1);
  if (!hole) return;
  hole.paid = true;
  const friend = state.players[hole.by]!;
  friend.points += RULES.points.flare;
  friend.gain += RULES.points.flare;
  friend.flares++;
  state.events.push({ type: 'paid', by: hole.by, on });
}

function finish(state: FogState): void {
  const { tick, events } = state;
  for (const p of state.players) {
    if (p.out) continue;
    p.points += RULES.points.alive;
    p.gain += RULES.points.alive;
  }
  Object.assign(state, { phase: 'rest', phaseAt: tick, phaseEndsAt: tick + RULES.rest, flights: [] });
  events.push({ type: 'score' });
}

/** Miejsca: punkty, potem rozwalone działa, potem trafienia tuż obok. */
export function placesOf(state: FogState): number[] {
  const score = (p: Player) => p.points * 10000 + p.kills * 100 + p.grazes;
  return state.players.map((p) => 1 + state.players.filter((q) => score(q) > score(p)).length);
}

import { nextRandom } from '../../sim/rng.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { VEHICLES, type Vehicle } from '../data/vehicles.ts';
import { steerTo } from './drive.ts';
import { groundAt, nearest, pointAt } from './track.ts';
import type { Cause, Input, Point, Racer, RallyState, Shell, Track } from './types.ts';

const DT = 1 / TICKS_PER_SECOND;
export const IDLE_INPUT: Input = { steer: 0, gas: 0, use: false, pick: -1 };
/** Kto minął metę, zjeżdża z drogi powoli i nikomu już nie przeszkadza. */
const PARADE_SPEED = 11;

export const vehicleOf = (r: Racer): Vehicle => VEHICLES[r.vehicle]!;
export const speedOf = (r: Racer): number => Math.sqrt(r.vx * r.vx + r.vy * r.vy);
export const isSpun = (state: RallyState, r: Racer): boolean => state.tick < r.spunUntil;
export const lapOf = (track: Track, r: Racer): number => Math.min(RULES.laps, Math.max(1, Math.floor(r.travel / track.length) + 1));

export function createRally(track: Track, players: number, seed: number): RallyState {
  const holder = { rng: seed | 0 };
  // Pola startowe losuje się, bo z przodu jest łatwiej.
  const slots = Array.from({ length: players }, (_, i) => i);
  for (let i = players - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(holder) * (i + 1));
    [slots[i], slots[j]] = [slots[j]!, slots[i]!];
  }
  const racers = slots.map((slot, id): Racer => {
    const travel = -4 - slot * (RULES.gridRow / 2);
    const side = slot % 2 ? RULES.gridSide : -RULES.gridSide;
    const { x, y } = pointAt(track, travel, side);
    const at = Math.round((travel + track.length) / track.step) % track.marks.length;
    const { tx, ty } = track.marks[at]!;
    return {
      id, vehicle: id % VEHICLES.length, ready: false, x, y, hx: tx, hy: ty, vx: 0, vy: 0, steer: 0, z: 0, vz: 0, at, side, travel,
      charge: 0, spunUntil: 0, mercyUntil: 0, boostUntil: 0, ramUntil: 0, left: 0, nextAt: 0, holes: 0, patchAt: 0, hooked: -1, hookUntil: 0, finishedAt: -1, hits: 0,
    };
  });
  return { version: 1, tick: 0, phase: 'garage', phaseEndsAt: RULES.garageTicks, startedAt: 0, racers, shells: [], puddles: [], nextId: 1, events: [] };
}

/** Kto dojechał wcześniej, a potem kto jest dalej. */
export function placesOf(state: RallyState): number[] {
  const ahead = (a: Racer, b: Racer) => {
    if (a.finishedAt >= 0 && b.finishedAt >= 0 && a.finishedAt !== b.finishedAt) return a.finishedAt < b.finishedAt;
    if (a.finishedAt >= 0 !== b.finishedAt >= 0) return a.finishedAt >= 0;
    return a.travel > b.travel;
  };
  return state.racers.map((me) => 1 + state.racers.filter((other) => ahead(other, me)).length);
}

export function step(state: RallyState, inputs: readonly Input[], track: Track): void {
  state.tick++;
  state.events = [];
  if (state.phase === 'over') return;
  if (state.phase === 'garage') return garage(state, inputs);
  if (state.phase === 'countdown') {
    if (state.tick < state.phaseEndsAt) {
      if ((state.phaseEndsAt - state.tick) % TICKS_PER_SECOND === 0) state.events.push({ type: 'count' });
      return;
    }
    state.phase = 'race';
    state.startedAt = state.tick;
    state.phaseEndsAt = state.tick + RULES.raceTicks;
    state.events.push({ type: 'go' });
  }

  const places = placesOf(state);
  for (const r of state.racers) {
    const input = inputs[r.id] ?? IDLE_INPUT;
    reload(r, places[r.id]!, state.racers.length);
    if (r.finishedAt < 0) gadget(state, r, input);
    drive(state, r, input, track);
  }
  for (const r of state.racers) pull(state, r);
  contacts(state);
  fly(state, track);
  puddles(state);
  for (const r of state.racers) keepOnTrack(state, r, track);

  const done = state.racers.filter((r) => r.finishedAt >= 0).length;
  if (done < state.racers.length && state.tick < state.phaseEndsAt) return;
  state.phase = 'over';
  state.events.push({ type: 'over' });
}

function garage(state: RallyState, inputs: readonly Input[]): void {
  for (const r of state.racers) {
    const input = inputs[r.id] ?? IDLE_INPUT;
    // Pojazd zmienia się także po „biorę”: na serwer sam klawisz może dojść wcześniej niż numer pojazdu. Zmiany zdania pilnuje garaż na ekranie.
    if (Number.isInteger(input.pick) && input.pick >= 0 && input.pick < VEHICLES.length) r.vehicle = input.pick;
    if (r.ready || !input.use) continue;
    r.ready = true;
    state.events.push({ type: 'ready', player: r.id });
  }
  // Chwila na zobaczenie, co wziął ostatni.
  if (state.racers.every((r) => r.ready)) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + TICKS_PER_SECOND / 2);
  if (state.tick < state.phaseEndsAt) return;
  state.phase = 'countdown';
  state.phaseEndsAt = state.tick + RULES.countdownTicks;
}

function reload(r: Racer, place: number, players: number): void {
  if (r.left > 0 || r.hooked >= 0) return;
  r.charge = Math.min(1, r.charge + (DT / vehicleOf(r).reload) * (vehicleOf(r).gadget === 'horn' ? 1 : RULES.reloadPlayers / players) * (1 + (RULES.catchUp * (place - 1)) / (players - 1)));
}

/** Kogo widać przed maską: najbliższy rywal w stożku. `aim` to sinus połowy kąta. */
export function ahead(state: RallyState, r: Racer, range: number, aim: number): Racer | null {
  let best: Racer | null = null;
  let least = range;
  for (const other of state.racers) {
    if (other === r || other.finishedAt >= 0) continue;
    const dx = other.x - r.x;
    const dy = other.y - r.y;
    const far = Math.sqrt(dx * dx + dy * dy);
    if (far >= least || dx * r.hx + dy * r.hy <= 0) continue;
    // Z bliska cel zajmuje więcej miejsca, więc nie trzeba mierzyć tak dokładnie.
    if (Math.abs(dx * r.hy - dy * r.hx) > far * aim + vehicleOf(other).radius) continue;
    least = far;
    best = other;
  }
  return best;
}

function gadget(state: RallyState, r: Racer, input: Input): void {
  const { gadget: kind } = vehicleOf(r);
  if (isSpun(state, r)) {
    r.left = 0;
    return;
  }
  if (r.left > 0 && state.tick >= r.nextAt) {
    r.left--;
    r.nextAt = state.tick + (kind === 'gun' ? RULES.gun.every : RULES.soup.every);
    if (kind === 'gun') shoot(state, r);
    if (kind === 'soup') state.puddles.push({ id: state.nextId++, by: r.id, x: r.x - r.hx * 2.4, y: r.y - r.hy * 2.4, armedAt: state.tick + RULES.soup.armed, until: state.tick + RULES.soup.life });
  }
  if (!input.use || r.charge < 1) return;
  r.charge = 0;
  r.nextAt = state.tick;
  if (kind === 'gun') r.left = RULES.gun.shots;
  if (kind === 'soup') r.left = RULES.soup.puddles;
  if (kind === 'ram') r.ramUntil = r.boostUntil = state.tick + RULES.ram.ticks;
  if (kind === 'hook' || kind === 'rocket') {
    const rule = RULES[kind];
    // Hak leci prosto przed siebie, a rakieta wybiera sobie kogoś i skręca za nim.
    const prey = kind === 'rocket' ? ahead(state, r, RULES.rocket.range, RULES.rocket.aim) : null;
    state.shells.push({ id: state.nextId++, kind, by: r.id, x: r.x + r.hx * 2, y: r.y + r.hy * 2, hx: r.hx, hy: r.hy, at: r.at, prey: prey?.id ?? -1, until: state.tick + rule.life });
  }
  if (kind !== 'gun') state.events.push({ type: kind, player: r.id });
}

function shoot(state: RallyState, r: Racer): void {
  const { gun } = RULES;
  const victim = ahead(state, r, gun.range, gun.aim);
  const armour = !!victim && !!vehicleOf(victim).armour;
  state.events.push({ type: 'shot', player: r.id, victim: victim?.id ?? -1, armour });
  if (!victim || armour) return;
  victim.vx *= gun.slow;
  victim.vy *= gun.slow;
  victim.holes++;
  victim.patchAt = state.tick + gun.patch;
  if (victim.holes >= gun.holes) spin(state, victim, r.id, gun.spin, 'gun');
}

/** Wykręca pojazdowi bączka, o ile dopiero co z jednego nie wyszedł. */
function spin(state: RallyState, r: Racer, by: number, ticks: number, cause: Cause): boolean {
  if (r.finishedAt >= 0 || state.tick < r.mercyUntil) return false;
  r.spunUntil = state.tick + Math.round(ticks * (vehicleOf(r).fragile ?? 1));
  r.mercyUntil = r.spunUntil + RULES.mercyTicks;
  r.vx *= RULES.spinSpeed;
  r.vy *= RULES.spinSpeed;
  r.holes = 0;
  r.hooked = -1;
  r.ramUntil = r.boostUntil = 0;
  if (by !== r.id) state.racers[by]!.hits++;
  state.events.push({ type: 'spin', player: r.id, by, cause });
  return true;
}

/** Mały obrót wektora bez funkcji trygonometrycznych. */
function rotate(v: { hx: number; hy: number }, angle: number): void {
  const t = angle / 2;
  const down = 1 + t * t;
  const cos = (1 - t * t) / down;
  const sin = (2 * t) / down;
  const { hx, hy } = v;
  v.hx = hx * cos - hy * sin;
  v.hy = hx * sin + hy * cos;
}

/** Jak szybko pojazd skręca przy danej prędkości. */
export const turnAt = (vehicle: Vehicle, speed: number): number => {
  const part = speed / RULES.turnSpeed;
  return (vehicle.turn * Math.min(1, speed / 4)) / (1 + part * part);
};

function drive(state: RallyState, r: Racer, raw: Input, track: Track): void {
  const vehicle = vehicleOf(r);
  if (r.holes > 0 && state.tick >= r.patchAt) {
    r.holes--;
    r.patchAt = state.tick + RULES.gun.patch / 3;
  }
  const parade = r.finishedAt >= 0;
  const input = parade ? { steer: steerTo(r, pointAt(track, r.travel + 9, 0)), gas: 1 } : raw;
  const spun = isSpun(state, r);
  const flying = r.z > 0;
  const ground = flying ? 'road' : groundAt(track, r, r.side);
  const towedBy = state.racers.some((other) => other.hooked === r.id);

  let factor = ground === 'road' ? 1 : vehicle[ground];
  if (state.tick < r.ramUntil) factor *= RULES.ram.top;
  else if (state.tick < r.boostUntil || r.hooked >= 0) factor *= RULES.hook.top;
  if (towedBy) factor *= RULES.hook.slowTop;
  const top = parade ? PARADE_SPEED : vehicle.top * factor;
  const grip = vehicle.grip * (ground === 'road' ? 1 : RULES.looseGrip + (1 - RULES.looseGrip) * Math.max(0, vehicle[ground] - 0.6) * 2.5);

  let along = r.vx * r.hx + r.vy * r.hy;
  let across = -r.vx * r.hy + r.vy * r.hx;
  if (!flying && !spun) {
    r.steer += (Math.max(-1, Math.min(1, input.steer)) - r.steer) * RULES.steering;
    const gas = Math.max(-1, Math.min(1, input.gas));
    if (gas > 0 && along < top) along = Math.min(top, along + gas * vehicle.accel * (state.tick < r.ramUntil ? RULES.ram.accel : 1) * (1.25 - 0.95 * Math.max(0, along / top)) * DT);
    else if (gas < 0) along = along > 0 ? along + gas * RULES.brake * DT : Math.max(-RULES.reverseTop, along + gas * vehicle.accel * 0.7 * DT);
    else if (gas === 0) along -= along * RULES.coast * DT;
    if (along > top) along -= (along - top) * RULES.overspeed * DT;
    across -= across * Math.min(1, grip * DT);
  } else if (spun && !flying) {
    along -= along * 1.5 * DT;
    across -= across * 1.5 * DT;
    r.steer *= 0.9;
  }
  r.vx = r.hx * along - r.hy * across;
  r.vy = r.hy * along + r.hx * across;
  if (!flying && !spun) {
    rotate(r, r.steer * turnAt(vehicle, Math.abs(along)) * (along < 0 ? -1 : 1) * DT);
    const long = Math.sqrt(r.hx * r.hx + r.hy * r.hy);
    r.hx /= long;
    r.hy /= long;
  }
  r.x += r.vx * DT;
  r.y += r.vy * DT;
  if (!flying) return;
  r.vz -= RULES.gravity * DT;
  r.z += r.vz * DT;
  if (r.z > 0) return;
  state.events.push({ type: 'land', player: r.id, speed: -r.vz });
  r.z = r.vz = 0;
}

/** Lina wyciągu: tył dociąga do przodu, a przód do tyłu. */
function pull(state: RallyState, r: Racer): void {
  if (r.hooked < 0) return;
  const { hook } = RULES;
  const other = state.racers[r.hooked]!;
  const dx = other.x - r.x;
  const dy = other.y - r.y;
  const far = Math.sqrt(dx * dx + dy * dy);
  if (other.finishedAt >= 0 || r.finishedAt >= 0) {
    r.hooked = -1;
    return;
  }
  if (far < hook.near || state.tick >= r.hookUntil || dx * r.hx + dy * r.hy < 0) {
    r.hooked = -1;
    // Z rozpędu wyprzedza tego, kogo złapał.
    r.boostUntil = state.tick + hook.slingTicks;
    state.events.push({ type: 'sling', player: r.id });
    return;
  }
  const share = Math.min(1.4, vehicleOf(r).mass / vehicleOf(other).mass);
  r.vx += (dx / far) * hook.pull * DT;
  r.vy += (dy / far) * hook.pull * DT;
  other.vx -= (dx / far) * hook.drag * share * DT;
  other.vy -= (dy / far) * hook.drag * share * DT;
}

function contacts(state: RallyState): void {
  const { racers } = state;
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const [a, b] = [racers[i]!, racers[j]!];
      if (a.finishedAt >= 0 || b.finishedAt >= 0 || Math.abs(a.z - b.z) > 1.3) continue;
      const [va, vb] = [vehicleOf(a), vehicleOf(b)];
      const need = va.radius + vb.radius;
      let nx = b.x - a.x;
      let ny = b.y - a.y;
      const far = Math.sqrt(nx * nx + ny * ny);
      if (far >= need) continue;
      if (far < 1e-6) [nx, ny] = [1, 0];
      else [nx, ny] = [nx / far, ny / far];
      const [wa, wb] = [vb.mass / (va.mass + vb.mass), va.mass / (va.mass + vb.mass)];
      const deep = need - far;
      a.x -= nx * deep * wa;
      a.y -= ny * deep * wa;
      b.x += nx * deep * wb;
      b.y += ny * deep * wb;
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (closing <= 0) continue;
      const kick = closing * (1 + RULES.bounce);
      a.vx -= nx * kick * wa;
      a.vy -= ny * kick * wa;
      b.vx += nx * kick * wb;
      b.vy += ny * kick * wb;
      if (closing > 1.5) state.events.push({ type: 'bump', player: a.id, other: b.id, speed: closing });
      ram(state, a, b, nx, ny);
      ram(state, b, a, -nx, -ny);
    }
  }
}

function ram(state: RallyState, r: Racer, victim: Racer, nx: number, ny: number): void {
  if (state.tick >= r.ramUntil || state.tick < victim.ramUntil) return;
  if (!spin(state, victim, r.id, RULES.ram.spin, 'ram')) return;
  victim.vx += nx * RULES.ram.push;
  victim.vy += ny * RULES.ram.push;
}

function fly(state: RallyState, track: Track): void {
  const limit = track.half + track.verge;
  state.shells = state.shells.filter((s) => {
    const rule = RULES[s.kind];
    const prey = state.racers[s.prey];
    if (prey && prey.finishedAt < 0) {
      const dx = prey.x - s.x;
      const dy = prey.y - s.y;
      const far = Math.sqrt(dx * dx + dy * dy) || 1;
      const cross = (s.hx * dy - s.hy * dx) / far;
      rotate(s, Math.max(-RULES.rocket.turn, Math.min(RULES.rocket.turn, cross)));
    }
    s.x += s.hx * rule.speed * DT;
    s.y += s.hy * rule.speed * DT;
    s.at = nearest(track, s, s.at);
    const m = track.marks[s.at]!;
    const side = -(s.x - m.x) * m.ty + (s.y - m.y) * m.tx;
    const hit = state.racers.find((r) => r.id !== s.by && r.finishedAt < 0 && touches(s, r, s.kind === 'hook' ? RULES.hook.reach : vehicleOf(r).radius + 0.4));
    const out = state.tick >= s.until || Math.abs(side) > limit;
    if (!hit && !out) return true;
    if (s.kind === 'rocket') blast(state, s);
    else if (hit) grab(state, s, hit);
    return false;
  });
}

const touches = (a: Point, b: Point, reach: number) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) < reach * reach;

function blast(state: RallyState, s: Shell): void {
  state.events.push({ type: 'boom', x: s.x, y: s.y });
  for (const r of state.racers) {
    if (r.id === s.by || !touches(s, r, RULES.rocket.blast) || !spin(state, r, s.by, RULES.rocket.spin, 'rocket')) continue;
    r.vz = RULES.rocket.lift;
    r.z = Math.max(r.z, 0.01);
  }
}

function grab(state: RallyState, s: Shell, victim: Racer): void {
  const r = state.racers[s.by]!;
  if (isSpun(state, r) || r.finishedAt >= 0) return;
  r.hooked = victim.id;
  r.hookUntil = state.tick + RULES.hook.ticks;
  state.events.push({ type: 'hooked', player: r.id, victim: victim.id });
}

function puddles(state: RallyState): void {
  state.puddles = state.puddles.filter((p) => {
    if (state.tick >= p.until) return false;
    if (state.tick < p.armedAt) return true;
    const victim = state.racers.find((r) => r.z === 0 && r.finishedAt < 0 && touches(p, r, RULES.soup.r + 0.5));
    // Kto jedzie po bączku, ten rozjeżdża kałużę bez szkody.
    if (victim) spin(state, victim, p.by, RULES.soup.spin, 'soup');
    return !victim;
  });
}

/** Wał po bokach, hopki, licznik metrów, okrążenia i meta. */
function keepOnTrack(state: RallyState, r: Racer, track: Track): void {
  const { length, marks } = track;
  r.at = nearest(track, r, r.at);
  const m = marks[r.at]!;
  const dx = r.x - m.x;
  const dy = r.y - m.y;
  r.side = -dx * m.ty + dy * m.tx;
  const limit = track.half + track.verge - vehicleOf(r).radius;
  if (Math.abs(r.side) > limit) {
    const s = r.side > 0 ? 1 : -1;
    const over = r.side * s - limit;
    const [nx, ny] = [-m.ty * s, m.tx * s];
    r.x -= nx * over;
    r.y -= ny * over;
    r.side = limit * s;
    const out = r.vx * nx + r.vy * ny;
    if (out > 0) {
      r.vx -= nx * out * (1 + RULES.wallBounce);
      r.vy -= ny * out * (1 + RULES.wallBounce);
      r.vx *= RULES.wallScrub;
      r.vy *= RULES.wallScrub;
      if (out > 2.5) state.events.push({ type: 'crash', player: r.id, speed: out });
      // Wał sam prostuje maskę, żeby nikt nie jechał z nosem w worku z piaskiem.
      const facing = r.hx * m.tx + r.hy * m.ty;
      if (!isSpun(state, r) && r.hx * nx + r.hy * ny > 0) rotate(r, (facing >= 0 ? -s : s) * 0.03);
    }
  }

  const before = r.travel;
  let moved = r.at * track.step + dx * m.tx + dy * m.ty - (((before % length) + length) % length);
  if (moved > length / 2) moved -= length;
  if (moved < -length / 2) moved += length;
  r.travel = before + moved;
  if (r.finishedAt >= 0) return;

  const along = r.vx * m.tx + r.vy * m.ty;
  for (const ramp of track.ramps) {
    if (r.z > 0 || along < RULES.jumpSpeed || Math.abs(r.side) > track.half) continue;
    const lap = Math.floor((r.travel - ramp) / length);
    if (lap === Math.floor((before - ramp) / length)) continue;
    r.vz = Math.min(RULES.jumpMost, along * RULES.jumpLift);
    r.z = 0.01;
    state.events.push({ type: 'jump', player: r.id });
  }

  const lap = Math.floor(r.travel / length);
  if (lap < 1 || lap <= Math.floor(before / length)) return;
  if (lap < RULES.laps) {
    state.events.push({ type: 'lap', player: r.id, lap });
    return;
  }
  r.finishedAt = state.tick;
  r.hooked = -1;
  r.left = 0;
  const place = state.racers.filter((other) => other.finishedAt >= 0).length;
  if (place === 1) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + RULES.finishTicks);
  state.events.push({ type: 'finish', player: r.id, place });
}

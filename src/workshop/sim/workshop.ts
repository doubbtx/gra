import { nextRandom } from '../../sim/rng.ts';
import type { Vec } from '../../sim/types.ts';
import { bayHall, BAYS, hallsFor, HEAP, NEXT_HALL, shiftAt, SPOTS, type Bay } from '../data/hall.ts';
import { PARTS, SLOTS, VEHICLES, type SlotSpot, type Task } from '../data/parts.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { CRANK, dist, inHall, settle, slotSpot } from './hall.ts';
import type { Car, GameEvent, Input, Job, Part, Player, Slot, WorkshopState } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, target: 0, use: false, hold: false, swing: false, work: 0 };

/** Na co patrzy gracz: nic, sterta, własna korba, miejsce w którymś pojeździe albo część leżąca w hali. */
export const TARGET = { none: 0, heap: 1, crank: 2, slot: 10, part: 200 } as const;
export const slotTarget = (car: number, slot: number): number => TARGET.slot + car * SLOTS + slot;
export const partTarget = (id: number): number => TARGET.part + id;
/** Które miejsce w którym pojeździe oznacza ten numer. */
export const slotOf = (target: number): { car: number; slot: number } | null =>
  target >= TARGET.slot && target < TARGET.slot + RULES.maxPlayers * SLOTS ? { car: Math.floor((target - TARGET.slot) / SLOTS), slot: (target - TARGET.slot) % SLOTS } : null;

const clamp = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));
export const sizeOf = (type: number): number => PARTS[type]!.size;
export const taskOf = (type: number): Task => PARTS[type]!.task;
export const spotsOf = (state: WorkshopState): readonly SlotSpot[] => VEHICLES[state.vehicles[state.round]!]!.slots;
export const bayOf = (state: WorkshopState, player: number): Bay => BAYS[state.players[player]!.bay]!;
export const isGone = (state: WorkshopState, player: number): boolean => state.cars[player]!.goneAt >= 0;
export const isStunned = (state: WorkshopState, p: Player): boolean => state.tick < p.stunUntil;
export const isWhole = (car: Car): boolean => car.slots.every((slot) => slot.on);
/** Numer miejsca, w które pasuje część, jeśli w tym pojeździe jeszcze jej brakuje. */
export const emptyFor = (state: WorkshopState, player: number, type: number): number => spotsOf(state).findIndex((spot, i) => spot.type === type && !state.cars[player]!.slots[i]!.on);

const freshSlot = (on: boolean): Slot => ({ on, tight: 0, from: -1, over: 0 });
const freshPlayer = (): Player => ({
  x: 0, y: 0, vx: 0, vy: 0, dirX: 0, dirY: 1, bay: 0, held: -1, heldFrom: -1, job: null, stunUntil: 0, mercyUntil: 0, swingAt: -999, swingReady: 0,
  points: 0, gained: 0, tight: 0, engines: 0, stolen: 0, burst: 0, robbed: 0, bonks: 0, bonked: 0, tape: false, sick: 0,
});

function shuffled<T>(state: { rng: number }, list: readonly T[]): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export function createWorkshop(players: number, seed: number): WorkshopState {
  const state: WorkshopState = {
    version: 1, tick: 0, phase: 'countdown', phaseAt: 0, phaseEndsAt: RULES.countdownTicks, round: 0, vehicles: [],
    cars: [], players: Array.from({ length: players }, freshPlayer), parts: [], nextId: 0, rng: seed | 0, events: [],
  };
  // Pierwsze liczby z sąsiednich ziaren są do siebie podobne.
  for (let i = 0; i < 4; i++) nextRandom(state);
  state.vehicles = shuffled(state, VEHICLES.map((_, i) => i)).slice(0, RULES.rounds);
  setUp(state);
  return state;
}

/** Nowa runda: inne stanowiska, nowe pojazdy i nowe części w hali. */
function setUp(state: WorkshopState): void {
  // Raz stoi się bliżej sterty, a raz dalej.
  const halls = hallsFor(state.players.length);
  if (!state.round) {
    const sides = Array.from({ length: halls }, () => [shuffled(state, [0, 1, 2, 3]), shuffled(state, [0, 1, 2, 3])] as const);
    const near = BAYS.flatMap((bay, i) => (bay.inner ? [i] : []));
    const away = BAYS.flatMap((bay, i) => (bay.inner ? [] : [i]));
    shuffled(state, state.players.map((_, i) => i)).forEach((player, turn) => {
      const hall = turn % halls;
      const k = Math.floor(turn / halls);
      const [inner, outer] = sides[hall]!;
      state.players[player]!.bay = k % 2 ? away[hall * 4 + outer[k >> 1]!]! : near[hall * 4 + inner[k >> 1]!]!;
    });
  } else for (const p of state.players) {
    const { x, side, inner } = BAYS[p.bay]!;
    const shift = shiftAt(x);
    p.bay = BAYS.findIndex((bay) => bay.side === side && bay.x === shift + (inner ? (x - shift) * 3 : (x - shift) / 3));
  }

  const spots = spotsOf(state);
  const order = shuffled(state, state.players.map((_, i) => i));
  state.cars = state.players.map(() => ({ slots: spots.map(() => freshSlot(true)), crank: 0, goneAt: -1, place: 0, robbedAt: -999 }));
  // Każdemu brakuje tyle samo małych, średnich i dużych części, tylko innych.
  RULES.missing.forEach((missing, size) => {
    const group = shuffled(state, spots.flatMap((spot, i) => (sizeOf(spot.type) === size ? [i] : [])));
    order.forEach((player, k) => {
      for (let m = 0; m < missing; m++) {
        const slot = group[(k + m) % group.length]!;
        state.cars[player]!.slots[slot] = freshSlot(false);
      }
    });
  });
  state.parts = [];
  for (let hall = 0; hall < halls; hall++) stock(state, hall);
  state.players.forEach((p, i) => {
    const bay = bayOf(state, i);
    Object.assign(p, inHall(bay, 0, 3.6), { vx: 0, vy: 0, dirX: 0, dirY: bay.side, held: -1, heldFrom: -1, job: null, stunUntil: 0, mercyUntil: 0, swingAt: -999, swingReady: 0, gained: 0 });
  });
}

/** Rozkłada w jednej hali części, których brakuje jej pojazdom. */
function stock(state: WorkshopState, hall: number): void {
  const spots = spotsOf(state);
  const need = PARTS.map(() => 0);
  state.cars.forEach((car, i) => {
    if (bayHall(state.players[i]!.bay) === hall) car.slots.forEach((slot, k) => slot.on || need[spots[k]!.type]!++);
  });
  const floor = shuffled(state, SPOTS.filter((at) => !at.z));
  const high = shuffled(state, SPOTS.filter((at) => at.z));
  need.forEach((n, type) => {
    if (!n) return;
    for (let i = 0; i < Math.max(1, Math.round(n * RULES.stock)); i++) {
      const at = (sizeOf(type) < 2 && nextRandom(state) < 0.6 ? high.pop() : undefined) ?? floor.pop() ?? high.pop();
      if (at) state.parts.push({ id: state.nextId++, type, ...at, x: at.x + hall * NEXT_HALL, vx: 0, vy: 0, lands: 0, by: -1, from: -1 });
    }
  });
}

/** Sterta w tej hali, w której stoi gracz. */
export const heapBy = (x: number): { x: number; y: number; r: number } => ({ ...HEAP, x: HEAP.x + shiftAt(x) });

const pay = (p: Player, points: number): void => {
  p.points += points;
  p.gained += points;
};

export function step(state: WorkshopState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'play') {
    state.players.forEach((p, i) => act(state, p, i, inputs[i] ?? IDLE_INPUT));
    apart(state);
    fly(state);
    leak(state);
    if (state.cars.every((car) => car.goneAt >= 0)) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + TICKS_PER_SECOND);
  } else if (state.phase === 'countdown') {
    // Przed startem można się rozejrzeć.
    state.players.forEach((p, i) => look(p, inputs[i] ?? IDLE_INPUT));
  }
  if (state.tick >= state.phaseEndsAt) next(state);
}

function go(state: WorkshopState, phase: WorkshopState['phase'], ticks: number): void {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
}

function next(state: WorkshopState): void {
  if (state.phase === 'countdown') {
    go(state, 'play', RULES.playTicks);
    for (const p of state.players) if (p.sick) p.stunUntil = state.tick + p.sick * RULES.soupTicks;
    state.events.push({ type: 'go' });
  } else if (state.phase === 'play') {
    for (const p of state.players) Object.assign(p, { job: null, vx: 0, vy: 0 });
    go(state, 'tally', RULES.tallyTicks);
    state.events.push({ type: 'tally' });
  } else if (state.round + 1 < RULES.rounds) {
    state.round++;
    setUp(state);
    go(state, 'countdown', RULES.countdownTicks);
    state.events.push({ type: 'round', round: state.round });
  } else {
    go(state, 'over', 0);
    state.events.push({ type: 'over' });
  }
}

function look(p: Player, input: Input): void {
  const d = Math.sqrt(input.lookX * input.lookX + input.lookY * input.lookY);
  if (d > 0.1) Object.assign(p, { dirX: input.lookX / d, dirY: input.lookY / d });
}

function act(state: WorkshopState, p: Player, player: number, input: Input): void {
  const stunned = isStunned(state, p);
  const long = Math.sqrt(input.moveX * input.moveX + input.moveY * input.moveY);
  if (!stunned) {
    look(p, input);
    if (input.swing && state.tick >= p.swingReady) swing(state, p, player);
    // Kto dopiero zaczął, temu wolno jeszcze chwilę trzymać klawisz ruchu.
    if (p.job && long > 0.3 && state.tick - sinceOf(p.job) > 14) p.job = null;
    if (p.job) work(state, p, player, input);
    else if (input.use) use(state, p, player, input);
  }
  const still = stunned || !!p.job;
  const pace = still ? 0 : RULES.speed * (p.held < 0 ? 1 : RULES.loaded[sizeOf(p.held)]!) * (p.tape ? RULES.tape.speed : 1);
  const k = still ? 0.16 : 0.24;
  p.vx += ((input.moveX / Math.max(1, long)) * pace - p.vx) * k;
  p.vy += ((input.moveY / Math.max(1, long)) * pace - p.vy) * k;
  Object.assign(p, settle({ x: p.x + p.vx / TICKS_PER_SECOND, y: p.y + p.vy / TICKS_PER_SECOND }, RULES.body, (bay) => isFreed(state, bay)));
}
/** Czy z tego stanowiska pojazd już wyjechał. Na pustych stoi coś innego. */
const isFreed = (state: WorkshopState, bay: number): boolean => state.players.some((p, i) => p.bay === bay && isGone(state, i));

const sinceOf = (job: Job): number => (job.kind === 'work' || job.kind === 'burst' ? job.since : job.at);

/** Rozsuwa graczy, którzy na siebie weszli. */
function apart(state: WorkshopState): void {
  const least = RULES.body * 2;
  state.players.forEach((a, i) => {
    for (const b of state.players.slice(i + 1)) {
      const d = dist(a.x, a.y, b.x, b.y);
      if (d >= least) continue;
      const [nx, ny] = d > 1e-6 ? [(b.x - a.x) / d, (b.y - a.y) / d] : [1, 0];
      // Kto coś dokręca, tego trudniej ruszyć.
      const [ka, kb] = [a.job ? 0.2 : 1, b.job ? 0.2 : 1];
      const push = (least - d) * 0.5;
      Object.assign(a, settle({ x: a.x - nx * push * ka, y: a.y - ny * push * ka }, RULES.body, (bay) => isFreed(state, bay)));
      Object.assign(b, settle({ x: b.x + nx * push * kb, y: b.y + ny * push * kb }, RULES.body, (bay) => isFreed(state, bay)));
    }
  });
}

/** Kogo sięgnie klucz. */
export function bonkTarget(state: WorkshopState, player: number): number {
  const p = state.players[player]!;
  let [best, least] = [-1, RULES.bonk.reach as number];
  state.players.forEach((o, i) => {
    if (i === player || state.tick < o.mercyUntil) return;
    const d = dist(p.x, p.y, o.x, o.y);
    if (d >= least || (d > 0.5 && ((o.x - p.x) * p.dirX + (o.y - p.y) * p.dirY) / d < RULES.bonk.face)) return;
    [best, least] = [i, d];
  });
  return best;
}

function swing(state: WorkshopState, p: Player, player: number): void {
  p.swingAt = state.tick;
  p.job = null;
  state.events.push({ type: 'swing', player });
  const whom = bonkTarget(state, player);
  p.swingReady = state.tick + (whom < 0 ? RULES.bonk.missTicks : RULES.bonk.againTicks);
  if (whom >= 0) stun(state, whom, player, RULES.bonk.stunTicks, p.dirX, p.dirY, 'wrench');
}

function stun(state: WorkshopState, whom: number, by: number, ticks: number, dirX: number, dirY: number, how: 'wrench' | 'part' | 'burst'): void {
  const o = state.players[whom]!;
  Object.assign(o, { stunUntil: state.tick + ticks, mercyUntil: state.tick + RULES.bonk.mercyTicks, job: null, vx: dirX * 3.4, vy: dirY * 3.4 });
  o.bonked++;
  state.players[by]!.bonks++;
  state.events.push({ type: 'bonk', player: by, whom, with: how });
  if (o.held >= 0) {
    state.events.push({ type: 'drop', player: whom, x: o.x, y: o.y });
    letGo(state, o, whom, dirX * 0.7, dirY * 0.7);
  }
}

/** Kładzie to, co ktoś trzyma, obok niego. */
function letGo(state: WorkshopState, p: Player, player: number, dx: number, dy: number): void {
  const at = settle({ x: p.x + dx, y: p.y + dy }, 0.3, (bay) => isFreed(state, bay));
  state.parts.push({ id: state.nextId++, type: p.held, ...at, z: 0, vx: 0, vy: 0, lands: state.tick, by: player, from: p.heldFrom });
  p.held = p.heldFrom = -1;
}

/** Gdzie jest to, na co ktoś patrzy, albo null, gdy nic z tym nie zrobi. */
export function placeOf(state: WorkshopState, player: number, target: number): Vec | null {
  if (target === TARGET.heap) return heapBy(state.players[player]!.x);
  if (target === TARGET.crank) return isGone(state, player) ? null : inHall(bayOf(state, player), CRANK.x, CRANK.y);
  const place = slotOf(target);
  if (place) return place.car < state.cars.length && !isGone(state, place.car) ? slotSpot(bayOf(state, place.car), spotsOf(state)[place.slot]!) : null;
  return state.parts.find((part) => partTarget(part.id) === target && part.lands <= state.tick) ?? null;
}
export function inReach(state: WorkshopState, player: number, target: number): boolean {
  const p = state.players[player]!;
  const at = placeOf(state, player, target);
  const spot = p.held >= 0 ? slotOf(target) : null;
  const fits = spot?.car === player && spotsOf(state)[spot.slot]!.type === p.held;
  return !!at && dist(p.x, p.y, at.x, at.y) <= (fits ? RULES.fitReach : RULES.reach) + (target === TARGET.heap ? HEAP.r : 0);
}

/** Co się stanie po kliknięciu w tę rzecz. Z tego samego korzysta podpowiedź na ekranie. */
export type Deed = 'pick' | 'swap' | 'fit' | 'tighten' | 'steal' | 'burst' | 'dig' | 'crank' | 'throw' | null;
export function deedAt(state: WorkshopState, player: number, target: number): Deed {
  const p = state.players[player]!;
  const idle: Deed = p.held >= 0 ? 'throw' : null;
  if (!inReach(state, player, target)) return idle;
  const car = state.cars[player]!;
  if (target >= TARGET.part) return p.held < 0 ? 'pick' : 'swap';
  if (target === TARGET.heap) return p.held < 0 && car.goneAt < 0 && !isWhole(car) ? 'dig' : idle;
  if (target === TARGET.crank) return p.held < 0 && isWhole(car) ? 'crank' : idle;
  const { car: whose, slot: at } = slotOf(target)!;
  const slot = state.cars[whose]!.slots[at]!;
  if (whose === player) {
    if (!slot.on) return p.held === spotsOf(state)[at]!.type ? 'fit' : idle;
    return p.held < 0 && slot.tight < 1 ? 'tighten' : idle;
  }
  if (p.held >= 0) return idle;
  if (slot.on && slot.tight >= 1) return canBurst(state, whose, at) ? 'burst' : null;
  const busy = state.players.some((o) => o.job?.kind === 'work' && o.job.slot === at && o === state.players[whose]);
  return slot.on && slot.tight < 1 && !busy && state.tick - state.cars[whose]!.robbedAt >= RULES.steal.mercyTicks ? 'steal' : null;
}

/** Czy to koło da się jeszcze przepompować: napompowane, nikt przy nim nie pompuje i żadne tu dziś nie pękło. */
const canBurst = (state: WorkshopState, car: number, slot: number): boolean =>
  taskOf(spotsOf(state)[slot]!.type) === 'pump' && state.cars[car]!.slots[slot]!.over >= 0 && !pumpedBy(state, car);
/** Kto teraz pompuje cudze koło w tym pojeździe? */
const pumpedBy = (state: WorkshopState, car: number): boolean => state.players.some((o) => o.job?.kind === 'burst' && o.job.car === car);

function use(state: WorkshopState, p: Player, player: number, input: Input): void {
  const { events, tick } = state;
  const target = Math.round(input.target);
  const deed = deedAt(state, player, target);
  if (deed === 'pick' || deed === 'swap') {
    const part = state.parts.find((o) => partTarget(o.id) === target)!;
    state.parts = state.parts.filter((o) => o !== part);
    if (deed === 'swap') letGo(state, p, player, p.dirX * 0.6, p.dirY * 0.6);
    Object.assign(p, { held: part.type, heldFrom: part.from });
    events.push({ type: 'pick', player, part: part.type });
  } else if (deed === 'fit') {
    const { slot } = slotOf(target)!;
    const slots = state.cars[player]!.slots;
    slots[slot] = { on: true, tight: 0, from: p.heldFrom, over: Math.min(0, slots[slot]!.over) };
    events.push({ type: 'fit', player, slot });
    if (p.heldFrom >= 0 && p.heldFrom !== player) {
      pay(p, RULES.points.stolen);
      p.stolen++;
      events.push({ type: 'loot', player, whom: p.heldFrom });
    }
    p.held = p.heldFrom = -1;
    p.job = newWork(state, slot);
  } else if (deed === 'tighten') p.job = newWork(state, slotOf(target)!.slot);
  else if (deed === 'steal') {
    const { car, slot } = slotOf(target)!;
    p.job = { kind: 'steal', car, slot, at: tick };
    events.push({ type: 'pry', player, whom: car });
  } else if (deed === 'burst') {
    const { car, slot } = slotOf(target)!;
    p.job = { kind: 'burst', car, slot, since: tick, at: tick, pull: 0, wait: 0 };
  } else if (deed === 'dig') {
    p.job = { kind: 'dig', at: tick };
    events.push({ type: 'dig', player });
  } else if (deed === 'crank') {
    p.job = { kind: 'crank', at: tick };
    events.push({ type: 'crank', player });
  } else if (deed === 'throw') toss(state, p, player);
}

const newWork = (state: WorkshopState, slot: number): Job => ({ kind: 'work', slot, seed: Math.floor(nextRandom(state) * 1e6), since: state.tick, at: state.tick, pull: 0, wait: 0 });

/** Rzuca tym, co ma w rękach, tam, gdzie patrzy. */
function toss(state: WorkshopState, p: Player, player: number): void {
  const { speed, range } = RULES.throw;
  state.parts.push({
    id: state.nextId++, type: p.held, x: p.x + p.dirX * 0.3, y: p.y + p.dirY * 0.3, z: 1.2, vx: p.dirX * speed, vy: p.dirY * speed,
    lands: state.tick + Math.round((range[sizeOf(p.held)]! / speed) * TICKS_PER_SECOND), by: player, from: p.heldFrom,
  });
  p.held = p.heldFrom = -1;
  state.events.push({ type: 'throw', player });
}

function fly(state: WorkshopState): void {
  for (const part of state.parts) {
    if (!part.vx && !part.vy) continue;
    const land = () => {
      Object.assign(part, settle(part, 0.3, (bay) => isFreed(state, bay)), { vx: 0, vy: 0, z: 0, lands: state.tick });
      state.events.push({ type: 'land', x: part.x, y: part.y, part: part.type });
    };
    const [x, y] = [part.x + part.vx / TICKS_PER_SECOND, part.y + part.vy / TICKS_PER_SECOND];
    const whom = state.players.findIndex((o, i) => i !== part.by && state.tick >= o.mercyUntil && dist(o.x, o.y, x, y) < RULES.throw.hit);
    if (whom >= 0) {
      const { speed } = RULES.throw;
      stun(state, whom, part.by, RULES.throw.stunTicks, part.vx / speed, part.vy / speed, 'part');
      land();
      continue;
    }
    const at = settle({ x, y }, 0.1, (bay) => isFreed(state, bay));
    const stopped = dist(at.x, at.y, x, y) > 0.02;
    Object.assign(part, at);
    if (stopped || state.tick >= part.lands) land();
  }
}

/** Gdzie jest młotek przy wbijaniu: od -1 do 1, a trafia się w środek. Z każdym uderzeniem chodzi szybciej. */
export function hammerAt(tick: number, at: number, tight: number): number {
  const swing = RULES.hit.swing * (1 - 0.3 * tight);
  const t = (((tick - at) / swing) % 2 + 2) % 2;
  return t < 1 ? t * 2 - 1 : 3 - t * 2;
}
/** Kolory gniazd od lewej. Szuka się tego, który ma kolor kabla `step`. */
export function socketsOf(seed: number, step: number): number[] {
  const holder = { rng: seed + step * 7919 };
  for (let i = 0; i < 3; i++) nextRandom(holder);
  return shuffled(holder, Array.from({ length: RULES.wires.sockets }, (_, i) => i));
}
/** Który kabel jest teraz do podłączenia, czyli jego kolor. */
export const wireOf = (tight: number): number => Math.min(RULES.wires.times - 1, Math.round(tight * RULES.wires.times));
/** Początek zielonego pola przy naciąganiu. */
export function zoneOf(seed: number, tight: number): number {
  const holder = { rng: seed + Math.round(tight * 10) * 104729 };
  for (let i = 0; i < 3; i++) nextRandom(holder);
  return 0.45 + nextRandom(holder) * 0.36;
}

/** Po tylu tickach od ostatniego ruchu tłok pompki jest na górze. */
export const beatOf = (combo: number): number => RULES.pump.beat - RULES.pump.faster * combo;
/** Gdzie jest tłok pompki (0 dół, 1 góra) i między którymi wysokościami trzeba go wcisnąć. Z tego rysuje się robótka. */
export function plungerAt(job: { at: number; pull: number }, now: number): { up: number; from: number; to: number } {
  const { good, near } = RULES.pump;
  const beat = beatOf(job.pull);
  const fall = 6;
  const whole = beat + near - fall;
  const since = now - job.at;
  return { up: since < fall ? 1 - since / fall : Math.min(1, (since - fall) / whole), from: (beat - good - fall) / whole, to: (beat + good - fall) / whole };
}
/** Jeden ruch pompką: 0 za szybko, 1 słaby, 2 równy. Od razu zapisuje, ile było równych pod rząd. */
function stroke(job: Job & { kind: 'work' | 'burst' }, tick: number): 0 | 1 | 2 {
  const { good, near, combo, missTicks } = RULES.pump;
  const off = tick - job.at - beatOf(job.pull);
  const how = Math.abs(off) <= good ? 2 : off < -near ? 0 : 1;
  job.pull = how === 2 ? Math.min(combo, job.pull + 1) : how ? Math.max(0, job.pull - 1) : 0;
  job.at = tick;
  if (!how) job.wait = tick + missTicks;
  return how;
}

/** Przepompowywanie cudzego koła. */
function inflate(state: WorkshopState, p: Player, player: number, job: Job & { kind: 'burst' }, input: Input): void {
  const car = state.cars[job.car]!;
  const slot = car.slots[job.slot]!;
  if (!slot.on || slot.tight < 1 || slot.over < 0 || car.goneAt >= 0) return void (p.job = null);
  if (!input.use || state.tick < job.wait) return;
  const how = stroke(job, state.tick);
  slot.over = Math.max(0, slot.over + (how ? how / 2 / RULES.burst.times : -RULES.pump.lose));
  state.events.push({ type: 'puff', player, whom: job.car, how, over: slot.over });
  if (slot.over < 0.995) return;
  const at = slotSpot(bayOf(state, job.car), spotsOf(state)[job.slot]!);
  car.slots[job.slot] = { ...freshSlot(false), over: -1 };
  state.players[job.car]!.robbed++;
  p.burst++;
  p.job = null;
  pay(p, RULES.points.burst);
  state.events.push({ type: 'burst', player, whom: job.car, ...at });
  state.players.forEach((o, i) => {
    const d = dist(o.x, o.y, at.x, at.y);
    if (i === player || d > RULES.burst.range || state.tick < o.mercyUntil) return;
    const far = Math.max(0.1, d);
    stun(state, i, player, RULES.burst.stunTicks, (o.x - at.x) / far, (o.y - at.y) / far, 'burst');
  });
}

/** Powietrze schodzi z kół, przy których nikt już nie pompuje. */
function leak(state: WorkshopState): void {
  state.cars.forEach((car, i) => {
    for (const slot of car.slots) if (slot.over > 0 && !pumpedBy(state, i)) slot.over = Math.max(0, slot.over - RULES.burst.leak);
  });
}

function work(state: WorkshopState, p: Player, player: number, input: Input): void {
  const { tick, events } = state;
  const job = p.job!;
  const car = state.cars[player]!;
  if (job.kind === 'work') {
    const slot = car.slots[job.slot]!;
    if (!slot.on || slot.tight >= 1 || car.goneAt >= 0) return void (p.job = null);
    const task = taskOf(spotsOf(state)[job.slot]!.type);
    const boost = p.tape ? RULES.tape.work : 1;
    const good = (part: number) => {
      slot.tight = slot.tight + part * boost > 0.985 ? 1 : slot.tight + part * boost;
      job.at = tick;
      events.push({ type: 'work', player, task });
    };
    const bad = (ticks: number) => {
      job.wait = tick + ticks;
      job.pull = 0;
      events.push({ type: 'slip', player, task });
    };
    if (tick >= job.wait) {
      if (task === 'turn') {
        const before = Math.floor(slot.tight * 5);
        slot.tight = Math.min(1, slot.tight + (Math.min(RULES.turn.most, Math.abs(input.work)) / RULES.turn.full) * boost);
        if (slot.tight > 0.995) slot.tight = 1;
        if (Math.floor(slot.tight * 5) > before) events.push({ type: 'work', player, task });
      } else if (task === 'hit' && input.use) {
        if (Math.abs(hammerAt(tick, job.at, slot.tight)) <= RULES.hit.zone) good(1 / RULES.hit.times);
        else bad(RULES.hit.missTicks);
      } else if (task === 'wires' && input.use) {
        const wire = wireOf(slot.tight);
        if (socketsOf(job.seed, wire)[clamp(Math.round(input.work), 0, RULES.wires.sockets - 1)] === wire) good(1 / RULES.wires.times);
        else bad(RULES.wires.shockTicks);
      } else if (task === 'pump' && input.use) {
        const how = stroke(job, tick);
        if (how) good(how / 2 / RULES.pump.times);
        else {
          slot.tight = Math.max(0, slot.tight - RULES.pump.lose);
          events.push({ type: 'slip', player, task });
        }
      } else if (task === 'pull') {
        const zone = zoneOf(job.seed, slot.tight);
        if (input.hold) {
          job.pull = clamp(input.work, 0, 1.3);
          if (job.pull > RULES.pull.top) bad(RULES.pull.slipTicks);
        } else if (job.pull > 0) {
          if (job.pull >= zone && job.pull <= zone + RULES.pull.width) good(1 / RULES.pull.times);
          job.pull = 0;
        }
      }
    }
    if (slot.tight < 1) return;
    pay(p, RULES.points.tight);
    p.tight++;
    p.job = null;
    events.push({ type: 'tight', player, slot: job.slot });
    return;
  }
  if (job.kind === 'burst') return inflate(state, p, player, job, input);
  // Reszta to trzymanie przycisku. Kto puści, zaczyna od nowa.
  if (!input.hold) return void (p.job = null);
  const done = tick - job.at;
  if (job.kind === 'steal') {
    const slot = state.cars[job.car]!.slots[job.slot]!;
    if (!slot.on || slot.tight >= 1 || isGone(state, job.car)) return void (p.job = null);
    if (done < RULES.steal.ticks) return;
    const type = spotsOf(state)[job.slot]!.type;
    state.cars[job.car]!.slots[job.slot] = freshSlot(false);
    state.cars[job.car]!.robbedAt = tick;
    state.players[job.car]!.robbed++;
    Object.assign(p, { held: type, heldFrom: job.car, job: null });
    events.push({ type: 'stolen', player, whom: job.car, part: type });
  } else if (job.kind === 'dig') {
    if (done < RULES.dig.ticks) return;
    const missing = spotsOf(state).filter((_, i) => !car.slots[i]!.on);
    p.job = null;
    if (!missing.length) return;
    Object.assign(p, { held: missing[Math.floor(nextRandom(state) * missing.length)]!.type, heldFrom: -1 });
    events.push({ type: 'dug', player, part: p.held });
  } else {
    if (!isWhole(car)) return void (p.job = null);
    car.crank = done / RULES.crank.ticks;
    if (done >= RULES.crank.ticks) leave(state, p, player);
  }
}

/** Silnik odpalił: pojazd wyjeżdża przez bramę, a niedokręcone części zostają w hali. */
function leave(state: WorkshopState, p: Player, player: number): void {
  const car = state.cars[player]!;
  const place = state.cars.filter((o) => o.goneAt >= 0).length;
  const lost = car.slots.filter((slot) => slot.tight < 1).length;
  Object.assign(car, { goneAt: state.tick, place: place + 1, crank: 1 });
  p.job = null;
  p.engines++;
  pay(p, RULES.points.engine[place] ?? RULES.points.rest);
  state.events.push({ type: 'leave', player, place: place + 1, lost });
  if (place) return;
  state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + RULES.rushTicks);
  state.events.push({ type: 'rush' });
}

/** Miejsca: decydują punkty, a przy remisie więcej odpalonych silników, dokręconych części i ukradzionych. */
export function placesOf(state: WorkshopState): number[] {
  const worth = (p: Player) => p.points * 1e6 + p.engines * 1e4 + p.tight * 1e2 + p.stolen;
  return state.players.map((p) => 1 + state.players.filter((o) => worth(o) > worth(p)).length);
}
export type { Car, GameEvent, Part, Player };

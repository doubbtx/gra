import { nextRandom } from '../../sim/rng.ts';
import { BARREL, STOCK, TYPES, type Move, type PartType } from '../data/parts.ts';
import { RULES, TWISTS } from '../data/rules.ts';
import type { AssemblyState, Bench, Input, Part, Player, Work } from './types.ts';

export const IDLE_INPUT: Input = { part: 0, pick: false, stack: 0, put: false, drop: false, right: false, left: false, crank: 0, press: false, hit: false, aim: -1, fire: false, duck: false, slam: false };
/** Nabój ma numer za wszystkimi częściami. */
export const BULLET = 15;

const freshBench = (): Bench => ({ on: [], places: [], turns: [], held: -1, heldAt: 0, work: null });

export function createAssembly(players: number, seed: number): AssemblyState {
  const state: AssemblyState = {
    version: 1,
    tick: 0,
    phase: 'countdown',
    phaseAt: 0,
    phaseEndsAt: RULES.countdownTicks,
    round: 0,
    twists: [],
    barrels: [],
    parts: [],
    size: 0,
    stain: [],
    players: Array.from({ length: players }, () => ({
      bench: freshBench(), readyAt: 0, blindUntil: 0, armedAt: -1, spentAt: -1, aim: -1, outAt: -1, by: -1, down: 0, air: 1, winded: false, slam: true, flickAt: 0,
      points: 0, gained: 0, shots: 0, deaths: 0, built: 0, spent: 0, geared: false, sick: 0,
    })),
    rng: seed | 0,
    events: [],
  };
  // Pierwsze liczby z sąsiednich ziaren są do siebie podobne.
  for (let i = 0; i < 4; i++) nextRandom(state);
  state.twists = [null, ...shuffled(state, TWISTS).slice(0, RULES.rounds.length - 1)];
  state.barrels = shuffled(state, TYPES[BARREL]!.names.map((_, i) => i)).slice(0, RULES.rounds.length);
  layOut(state);
  return state;
}

const pickOne = (state: { rng: number }, count: number): number => Math.floor(nextRandom(state) * count);
function shuffled<T>(state: { rng: number }, list: readonly T[]): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = pickOne(state, i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export const typeOf = (part: Part): PartType => TYPES[part.type]!;
export const moveOf = (part: Part): Move => typeOf(part).move;
export const twistOf = (state: Pick<AssemblyState, 'twists' | 'round'>) => state.twists[state.round] ?? null;

/** Losuje broń na tę rundę i kładzie przed każdym te same części, tak samo pomieszane. */
function layOut(state: AssemblyState): void {
  const size = RULES.rounds[state.round]!;
  const others = shuffled(state, TYPES.map((_, i) => i).filter((i) => i !== BARREL && i !== STOCK));
  const types = [BARREL, STOCK, ...others.slice(0, size - 2)];
  const parts: Part[] = types.map((type) => ({ type, variant: type === BARREL ? state.barrels[state.round]! : pickOne(state, TYPES[type]!.names.length), fake: false }));
  // Cudze części są tego samego rodzaju co prawdziwe, tylko wyglądają inaczej. Widać to na rysunku.
  const choices = shuffled(state, parts.filter((part) => typeOf(part).names.length > 1));
  const fakes = twistOf(state) === 'mixed' ? RULES.mixedFakes : RULES.fakes;
  const wrong = choices.slice(0, fakes).map(({ type, variant }): Part => ({ type, variant: (variant + 1 + pickOne(state, TYPES[type]!.names.length - 1)) % TYPES[type]!.names.length, fake: true }));
  state.size = size;
  state.parts = [...parts, ...wrong];
  // Plama zawsze zasłania to, co da się pomylić.
  const doubted = parts.findIndex((part) => part.type === wrong[0]!.type);
  const rest = shuffled(state, parts.map((_, i) => i).filter((i) => i !== doubted));
  state.stain = [doubted, ...rest.slice(0, RULES.stain - 1)];

  const places = shuffled(state, Array.from({ length: RULES.places }, (_, i) => i)).slice(0, state.parts.length);
  const turns = state.parts.map((part) => (typeOf(part).round ? 0 : 1 + pickOne(state, 3)));
  for (const p of state.players) {
    p.bench = { ...freshBench(), places: [...places], turns: [...turns] };
    Object.assign(p, { readyAt: 0, blindUntil: 0, armedAt: -1, spentAt: -1, aim: -1, outAt: -1, by: -1, down: 0, air: 1, winded: false, slam: !p.geared, flickAt: 0, gained: 0 });
  }
}

/** Miejsca według punktów. Przy równych lepszy jest ten, kto złożył więcej broni, a potem ten, kto składał krócej. */
export function placesOf({ players }: Pick<AssemblyState, 'players'>): number[] {
  const better = (a: Player, b: Player) => a.points - b.points || a.built - b.built || (a.built ? b.spent - a.spent : 0);
  return players.map((p) => 1 + players.filter((o) => better(o, p) > 0).length);
}

export const isAlive = (p: Pick<Player, 'outAt'>): boolean => p.outAt < 0;
export const isHidden = (p: Pick<Player, 'down'>): boolean => p.down >= RULES.duck.hidden;
/** Trzyma gotową broń z nabojem w środku. */
export const isArmed = (p: Pick<Player, 'armedAt' | 'spentAt' | 'outAt'>): boolean => p.armedAt >= 0 && p.spentAt < 0 && p.outAt < 0;
/** Broń jest już podniesiona i może wypalić. */
export const canFire = (state: Pick<AssemblyState, 'tick'>, p: Player): boolean => isArmed(p) && state.tick >= p.armedAt + RULES.aim.raise && p.down === 0;
/** Wszystko siedzi i brakuje tylko naboju. */
export const isWhole = (state: Pick<AssemblyState, 'size'>, bench: Bench): boolean => bench.on.length === state.size;
/** Jeszcze składa. */
export const isBuilding = (p: Pick<Player, 'armedAt' | 'outAt'>): boolean => p.outAt < 0 && p.armedAt < 0;
export const isDark = (state: Pick<AssemblyState, 'tick' | 'phase' | 'phaseAt' | 'twists' | 'round'>): boolean => {
  const { every, off } = RULES.dark;
  return state.phase === 'build' && twistOf(state) === 'dark' && (state.tick - state.phaseAt) % every >= every - off;
};

/** Zamocowana część tego rodzaju albo -1. */
const seated = (state: Pick<AssemblyState, 'parts'>, bench: Bench, type: number): number => bench.on.find((i) => state.parts[i]!.type === type) ?? -1;

/** Czy ta część może teraz wejść: pod nią wszystko już siedzi, a nad nią jeszcze nic. */
export function fits(state: Pick<AssemblyState, 'parts' | 'size'>, bench: Bench, part: number): boolean {
  if (part === BULLET) return isWhole(state, bench);
  const { stack, level } = typeOf(state.parts[part]!);
  return state.parts.slice(0, state.size).every((other) => {
    const type = typeOf(other);
    if (type.stack !== stack) return true;
    return seated(state, bench, other.type) >= 0 === type.level < level;
  });
}

/** Czy zamocowaną część da się jeszcze zdjąć: nic na niej nie siedzi. */
export function isLoose(state: Pick<AssemblyState, 'parts'>, bench: Bench, part: number): boolean {
  const { stack, level } = typeOf(state.parts[part]!);
  return bench.on.includes(part) && bench.on.every((i) => typeOf(state.parts[i]!).stack !== stack || typeOf(state.parts[i]!).level <= level);
}

/** Gdzie teraz jest zamek na swojej szynie: od -1 do 1, a trafia się w środku. */
export function slideAt(tick: number, work: Pick<Work, 'since'>): number {
  const { period } = RULES.slide;
  const t = ((tick - work.since + period * 0.25) % period) / period;
  return t < 0.5 ? t * 4 - 1 : 3 - t * 4;
}

/** Ile trzeba przekręcić śrubę. */
export const angleFor = (state: Pick<AssemblyState, 'twists' | 'round'>, p: Pick<Player, 'geared'>): number =>
  RULES.screw.angle * (p.geared ? RULES.screw.geared : 1) * (twistOf(state) === 'gloves' ? 1.35 : 1);

/** Przesuwa grę o jeden tick. `inputs[gracz]` to jego rozkaz. */
export function step(state: AssemblyState, inputs: readonly (Input | undefined)[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'build') {
    if (twistOf(state) === 'dark') {
      const since = (state.tick - state.phaseAt) % RULES.dark.every;
      if (since === RULES.dark.every - RULES.dark.off) state.events.push({ type: 'light', on: false });
      if (since === 0) state.events.push({ type: 'light', on: true });
    }
    state.players.forEach((_, id) => act(state, id, inputs[id] ?? IDLE_INPUT));
    if (twistOf(state) === 'table' && state.tick === state.phaseAt + RULES.table.at) turnTable(state);
    if (state.tick < state.phaseEndsAt && !isSettled(state)) return;
    return tally(state);
  }
  if (state.tick < state.phaseEndsAt) return;
  if (state.phase === 'countdown') {
    state.events.push({ type: 'go' });
    return enter(state, 'show', RULES.showTicks);
  }
  if (state.phase === 'show') {
    state.players.forEach((p) => (p.readyAt = state.tick + (state.round ? p.sick * RULES.soupTicks : 0)));
    return enter(state, 'build', RULES.buildTicks);
  }
  if (state.round + 1 >= RULES.rounds.length) {
    state.phase = 'over';
    state.events.push({ type: 'over' });
    return;
  }
  state.round++;
  layOut(state);
  enter(state, 'show', RULES.showTicks);
}

function enter(state: AssemblyState, phase: 'show' | 'build' | 'tally', ticks: number): void {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
  state.events.push(phase === 'show' ? { type: 'show', round: state.round } : { type: phase });
}

/** Runda jest rozstrzygnięta: został jeden żywy albo nikt już nie składa i nie celuje. */
function isSettled(state: AssemblyState): boolean {
  const alive = state.players.filter(isAlive);
  return alive.length <= 1 || !alive.some((p) => isBuilding(p) || isArmed(p));
}

function tally(state: AssemblyState): void {
  for (const p of state.players) {
    if (isAlive(p)) earn(p, RULES.points.alive);
    p.bench.work = null;
    p.bench.held = -1;
  }
  enter(state, 'tally', RULES.tallyTicks);
}

function earn(p: Player, points: number): void {
  p.points += points;
  p.gained += points;
}

function act(state: AssemblyState, id: number, input: Input): void {
  const p = state.players[id]!;
  if (!isAlive(p)) return flick(state, id, input);
  duck(p, input.duck);
  if (input.slam && p.slam && p.down === 0 && state.tick >= p.readyAt) slam(state, id);
  if (isArmed(p)) return aim(state, id, input);
  if (p.armedAt >= 0) return;
  build(state, id, input);
}

function duck(p: Player, wants: boolean): void {
  const { most, back, again } = RULES.duck;
  if (p.winded && p.air >= again) p.winded = false;
  const low = wants && !p.winded;
  p.air = Math.max(0, Math.min(1, p.air + (low ? -1 / most : 1 / back)));
  if (p.air === 0) p.winded = true;
  p.down = low ? Math.min(RULES.duck.hidden, p.down + 1) : Math.max(0, p.down - 1);
}

function build(state: AssemblyState, id: number, input: Input): void {
  const p = state.players[id]!;
  const { bench } = p;
  // Pod stołem nic się nie złoży, a to, co było w ręku, ląduje z powrotem na płachcie.
  if (p.down > 0) return release(state, id);
  if (bench.held >= 0 && twistOf(state) === 'gloves' && state.tick - bench.heldAt >= RULES.gloveTicks) release(state, id);
  if (state.tick < p.readyAt) return;
  if (bench.work) {
    if (input.drop) return release(state, id);
    return work(state, id, bench.work, input);
  }
  if (bench.held < 0) {
    if (input.pick) take(state, id, input.part);
    return;
  }
  if (input.drop) return release(state, id);
  if (input.pick && input.part !== bench.held) {
    release(state, id);
    return take(state, id, input.part);
  }
  if ((input.right || input.left) && bench.held !== BULLET) {
    bench.turns[bench.held] = (bench.turns[bench.held]! + (input.right ? 1 : 3)) % 4;
    state.events.push({ type: 'turn', player: id });
  }
  if (input.put) attach(state, id, input.stack);
}

function take(state: AssemblyState, id: number, part: number): void {
  const { bench } = state.players[id]!;
  if (part !== BULLET && !state.parts[part]) return;
  if (bench.on.includes(part)) {
    if (!isLoose(state, bench, part)) return;
    bench.on = bench.on.filter((i) => i !== part);
  }
  bench.held = part;
  bench.heldAt = state.tick;
  state.events.push({ type: 'pick', player: id, part });
}

/** Odkłada to, co jest w ręku albo w połowie mocowania. */
function release(state: AssemblyState, id: number): void {
  const { bench } = state.players[id]!;
  const part = bench.work ? bench.work.part : bench.held;
  if (part < 0) return;
  bench.work = null;
  bench.held = -1;
  state.events.push({ type: 'drop', player: id, part });
}

function attach(state: AssemblyState, id: number, stack: number): void {
  const p = state.players[id]!;
  const { bench } = p;
  const part = bench.held;
  if (part === BULLET) {
    if (!isWhole(state, bench)) return clank(state, id);
    bench.held = -1;
    if (!state.players.some((o) => o.armedAt >= 0)) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + RULES.rushTicks);
    p.armedAt = state.tick;
    p.built++;
    p.spent += state.tick - state.phaseAt;
    earn(p, RULES.points.built);
    state.events.push({ type: 'armed', player: id });
    return;
  }
  if (typeOf(state.parts[part]!).stack !== stack || bench.turns[part] !== 0 || !fits(state, bench, part)) return clank(state, id);
  bench.held = -1;
  bench.work = { part, since: state.tick, amount: 0, at: state.tick - 60 };
  state.events.push({ type: 'fit', player: id, part });
}

function clank(state: AssemblyState, id: number): void {
  state.players[id]!.readyAt = state.tick + RULES.clankTicks;
  state.events.push({ type: 'clank', player: id });
}

function work(state: AssemblyState, id: number, now: Work, input: Input): void {
  const p = state.players[id]!;
  const { part } = now;
  const say = (good: boolean) => state.events.push({ type: 'work', player: id, part, good });
  const { screw, spring, slide, fist } = RULES;
  switch (moveOf(state.parts[part]!)) {
    case 'screw': {
      const before = Math.floor(now.amount / 6.283);
      now.amount = Math.max(0, now.amount + Math.max(-screw.most, Math.min(screw.most, input.crank)));
      if (Math.floor(now.amount / 6.283) > before) say(true);
      if (now.amount >= angleFor(state, p)) fix(state, id, part);
      return;
    }
    case 'spring':
      if (input.press) {
        now.amount += 1 / spring.ticks;
        if (now.amount >= spring.burst) fling(state, id, part);
      } else if (now.amount >= spring.from && now.amount <= spring.to) fix(state, id, part);
      else if (now.amount > spring.to) fling(state, id, part);
      else if (now.amount > 0) {
        if (now.amount > 0.1) say(false);
        now.amount = 0;
      }
      return;
    case 'slide':
      if (!input.hit || state.tick < now.at + slide.miss) return;
      now.at = state.tick;
      if (Math.abs(slideAt(state.tick, now)) <= slide.half) return fix(state, id, part);
      say(false);
      return;
    case 'fist': {
      if (!input.hit) return;
      const good = state.tick - now.at >= fist.gap;
      now.at = state.tick;
      say(good);
      if (good) now.amount++;
      else p.readyAt = state.tick + fist.ouch;
      if (now.amount >= fist.hits) fix(state, id, part);
    }
  }
}

function fix(state: AssemblyState, id: number, part: number): void {
  const { bench } = state.players[id]!;
  bench.work = null;
  bench.on.push(part);
  state.events.push({ type: 'fixed', player: id, part });
}

/** Przeciągnięta sprężyna leci w twarz sąsiadowi i wraca na płachtę. */
function fling(state: AssemblyState, id: number, part: number): void {
  const count = state.players.length;
  const { bench } = state.players[id]!;
  bench.work = null;
  scatter(state, bench, [part]);
  const sides = nextRandom(state) < 0.5 ? [1, count - 1] : [count - 1, 1];
  const at = sides.map((by) => (id + by) % count).find((other) => isAlive(state.players[other]!) && !isHidden(state.players[other]!)) ?? id;
  state.players[at]!.blindUntil = state.tick + RULES.blindTicks;
  state.events.push({ type: 'spring', player: id, at });
}

/** Rozrzuca te części po wolnych miejscach na płachcie. */
function scatter(state: AssemblyState, bench: Bench, parts: readonly number[]): void {
  const taken = bench.places.filter((_, i) => !parts.includes(i));
  const free = shuffled(state, Array.from({ length: RULES.places }, (_, i) => i).filter((i) => !taken.includes(i)));
  parts.forEach((part, i) => {
    bench.places[part] = free[i]!;
    if (!typeOf(state.parts[part]!).round) bench.turns[part] = pickOne(state, 4);
  });
}

/** Sąsiadom podskakują części: to, co luźne, się miesza, a to, co w rękach, wypada. */
function slam(state: AssemblyState, id: number): void {
  const count = state.players.length;
  state.players[id]!.slam = false;
  state.players[id]!.readyAt = state.tick + RULES.slam.stun;
  state.events.push({ type: 'slam', player: id });
  state.players.forEach((p, other) => {
    const far = Math.min((other - id + count) % count, (id - other + count) % count);
    if (!far || far > RULES.slam.reach || !isBuilding(p)) return;
    release(state, other);
    p.readyAt = Math.max(p.readyAt, state.tick + RULES.slam.shake);
    scatter(state, p.bench, state.parts.map((_, i) => i).filter((i) => !p.bench.on.includes(i)));
  });
}

/** Stół obraca się o jedno miejsce i każdy, kto jeszcze składa, dostaje robotę sąsiada. */
function turnTable(state: AssemblyState): void {
  const seats = state.players.flatMap((p, id) => (isBuilding(p) ? [id] : []));
  if (seats.length < 2) return;
  for (const id of seats) release(state, id);
  const benches = seats.map((id) => state.players[id]!.bench);
  seats.forEach((id, i) => (state.players[id]!.bench = benches[(i + seats.length - 1) % seats.length]!));
  state.events.push({ type: 'table' });
}

function aim(state: AssemblyState, id: number, input: Input): void {
  const p = state.players[id]!;
  const target = state.players[input.aim];
  p.aim = target && input.aim !== id && isAlive(target) ? input.aim : -1;
  if (state.tick >= p.armedAt + RULES.aim.raise + RULES.aim.ticks) {
    p.spentAt = state.tick;
    state.events.push({ type: 'wasted', player: id });
    return;
  }
  if (!input.fire || p.aim < 0 || !canFire(state, p)) return;
  p.spentAt = state.tick;
  if (p.bench.on.some((i) => state.parts[i]!.fake)) {
    state.events.push({ type: 'burst', player: id });
    return kill(state, id, -1);
  }
  const hit = !isHidden(target!);
  state.events.push({ type: 'shot', player: id, at: p.aim, hit });
  if (!hit) return;
  p.shots++;
  earn(p, RULES.points.shot);
  kill(state, p.aim, id);
}

function kill(state: AssemblyState, id: number, by: number): void {
  const p = state.players[id]!;
  release(state, id);
  Object.assign(p, { outAt: state.tick, by, down: 0, aim: -1, flickAt: state.tick + RULES.flick.every });
  p.deaths++;
}

/** Zastrzelony pstryka łuską: komuś wypada część z ręki. */
function flick(state: AssemblyState, id: number, input: Input): void {
  const p = state.players[id]!;
  const target = state.players[input.aim];
  if (!input.fire || state.tick < p.flickAt || !target || !isAlive(target)) return;
  p.flickAt = state.tick + RULES.flick.every;
  state.events.push({ type: 'flick', player: id, at: input.aim });
  if (!isHidden(target) && isBuilding(target)) release(state, input.aim);
}

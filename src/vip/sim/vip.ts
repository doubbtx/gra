import { nextRandom } from '../../sim/rng.ts';
import type { Vec } from '../../sim/types.ts';
import { fits, inClothesOf, LOOKS, traitsOf, TRAITS } from '../data/look.ts';
import { CROWD, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { BAKERIES, POSTS, SQUARE } from '../data/square.ts';
import { along, dist, hasCake, isDown, isFree, lookOf, ministerAt, peopleAt, ROUTE_COUNT, routeOf, type Person } from './crowd.ts';
import type { Bystander, Input, Player, VipState } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, x: 0, y: 0, run: false, act: false, trick: false, dress: false };

const freshPlayer = (): Player => ({
  x: 0, y: 0, vx: 0, vy: 0, dirX: 1, dirY: 0, guard: false, look: 0, seen: 0, known: 0, clueAt: 0, hunt: -1, dressAt: -1, dressWho: -1, dressAgain: 0, cakes: 0, outAt: -1, readyAt: 0, refillAt: -1, lungeAt: -1, lungeWho: -1, lungeX: 0, lungeY: 0,
  stuckUntil: 0, sorryUntil: 0, jailUntil: 0, dirtyAt: -1, mark: -1, markUntil: 0, held: false, tricked: false, dressed: false, placed: false,
  points: 0, gained: 0, guards: 0, splats: 0, caught: 0, saved: 0, fooled: 0, wrong: 0, jailed: 0, fizz: false, sick: 0,
});

export function createVip(players: number, seed: number): VipState {
  const state: VipState = {
    version: 1,
    tick: 0,
    phase: 'countdown',
    phaseAt: 0,
    phaseEndsAt: RULES.countdownTicks,
    round: 0,
    seed: seed | 0,
    routes: [],
    minister: { walked: 0, greeted: 0, waitUntil: 0, splats: 0, dirtyAt: -1 },
    players: Array.from({ length: players }, freshPlayer),
    cakes: [],
    bystanders: [],
    rng: seed | 0,
    events: [],
  };
  // Pierwsze liczby z sąsiednich ziaren są do siebie podobne.
  for (let i = 0; i < 4; i++) nextRandom(state);
  state.routes = shuffled(state, Array.from({ length: ROUTE_COUNT }, (_, i) => i)).slice(0, RULES.rounds);
  setUp(state);
  return state;
}

function shuffled<T>(state: { rng: number }, list: readonly T[]): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/**
 * Kto w której rundzie pilnuje. Rundy idą parami: w drugiej z pary strony się zamieniają, więc każdy broni dwa razy i dwa razy atakuje.
 * W drugiej parze połowa ekipy jest inna. Przy nieparzystej liczbie większa ekipa raz broni, a raz atakuje.
 */
export function guardsIn(players: number, seed: number, round: number): boolean[] {
  const holder = { rng: seed ^ 0x51ed27 };
  for (let i = 0; i < 4; i++) nextRandom(holder);
  const order = shuffled(holder, Array.from({ length: players }, (_, i) => i));
  const half = Math.floor(players / 2);
  // W drugiej parze bierzemy co drugą osobę z tej samej kolejki.
  const team = round < 2 ? order.slice(0, half) : order.filter((_, i) => i % 2 === 1).slice(0, half);
  return Array.from({ length: players }, (_, i) => team.includes(i) === (round % 2 === 0));
}

const free = (state: VipState, ok: (x: number, y: number) => boolean): Vec => {
  for (let i = 0; i < 40; i++) {
    const x = (nextRandom(state) * 2 - 1) * (SQUARE.w - 1);
    const y = (nextRandom(state) * 2 - 1) * (SQUARE.h - 1);
    if (isFree(x, y) && ok(x, y)) return { x, y };
  }
  return { x: 0, y: -8 };
};

/** Czy w tym miejscu wolno zacząć rundę. */
export function canStart(state: VipState, player: Player, x: number, y: number): boolean {
  const start = along(routeOf(state), 0);
  return isFree(x, y) && (player.guard || dist(x, y, start.x, start.y) >= RULES.startGap);
}

/** Nowa runda: strony, przebrania i losowe miejsca, które można jeszcze zmienić. */
function setUp(state: VipState): void {
  const guards = guardsIn(state.players.length, state.seed, state.round);
  state.minister = { walked: 0, greeted: 0, waitUntil: 0, splats: 0, dirtyAt: -1 };
  state.cakes = [];
  state.bystanders = [];
  const start = along(routeOf(state), 0);
  state.players.forEach((p, i) => {
    const guard = guards[i]!;
    const at = free(state, (x, y) => (guard ? dist(x, y, start.x, start.y) < 9 : dist(x, y, start.x, start.y) >= RULES.startGap));
    const look = disguise(state);
    Object.assign(p, {
      ...at, vx: 0, vy: 0, dirX: at.x > 0 ? -1 : 1, dirY: 0, guard, look, seen: look, known: 0, hunt: -1, dressAt: -1, dressAgain: 0, cakes: guard ? 0 : RULES.cake.count, outAt: -1, readyAt: 0, refillAt: -1, lungeAt: -1,
      stuckUntil: 0, sorryUntil: 0, jailUntil: 0, dirtyAt: -1, mark: -1, markUntil: 0, placed: false, gained: 0,
    });
    if (guard) p.guards++;
  });
  const foes = shuffled(state, state.players.map((_, i) => i).filter((i) => !guards[i]));
  state.players.filter((p) => p.guard).forEach((p, i) => (p.hunt = foes[i % foes.length] ?? -1));
}

/** Czy ktoś z obstawy ma list na tego zamachowca. */
export const isHunted = (state: VipState, player: number): boolean => state.players.some((p) => p.guard && p.hunt === player);
/** Czy sztab szuka go jeszcze w starym ubraniu. */
export const isChanged = (p: Player): boolean => p.known > 0 && !fits(p.look, p.seen, TRAITS);

const disguise = (state: VipState): number => Math.floor(nextRandom(state) * LOOKS);

export const isJailed = (state: VipState, p: Player): boolean => state.tick < p.jailUntil;
export const isLunging = (state: VipState, p: Player): boolean => p.lungeAt >= 0 && state.tick < p.lungeAt + RULES.lunge.ticks;
/** Czy może się teraz ruszać i coś robić. */
export const canAct = (state: VipState, p: Player): boolean => !isJailed(state, p) && !isLunging(state, p) && state.tick >= p.stuckUntil;
/** Tort jest już w ręce, a nie dopiero wyjmowany. */
export const raiseTicks = (p: Player): number => Math.round(RULES.cake.raiseTicks * (p.fizz ? RULES.fizz.time : 1));
export const isRaised = (state: VipState, p: Player): boolean => p.outAt >= 0 && state.tick >= p.outAt + raiseTicks(p);
export const rangeOf = (p: Player): number => RULES.cake.range[1] * (p.fizz ? RULES.fizz.range : 1);
export const lungeReach = (p: Player): number => (p.fizz ? RULES.lunge.speed * RULES.fizz.range : RULES.lunge.speed);
/** Przy której cukierni stoi, albo null. */
export const bakeryAt = (p: Vec) => BAKERIES.find((b) => dist(p.x, p.y, b.x, b.y) < b.r + RULES.cake.shop - 1) ?? null;

/** Dokąd poleci tort rzucony w ten punkt. */
export function landing(p: Player, x: number, y: number): Vec {
  const far = dist(p.x, p.y, x, y);
  const [low, high] = [RULES.cake.range[0], rangeOf(p)];
  if (far < 0.05) return { x: p.x + p.dirX * low, y: p.y + p.dirY * low };
  const reach = Math.max(low, Math.min(high, far)) / far;
  return { x: p.x + (x - p.x) * reach, y: p.y + (y - p.y) * reach };
}

const pay = (p: Player, points: number): void => {
  p.points += points;
  p.gained += points;
};

/** Zapisuje, że ktoś z tłumu leży albo stoi z cudzym tortem. Potem rusza dalej tą samą drogą, tylko spóźniony. */
function disturb(state: VipState, who: number, what: 'fell' | 'cake' | 'dress' | 'free', by: number): Bystander {
  let b = state.bystanders.find((x) => x.who === who);
  if (!b) state.bystanders.push((b = { who, delay: 0, fellAt: -1, cakeAt: -1, dressAt: -1, by: -1, look: -1 }));
  const passed = (from: number, ticks: number) => (from < 0 ? 0 : Math.min(ticks, state.tick - from));
  b.delay += passed(b.fellAt, RULES.lunge.lieTicks) + passed(b.cakeAt, RULES.plant.ticks) + passed(b.dressAt, RULES.dress.ticks);
  b.fellAt = what === 'fell' ? state.tick : -1;
  b.cakeAt = what === 'cake' ? state.tick : -1;
  b.dressAt = what === 'dress' ? state.tick : -1;
  b.by = by;
  return b;
}

const holds = (state: VipState, who: number): Bystander | undefined => state.bystanders.find((b) => b.who === who && hasCake(b, state.tick));
const lies = (state: VipState, who: number): boolean => state.bystanders.some((b) => b.who === who && isDown(b, state.tick));

export function step(state: VipState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  inputs = state.players.map((_, i) => inputs[i] ?? IDLE_INPUT);
  state.tick++;
  if (state.phase === 'plan') plan(state, inputs);
  if (state.phase === 'play') play(state, inputs);
  if (state.phase === 'tally') state.players.forEach((p) => Object.assign(p, { vx: p.vx * 0.85, vy: p.vy * 0.85 }));
  state.players.forEach((p, i) => {
    p.held = inputs[i]!.act;
    p.tricked = inputs[i]!.trick;
    p.dressed = inputs[i]!.dress;
  });
  if (state.tick >= state.phaseEndsAt) next(state);
}

function go(state: VipState, phase: VipState['phase'], ticks: number): void {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
}

function next(state: VipState): void {
  const { events } = state;
  if (state.phase === 'countdown') {
    go(state, 'plan', RULES.planTicks);
    events.push({ type: 'go' }, { type: 'plan', round: state.round });
  } else if (state.phase === 'plan') {
    go(state, 'play', RULES.playTicks);
    for (const p of state.players) Object.assign(p, { stuckUntil: state.tick + p.sick * RULES.soupTicks, clueAt: state.tick + RULES.clue.firstTicks });
    events.push({ type: 'arrive' });
  } else if (state.phase === 'play') {
    finish(state);
  } else if (state.round + 1 < RULES.rounds) {
    state.round++;
    setUp(state);
    go(state, 'plan', RULES.planTicks);
    events.push({ type: 'plan', round: state.round });
  } else {
    go(state, 'over', 0);
    events.push({ type: 'over' });
  }
}

/** Koniec spaceru: wstęga przecięta albo minister ma dość. */
function finish(state: VipState): void {
  for (const p of state.players) Object.assign(p, { outAt: -1, lungeAt: -1, dressAt: -1 });
  state.cakes = [];
  go(state, 'tally', RULES.tallyTicks);
  state.events.push({ type: 'tally' });
}

function plan(state: VipState, inputs: readonly Input[]): void {
  state.players.forEach((p, i) => {
    const input = inputs[i]!;
    if (!input.act || !canStart(state, p, input.x, input.y)) return;
    if (!p.held) state.events.push({ type: 'placed', player: i });
    Object.assign(p, { x: input.x, y: input.y, placed: true });
  });
}

function play(state: VipState, inputs: readonly Input[]): void {
  walkMinister(state);
  if (state.phase !== 'play') return;
  const people = peopleAt(state);
  const minister = ministerAt(state);
  state.players.forEach((p, i) => {
    comeBack(state, p, i);
    if (isJailed(state, p)) return;
    const input = inputs[i]!;
    if (p.guard) guardActs(state, p, i, input, people);
    else {
      attackActs(state, p, i, input, people);
      report(state, p, i);
    }
    move(state, p, input, people, minister);
    if (isLunging(state, p)) tackle(state, p, i, people);
  });
  fly(state, people, minister);
}

function walkMinister(state: VipState): void {
  const m = state.minister;
  if (state.tick < m.waitUntil) return;
  if (m.splats >= RULES.minister.most) {
    state.events.push({ type: 'enough' });
    return finish(state);
  }
  const route = routeOf(state);
  m.walked = Math.min(route.length, m.walked + RULES.minister.speed / TICKS_PER_SECOND);
  if (m.greeted < route.stops.length && m.walked >= route.stops[m.greeted]!) {
    m.greeted++;
    m.waitUntil = state.tick + RULES.minister.greetTicks;
    state.events.push({ type: 'greet' });
  }
  if (m.walked < route.length) return;
  const clean = m.splats === 0;
  if (clean) for (const p of state.players) if (p.guard) pay(p, RULES.points.clean);
  state.events.push({ type: 'ribbon', clean });
  finish(state);
}

/** Aresztowany wraca w innym przebraniu, daleko od ministra. */
function comeBack(state: VipState, p: Player, player: number): void {
  if (state.tick !== p.jailUntil) return;
  const m = ministerAt(state);
  Object.assign(p, free(state, (x, y) => dist(x, y, m.x, m.y) > 11 && !state.players.some((o) => o.guard && dist(x, y, o.x, o.y) < 5)));
  const look = disguise(state);
  Object.assign(p, { vx: 0, vy: 0, look, seen: look, known: 0, clueAt: state.tick + RULES.clue.firstTicks, dressAt: -1, dressAgain: 0, cakes: 1, outAt: -1, readyAt: state.tick, refillAt: -1 });
  state.events.push({ type: 'back', player });
}

function nearest(people: readonly Person[], x: number, y: number, reach: number, ok: (who: number) => boolean): number {
  let best = -1;
  let least = reach;
  people.forEach((person, who) => {
    const far = dist(x, y, person.x, person.y);
    if (far < least && ok(who)) [best, least] = [who, far];
  });
  return best;
}

/** Kto z tłumu stoi pod ręką, żeby podrzucić mu tort, albo -1. */
export const plantTarget = (state: VipState, p: Player, people: readonly Person[]): number =>
  p.cakes > 0 && p.outAt < 0 && p.dressAt < 0 ? nearest(people, p.x + p.dirX * 0.5, p.y + p.dirY * 0.5, RULES.plant.reach, (who) => isIdle(state, who)) : -1;

/** Czy ktoś z tłumu po prostu sobie idzie: nie leży, nie trzyma tortu i nikt go nie rozbiera. */
const isIdle = (state: VipState, who: number): boolean => !holds(state, who) && !lies(state, who) && !state.players.some((p) => p.dressAt >= 0 && p.dressWho === who);

/** Z kim zamieni się ubraniem: z najbliższym, który ma inny płaszcz i inną czapkę. -1, gdy nie ma z kim. */
export const dressTarget = (state: VipState, p: Player, people: readonly Person[]): number =>
  p.outAt >= 0 || state.tick < p.dressAgain ? -1 : nearest(people, p.x + p.dirX * 0.5, p.y + p.dirY * 0.5, RULES.dress.reach, (who) => isIdle(state, who) && areOther(p.look, lookOf(state, who)));
const areOther = (a: number, b: number): boolean => {
  const [mine, his] = [traitsOf(a), traitsOf(b)];
  return mine[0] !== his[0] && mine[1] !== his[1];
};

/** Zamiana ubrań. Obaj stoją i szarpią się z rękawami, a kto puści klawisz albo oberwie, ten zostaje w swoim. */
function changes(state: VipState, p: Player, player: number, input: Input, people: readonly Person[]): void {
  if (p.dressAt < 0) {
    if (!input.dress || p.dressed || p.outAt >= 0) return;
    const who = dressTarget(state, p, people);
    if (who < 0) return void state.events.push({ type: 'alone', player });
    Object.assign(p, { dressAt: state.tick, dressWho: who });
    disturb(state, who, 'dress', -1);
    state.events.push({ type: 'dress', player, who });
    return;
  }
  const who = p.dressWho;
  const done = state.tick >= p.dressAt + RULES.dress.ticks;
  if (input.dress && !done && !lies(state, who)) return;
  p.dressAt = -1;
  if (lies(state, who)) return;
  const b = disturb(state, who, 'free', done ? player : -1);
  if (!done) return;
  const his = lookOf(state, who);
  b.look = inClothesOf(his, p.look);
  p.look = inClothesOf(p.look, his);
  p.dressAgain = state.tick + RULES.dress.againTicks;
  state.events.push({ type: 'dressed', player, who });
}

/** Meldunek sztabu: następna cecha albo list od nowa, gdy ten ktoś chodzi już w czym innym. */
function report(state: VipState, p: Player, player: number): void {
  if (state.tick < p.clueAt) return;
  p.clueAt = state.tick + RULES.clue.everyTicks;
  if (!isHunted(state, player)) return;
  const fresh = isChanged(p);
  if (!fresh && p.known >= TRAITS) return;
  p.known = fresh ? 1 : p.known + 1;
  p.seen = p.look;
  state.events.push({ type: 'clue', player, known: p.known, fresh });
}

function attackActs(state: VipState, p: Player, player: number, input: Input, people: readonly Person[]): void {
  if (!canAct(state, p)) {
    p.outAt = p.dressAt = -1;
    return;
  }
  changes(state, p, player, input, people);
  if (p.dressAt >= 0) {
    p.refillAt = -1;
    return;
  }
  if (input.act && p.outAt < 0 && !p.held && p.cakes > 0 && state.tick >= p.readyAt) {
    p.outAt = state.tick;
    state.events.push({ type: 'raise', player });
  } else if (!input.act && p.outAt >= 0) {
    if (isRaised(state, p)) {
      const to = landing(p, input.x, input.y);
      const ticks = Math.max(6, Math.round((dist(p.x, p.y, to.x, to.y) / RULES.cake.speed) * TICKS_PER_SECOND));
      state.cakes.push({ by: player, x: p.x, y: p.y, toX: to.x, toY: to.y, at: state.tick, lands: state.tick + ticks });
      p.cakes--;
      p.readyAt = state.tick + RULES.cake.againTicks;
      state.events.push({ type: 'throw', player });
    } else state.events.push({ type: 'hide', player });
    p.outAt = -1;
  }
  if (input.trick && !p.tricked) {
    const who = plantTarget(state, p, people);
    if (who >= 0) {
      p.cakes--;
      disturb(state, who, 'cake', player);
      state.events.push({ type: 'plant', player, who });
    }
  }
  // Tort dobiera się samemu, wystarczy postać przy ladzie.
  if (p.cakes < RULES.cake.count && p.outAt < 0 && bakeryAt(p)) {
    if (p.refillAt < 0) p.refillAt = state.tick;
    if (state.tick >= p.refillAt + RULES.cake.refillTicks) {
      p.cakes++;
      p.refillAt = -1;
      state.events.push({ type: 'refill', player });
    }
  } else p.refillAt = -1;
}

/** Kogo pokazuje obstawa: numer z tłumu, dalej gracze, albo -1. */
export function pointed(state: VipState, p: Player, x: number, y: number, far: number, people: readonly Person[]): number {
  const near = (o: Vec) => dist(p.x, p.y, o.x, o.y) < far;
  let best = nearest(people, x, y, RULES.mark.reach, (who) => near(people[who]!) && !lies(state, who));
  let least = best < 0 ? RULES.mark.reach : dist(x, y, people[best]!.x, people[best]!.y);
  state.players.forEach((o, i) => {
    const gap = dist(x, y, o.x, o.y);
    if (!o.guard && !isJailed(state, o) && gap < least && near(o)) [best, least] = [CROWD + i, gap];
  });
  return best;
}

/** Na kogo skoczy obstawa. Gdy leci tort, skacze się pod tort, a nie na ludzi, więc nikt przy tym nie oberwie. */
export const lungeTarget = (state: VipState, p: Player, x: number, y: number, people: readonly Person[]): number => (state.cakes.length ? -1 : pointed(state, p, x, y, RULES.lunge.far, people));

function guardActs(state: VipState, p: Player, player: number, input: Input, people: readonly Person[]): void {
  if (input.trick && !p.tricked && !isLunging(state, p)) {
    const who = pointed(state, p, input.x, input.y, RULES.mark.far, people);
    if (who >= 0) {
      Object.assign(p, { mark: who, markUntil: state.tick + RULES.mark.ticks });
      state.events.push({ type: 'mark', player, who });
    }
  }
  if (!canAct(state, p)) return;
  if (p.lungeAt >= 0) p.lungeAt = -1;
  if (!input.act || p.held || state.tick < p.readyAt) return;
  const far = dist(p.x, p.y, input.x, input.y);
  const [dx, dy] = far > 0.05 ? [(input.x - p.x) / far, (input.y - p.y) / far] : [p.dirX, p.dirY];
  Object.assign(p, { lungeAt: state.tick, lungeWho: lungeTarget(state, p, input.x, input.y, people), lungeX: dx, lungeY: dy, dirX: dx, dirY: dy, stuckUntil: state.tick + RULES.lunge.ticks + standUp(p) });
  state.events.push({ type: 'lunge', player });
}
const standUp = (p: Player): number => Math.round(RULES.lunge.riseTicks * (p.fizz ? RULES.fizz.time : 1));

/** Obstawa w skoku powala tego, na kogo skoczyła. Reszta tłumu zdąży się odsunąć. */
function tackle(state: VipState, p: Player, player: number, people: readonly Person[]): void {
  if (p.lungeWho < 0) return;
  const whom = p.lungeWho - CROWD;
  const who = p.lungeWho;
  const at: Vec = whom >= 0 ? state.players[whom]! : people[who]!;
  if (dist(p.x + p.lungeX * 0.3, p.y + p.lungeY * 0.3, at.x, at.y) > RULES.lunge.reach) return;
  if (whom >= 0) {
    const o = state.players[whom]!;
    if (isJailed(state, o)) return;
    state.events.push({ type: 'caught', player, whom, wanted: p.hunt === whom, x: o.x, y: o.y });
    Object.assign(o, { jailUntil: state.tick + RULES.jailTicks, outAt: -1, vx: 0, vy: 0, jailed: o.jailed + 1 });
    if (o.dressAt >= 0) disturb(state, o.dressWho, 'free', -1);
    o.dressAt = -1;
    pay(p, p.hunt === whom ? RULES.points.wanted : RULES.points.caught);
    p.caught++;
    handOver(state, whom);
    p.lungeAt = -1;
    p.stuckUntil = state.tick + standUp(p);
  } else if (!lies(state, who)) {
    // Ktoś podrzucił mu tort albo ubrał go w swój płaszcz: tak czy inaczej obstawa dała się nabrać.
    const by = state.bystanders.find((b) => b.who === who && (hasCake(b, state.tick) || b.look >= 0))?.by ?? -1;
    state.events.push({ type: 'wrong', player, who, by, x: people[who]!.x, y: people[who]!.y });
    disturb(state, who, 'fell', -1);
    p.wrong++;
    pay(p, RULES.points.wrong);
    if (by >= 0) {
      state.players[by]!.fooled++;
      pay(state.players[by]!, RULES.points.fooled);
    }
    p.lungeAt = -1;
    p.sorryUntil = p.stuckUntil = state.tick + RULES.lunge.sorryTicks;
  }
}

/** Złapany znika z listów. Kto go szukał, dostaje tego, którego szuka najmniej osób. */
function handOver(state: VipState, whom: number): void {
  const wanted = (i: number) => state.players.filter((p) => p.guard && p.hunt === i).length;
  for (const p of state.players) {
    if (!p.guard || p.hunt !== whom) continue;
    p.hunt = -1;
    const foes = state.players.map((_, i) => i).filter((i) => !state.players[i]!.guard && i !== whom);
    const next = foes.sort((a, b) => wanted(a) - wanted(b) || a - b)[0] ?? -1;
    p.hunt = next >= 0 && wanted(next) === 0 ? next : whom;
  }
}

function move(state: VipState, p: Player, input: Input, people: readonly Person[], minister: Vec): void {
  if (isLunging(state, p)) {
    p.vx = p.lungeX * lungeReach(p);
    p.vy = p.lungeY * lungeReach(p);
  } else {
    const long = Math.sqrt(input.moveX * input.moveX + input.moveY * input.moveY);
    const speed = !canAct(state, p) || p.dressAt >= 0 || long < 0.1 ? 0 : p.outAt >= 0 || !input.run ? RULES.walk : p.guard ? RULES.guardRun : RULES.run;
    const [wx, wy] = long < 0.1 ? [0, 0] : [(input.moveX / long) * speed, (input.moveY / long) * speed];
    const soft = RULES.grip / TICKS_PER_SECOND;
    p.vx += (wx - p.vx) * soft;
    p.vy += (wy - p.vy) * soft;
    // Zamachowiec patrzy tam, gdzie idzie, tak jak każdy w tłumie. Dopiero tort obraca go do celu.
    if (p.outAt >= 0) {
      const far = dist(p.x, p.y, input.x, input.y);
      if (far > 0.05) [p.dirX, p.dirY] = [(input.x - p.x) / far, (input.y - p.y) / far];
    } else if (speed > 0) [p.dirX, p.dirY] = [input.moveX / long, input.moveY / long];
  }
  p.x += p.vx / TICKS_PER_SECOND;
  p.y += p.vy / TICKS_PER_SECOND;
  const push = (x: number, y: number, gap: number, how: number) => {
    const [dx, dy] = [p.x - x, p.y - y];
    const far = Math.sqrt(dx * dx + dy * dy);
    if (far >= gap || far < 0.001) return;
    p.x += (dx / far) * (gap - far) * how;
    p.y += (dy / far) * (gap - far) * how;
  };
  // Przez tłum da się przecisnąć, tylko wolniej. W skoku nikt nie zatrzymuje.
  if (!isLunging(state, p)) {
    for (const person of people) if (Math.abs(person.x - p.x) < 0.7 && Math.abs(person.y - p.y) < 0.7) push(person.x, person.y, 0.62, 0.12);
    for (const o of state.players) if (o !== p && !isJailed(state, o)) push(o.x, o.y, 0.7, 0.4);
  }
  push(minister.x, minister.y, RULES.minister.body + RULES.body, 1);
  for (const post of POSTS) push(post.x, post.y, post.r + RULES.body, 1);
  p.x = Math.max(-SQUARE.w + RULES.body, Math.min(SQUARE.w - RULES.body, p.x));
  p.y = Math.max(-SQUARE.h + RULES.body, Math.min(SQUARE.h - RULES.body, p.y));
}

/** Tort przelatuje nad głowami i dopiero pod koniec leci na wysokości twarzy. */
export const LOW = 2;

function fly(state: VipState, people: readonly Person[], minister: Vec): void {
  const m = state.minister;
  state.cakes = state.cakes.filter((c) => {
    const total = c.lands - c.at;
    const t = Math.min(1, (state.tick - c.at) / total);
    const far = dist(c.x, c.y, c.toX, c.toY);
    const [x, y] = [c.x + (c.toX - c.x) * t, c.y + (c.toY - c.y) * t];
    const thrower = state.players[c.by]!;
    // Obstawa łapie na garnitur wszędzie po drodze, byle nie tuż przy ręce, z której leci.
    if (far * t > 0.8) {
      const by = state.players.findIndex((p) => p.guard && dist(p.x, p.y, x, y) < (isLunging(state, p) ? RULES.cake.lunge : RULES.cake.guard));
      if (by >= 0) {
        const p = state.players[by]!;
        p.dirtyAt = state.tick;
        p.saved++;
        pay(p, RULES.points.saved);
        state.events.push({ type: 'saved', player: c.by, by });
        return false;
      }
    }
    const left = far * (1 - t);
    if (left < LOW && state.tick >= m.dirtyAt + (m.dirtyAt < 0 ? 0 : RULES.minister.wipeTicks) && dist(minister.x, minister.y, x, y) < RULES.minister.face) {
      m.splats++;
      m.dirtyAt = state.tick;
      m.waitUntil = state.tick + RULES.minister.wipeTicks;
      thrower.splats++;
      state.players.forEach((p) => !p.guard && pay(p, p === thrower ? RULES.points.splat : RULES.points.team));
      state.events.push({ type: 'splat', player: c.by, splats: m.splats });
      return false;
    }
    const who = left < LOW && far * t > 0.8 ? nearest(people, x, y, RULES.cake.crowd, () => true) : -1;
    if (who < 0 && t < 1) return true;
    state.events.push({ type: 'miss', player: c.by, x, y, who });
    return false;
  });
}

/** Miejsca od pierwszego. Przy równych punktach decyduje, ile kto zrobił sam, a potem jest remis. */
export function placesOf(state: VipState): number[] {
  const score = state.players.map((p) => p.points * 100 + p.splats + p.caught + p.saved);
  return score.map((s) => 1 + score.filter((o) => o > s).length);
}

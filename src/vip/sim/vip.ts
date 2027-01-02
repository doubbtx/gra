import { nextRandom } from '../../sim/rng.ts';
import type { Vec } from '../../sim/types.ts';
import { LOOKS, TRAITS } from '../data/look.ts';
import { CROWD, planOf, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { firstRoute, ROOF, ROUTE_COUNT, SILL, SQUARE, streetOf, windowSpot } from '../data/square.ts';
import { along, dist, falseRouteOf, isDown, isFree, ministerAt, peopleAt, routeOf, type Person } from './crowd.ts';
import { eyeOf, gateAt, heightOf, isExposed, isJailed, isOnStairs, isOnStreet, isPushed, isSwapped, spreadOf, steadyOf, trace } from './shots.ts';
import type { Box, Bystander, Input, Player, Point, Role, VipState } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, x: 0, y: 0, z: 0, run: false, act: false, trick: false, use: false };
/** W `handOn`: stawia własny karton. */
export const OWN = -2;

const freshPlayer = (): Player => ({
  x: 0, y: 0, vx: 0, vy: 0, dirX: 1, dirY: 0, guard: false, role: 'suit', look: 0, window: -1, roof: false, stairsAt: -1, house: -1, leaving: false, scopeAt: -1, seenUntil: 0, outAt: -1, readyAt: 0,
  box: false, boxAt: 0, handAt: -1, handOn: -1, checkAt: -1, checkWho: -1, known: 0, clueAt: 0, hunt: -1, lungeAt: -1, lungeWho: -1, lungeX: 0, lungeY: 0,
  stuckUntil: 0, sorryUntil: 0, downAt: -1, jailUntil: 0, shot: false, mark: -1, markUntil: 0, held: false, tricked: false, used: false, placed: false,
  points: 0, gained: 0, guards: 0, hits: 0, caught: 0, saved: 0, bombs: 0, wrong: 0, jailed: 0, fizz: false, sick: 0,
});

const freshMinister = () => ({ walked: 0, greeted: 0, waitUntil: 0, hits: 0, hitAt: -1, downAt: -1 });

export function createVip(players: number, seed: number): VipState {
  const state: VipState = {
    version: 2,
    tick: 0,
    phase: 'countdown',
    phaseAt: 0,
    phaseEndsAt: RULES.countdownTicks,
    round: 0,
    seed: seed | 0,
    routes: [],
    minister: freshMinister(),
    players: Array.from({ length: players }, freshPlayer),
    boxes: [],
    nextBox: 0,
    bystanders: [],
    rng: seed | 0,
    events: [],
  };
  // Pierwsze liczby z sąsiednich ziaren są do siebie podobne.
  for (let i = 0; i < 4; i++) nextRandom(state);
  state.routes = shuffled(state, Array.from({ length: ROUTE_COUNT }, (_, i) => i + firstRoute(players))).slice(0, RULES.rounds);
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
  for (let i = 0; i < 60; i++) {
    const x = (nextRandom(state) * 2 - 1) * (streetOf(state).w - 1);
    const y = (nextRandom(state) * 2 - 1) * (SQUARE.h - 1);
    if (isFree(streetOf(state), x, y) && ok(x, y)) return { x, y };
  }
  return { x: 0, y: -8 };
};

/** Czy w tym miejscu wolno zacząć rundę. */
export function canStart(state: VipState, player: Player, x: number, y: number): boolean {
  const start = along(routeOf(state), 0);
  return isFree(streetOf(state), x, y) && (player.guard || dist(x, y, start.x, start.y) >= RULES.startGap);
}

const isTaken = (state: VipState, window: number, by: Player): boolean => state.players.some((p) => p !== by && p.window === window && p.stairsAt < 0 && !isJailed(state, p));
/** Ilu z obstawy jest na dachach albo właśnie na nie wchodzi. */
const roofers = (state: VipState, but: Player): number => state.players.filter((p) => p !== but && p.guard && (p.roof || (p.role === 'roof' && p.stairsAt >= 0 && !p.leaving))).length;
export const hasRoofLeft = (state: VipState, p: Player): boolean => roofers(state, p) < RULES.roofs(state.players.length);

/** Nowa runda: strony, przebrania, torty na ulicy i losowe miejsca, które można jeszcze zmienić. */
function setUp(state: VipState): void {
  const guards = guardsIn(state.players.length, state.seed, state.round);
  state.minister = freshMinister();
  state.bystanders = [];
  state.boxes = [];
  const start = along(routeOf(state), 0);
  state.players.forEach((p, i) => {
    const guard = guards[i]!;
    const at = free(state, (x, y) => (guard ? dist(x, y, start.x, start.y) < 7 : dist(x, y, start.x, start.y) >= RULES.startGap));
    Object.assign(p, {
      ...at, vx: 0, vy: 0, dirX: at.x > 0 ? -1 : 1, dirY: 0, guard, role: guard ? 'suit' : 'gun', look: disguise(state), window: -1, roof: false, stairsAt: -1, house: -1, leaving: false, scopeAt: -1, seenUntil: 0, outAt: -1, readyAt: 0,
      box: false, boxAt: 0, handAt: -1, handOn: -1, checkAt: -1, checkWho: -1, known: 0, hunt: -1, lungeAt: -1, stuckUntil: 0, sorryUntil: 0, downAt: -1, jailUntil: 0, shot: false, mark: -1, markUntil: 0, placed: false, gained: 0,
    });
    if (guard) p.guards++;
  });
  // Zwykłe torty stoją przy obu możliwych trasach, więc z samego kartonu nic nie wynika.
  const roads = [routeOf(state), falseRouteOf(state)];
  for (let i = 0; i < RULES.bomb.cakes; i++) {
    const road = roads[i % 2]!;
    for (let tries = 0; tries < 12; tries++) {
      const near = along(road, road.length * (0.18 + 0.72 * nextRandom(state)));
      const side = (nextRandom(state) < 0.5 ? -1 : 1) * (0.9 + 2.2 * nextRandom(state));
      const [x, y] = [near.x - near.dirY * side, near.y + near.dirX * side];
      if (!isFree(streetOf(state), x, y, 0.5) || state.boxes.some((b) => dist(b.x, b.y, x, y) < 2.2)) continue;
      state.boxes.push({ id: state.nextBox++, by: -1, x, y, firedAt: -1 });
      break;
    }
  }
}

/** Listy gończe dostaje ten, kto jest na ulicy, i to na kogoś, kto też na niej jest. */
function hand(state: VipState): void {
  const foes = shuffled(state, state.players.flatMap((p, i) => (!p.guard && p.window < 0 ? [i] : [])));
  const rest = shuffled(state, state.players.flatMap((p, i) => (!p.guard && p.window >= 0 ? [i] : [])));
  const list = [...foes, ...rest];
  state.players.filter((p) => p.guard && p.role !== 'roof').forEach((p, i) => (p.hunt = list[i % list.length] ?? -1));
}

/** Czy ktoś z obstawy ma list na tego zamachowca. */
export const isHunted = (state: VipState, player: number): boolean => state.players.some((p) => p.guard && p.hunt === player);

const disguise = (state: VipState): number => Math.floor(nextRandom(state) * LOOKS);

export const isLunging = (state: VipState, p: Player): boolean => p.lungeAt >= 0 && state.tick < p.lungeAt + RULES.lunge.ticks;
/** Czy może się teraz ruszać i coś robić. */
export const canAct = (state: VipState, p: Player): boolean => !isJailed(state, p) && !isLunging(state, p) && !isOnStairs(p) && state.tick >= p.stuckUntil;
export const raiseTicks = (p: Player): number => Math.round(RULES.gun.raiseTicks * (p.fizz ? RULES.fizz.time : 1));
/** Pistolet jest już uniesiony, a nie dopiero wyciągany. */
export const isRaised = (state: VipState, p: Player): boolean => p.outAt >= 0 && state.tick >= p.outAt + raiseTicks(p);
export const rangeOf = (p: Player): number => RULES.gun.range * (p.fizz ? RULES.fizz.range : 1);
export const lungeReach = (p: Player): number => (p.fizz ? RULES.lunge.speed * RULES.fizz.range : RULES.lunge.speed);
export const livesOf = (state: VipState): number => RULES.lives(state.players.length);
/** Własny karton, który stoi najbliżej ministra i jeszcze nie piszczy. Ten wybuchnie. */
export function ownBox(state: VipState, player: number): Box | undefined {
  const m = ministerAt(state);
  let best: Box | undefined;
  for (const b of state.boxes) if (b.by === player && b.firedAt < 0 && (!best || dist(b.x, b.y, m.x, m.y) < dist(best.x, best.y, m.x, m.y))) best = b;
  return best;
}

const pay = (p: Player, points: number): void => {
  p.points += points;
  p.gained += points;
};

/** Zapisuje, że ktoś z tłumu leży albo szuka dowodu po kieszeniach. Potem rusza dalej tą samą drogą, tylko spóźniony. */
function disturb(state: VipState, who: number, what: 'fell' | 'check' | 'free'): void {
  let b = state.bystanders.find((x) => x.who === who);
  if (!b) state.bystanders.push((b = { who, delay: 0, fellAt: -1, checkAt: -1 }));
  const passed = (from: number, ticks: number) => (from < 0 ? 0 : Math.min(ticks, state.tick - from));
  b.delay += passed(b.fellAt, RULES.lunge.lieTicks) + passed(b.checkAt, RULES.check.ticks);
  b.fellAt = what === 'fell' ? state.tick : -1;
  b.checkAt = what === 'check' ? state.tick : -1;
}

const lies = (state: VipState, who: number): boolean => state.bystanders.some((b: Bystander) => b.who === who && isDown(b, state.tick));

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
    p.used = inputs[i]!.use;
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
    go(state, 'plan', planOf(0));
    events.push({ type: 'go' }, { type: 'plan', round: state.round });
  } else if (state.phase === 'plan') {
    go(state, 'play', streetOf(state).playTicks);
    hand(state);
    for (const p of state.players) Object.assign(p, { stuckUntil: state.tick + p.sick * RULES.soupTicks, clueAt: state.tick + RULES.clue.firstTicks, readyAt: p.window >= 0 ? state.tick + RULES.rifle.firstTicks : 0 });
    events.push({ type: 'arrive' });
  } else if (state.phase === 'play') {
    finish(state);
  } else if (state.round + 1 < RULES.rounds) {
    state.round++;
    setUp(state);
    go(state, 'plan', planOf(state.round));
    events.push({ type: 'plan', round: state.round });
  } else {
    go(state, 'over', 0);
    events.push({ type: 'over' });
  }
}

/** Koniec spaceru: wstęga przecięta, minister ma dość albo skończył się czas. */
function finish(state: VipState): void {
  for (const p of state.players) Object.assign(p, { outAt: -1, lungeAt: -1, scopeAt: -1, checkAt: -1, handAt: -1 });
  go(state, 'tally', RULES.tallyTicks);
  state.events.push({ type: 'tally' });
}

/** Wybieranie miejsca i roli. Okno i dach poznaje się po wysokości wskazanego punktu, a na ulicy decyduje przycisk. */
function plan(state: VipState, inputs: readonly Input[]): void {
  state.players.forEach((p, i) => {
    const input = inputs[i]!;
    if (!input.act && !input.trick) return;
    const pick = pickAt(state, p, input);
    if (!pick) return;
    if ((input.act && !p.held) || (input.trick && !p.tricked)) state.events.push({ type: 'placed', player: i });
    state.boxes = state.boxes.filter((b) => b.by !== i);
    Object.assign(p, { ...pick, placed: true, box: pick.role === 'bomb', house: pick.window >= 0 ? streetOf(state).windows[pick.window]!.house : -1 });
    if (pick.role !== 'bomb') return;
    state.boxes.push({ id: state.nextBox++, by: i, x: pick.x, y: pick.y, firedAt: -1 });
    // Sam staje krok dalej, żeby nie deptać po kartonie.
    for (const [dx, dy] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]] as const) if (isFree(streetOf(state), pick.x + dx, pick.y + dy)) return void Object.assign(p, { x: pick.x + dx, y: pick.y + dy });
  });
}

type Pick = { role: Role; x: number; y: number; window: number; roof: boolean };
/** Co wybierze gracz, który przed rundą wskaże ten punkt, albo null, gdy tam nie wolno. */
export function pickAt(state: VipState, p: Player, { x, y, z, act }: Input): Pick | null {
  if (z > 2) {
    if (p.guard) return hasRoofLeft(state, p) && Math.abs(x) < streetOf(state).w - 1 ? { role: 'roof', x, y: (y < 0 ? -1 : 1) * (SQUARE.h + 1), window: -1, roof: true } : null;
    let best = -1;
    streetOf(state).windows.forEach((w, i) => {
      const at = windowSpot(streetOf(state), i);
      if (at.side * y > 0 && Math.abs(w.x - x) < 1.6 && Math.abs(w.z - z) < 1.6 && !isTaken(state, i, p)) best = i;
    });
    return best < 0 ? null : { role: 'window', x: windowSpot(streetOf(state), best).x, y: windowSpot(streetOf(state), best).y, window: best, roof: false };
  }
  if (!canStart(state, p, x, y)) return null;
  return { role: p.guard ? (act ? 'suit' : 'plain') : act ? 'gun' : 'bomb', x, y, window: -1, roof: false };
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
    if (isOnStairs(p)) return climb(state, p, i);
    if (p.downAt >= 0 && state.tick >= p.stuckUntil) p.downAt = -1;
    if (p.window >= 0 || p.roof) aloft(state, p, i, input, people);
    else {
      if (!p.guard) attackActs(state, p, i, input, people);
      else guardActs(state, p, i, input, people);
      if (isOnStreet(state, p)) hands(state, p, i, input);
      if (!p.guard && isOnStreet(state, p)) report(state, p, i);
    }
    if (isJailed(state, p) || isOnStairs(p)) return;
    move(state, p, input, people, minister);
    if (isLunging(state, p)) tackle(state, p, i, people);
  });
  explode(state, people, minister);
}

function walkMinister(state: VipState): void {
  const m = state.minister;
  if (state.tick < m.waitUntil) return;
  if (m.hits >= livesOf(state)) {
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
  const clean = m.hits === 0;
  for (const p of state.players) if (p.guard) pay(p, RULES.points.reach + (clean ? RULES.points.clean : 0));
  state.events.push({ type: 'ribbon', clean });
  finish(state);
}

/** Złapany albo zastrzelony wraca w innym przebraniu i z innej strony: strzelec w oknie innej kamienicy, a reszta daleko od ministra. */
function comeBack(state: VipState, p: Player, player: number): void {
  if (state.tick !== p.jailUntil) return;
  const m = ministerAt(state);
  const windows = p.role === 'window' ? shuffled(state, streetOf(state).windows.map((_, i) => i).filter((i) => streetOf(state).windows[i]!.house !== p.house && !isTaken(state, i, p))) : [];
  const at = windows.length ? windowSpot(streetOf(state), windows[0]!) : free(state, (x, y) => dist(x, y, m.x, m.y) > 11 && !state.players.some((o) => o.guard && dist(x, y, o.x, o.y) < 5));
  Object.assign(p, {
    x: at.x, y: at.y, vx: 0, vy: 0, look: disguise(state), known: 0, clueAt: state.tick + RULES.clue.firstTicks, window: windows[0] ?? -1, house: windows.length ? streetOf(state).windows[windows[0]!]!.house : -1,
    outAt: -1, scopeAt: -1, readyAt: state.tick, box: p.role === 'bomb', handAt: -1, stuckUntil: 0, downAt: -1,
  });
  state.events.push({ type: 'back', player });
}

/** Na schodach: po chwili jest się na górze albo z powrotem na ulicy. Obstawa po drodze wyprasza strzelców z tej kamienicy. */
function climb(state: VipState, p: Player, player: number): void {
  if (state.tick < p.stairsAt + (p.leaving ? RULES.gate.outTicks : RULES.gate.upTicks)) return;
  const house = streetOf(state).houses[p.house]!;
  p.stairsAt = -1;
  let up = false;
  if (!p.leaving && p.guard) {
    state.players.forEach((o, i) => {
      if (!o.guard && o.window >= 0 && o.house === p.house && !isJailed(state, o) && !isOnStairs(o)) seize(state, p, player, i);
    });
    if (p.role === 'roof') {
      up = hasRoofLeft(state, p);
      if (up) Object.assign(p, { roof: true, x: house.x, y: house.side * (SQUARE.h + 1) });
    }
  } else if (!p.leaving) {
    const window = streetOf(state).windows.findIndex((w, i) => w.house === p.house && !isTaken(state, i, p));
    up = window >= 0;
    if (up) Object.assign(p, { window, x: windowSpot(streetOf(state), window).x, y: windowSpot(streetOf(state), window).y });
    else state.events.push({ type: 'full', player });
  }
  if (!up) Object.assign(p, { window: -1, roof: false, x: house.x, y: house.side * (SQUARE.h - 0.6), dirX: 0, dirY: -house.side });
  Object.assign(p, { vx: 0, vy: 0, readyAt: Math.max(p.readyAt, state.tick + 12) });
  state.events.push({ type: 'arrived', player });
}

function enter(state: VipState, p: Player, player: number, house: number, leaving: boolean): void {
  const { x, side } = streetOf(state).houses[house]!;
  Object.assign(p, { stairsAt: state.tick, house, leaving, scopeAt: -1, seenUntil: 0, outAt: -1, checkAt: -1, handAt: -1, lungeAt: -1, vx: 0, vy: 0, x, y: side * (SQUARE.h + 0.4), ...(leaving ? { window: -1, roof: false } : {}) });
  state.events.push({ type: 'stairs', player, house });
}

/** Strzelec w oknie i snajper na dachu: luneta, strzał i zejście na dół. */
function aloft(state: VipState, p: Player, player: number, input: Input, people: readonly Person[]): void {
  if (!canAct(state, p)) return void (p.scopeAt = -1);
  if (input.use && !p.used) {
    const near = p.roof ? streetOf(state).houses.reduce((best, h, i) => (h.side * p.y > 0 && (best < 0 || Math.abs(h.x - p.x) < Math.abs(streetOf(state).houses[best]!.x - p.x)) ? i : best), -1) : p.house;
    return enter(state, p, player, near, true);
  }
  // Z lunetą przy oku na dachu stoi się w miejscu, bo inaczej mierzy się od nowa.
  const walks = p.roof && input.moveX * input.moveX + input.moveY * input.moveY > 0.01;
  if (input.trick && !walks) {
    if (p.scopeAt < 0) {
      p.scopeAt = state.tick;
      state.events.push({ type: 'scope', player });
    }
  } else p.scopeAt = -1;
  const eye = eyeOf(state, p);
  const far = dist(eye.x, eye.y, input.x, input.y);
  if (far > 0.2) [p.dirX, p.dirY] = [(input.x - eye.x) / far, (input.y - eye.y) / far];
  if (p.scopeAt >= 0 && input.act && !p.held && state.tick >= p.readyAt) {
    const spread = spreadOf(p, steadyOf(state, p));
    const [dx, dy, dz] = [input.x - eye.x, input.y - eye.y, input.z - eye.z];
    const long = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    const off = () => (nextRandom(state) * 2 - 1) * spread * long;
    const aside = off();
    const to = { x: input.x - p.dirY * aside, y: input.y + p.dirX * aside, z: input.z + off() };
    fire(state, p, player, to, RULES.rifle.far, people, true);
    p.readyAt = state.tick + Math.round(RULES.rifle.reloadTicks[p.roof ? 'roof' : 'window'] * (p.fizz ? RULES.fizz.time : 1));
    p.seenUntil = state.tick + RULES.rifle.exposedTicks;
  } else if (p.window >= 0 && p.scopeAt < 0 && Math.abs(input.moveX) > 0.5) {
    const other = streetOf(state).windows.findIndex((w, i) => w.house === p.house && (w.x - p.x) * input.moveX > 0.1 && !isTaken(state, i, p));
    if (other >= 0) Object.assign(p, { window: other, x: windowSpot(streetOf(state), other).x, stuckUntil: state.tick + RULES.gate.shiftTicks, seenUntil: 0 });
  }
}

/** Strzał z karabinu albo z pistoletu i wszystko, co z niego wynika. */
function fire(state: VipState, p: Player, player: number, to: { x: number; y: number; z: number }, reach: number, people: readonly Person[], rifle: boolean): void {
  const from = eyeOf(state, p);
  const hit = trace(state, player, from, to, reach, people);
  if (p.guard && rifle) scare(state, from, hit.at);
  state.events.push({ type: 'shot', player, from, to: hit.at, target: hit.target, who: hit.who, rifle });
  const { points } = RULES;
  if (hit.target === 'minister') return strike(state, player, false);
  if (hit.target !== 'person') return;
  if (hit.who < CROWD) {
    const { x, y } = people[hit.who]!;
    disturb(state, hit.who, 'fell');
    state.events.push({ type: 'civil', player, who: hit.who, x, y });
    p.wrong++;
    pay(p, p.guard ? points.civil : points.stray);
    if (p.guard) p.sorryUntil = p.stuckUntil = state.tick + RULES.lunge.sorryTicks;
    return;
  }
  const whom = hit.who - CROWD;
  const o = state.players[whom]!;
  if (o.guard === p.guard) {
    knock(state, o, RULES.shotTicks);
    return pay(p, points.stray);
  }
  if (p.guard) {
    state.events.push({ type: 'killed', player, whom, x: o.x, y: o.y, z: from.z });
    p.caught++;
    pay(p, points.shot);
    return vanish(state, whom, true);
  }
  // Kto stał między lufą a ministrem, ten go osłonił.
  const shield = trace(state, player, from, to, reach, people, whom).target === 'minister';
  knock(state, o, RULES.shotTicks);
  if (shield) {
    o.saved++;
    pay(o, points.saved);
    state.events.push({ type: 'saved', player, by: whom });
  } else {
    state.events.push({ type: 'killed', player, whom, x: o.x, y: o.y, z: from.z });
    pay(p, points.guard);
  }
}

/** Kto w oknie usłyszy kulę koło ucha, ten chowa się pod parapet i mierzy potem od nowa. */
function scare(state: VipState, from: Point, to: Point): void {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const long = dx * dx + dy * dy + dz * dz || 1;
  state.players.forEach((o) => {
    if (!isExposed(state, o)) return;
    const eye = { x: o.x, y: o.y, z: heightOf(state, o) + SILL.eye };
    const t = Math.max(0, Math.min(1.1, ((eye.x - from.x) * dx + (eye.y - from.y) * dy + (eye.z - from.z) * dz) / long));
    const [ax, ay, az] = [from.x + dx * t - eye.x, from.y + dy * t - eye.y, from.z + dz * t - eye.z];
    if (ax * ax + ay * ay + az * az < RULES.rifle.scare.gap * RULES.rifle.scare.gap) Object.assign(o, { scopeAt: -1, seenUntil: 0, stuckUntil: Math.max(o.stuckUntil, state.tick + RULES.rifle.scare.ticks) });
  });
}

/** Kula albo wybuch w ministra: następny sobowtór. */
function strike(state: VipState, player: number, bomb: boolean): void {
  const m = state.minister;
  Object.assign(m, { hits: m.hits + 1, hitAt: state.tick, downAt: -1, waitUntil: state.tick + RULES.minister.swapTicks });
  state.players[player]!.hits++;
  state.players.forEach((p, i) => !p.guard && pay(p, i === player ? RULES.points.hit : RULES.points.team));
  state.events.push({ type: 'hit', player, left: livesOf(state) - m.hits, bomb });
}

/** Leży i nic nie może, ale zostaje na swoim miejscu. */
function knock(state: VipState, p: Player, ticks: number): void {
  Object.assign(p, { downAt: state.tick, stuckUntil: state.tick + ticks, scopeAt: -1, outAt: -1, checkAt: -1, handAt: -1, lungeAt: -1 });
}

/** Zamachowiec znika z ulicy razem ze swoją bombą. */
function vanish(state: VipState, whom: number, shot: boolean): void {
  const o = state.players[whom]!;
  if (o.checkAt >= 0) o.checkAt = -1;
  Object.assign(o, { jailUntil: state.tick + RULES.jailTicks, shot, outAt: -1, scopeAt: -1, seenUntil: 0, stairsAt: -1, handAt: -1, box: false, window: -1, vx: 0, vy: 0, jailed: o.jailed + 1 });
  state.boxes = state.boxes.filter((b) => b.by !== whom || b.firedAt >= 0);
  handOver(state, whom);
}

function seize(state: VipState, p: Player, player: number, whom: number): void {
  const o = state.players[whom]!;
  const wanted = p.hunt === whom;
  state.events.push({ type: 'caught', player, whom, wanted, x: o.x, y: o.y });
  p.caught++;
  pay(p, wanted ? RULES.points.wanted : RULES.points.caught);
  vanish(state, whom, false);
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

/** Meldunek sztabu: następna cecha zamachowca, który chodzi po ulicy. */
function report(state: VipState, p: Player, player: number): void {
  if (state.tick < p.clueAt) return;
  p.clueAt = state.tick + RULES.clue.everyTicks;
  if (!isHunted(state, player) || p.known >= TRAITS) return;
  p.known++;
  state.events.push({ type: 'clue', player, known: p.known });
}

/** Zamachowiec na ulicy. Strzelec bez okna nie ma czym strzelać. */
function attackActs(state: VipState, p: Player, player: number, input: Input, people: readonly Person[]): void {
  if (!canAct(state, p)) return void (p.outAt = -1);
  if (p.role === 'gun') {
    if (input.act && p.outAt < 0 && !p.held && state.tick >= p.readyAt) {
      p.outAt = state.tick;
      state.events.push({ type: 'raise', player });
    } else if (!input.act && p.outAt >= 0) {
      if (isRaised(state, p)) {
        fire(state, p, player, { x: input.x, y: input.y, z: 1.35 }, rangeOf(p), people, false);
        p.readyAt = state.tick + RULES.gun.againTicks;
      } else state.events.push({ type: 'hide', player });
      p.outAt = -1;
    }
  }
  if (p.role === 'bomb') {
    const box = ownBox(state, player);
    if (box && input.act && !p.held && p.handAt < 0 && dist(p.x, p.y, box.x, box.y) < RULES.bomb.reach) {
      box.firedAt = state.tick;
      state.events.push({ type: 'fire', player });
    }
    if (!p.box && state.tick >= p.boxAt && state.boxes.filter((b) => b.by === player).length < RULES.bomb.most) {
      p.box = true;
      state.events.push({ type: 'box', player });
    }
  }
}

/** Karton pod ręką: obstawie każdy, a zamachowcowi tylko własny. `OWN` to miejsce na postawienie swojego, a -1 to nic. */
export function handTarget(state: VipState, p: Player, player: number): number {
  if (!p.guard && p.role !== 'bomb') return -1;
  if (!p.guard && p.box) return state.boxes.filter((b) => b.by === player).length < RULES.bomb.most && isFree(streetOf(state), p.x + p.dirX * 0.7, p.y + p.dirY * 0.7, 0.3) ? OWN : -1;
  let [best, least] = [-1, RULES.bomb.grab as number];
  for (const b of state.boxes) {
    const far = dist(p.x, p.y, b.x, b.y);
    if (far < least && b.firedAt < 0 && (p.guard || b.by === player)) [best, least] = [b.id, far];
  }
  return best;
}

/** Klawisz E na ulicy: karton albo brama. */
function hands(state: VipState, p: Player, player: number, input: Input): void {
  if (!canAct(state, p) || p.outAt >= 0) return void (p.handAt = -1);
  if (p.handAt < 0) {
    if (!input.use || p.used) return;
    const on = handTarget(state, p, player);
    if (on !== -1) return void Object.assign(p, { handAt: state.tick, handOn: on });
    const house = gateAt(state, p);
    if (house >= 0 && (p.guard || p.role === 'window')) enter(state, p, player, house, false);
    return;
  }
  if (!input.use || handTarget(state, p, player) !== p.handOn) return void (p.handAt = -1);
  if (state.tick < p.handAt + handTicks(p)) return;
  p.handAt = -1;
  if (p.handOn === OWN) {
    const [x, y] = [p.x + p.dirX * 0.7, p.y + p.dirY * 0.7];
    state.boxes.push({ id: state.nextBox++, by: player, x, y, firedAt: -1 });
    p.box = false;
    state.events.push({ type: 'drop', player, x, y });
    return;
  }
  const box = state.boxes.find((b) => b.id === p.handOn)!;
  state.boxes = state.boxes.filter((b) => b !== box);
  if (!p.guard) {
    p.box = true;
    state.events.push({ type: 'pick', player });
    return;
  }
  if (box.by >= 0) {
    state.players[box.by]!.boxAt = state.tick + RULES.bomb.againTicks;
    p.bombs++;
    pay(p, RULES.points.bomb);
  }
  state.events.push({ type: 'carried', player, by: box.by, x: box.x, y: box.y });
}
export const handTicks = (p: Player): number => Math.round((p.guard ? RULES.bomb.carryTicks : RULES.bomb.dropTicks) * (p.fizz ? RULES.fizz.time : 1));

function explode(state: VipState, people: readonly Person[], minister: Vec): void {
  for (const b of state.boxes) {
    if (b.firedAt < 0 || state.tick < b.firedAt + RULES.bomb.fuseTicks) continue;
    const { blast, knockTicks, againTicks } = RULES.bomb;
    state.players[b.by]!.boxAt = state.tick + againTicks;
    state.events.push({ type: 'blast', player: b.by, x: b.x, y: b.y });
    people.forEach((p, who) => dist(p.x, p.y, b.x, b.y) < blast && !lies(state, who) && disturb(state, who, 'fell'));
    for (const p of state.players) if (isOnStreet(state, p) && dist(p.x, p.y, b.x, b.y) < blast) knock(state, p, knockTicks);
    if (!isSwapped(state) && dist(minister.x, minister.y, b.x, b.y) < blast) strike(state, b.by, true);
  }
  state.boxes = state.boxes.filter((b) => b.firedAt < 0 || state.tick < b.firedAt + RULES.bomb.fuseTicks);
}

/** Kogo pokazuje obstawa: numer z tłumu, dalej gracze, albo -1. */
export function pointed(state: VipState, p: Player, x: number, y: number, far: number, people: readonly Person[]): number {
  const near = (o: Vec) => dist(p.x, p.y, o.x, o.y) < far;
  let best = nearest(people, x, y, RULES.mark.reach, (who) => near(people[who]!) && !lies(state, who));
  let least = best < 0 ? RULES.mark.reach : dist(x, y, people[best]!.x, people[best]!.y);
  state.players.forEach((o, i) => {
    const gap = dist(x, y, o.x, o.y);
    if (!o.guard && isOnStreet(state, o) && gap < least && near(o)) [best, least] = [CROWD + i, gap];
  });
  return best;
}

/** Czy człowiek w garniturze może teraz położyć ministra na ziemi. */
export function canPush(state: VipState, p: Player): boolean {
  const m = state.minister;
  const at = ministerAt(state);
  const { downTicks, againTicks } = RULES.minister;
  return p.role === 'suit' && dist(p.x, p.y, at.x, at.y) < 2.6 && !isSwapped(state) && (m.downAt < 0 || state.tick >= m.downAt + downTicks + againTicks);
}

function guardActs(state: VipState, p: Player, player: number, input: Input, people: readonly Person[]): void {
  if (input.trick && !p.tricked && !isLunging(state, p)) {
    if (p.role === 'plain') {
      const who = pointed(state, p, input.x, input.y, RULES.mark.far, people);
      if (who >= 0) {
        Object.assign(p, { mark: who, markUntil: state.tick + RULES.mark.ticks });
        state.events.push({ type: 'mark', player, who });
      }
    } else if (canAct(state, p) && canPush(state, p)) {
      Object.assign(state.minister, { downAt: state.tick, waitUntil: Math.max(state.minister.waitUntil, state.tick + RULES.minister.downTicks) });
      p.stuckUntil = state.tick + Math.round(RULES.minister.downTicks * 0.6);
      state.events.push({ type: 'push', player });
      return;
    }
  }
  if (!canAct(state, p)) return void (p.checkAt = isLunging(state, p) ? p.checkAt : -1);
  if (p.lungeAt >= 0) p.lungeAt = -1;
  if (p.role === 'plain') return inspect(state, p, player, input, people);
  if (!input.act || p.held || state.tick < p.readyAt) return;
  const far = dist(p.x, p.y, input.x, input.y);
  const [dx, dy] = far > 0.05 ? [(input.x - p.x) / far, (input.y - p.y) / far] : [p.dirX, p.dirY];
  Object.assign(p, { lungeAt: state.tick, lungeWho: pointed(state, p, input.x, input.y, RULES.lunge.far, people), lungeX: dx, lungeY: dy, dirX: dx, dirY: dy, handAt: -1, stuckUntil: state.tick + RULES.lunge.ticks + standUp(p) });
  state.events.push({ type: 'lunge', player });
}
const standUp = (p: Player): number => Math.round(RULES.lunge.riseTicks * (p.fizz ? RULES.fizz.time : 1));
export const checkTicks = (p: Player): number => Math.round(RULES.check.ticks * (p.fizz ? RULES.fizz.time : 1));

const placeOf = (state: VipState, who: number, people: readonly Person[]): Vec => (who < CROWD ? people[who]! : state.players[who - CROWD]!);

/** Tajniak prosi o dokumenty. Człowiek z tłumu stoi i szuka, a zamachowiec może jeszcze uciec. */
function inspect(state: VipState, p: Player, player: number, input: Input, people: readonly Person[]): void {
  const { check } = RULES;
  if (p.checkAt < 0) {
    if (!input.act || p.held || state.tick < p.readyAt) return;
    const who = pointed(state, p, input.x, input.y, check.reach, people);
    if (who < 0) return;
    Object.assign(p, { checkAt: state.tick, checkWho: who });
    if (who < CROWD) disturb(state, who, 'check');
    state.events.push({ type: 'check', player, who });
    return;
  }
  const who = p.checkWho;
  const at = placeOf(state, who, people);
  const gone = who >= CROWD && !isOnStreet(state, state.players[who - CROWD]!);
  const done = state.tick >= p.checkAt + checkTicks(p);
  if (input.act && !done && !gone && dist(p.x, p.y, at.x, at.y) < check.keep) return;
  Object.assign(p, { checkAt: -1, readyAt: state.tick + check.againTicks });
  if (who < CROWD && !lies(state, who)) disturb(state, who, 'free');
  if (!done || gone) return;
  if (who >= CROWD) return seize(state, p, player, who - CROWD);
  state.events.push({ type: 'papers', player, who });
}

/** Człowiek w garniturze powala tego, na kogo skoczył. Reszta tłumu zdąży się odsunąć. */
function tackle(state: VipState, p: Player, player: number, people: readonly Person[]): void {
  const who = p.lungeWho;
  if (who < 0) return;
  const at = placeOf(state, who, people);
  if (dist(p.x + p.lungeX * 0.3, p.y + p.lungeY * 0.3, at.x, at.y) > RULES.lunge.reach) return;
  if (who >= CROWD) {
    if (!isOnStreet(state, state.players[who - CROWD]!)) return;
    seize(state, p, player, who - CROWD);
    p.lungeAt = -1;
    p.stuckUntil = state.tick + standUp(p);
  } else if (!lies(state, who)) {
    state.events.push({ type: 'wrong', player, who, x: at.x, y: at.y });
    disturb(state, who, 'fell');
    p.wrong++;
    pay(p, RULES.points.wrong);
    p.lungeAt = -1;
    p.sorryUntil = p.stuckUntil = state.tick + RULES.lunge.sorryTicks;
  }
}

/** Złapany znika z listów. Kto go szukał, dostaje tego, którego szuka najmniej osób. */
function handOver(state: VipState, whom: number): void {
  state.players[whom]!.known = 0;
  const wanted = (i: number) => state.players.filter((p) => p.guard && p.hunt === i).length;
  for (const p of state.players) {
    if (!p.guard || p.hunt !== whom) continue;
    p.hunt = -1;
    const foes = state.players.map((_, i) => i).filter((i) => !state.players[i]!.guard && i !== whom && state.players[i]!.window < 0);
    const next = foes.sort((a, b) => wanted(a) - wanted(b) || a - b)[0] ?? -1;
    p.hunt = next >= 0 && wanted(next) === 0 ? next : whom;
  }
}

function move(state: VipState, p: Player, input: Input, people: readonly Person[], minister: Vec): void {
  if (p.window >= 0) return void Object.assign(p, { vx: 0, vy: 0 });
  if (isLunging(state, p)) {
    p.vx = p.lungeX * lungeReach(p);
    p.vy = p.lungeY * lungeReach(p);
  } else {
    const long = Math.sqrt(input.moveX * input.moveX + input.moveY * input.moveY);
    const busy = p.handAt >= 0 || p.scopeAt >= 0;
    const speed = !canAct(state, p) || busy || long < 0.1 ? 0 : p.outAt >= 0 || p.checkAt >= 0 || !input.run ? RULES.walk : p.guard && p.role !== 'plain' ? RULES.guardRun : RULES.run;
    const [wx, wy] = long < 0.1 ? [0, 0] : [(input.moveX / long) * speed, (input.moveY / long) * speed];
    const soft = RULES.grip / TICKS_PER_SECOND;
    p.vx += (wx - p.vx) * soft;
    p.vy += (wy - p.vy) * soft;
    // Każdy patrzy tam, gdzie idzie, tak jak tłum. Dopiero pistolet albo kontrola obraca go do celu.
    if (p.outAt >= 0 || p.checkAt >= 0) {
      const far = dist(p.x, p.y, input.x, input.y);
      if (far > 0.05) [p.dirX, p.dirY] = [(input.x - p.x) / far, (input.y - p.y) / far];
    } else if (speed > 0) [p.dirX, p.dirY] = [input.moveX / long, input.moveY / long];
  }
  p.x += p.vx / TICKS_PER_SECOND;
  p.y += p.vy / TICKS_PER_SECOND;
  if (p.roof) {
    const side = p.y < 0 ? -1 : 1;
    p.x = Math.max(-25.5, Math.min(25.5, p.x));
    p.y = side * Math.max(SQUARE.h + ROOF.from, Math.min(SQUARE.h + ROOF.to, p.y * side));
    return;
  }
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
    for (const o of state.players) if (o !== p && isOnStreet(state, o)) push(o.x, o.y, 0.7, 0.4);
  }
  if (!isPushed(state) && !isSwapped(state)) push(minister.x, minister.y, RULES.minister.body + RULES.body, 1);
  for (const post of streetOf(state).posts) push(post.x, post.y, post.r + RULES.body, 1);
  p.x = Math.max(-streetOf(state).w + RULES.body, Math.min(streetOf(state).w - RULES.body, p.x));
  p.y = Math.max(-SQUARE.h + RULES.body, Math.min(SQUARE.h - RULES.body, p.y));
}

/** Miejsca od pierwszego. Przy równych punktach decyduje, ile kto zrobił sam, a potem jest remis. */
export function placesOf(state: VipState): number[] {
  const score = state.players.map((p) => p.points * 100 + p.hits + p.caught + p.saved + p.bombs);
  return score.map((s) => 1 + score.filter((o) => o > s).length);
}

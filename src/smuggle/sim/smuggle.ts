import { nextRandom } from '../../sim/rng.ts';
import { BOOZE, DRAWN, ITEMS, KILOS, ORDERS, RULES, SOCKS, TRAP, type Order, type Rates } from '../data/rules.ts';
import type { Input, Player, SmuggleState } from './types.ts';

/** W polu `open`: gracz zdecydował, że niczego nie otworzy. */
export const NOBODY = 15;
export const IDLE_INPUT: Input = { turn: 0, item: 0, pack: false, whom: 0, open: false, nose: 0, sniff: false };

export function createSmuggle(players: number, seed: number): SmuggleState {
  const holder = { rng: seed | 0 };
  const drawn = [...DRAWN];
  for (let i = drawn.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(holder) * (i + 1));
    [drawn[i], drawn[j]] = [drawn[j]!, drawn[i]!];
  }
  const orders: Order[] = ['normal', ...drawn.slice(0, RULES.rounds - 2), 'last'];
  return {
    version: 1,
    tick: 0,
    phase: 'countdown',
    phaseAt: 0,
    phaseEndsAt: RULES.countdownTicks,
    round: 0,
    orders,
    queue: [],
    players: Array.from({ length: players }, () => ({ item: -1, kilos: [0, 0, 0], open: -1, sniff: -1, dogs: RULES.dogs, gained: 0, money: 0, history: [], found: 0, fooled: 0, smuggled: 0, sick: 0, lined: false })),
    rng: holder.rng,
    events: [],
  };
}

export const orderOf = ({ orders, round }: Pick<SmuggleState, 'orders' | 'round'>): Order => orders[round]!;
export const ratesOf = (state: Pick<SmuggleState, 'orders' | 'round'>): Rates => ORDERS[orderOf(state)];
/** Numer kursu w rozkazie. Zero to rozkaz pusty. */
export const turnOf = (state: Pick<SmuggleState, 'round'>): number => state.round + 1;
/** Czy ta walizka brzęczy na taśmie. Gdy taśma jest naoliwiona, nie wiadomo o żadnej. */
export const rattles = (state: SmuggleState, player: number): boolean => ratesOf(state).loud && state.players[player]!.item > SOCKS;
/** Ile waży walizka na taśmie. */
export const weightOf = ({ item, kilos }: Pick<Player, 'item' | 'kilos'>): number => kilos[Math.max(0, item)]!;
/** Czy walizki już stoją i można wybierać. */
export const canChoose = (state: SmuggleState): boolean => state.phase === 'control' && state.tick >= state.phaseAt + RULES.beltTicks;

/** Miejsca 1, 2, 3… Kto ma tyle samo pieniędzy, dzieli miejsce. */
export const placesOf = ({ players }: SmuggleState): number[] => players.map((p) => 1 + players.filter((other) => other.money > p.money).length);

/** Tyle złotych bierze każdy z tych, którzy razem otworzyli bimber. */
export const shareOf = (booze: number, openers: number): number => Math.floor(booze / Math.max(1, openers));

/** Kto otworzył walizkę tego gracza. */
export const openersOf = (state: SmuggleState, owner: number): number[] => state.players.flatMap((p, id) => (id !== owner && p.open === owner ? [id] : []));

/** Kto ile dostaje, gdy otwiera się walizka gracza. */
export function flowOf(state: SmuggleState, owner: number): { player: number; money: number }[] {
  const rates = ratesOf(state);
  const { item, lined } = state.players[owner]!;
  const by = openersOf(state, owner);
  if (item === BOOZE) {
    if (!by.length) return [{ player: owner, money: rates.booze }];
    const share = shareOf(rates.booze, by.length);
    return [...(lined ? [{ player: owner, money: RULES.lined.keeps }] : []), ...by.map((player) => ({ player, money: share }))];
  }
  if (item === TRAP) return by.length ? [{ player: owner, money: rates.trap * by.length }, ...by.map((player) => ({ player, money: -rates.trap }))] : [];
  return [{ player: owner, money: rates.socks - (lined ? RULES.lined.socks : 0) }];
}

/** Tick, w którym podczas okazania otwiera się walizka gracza. Skarpety otwierają się wszystkie naraz. */
export function opensAt(state: SmuggleState, owner: number): number {
  const { queue, players, phaseAt } = state;
  const plain = queue.filter((id) => players[id]!.item === SOCKS).length;
  const from = phaseAt + RULES.revealStart;
  const index = queue.indexOf(owner);
  return index < plain ? from : from + (plain ? RULES.socksTicks : 0) + (index - plain) * RULES.caseTicks;
}

/** Pieniądze, o których już wiadomo: podczas okazania rosną z każdą otwartą walizką. */
export function shownMoney(state: SmuggleState, player: number): number {
  const p = state.players[player]!;
  if (state.phase !== 'reveal') return p.money;
  let money = p.money;
  for (const owner of state.queue) {
    if (state.tick >= opensAt(state, owner)) continue;
    for (const flow of flowOf(state, owner)) if (flow.player === player) money -= flow.money;
  }
  return money + (state.tick < state.phaseEndsAt - RULES.revealEnd && isLazy(state, p) ? ratesOf(state).lazy : 0);
}

const isLazy = (state: SmuggleState, p: Player): boolean => ratesOf(state).lazy > 0 && p.open >= state.players.length;

function enter(state: SmuggleState, phase: SmuggleState['phase'], ticks: number): void {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
}

function startPacking(state: SmuggleState): void {
  const die = () => 1 + Math.floor(nextRandom(state) * 6);
  for (const p of state.players) Object.assign(p, { item: -1, kilos: KILOS.map((least) => least + die() + die()), open: -1, sniff: -1, gained: 0 });
  enter(state, 'pack', state.round ? RULES.packTicks : RULES.firstPackTicks);
  state.events.push({ type: 'order', round: state.round });
}

/** Skraca czas, gdy nie ma już na co czekać. */
const hurry = (state: SmuggleState, ticks: number): void => {
  state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + ticks);
};

function startReveal(state: SmuggleState): void {
  const { players } = state;
  const rates = ratesOf(state);
  for (const p of players) {
    if (p.open < 0) p.open = NOBODY;
    p.gained = isLazy(state, p) ? -rates.lazy : 0;
  }
  // Najpierw skarpety, a z reszty na koniec te, przy których stoi najwięcej osób.
  const crowd = (id: number) => (players[id]!.item === SOCKS ? -1 : openersOf(state, id).length);
  state.queue = players.map((_, id) => id).sort((a, b) => crowd(a) - crowd(b) || a - b);
  for (const owner of state.queue) {
    const { item } = players[owner]!;
    const by = openersOf(state, owner);
    for (const { player, money } of flowOf(state, owner)) players[player]!.gained += money;
    for (const id of by) {
      if (item === BOOZE) players[id]!.found++;
      if (item === TRAP) players[id]!.fooled++;
    }
    if (item === BOOZE && !by.length) players[owner]!.smuggled++;
  }
  for (const p of players) {
    p.money += p.gained;
    p.history.push(p.item);
  }
  enter(state, 'reveal', 0);
  const loud = players.filter((p) => p.item !== SOCKS).length;
  state.phaseEndsAt = state.tick + RULES.revealStart + (loud < players.length ? RULES.socksTicks : 0) + loud * RULES.caseTicks + RULES.revealEnd;
  state.events.push({ type: 'stamp' });
}

function pack(state: SmuggleState, inputs: readonly Input[]): void {
  const { players } = state;
  players.forEach((p, id) => {
    const input = inputs[id];
    if (!input?.pack || input.turn !== turnOf(state) || !(input.item in ITEMS) || isOut(state, p)) return;
    if (p.item !== input.item) state.events.push({ type: 'packed', player: id });
    p.item = input.item;
  });
  if (players.every((p) => p.item >= 0 || isOut(state, p))) hurry(state, RULES.settleTicks);
}

/** Czy gracz przeleży ten kurs. */
export const isOut = (state: Pick<SmuggleState, 'round'>, p: Pick<Player, 'sick'>): boolean => state.round < p.sick;

function control(state: SmuggleState, inputs: readonly Input[]): void {
  const { players } = state;
  if (!canChoose(state)) return;
  players.forEach((p, id) => {
    const input = inputs[id];
    if (!input || input.turn !== turnOf(state) || isOut(state, p)) return;
    if (input.sniff && p.dogs > 0 && input.nose !== id && input.nose in players) {
      p.dogs--;
      p.sniff = input.nose;
      state.events.push({ type: 'dog', player: id, whom: input.nose });
    }
    if (!input.open || input.whom === id || !(input.whom in players || input.whom === NOBODY)) return;
    if (p.open !== input.whom) state.events.push({ type: 'chosen', player: id });
    p.open = input.whom;
  });
  const waiting = players.filter((p) => p.open < 0 && !isOut(state, p)).length;
  if (!waiting) hurry(state, RULES.settleTicks);
  else if (waiting * 2 <= players.length) hurry(state, RULES.rushTicks);
}

/** Przesuwa partię o jeden tick. */
export function step(state: SmuggleState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'pack') pack(state, inputs);
  if (state.phase === 'control') control(state, inputs);
  if (state.phase === 'reveal') {
    for (const owner of state.queue) if (state.tick === opensAt(state, owner)) state.events.push({ type: 'crack', player: owner, item: state.players[owner]!.item, by: openersOf(state, owner).length });
  }
  if (state.tick < state.phaseEndsAt) return;
  if (state.phase === 'countdown') {
    state.events.push({ type: 'go' });
    startPacking(state);
  } else if (state.phase === 'pack') {
    for (const p of state.players) if (p.item < 0) p.item = SOCKS;
    enter(state, 'control', RULES.beltTicks + RULES.controlTicks);
    state.events.push({ type: 'belt' });
  } else if (state.phase === 'control') startReveal(state);
  else if (state.round + 1 < RULES.rounds) {
    state.round++;
    startPacking(state);
  } else {
    enter(state, 'over', 0);
    state.events.push({ type: 'over' });
  }
}

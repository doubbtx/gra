import { nextRandom } from '../../sim/rng.ts';
import { DEEDS, RULES, STEP, type Deed } from '../data/rules.ts';
import { extraOf, kindOf, OF_KIND, SORTS, THINGS } from '../data/things.ts';
import type { AuctionState, Crate, Input, Player } from './types.ts';

export const IDLE_INPUT: Input = { act: false, what: 0, which: 0 };
export const deed = (what: Deed, which = 0): Input => ({ act: true, what: DEEDS.indexOf(what), which });
/** Oferta: aktualna cena i to, o ile gracz ją podbija. */
export const offer = (state: AuctionState, by: number): Input => deed('raise', (state.price + by) / STEP);

const roll = (state: { rng: number }, n: number): number => Math.min(n - 1, Math.floor(nextRandom(state) * n));
function shuffle<T>(state: { rng: number }, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = roll(state, i + 1);
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

export const cratesFor = (players: number): number => (players >= RULES.pairsFrom ? Math.ceil(players / 2) : players);
export const roundsFor = (players: number): number => (cratesFor(players) <= RULES.twiceUpTo ? 2 : 1);

export function createAuction(players: number, seed: number): AuctionState {
  const state: AuctionState = {
    version: 4, tick: 0, phase: 'pack', phaseAt: 0, phaseEndsAt: RULES.firstPackTicks, round: 0, rounds: roundsFor(players), ring: [], crates: [], order: [], lot: 0, seen: 0, price: 0, leader: -1,
    shoes: [], players: [], sales: [], rng: seed | 0, events: [],
  };
  state.ring = shuffle(state, Array.from({ length: players }, (_, i) => i));
  state.players = Array.from({ length: players }, () => ({
    cash: RULES.cash, client: 0, ready: false, boots: RULES.boots, dazedUntil: 0, duckUntil: 0, duckAt: 0, earned: 0, gained: 0, scrapped: 0, dumped: 0, hits: 0, bruises: 0, stethoscope: false, sick: 0,
  }));
  deal(state);
  return state;
}

/** Rozdaje zapasy na rundę. Każda skrzynia dostaje ten sam skład, a w parach co rundę jest inny wspólnik. */
function deal(state: AuctionState): void {
  const n = state.players.length;
  const count = cratesFor(n);
  const seat = (i: number) => state.ring[(i + state.round) % n]!;
  // Rzeczy powtarzają się dopiero, gdy zabraknie nowych.
  const decks = OF_KIND.map(() => [] as number[]);
  const draw = (kind: number, not: readonly number[]): number => {
    const deck = decks[kind]!;
    if (!deck.some((item) => !not.includes(item))) deck.push(...shuffle(state, [...OF_KIND[kind]!]));
    return deck.splice(deck.findIndex((item) => !not.includes(item)), 1)[0]!;
  };
  state.crates = Array.from({ length: count }, (_, i) => {
    const stock: number[] = [];
    RULES.stock.forEach((many, kind) => {
      for (let k = 0; k < many; k++) stock.push(draw(kind, stock));
    });
    stock.sort((a, b) => THINGS[b]!.value - THINGS[a]!.value || a - b);
    return { owners: n >= RULES.pairsFrom ? [2 * i, 2 * i + 1].filter((k) => k < n).map(seat) : [seat(i)], stock, slots: Array<number>(RULES.slots).fill(-1) };
  });
  state.order = shuffle(state, state.crates.map((_, i) => i));
  // Klienci rozchodzą się po równo, więc ten sam trafia się najwyżej kilku osobom.
  const clients = shuffle(state, SORTS.map((_, i) => i));
  const line = shuffle(state, state.players.map((_, i) => i));
  line.forEach((id, i) => Object.assign(state.players[id]!, { ready: false, dazedUntil: 0, client: clients[i % clients.length]! }));
  state.events.push({ type: 'pack', round: state.round });
}

/** Skrzynia, którą pakuje ten gracz, i ta, która stoi na stole. */
export const crateOf = (state: AuctionState, player: number): Crate => state.crates.find((c) => c.owners.includes(player))!;
export const onTable = (state: AuctionState): Crate => state.crates[state.order[state.lot]!]!;
/** Które miejsca w skrzyni należą do tego gracza. W parze bierze się co drugie. */
export const isMine = (crate: Crate, player: number, slot: number): boolean => crate.owners[slot % crate.owners.length] === player;
export const itemsOf = (crate: Crate): number[] => crate.slots.map((i) => crate.stock[i] ?? -1);
const worth = (items: readonly number[]): number => items.reduce((sum, item) => sum + (THINGS[item]?.value ?? 0), 0);
/** Ile dopłaci klient tego gracza za to, co już wyszło ze skrzyni. */
export const bonusOf = (state: AuctionState, player: number): number => extraOf(itemsOf(onTable(state)).slice(0, state.seen), state.players[player]!.client);
/** Ile dla tego gracza warte jest to, co już wyszło ze skrzyni, razem z dopłatą klienta. */
export const shownOf = (state: AuctionState, player: number): number => worth(itemsOf(onTable(state)).slice(0, state.seen)) + bonusOf(state, player);
/** Ile cała skrzynia warta jest w skupie, a ile dla kogoś z takim klientem. */
export const worthOf = (crate: Crate, client = -1): number => worth(itemsOf(crate)) + extraOf(itemsOf(crate), client);
/** Za ile skup weźmie to, co zostało w domu. */
export const leftOf = (crate: Crate): number => worth(crate.stock.filter((_, i) => !crate.slots.includes(i))) * RULES.scrap;

export const isSick = (state: AuctionState, p: Player): boolean => state.sales.length < p.sick;
export const isDucking = (state: AuctionState, p: Player): boolean => state.tick < p.duckUntil;
/** Czy gracz może teraz dać tyle. */
export function canOffer(state: AuctionState, player: number, price: number): boolean {
  const p = state.players[player]!;
  return state.phase === 'lot' && state.leader !== player && state.tick >= p.dazedUntil && !isSick(state, p) && price > state.price && price <= state.price + RULES.raises[1] && p.cash >= price;
}

export function step(state: AuctionState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  // Kto pierwszy w tym samym ticku, ten zmienia się co tick, więc nikt nie ma lepiej przez numer miejsca.
  const n = state.players.length;
  for (let i = 0; i < n; i++) {
    const id = (i + state.tick) % n;
    const input = inputs[id] ?? IDLE_INPUT;
    if (input.act) act(state, id, DEEDS[input.what], input.which);
  }
  if (state.phase === 'pack') {
    if (state.tick >= state.phaseEndsAt || state.players.every((p) => p.ready)) close(state);
  } else if (state.phase === 'lot') bid(state);
  else spill(state);
}

function act(state: AuctionState, id: number, what: Deed | undefined, which: number): void {
  const p = state.players[id]!;
  if (state.phase === 'pack') {
    if (p.ready) return;
    const crate = crateOf(state, id);
    const { slots } = crate;
    if (what === 'put' && crate.stock[which] !== undefined && !slots.includes(which)) {
      const slot = slots.findIndex((item, i) => item < 0 && isMine(crate, id, i));
      if (slot < 0) return;
      slots[slot] = which;
      state.events.push({ type: 'put', player: id, slot });
    }
    if (what === 'take' && slots[which] !== undefined && slots[which] >= 0 && isMine(crate, id, which)) {
      slots[which] = -1;
      state.events.push({ type: 'take', player: id, slot: which });
    }
    if (what === 'ready' && slots.every((item, i) => item >= 0 || !isMine(crate, id, i))) {
      p.ready = true;
      state.events.push({ type: 'ready', player: id });
    }
  }
  if (state.phase !== 'lot') return;
  if (what === 'raise') {
    const price = which * STEP;
    if (canOffer(state, id, price)) {
      const big = price - state.price >= RULES.raises[1];
      Object.assign(state, { price, leader: id });
      const since = state.tick - state.phaseAt;
      const going = since > RULES.hurryTicks ? RULES.hurryGoing : state.seen < RULES.slots ? RULES.goingTicks : RULES.seenTicks;
      state.phaseEndsAt = Math.min(state.phaseAt + RULES.lotTicks, state.tick + going);
      state.events.push({ type: 'raise', player: id, price, big });
    } else if (price <= state.price && state.leader !== id) state.events.push({ type: 'late', player: id });
  }
  if (what === 'duck' && state.tick >= p.duckAt) {
    p.duckUntil = state.tick + RULES.duckTicks;
    p.duckAt = state.tick + RULES.duckAgain;
    state.events.push({ type: 'duck', player: id });
  }
  // But leci w tego, kto właśnie prowadzi.
  if (what === 'boot' && p.boots > 0 && state.tick >= p.dazedUntil && state.leader >= 0 && state.leader !== id) {
    p.boots--;
    state.shoes.push({ from: id, to: state.leader, landsAt: state.tick + RULES.flyTicks });
    state.events.push({ type: 'throw', player: id, to: state.leader });
  }
}

/** Zabija wszystkie wieka. Kto nie zdążył, temu resztę dorzuca szeregowy, na oślep. */
function close(state: AuctionState): void {
  for (const { slots, stock } of state.crates) {
    const rest = shuffle(state, stock.map((_, i) => i).filter((i) => !slots.includes(i)));
    slots.forEach((item, i) => {
      if (item < 0) slots[i] = rest.pop()!;
    });
  }
  for (const p of state.players) p.ready = true;
  state.lot = 0;
  open(state);
}

function open(state: AuctionState): void {
  Object.assign(state, { phase: 'lot', phaseAt: state.tick, seen: 0, price: 0, leader: -1, shoes: [] });
  state.phaseEndsAt = state.tick + RULES.firstTicks + (RULES.slots - 1) * RULES.itemTicks + RULES.goingTicks;
  state.events.push({ type: 'lot', lot: state.lot });
}

function reveal(state: AuctionState): void {
  state.events.push({ type: 'reveal', slot: state.seen, item: itemsOf(onTable(state))[state.seen]! });
  state.seen++;
}

function bid(state: AuctionState): void {
  const since = state.tick - state.phaseAt - RULES.firstTicks;
  if (since >= 0 && since % RULES.itemTicks === 0 && state.seen < RULES.slots) {
    reveal(state);
    if (state.leader >= 0) state.phaseEndsAt = Math.min(state.phaseAt + RULES.lotTicks, Math.max(state.phaseEndsAt, state.tick + RULES.reactTicks));
  }
  state.shoes = state.shoes.filter((shoe) => {
    if (state.tick < shoe.landsAt) return true;
    const target = state.players[shoe.to]!;
    if (isDucking(state, target)) state.events.push({ type: 'miss', player: shoe.from, to: shoe.to });
    else {
      state.players[shoe.from]!.hits++;
      target.bruises++;
      target.dazedUntil = state.tick + RULES.dazeTicks;
      state.events.push({ type: 'hit', player: shoe.from, to: shoe.to });
    }
    return false;
  });
  const left = state.phaseEndsAt - state.tick;
  // „Po raz pierwszy, po raz drugi”: młotek puka na dwie i na jedną sekundę przed końcem.
  if (state.leader >= 0 && (left === 120 || left === 60)) state.events.push({ type: 'going', left: left / 60 });
  if (left > 0) return;
  // Kto podbija własną skrzynię i zostanie z nią sam, ten oddaje ją do skupu.
  if (onTable(state).owners.includes(state.leader)) state.leader = -1;
  state.events.push(state.leader < 0 ? { type: 'unsold' } : { type: 'sold', buyer: state.leader, price: state.price });
  state.shoes = [];
  Object.assign(state, { phase: 'spill', phaseAt: state.tick, phaseEndsAt: state.tick + 1 + (RULES.slots - state.seen) * RULES.spillEach + RULES.countTicks });
}

function spill(state: AuctionState): void {
  // Od następnego ticku wysypuje się reszta, a gdy nic już nie zostało, od razu jest liczenie.
  const left = state.phaseEndsAt - state.tick - RULES.countTicks;
  if (state.seen < RULES.slots && left % RULES.spillEach === 0) reveal(state);
  if (left === 0) settle(state);
  if (state.tick < state.phaseEndsAt) return;
  if (++state.lot < state.order.length) open(state);
  else if (state.round + 1 < state.rounds) {
    state.round++;
    Object.assign(state, { phase: 'pack', phaseAt: state.tick, phaseEndsAt: state.tick + RULES.packTicks, lot: 0, seen: 0, price: 0, leader: -1 });
    deal(state);
  } else {
    state.phase = 'over';
    state.events.push({ type: 'over' });
  }
}

/** Liczenie: kupujący od razu spienięża zawartość, a sprzedający dostaje cenę i pieniądze ze skupu za to, co zostało w domu. */
function settle(state: AuctionState): void {
  const crate = onTable(state);
  const items = itemsOf(crate);
  const { leader: buyer } = state;
  const price = buyer < 0 ? 0 : state.price;
  const inside = worth(items);
  const scrap = leftOf(crate) + (buyer < 0 ? inside * RULES.scrap : 0);
  for (const id of crate.owners) {
    const p = state.players[id]!;
    const [sold, scrapped] = [Math.round(price / crate.owners.length), Math.round(scrap / crate.owners.length)];
    p.cash += sold + scrapped;
    p.earned += sold;
    p.scrapped += scrapped;
    if (buyer >= 0) p.dumped += items.filter((item) => kindOf(item) === 3).length;
  }
  const gets = buyer < 0 ? inside : worthOf(crate, state.players[buyer]!.client);
  if (buyer >= 0) {
    const p = state.players[buyer]!;
    p.cash += gets - price;
    p.gained += gets - price;
  }
  state.sales.push({ round: state.round, owners: [...crate.owners], items, price, buyer, worth: gets });
  state.events.push({ type: 'count', buyer, price, worth: gets });
}

/** Miejsca od 1. Przy tej samej gotówce miejsce jest to samo. */
export const placesOf = (state: AuctionState): number[] => state.players.map((p) => 1 + state.players.filter((other) => other.cash > p.cash).length);

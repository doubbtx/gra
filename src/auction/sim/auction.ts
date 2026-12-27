import { nextRandom } from '../../sim/rng.ts';
import { RULES, TRAITS, VALUES } from '../data/rules.ts';
import { THINGS, type Thing } from '../data/things.ts';
import type { AuctionState, Input, Lot, Player } from './types.ts';

export const IDLE_INPUT: Input = { hold: false, duck: false, act: false, aim: 0, claim: 0 };
const DT = 1 / 60;

const roll = (state: { rng: number }, n: number): number => Math.min(n - 1, Math.floor(nextRandom(state) * n));
function shuffle<T>(state: { rng: number }, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = roll(state, i + 1);
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/** Czy zestaw jest dobrą zagadką: każda cecha coś mówi, ale żadna nie mówi wszystkiego, a wszystkie razem już tak. */
function isFair(items: readonly number[], truth: number): boolean {
  const things = items.map((i) => THINGS[i]!);
  const real = things[truth]!;
  const values = things.map((t) => t.value);
  if (Math.max(...values) < 280 || Math.min(...values) > 30) return false;
  for (let k = 0; k < TRAITS.length; k++) {
    const same = things.filter((t) => t.traits[k] === real.traits[k]).length;
    if (same < 2 || same > 4) return false;
  }
  return things.filter((t) => t.traits.every((v, k) => v === real.traits[k])).length === 1;
}

export function createAuction(players: number, seed: number): AuctionState {
  const state: AuctionState = {
    version: 1,
    tick: 0,
    phase: 'show',
    phaseAt: 0,
    phaseEndsAt: RULES.firstTicks,
    crate: 0,
    lots: [],
    price: RULES.startPrice,
    sale: null,
    shoes: [],
    players: Array.from({ length: players }, () => ({
      cash: RULES.cash, goods: 0, won: [], up: false, out: false, leftAt: -1, boots: RULES.boots, throwAt: 0, duckUntil: 0, duckAt: 0, whisper: null,
      cuts: 0, hits: 0, bruises: 0, lies: 0, points: RULES.cash, stethoscope: false, sick: 0,
    })),
    rng: seed | 0,
    events: [],
  };
  const used = new Set<number>();
  for (let crate = 0; crate < RULES.crates; crate++) state.lots.push(lotOf(state, players, used));
  state.events.push({ type: 'show', crate: 0 });
  return state;
}

function lotOf(state: AuctionState, players: number, used: Set<number>): Lot {
  const all = THINGS.map((_, i) => i);
  for (;;) {
    // To, co już wyszło ze skrzyni, nie wraca nawet na kartkach, bo każdy by to od razu skreślił.
    const items = shuffle(state, all.filter((i) => !used.has(i))).slice(0, RULES.candidates);
    const truth = roll(state, items.length);
    if (!isFair(items, truth)) continue;
    used.add(items[truth]!);
    const deck = shuffle(state, [0, 1, 2, 3]);
    // Po ułożeniu kartek od najdroższej prawdziwa rzecz leży gdzie indziej. Tylko ona jest już w `used`.
    items.sort((a, b) => THINGS[b]!.value - THINGS[a]!.value || a - b);
    return { items, truth: items.findIndex((i) => used.has(i)), kinds: shuffle(state, Array.from({ length: players }, (_, i) => deck[i % 4]!)) };
  }
}

export const lotNow = (state: AuctionState): Lot => state.lots[state.crate]!;
export const thingIn = (lot: Lot): Thing => THINGS[lot.items[lot.truth]!]!;
/** Ile warta jest rzecz z tej skrzyni. Ostatnia skrzynia liczy się podwójnie, także na minus. */
export const worth = (crate: number, item: number): number => THINGS[item]!.value * (crate === RULES.crates - 1 ? RULES.last : 1);

/** Którą cechę zna gracz przy tej skrzyni, albo -1, gdy po grochówce siedzi za drzwiami. */
export const kindOf = (state: AuctionState, player: number): number => (state.crate < state.players[player]!.sick ? -1 : lotNow(state).kinds[player]!);
/** Wszystkie cechy, które gracz zna na pewno. Stetoskop dokłada odgłos, a kto już go zna, ten zna też wagę. */
export function cluesOf(state: AuctionState, player: number): number[] {
  const kind = kindOf(state, player);
  if (kind < 0) return [];
  if (!state.players[player]!.stethoscope || state.crate % 3) return [kind];
  return kind === 1 ? [1, 0] : [kind, 1];
}
export const traitOf = (state: AuctionState, kind: number): number => thingIn(lotNow(state)).traits[kind]!;
/** Czy ta kartka może być prawdziwa według tego, co gracz wie na pewno. */
export const mayBe = (state: AuctionState, player: number, item: number): boolean => cluesOf(state, player).every((kind) => THINGS[item]!.traits[kind] === traitOf(state, kind));

export const isDucking = (state: AuctionState, p: Player): boolean => state.tick < p.duckUntil;
const bidding = (state: AuctionState): number[] => state.players.flatMap((p, id) => (p.up ? [id] : []));
export const inGrace = (state: AuctionState): boolean => state.phase === 'bid' && state.tick - state.phaseAt < RULES.graceTicks;

export function step(state: AuctionState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'show') whispers(state, inputs);
  if (state.phase === 'bid') bid(state, inputs);
  if (state.phase === 'open' && state.tick === state.phaseAt + RULES.lidTicks) settle(state);
  if (state.tick < state.phaseEndsAt || state.phase === 'bid') return;
  if (state.phase === 'show') {
    state.phase = 'bid';
    state.phaseAt = state.tick;
    state.phaseEndsAt = state.tick + 60 * 60;
    state.events.push({ type: 'start' });
  } else if (state.crate + 1 < RULES.crates) {
    state.crate++;
    state.phase = 'show';
    state.phaseAt = state.tick;
    state.phaseEndsAt = state.tick + RULES.showTicks;
    state.price = RULES.startPrice;
    state.sale = null;
    for (const p of state.players) Object.assign(p, { up: false, out: false, leftAt: -1, whisper: null });
    state.events.push({ type: 'show', crate: state.crate });
  } else {
    state.phase = 'over';
    state.events.push({ type: 'over' });
  }
}

/** Każdy może raz na skrzynię szepnąć komuś swoją cechę, prawdziwą albo zmyśloną. */
function whispers(state: AuctionState, inputs: readonly Input[]): void {
  state.players.forEach((p, id) => {
    const { act, aim, claim } = inputs[id] ?? IDLE_INPUT;
    const kind = kindOf(state, id);
    if (!act || p.whisper || kind < 0 || aim === id || !state.players[aim] || !(claim >= 0 && claim < VALUES[kind]!)) return;
    p.whisper = { to: aim, claim };
    if (claim !== traitOf(state, kind)) p.lies++;
    state.events.push({ type: 'whisper', player: id, to: aim, claim });
  });
}

function drop(state: AuctionState, id: number, hit: boolean): void {
  const p = state.players[id]!;
  p.up = false;
  p.out = true;
  p.leftAt = state.price;
  state.events.push({ type: 'down', player: id, price: state.price, hit });
}

function bid(state: AuctionState, inputs: readonly Input[]): void {
  const grace = inGrace(state);
  state.players.forEach((p, id) => {
    const input = inputs[id] ?? IDLE_INPUT;
    if (input.duck && state.tick >= p.duckAt) {
      p.duckUntil = state.tick + RULES.duckTicks;
      p.duckAt = state.tick + RULES.duckAgain;
      state.events.push({ type: 'duck', player: id });
    }
    if (input.act && p.boots > 0 && state.tick >= p.throwAt && input.aim !== id && state.players[input.aim]) {
      p.boots--;
      p.throwAt = state.tick + RULES.throwAgain;
      state.shoes.push({ from: id, to: input.aim, landsAt: state.tick + RULES.flyTicks });
      state.events.push({ type: 'throw', player: id, to: input.aim });
    }
    if (grace && !p.up && !p.out && input.hold && p.cash >= state.price) {
      p.up = true;
      state.events.push({ type: 'up', player: id });
    } else if (p.up && !input.hold) {
      // W pierwszej chwili można się jeszcze rozmyślić i podnieść tabliczkę od nowa.
      if (grace) p.up = false;
      else drop(state, id, false);
    }
  });

  state.shoes = state.shoes.filter((shoe) => {
    if (state.tick < shoe.landsAt) return true;
    const target = state.players[shoe.to]!;
    if (isDucking(state, target)) state.events.push({ type: 'miss', player: shoe.from, to: shoe.to });
    else {
      state.players[shoe.from]!.hits++;
      target.bruises++;
      state.events.push({ type: 'hit', player: shoe.from, to: shoe.to });
      if (target.up) drop(state, shoe.to, true);
      else target.out = true;
    }
    return false;
  });
  if (grace) return;

  let left = bidding(state);
  if (left.length > 1) {
    state.price += (RULES.climb + state.price * RULES.growth) * DT;
    // Komu skończyły się pieniądze, temu tabliczkę opuszcza kasjer.
    for (const id of left) if (state.players[id]!.cash < state.price) drop(state, id, false);
    left = bidding(state);
  }
  if (left.length > 1) return;
  sell(state, left[0] ?? tied(state));
}

/** Kto puścił jako ostatni. Gdy kilka osób w tym samym ticku, młotek losuje. */
function tied(state: AuctionState): number {
  const last = Math.max(...state.players.map((p) => p.leftAt));
  const ids = state.players.flatMap((p, id) => (p.leftAt === last && last >= 0 ? [id] : []));
  return ids.length ? ids[roll(state, ids.length)]! : -1;
}

function sell(state: AuctionState, winner: number): void {
  state.phase = 'open';
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + RULES.openTicks;
  state.shoes = [];
  if (winner < 0) {
    state.events.push({ type: 'unsold' });
    return;
  }
  const price = Math.min(state.players[winner]!.cash, Math.round(state.price / 5) * 5);
  let second = -1;
  state.players.forEach((p, id) => {
    if (id !== winner && p.leftAt >= 0 && (second < 0 || p.leftAt > state.players[second]!.leftAt)) second = id;
  });
  const cut = second < 0 ? 0 : Math.round((price * RULES.cut) / 5) * 5;
  state.sale = { winner, price, second, cut };
  state.players[winner]!.up = false;
  state.players[winner]!.cash -= price;
  if (second >= 0) {
    state.players[second]!.cash += cut;
    state.players[second]!.cuts += cut;
  }
  state.events.push({ type: 'sold', player: winner, price });
}

/** Wieko odskakuje i wszyscy widzą, co było w środku. Dopiero wtedy liczy się majątek. */
function settle(state: AuctionState): void {
  const lot = lotNow(state);
  const value = worth(state.crate, lot.items[lot.truth]!);
  if (state.sale) {
    const p = state.players[state.sale.winner]!;
    p.goods += value;
    p.won.push({ crate: state.crate, price: state.sale.price });
  }
  for (const p of state.players) p.points = p.cash + p.goods;
  state.events.push({ type: 'open', value });
}

/** Miejsca od 1. Przy tym samym majątku miejsce jest to samo. */
export const placesOf = (state: AuctionState): number[] => state.players.map((p) => 1 + state.players.filter((other) => other.points > p.points).length);

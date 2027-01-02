import { nextRandom } from '../../sim/rng.ts';
import { DEEDS, RULES, TRAITS, type Deed } from '../data/rules.ts';
import { LABELS, THINGS, TIERS } from '../data/things.ts';
import type { AuctionState, Deal, Input, Player } from './types.ts';

export const IDLE_INPUT: Input = { act: false, what: 0, which: 0 };
export const deed = (what: Deed, which = 0): Input => ({ act: true, what: DEEDS.indexOf(what), which });

const roll = (state: { rng: number }, n: number): number => Math.min(n - 1, Math.floor(nextRandom(state) * n));
function shuffle<T>(state: { rng: number }, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = roll(state, i + 1);
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/** Układy na wszystkie rundy: o ile miejsc dalej siedzą sprzedawcy. Co rundę jeden się zmienia, a reszta zostaje, żeby było się za co odegrać. */
function shiftsOf(state: { rng: number }, n: number): number[][] {
  const away = shuffle(state, Array.from({ length: n - 1 }, (_, i) => i + 1));
  const now = away.splice(0, Math.min(RULES.offers, n - 1));
  const shifts = [[...now]];
  while (shifts.length < RULES.rounds) {
    if (away.length) away.push(now.splice((shifts.length - 1) % now.length, 1, away.shift()!)[0]!);
    shifts.push([...now]);
  }
  return shifts;
}

export function createAuction(players: number, seed: number): AuctionState {
  const state: AuctionState = {
    version: 2, tick: 0, phase: 'pack', phaseAt: 0, phaseEndsAt: RULES.firstPackTicks, round: 0, ring: [], shifts: [], shoes: [], players: [], rng: seed | 0, events: [],
  };
  state.ring = shuffle(state, Array.from({ length: players }, (_, i) => i));
  state.shifts = shiftsOf(state, players);
  // Rzeczy powtarzają się dopiero, gdy zabraknie nowych, więc w małej grupie nie ma dwóch takich samych silników.
  const decks = TIERS.map(() => [] as number[]);
  const draw = (tier: number, not: readonly number[]): number => {
    const deck = decks[tier]!;
    if (!deck.some((item) => !not.includes(item))) deck.push(...shuffle(state, [...TIERS[tier]!]));
    return deck.splice(deck.findIndex((item) => !not.includes(item)), 1)[0]!;
  };
  state.players = Array.from({ length: players }, () => {
    const stock = [draw(0, []), draw(1, []), draw(2, [])];
    stock.push(draw(2, stock));
    stock.sort((a, b) => THINGS[b]!.value - THINGS[a]!.value || a - b);
    return {
      cash: RULES.cash, goods: 0, stock, deal: dealOf(stock[0]!), bribes: RULES.bribes, left: RULES.looks, looks: [], boots: RULES.boots,
      dazedUntil: 0, duckUntil: 0, duckAt: 0, sales: [], earned: 0, hits: 0, bruises: 0, lies: 0, points: RULES.cash, stethoscope: false, sick: 0,
    };
  });
  state.events.push({ type: 'pack', round: 0 });
  return state;
}

const dealOf = (item: number): Deal => ({ item, label: item, bribed: false, ready: false, price: 0, leader: -1, endsAt: 0, done: false });

const seatOf = (state: AuctionState, player: number): number => state.ring.indexOf(player);
const around = (state: AuctionState, player: number, by: number): number => state.ring[(seatOf(state, player) + by + state.ring.length) % state.ring.length]!;
/** Czyje skrzynie gracz ogląda i licytuje, od lewej. */
export const offersOf = (state: AuctionState, player: number): number[] => state.shifts[state.round]!.map((by) => around(state, player, by));
/** Kto licytuje skrzynię tego gracza. */
export const buyersOf = (state: AuctionState, seller: number): number[] => state.shifts[state.round]!.map((by) => around(state, seller, -by));

const tens = (value: number): number => Math.max(10, Math.round(value / 10) * 10);
export const dealNow = (state: AuctionState, seller: number): Deal => state.players[seller]!.deal;
/** Ile trzeba dać teraz. */
export function askOf({ label, leader, price }: Deal): number {
  const listed = THINGS[label]!.value;
  return leader < 0 ? tens(listed * RULES.opening) : price + tens(listed * RULES.raise);
}
/** Gotówka bez tego, co gracz już w tej rundzie obiecał. Do otwarcia skrzyń nikt jeszcze nie zapłacił. */
export const spareOf = (state: AuctionState, player: number): number =>
  state.players[player]!.cash - (state.phase === 'bid' || (state.phase === 'open' && !isOpen(state)) ? state.players.reduce((sum, { deal }) => sum + (deal.leader === player ? deal.price : 0), 0) : 0);
export const canRaise = (state: AuctionState, player: number, side: number): boolean => {
  const deal = state.players[offersOf(state, player)[side] ?? -1]?.deal;
  return deal !== undefined && state.phase === 'bid' && !deal.done && deal.leader !== player && state.tick >= state.players[player]!.dazedUntil && spareOf(state, player) >= askOf(deal);
};
export const isDucking = (state: AuctionState, p: Player): boolean => state.tick < p.duckUntil;
/** Czy wieka już odpadły i wszyscy widzą, co było w środku. */
export const isOpen = (state: AuctionState): boolean => state.phase === 'over' || (state.phase === 'open' && state.tick >= state.phaseAt + RULES.lidTicks);

/** O tej skrzyni mówi się po otwarciu: najbardziej przepłacona, a gdy nikt nie przepłacił, największa okazja. -1, gdy nic się nie sprzedało. */
export function scoopOf(state: AuctionState): number {
  let best = -1;
  const lost = (id: number) => dealNow(state, id).price - THINGS[dealNow(state, id).item]!.value;
  const sold = state.players.flatMap((p, id) => (p.deal.leader >= 0 ? [id] : []));
  const cheated = sold.some((id) => lost(id) > 0);
  for (const id of sold) if (best < 0 || (cheated ? lost(id) > lost(best) : lost(id) < lost(best))) best = id;
  return best;
}

export function step(state: AuctionState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  // Kto pierwszy w tym samym ticku, ten zmienia się co tick, więc nikt nie ma lepiej przez numer miejsca.
  const n = state.players.length;
  const swings = new Set<number>();
  for (let i = 0; i < n; i++) {
    const id = (i + state.tick) % n;
    const input = inputs[id] ?? IDLE_INPUT;
    if (input.act) act(state, id, DEEDS[input.what], input.which, swings);
  }
  if (state.phase === 'bid') bid(state);
  if (state.phase === 'open' && state.tick === state.phaseAt + RULES.lidTicks) settle(state);
  if (state.phase === 'pack' && state.players.every((p) => p.deal.ready)) state.phaseEndsAt = state.tick;
  if (state.phase === 'look' && state.players.every((p) => !p.left)) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + RULES.enoughTicks);
  if (state.phase === 'bid' ? state.players.every((p) => p.deal.done) : state.tick >= state.phaseEndsAt) next(state);
}

function enter(state: AuctionState, phase: AuctionState['phase'], ticks: number): void {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
}

function next(state: AuctionState): void {
  if (state.phase === 'pack') {
    for (const p of state.players) p.deal.ready = true;
    enter(state, 'look', state.round ? RULES.lookTicks : RULES.firstLookTicks);
    // Po grochówce siedzi się w kiblu, a nie ogląda skrzynie.
    for (const p of state.players) Object.assign(p, { looks: [], left: state.round < p.sick ? 0 : RULES.looks + (p.stethoscope ? 1 : 0) });
    state.events.push({ type: 'look' });
  } else if (state.phase === 'look') {
    enter(state, 'bid', RULES.bidTicks);
    for (const { deal } of state.players) deal.endsAt = state.tick + RULES.waitTicks;
    state.events.push({ type: 'start' });
  } else if (state.phase === 'bid') {
    enter(state, 'open', RULES.openTicks);
    state.shoes = [];
    state.events.push({ type: 'open' });
  } else if (state.round + 1 < RULES.rounds) {
    state.round++;
    enter(state, 'pack', RULES.packTicks);
    for (const p of state.players) Object.assign(p, { deal: dealOf(p.stock[0]!), looks: [], dazedUntil: 0 });
    state.events.push({ type: 'pack', round: state.round });
  } else {
    state.phase = 'over';
    state.events.push({ type: 'over' });
  }
}

function act(state: AuctionState, id: number, what: Deed | undefined, which: number, raised: Set<number>): void {
  const p = state.players[id]!;
  const { deal } = p;
  if (state.phase === 'pack') {
    if (deal.ready) return;
    if (what === 'item' && p.stock[which] !== undefined && p.stock[which] !== deal.item) {
      deal.item = deal.label = p.stock[which]!;
      state.events.push({ type: 'choose', player: id });
    }
    if (what === 'label' && LABELS[deal.item]![which] !== undefined && LABELS[deal.item]![which] !== deal.label) {
      deal.label = LABELS[deal.item]![which]!;
      state.events.push({ type: 'choose', player: id });
    }
    if (what === 'bribe' && (deal.bribed || p.bribes > 0)) {
      deal.bribed = !deal.bribed;
      p.bribes += deal.bribed ? -1 : 1;
      state.events.push({ type: 'bribe', player: id });
    }
    if (what === 'ready') {
      deal.ready = true;
      state.events.push({ type: 'ready', player: id });
    }
  }
  if (state.phase === 'look' && what === 'check') {
    const [side, trait] = [Math.floor(which / TRAITS.length), which % TRAITS.length];
    if (!p.left || which < 0 || side >= offersOf(state, id).length || p.looks.some((look) => look.side === side && look.trait === trait)) return;
    const other = dealNow(state, offersOf(state, id)[side]!);
    // Przekupiony magazynier kłamie każdemu tylko raz, więc dwa sprawdzenia tej samej skrzyni go wydają.
    const first = !p.looks.some((look) => look.side === side);
    const value = THINGS[other.bribed && first ? other.label : other.item]!.traits[trait]!;
    p.left--;
    p.looks.push({ side, trait, value });
    state.events.push({ type: 'check', player: id, side, fits: value === THINGS[other.label]!.traits[trait] });
  }
  if (state.phase !== 'bid') return;
  if (what === 'duck' && state.tick >= p.duckAt) {
    p.duckUntil = state.tick + RULES.duckTicks;
    p.duckAt = state.tick + RULES.duckAgain;
    state.events.push({ type: 'duck', player: id });
  }
  const seller = offersOf(state, id)[which];
  if (seller === undefined) return;
  // Dwie osoby w tym samym ticku nie przebijają się nawzajem, bo druga widziała jeszcze starą cenę.
  if (what === 'raise' && canRaise(state, id, which) && !raised.has(seller)) {
    const other = dealNow(state, seller);
    other.price = askOf(other);
    other.leader = id;
    other.endsAt = Math.min(state.phaseEndsAt, Math.max(other.endsAt, state.tick + RULES.goingTicks));
    raised.add(seller);
    state.events.push({ type: 'raise', player: id, seller, price: other.price });
  }
  // But leci w tego, kto właśnie prowadzi przy tej skrzyni.
  const to = dealNow(state, seller).leader;
  if (what === 'boot' && p.boots > 0 && !dealNow(state, seller).done && state.tick >= p.dazedUntil && to >= 0 && to !== id) {
    p.boots--;
    state.shoes.push({ from: id, to, landsAt: state.tick + RULES.flyTicks });
    state.events.push({ type: 'throw', player: id, to });
  }
}

function bid(state: AuctionState): void {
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
  state.players.forEach(({ deal }, seller) => {
    if (deal.done) return;
    const left = deal.endsAt - state.tick;
    // „Po raz pierwszy, po raz drugi”: młotek puka na dwie i na jedną sekundę przed końcem.
    if (deal.leader >= 0 && (left === 120 || left === 60)) state.events.push({ type: 'going', seller, left: left / 60 });
    if (left > 0) return;
    deal.done = true;
    state.events.push(deal.leader < 0 ? { type: 'unsold', seller } : { type: 'sold', seller, buyer: deal.leader, price: deal.price });
  });
}

/** Wieka odskakują, pieniądze zmieniają właścicieli, a historia każdego sprzedawcy robi się dłuższa o jeden wpis. */
function settle(state: AuctionState): void {
  const { round } = state;
  state.players.forEach((p) => {
    const { item, label, price, leader: buyer } = p.deal;
    p.sales.push({ round, item, label, price: buyer < 0 ? 0 : price, buyer });
    if (buyer < 0) return;
    const other = state.players[buyer]!;
    other.cash -= price;
    other.goods += THINGS[item]!.value;
    p.cash += price;
    p.earned += price;
    p.stock.splice(p.stock.indexOf(item), 1);
    if (item !== label) p.lies++;
  });
  for (const p of state.players) p.points = p.cash + p.goods;
  state.events.push({ type: 'show', round });
}

/** Miejsca od 1. Przy tym samym majątku miejsce jest to samo. */
export const placesOf = (state: AuctionState): number[] => state.players.map((p) => 1 + state.players.filter((other) => other.points > p.points).length);

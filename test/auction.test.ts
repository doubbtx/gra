import assert from 'node:assert/strict';
import test from 'node:test';
import { BOT_SKILLS } from '../src/auction/data/bots.ts';
import { RULES, STEP } from '../src/auction/data/rules.ts';
import { kindOf, OF_KIND, SORTS, THINGS } from '../src/auction/data/things.ts';
import { canOffer, cratesFor, crateOf, createAuction, deed, IDLE_INPUT, isMine, itemsOf, leftOf, offer, onTable, placesOf, roundsFor, shownOf, step, worthOf } from '../src/auction/sim/auction.ts';
import { botInput, createBot } from '../src/auction/sim/bots.ts';
import { AUCTION } from '../src/auction/sim/online.ts';
import type { AuctionState, GameEvent, Input } from '../src/auction/sim/types.ts';

const only = (state: AuctionState, id: number, input: Input): Input[] => state.players.map((_, i) => (i === id ? input : IDLE_INPUT));
const wait = (state: AuctionState, ticks: number, seen: GameEvent[] = []): GameEvent[] => {
  for (let i = 0; i < ticks && state.phase !== 'over'; i++) {
    step(state, []);
    seen.push(...state.events);
  }
  return seen;
};
/** Wszyscy pakują to, co im wskażemy, i zaraz wjeżdża pierwsza skrzynia. */
function packed(players: number, seed = 1, picks: readonly number[] = [0, 1, 2, 3, 4, 5]): AuctionState {
  const state = createAuction(players, seed);
  for (const crate of state.crates) crate.slots = [...picks];
  step(state, state.players.map(() => deed('ready')));
  assert.equal(state.phase, 'lot');
  return state;
}
/** Ktoś, kto nie sprzedaje skrzyni ze stołu. */
const buyer = (state: AuctionState, skip: readonly number[] = []): number => state.players.findIndex((_, id) => !onTable(state).owners.includes(id) && !skip.includes(id));
const untilSold = (state: AuctionState): GameEvent[] => {
  const seen: GameEvent[] = [];
  while (!seen.some((e) => e.type === 'count') && state.phase !== 'over') wait(state, 1, seen);
  return seen;
};

test('każda skrzynia ma ten sam skład zapasu, a rzeczy w niej się nie powtarzają', () => {
  for (const players of [3, 8, 16]) {
    for (const { stock } of createAuction(players, 5).crates) {
      assert.deepEqual([0, 1, 2, 3].map((kind) => stock.filter((item) => kindOf(item) === kind).length), [...RULES.stock]);
      assert.equal(new Set(stock).size, stock.length);
    }
  }
  assert.ok(OF_KIND.every((items, kind) => items.length >= RULES.stock[kind]!));
  // Skup płaci zawsze mniej, niż rzecz jest warta, a kłopot w skupie też kosztuje.
  const crate = createAuction(4, 1).crates[0]!;
  crate.slots = [0, 1, 2, 3, 4, 5];
  assert.equal(leftOf(crate), crate.stock.slice(6).reduce((sum, item) => sum + THINGS[item]!.value, 0) * RULES.scrap);
});

test('do ośmiu osób każdy ma własną skrzynię, a od dziewięciu pakuje się w parach', () => {
  assert.deepEqual([3, 5, 6, 8, 9, 10, 11, 16].map((n) => [cratesFor(n), roundsFor(n)]), [[3, 2], [5, 2], [6, 1], [8, 1], [5, 2], [5, 2], [6, 1], [8, 1]]);
  for (const players of [3, 8, 9, 16]) {
    const state = createAuction(players, 3);
    assert.deepEqual(state.crates.flatMap((c) => c.owners).sort((a, b) => a - b), state.players.map((_, i) => i));
    assert.ok(state.crates.every((c) => c.owners.length <= (players > 8 ? 2 : 1)));
  }
});

test('pakuje się tylko własne miejsca, a wieko da się zabić dopiero pełnej skrzyni', () => {
  const state = createAuction(10, 4);
  const crate = state.crates[0]!;
  const [a, b] = crate.owners as [number, number];
  step(state, only(state, a, deed('put', 0)));
  step(state, only(state, b, deed('put', 0)));
  assert.deepEqual(crate.slots, [0, -1, -1, -1, -1, -1], 'tej samej rzeczy nie da się włożyć dwa razy');
  step(state, only(state, b, deed('put', 9)));
  assert.deepEqual(crate.slots, [0, 9, -1, -1, -1, -1]);
  step(state, only(state, b, deed('take', 0)));
  assert.equal(crate.slots[0], 0, 'wspólnikowi nie wyjmuje się rzeczy');
  step(state, only(state, a, deed('ready')));
  assert.equal(state.players[a]!.ready, false);
  for (const item of [1, 2, 3]) step(state, only(state, a, deed('put', item)));
  assert.deepEqual(crate.slots, [0, 9, 1, -1, 2, -1], 'trzecia rzecz nie ma już miejsca');
  step(state, only(state, a, deed('ready')));
  assert.equal(state.players[a]!.ready, true);
  step(state, only(state, a, deed('take', 0)));
  assert.equal(crate.slots[0], 0, 'po zabiciu wieka nic się nie zmienia');
  assert.ok(isMine(crate, a, 4) && !isMine(crate, a, 5));
});

test('kto nie zdążył spakować, temu resztę dorzuca gra', () => {
  const state = createAuction(4, 2);
  wait(state, RULES.firstPackTicks);
  assert.equal(state.phase, 'lot');
  for (const crate of state.crates) assert.equal(new Set(crate.slots).size, RULES.slots);
});

test('rzeczy wychodzą po jednej, od wierzchu, a skrzynia bez ofert idzie do skupu', () => {
  const state = packed(4);
  const crate = onTable(state);
  const seller = crate.owners[0]!;
  const seen = untilSold(state);
  const shown = seen.flatMap((e) => (e.type === 'reveal' ? [e.item] : []));
  assert.deepEqual(shown, itemsOf(crate));
  assert.ok(seen.some((e) => e.type === 'unsold'));
  assert.equal(state.players[seller]!.cash, RULES.cash + Math.round(leftOf(crate) + worthOf(crate) * RULES.scrap));
  assert.equal(state.sales[0]!.buyer, -1);
});

test('kupujący płaci cenę i bierze wszystko, także to, co wyszło po młotku', () => {
  const state = packed(4, 1, [2, 3, 4, 7, 8, 9]);
  const crate = onTable(state);
  const [seller, who] = [crate.owners[0]!, buyer(state)];
  // Klient, który nic tu nie bierze, więc skrzynia jest warta tyle, co zawsze.
  const client = SORTS.findIndex((sort) => itemsOf(crate).every((item) => THINGS[item]!.sort !== sort));
  assert.ok(client >= 0);
  state.players[who]!.client = client;
  wait(state, RULES.firstTicks + 10);
  assert.equal(state.seen, 1);
  step(state, only(state, who, offer(state, 200)));
  step(state, only(state, buyer(state, [who]), offer(state, 50)));
  step(state, only(state, who, offer(state, 200)));
  assert.equal(state.price, 450);
  const seen = untilSold(state);
  assert.ok(seen.some((e) => e.type === 'sold' && e.buyer === who && e.price === 450));
  assert.equal(seen.filter((e) => e.type === 'reveal').length, 5, 'reszta wysypuje się na stół');
  assert.equal(state.players[who]!.cash, RULES.cash - 450 + worthOf(crate, client));
  assert.equal(state.players[seller]!.cash, RULES.cash + 450 + Math.round(leftOf(crate)));
  assert.equal(state.players[seller]!.dumped, 2);
  assert.equal(shownOf(state, who), worthOf(crate, client));
  // Kupiec stracił, więc na medale trafił sprzedawca, a oberwał kupiec.
  assert.ok(worthOf(crate, client) < 450);
  assert.deepEqual(AUCTION.tally(state).map((t) => [t.hits, t.falls]), state.players.map((_, id) => [Number(id === seller), Number(id === who)]));
});

test('klient dopłaca za rzeczy jednego rodzaju, także za kłopoty, a sprzedający nic z tego nie ma', () => {
  for (const sort of SORTS) {
    const state = packed(4, 1, [0, 1, 2, 3, 8, 9]);
    const crate = onTable(state);
    const [seller, who] = [crate.owners[0]!, buyer(state)];
    state.players[who]!.client = SORTS.indexOf(sort);
    const wanted = itemsOf(crate).filter((item) => THINGS[item]!.sort === sort).length;
    step(state, only(state, who, offer(state, 200)));
    untilSold(state);
    assert.equal(state.players[who]!.cash, RULES.cash - 200 + worthOf(crate) + wanted * RULES.client);
    assert.equal(state.players[seller]!.cash, RULES.cash + 200 + Math.round(leftOf(crate)));
  }
});

test('klienci rozchodzą się po równo, a każdy rodzaj naprawdę bywa w skrzyniach', () => {
  for (const players of [3, 8, 16]) {
    const state = createAuction(players, 9);
    const many = SORTS.map((_, client) => state.players.filter((p) => p.client === client).length);
    assert.ok(Math.max(...many) - Math.min(...many) <= 1);
  }
  const stock = Array.from({ length: 60 }, (_, seed) => createAuction(4, seed).crates.flatMap((c) => c.stock)).flat();
  for (const sort of SORTS) {
    const share = (stock.filter((item) => THINGS[item]!.sort === sort).length / stock.length) * 10;
    assert.ok(share > 1.3 && share < 2.7, `${sort}: ${share.toFixed(2)} na skrzynię`);
  }
});

test('podbicie od starej ceny przepada, zamiast przepłacić', () => {
  const state = packed(5);
  const first = buyer(state);
  const second = buyer(state, [first]);
  const late = offer(state, RULES.raises[0]);
  step(state, only(state, first, late));
  step(state, only(state, second, late));
  assert.equal(state.leader, first);
  assert.ok(state.events.some((e) => e.type === 'late' && e.player === second));
  assert.equal(canOffer(state, second, state.price + RULES.raises[1] + STEP), false, 'nie da się przeskoczyć o więcej niż duże podbicie');
  assert.equal(canOffer(state, first, state.price + STEP), false, 'nikt nie przebija sam siebie');
  state.players[second]!.cash = state.price;
  assert.equal(canOffer(state, second, state.price + STEP), false, 'nie da się dać więcej, niż się ma');
});

test('po każdej nowej rzeczy jest czas na reakcję, a młotek spada najpóźniej po pół minuty', () => {
  const state = packed(4);
  const [a, b] = [buyer(state), buyer(state, [buyer(state)])];
  for (const p of state.players) p.cash = 1e6;
  const start = state.phaseAt;
  let shown = 0;
  while (state.phase === 'lot') {
    const turn = state.leader === a ? b : a;
    step(state, state.tick % 20 ? [] : only(state, turn, offer(state, 50)));
    if (state.events.some((e) => e.type === 'reveal')) {
      shown = state.tick;
      if (state.leader >= 0) assert.ok(state.phaseEndsAt - state.tick >= RULES.reactTicks);
    }
  }
  assert.ok(shown > start);
  assert.equal(state.tick - start, RULES.lotTicks);
});

test('kto podbija własną skrzynię i zostanie z nią sam, nic nie płaci i oddaje ją do skupu', () => {
  const state = packed(4);
  const crate = onTable(state);
  const seller = crate.owners[0]!;
  step(state, only(state, seller, offer(state, 200)));
  assert.equal(state.leader, seller);
  const seen = untilSold(state);
  assert.ok(seen.some((e) => e.type === 'unsold'));
  assert.equal(state.players[seller]!.cash, RULES.cash + Math.round(leftOf(crate) + worthOf(crate) * RULES.scrap));
});

test('but trafia prowadzącego, który przez chwilę nie podbija, a schylony go unika', () => {
  for (const ducks of [false, true]) {
    const state = packed(4);
    const [a, b] = [buyer(state), buyer(state, [buyer(state)])];
    step(state, only(state, a, offer(state, 50)));
    step(state, only(state, b, deed('boot')));
    wait(state, RULES.flyTicks - 20);
    step(state, only(state, a, ducks ? deed('duck') : IDLE_INPUT));
    const seen = wait(state, 25);
    assert.ok(seen.some((e) => e.type === (ducks ? 'miss' : 'hit')));
    step(state, only(state, b, offer(state, 50)));
    assert.equal(state.leader, b);
    assert.equal(canOffer(state, a, state.price + 50), ducks);
    step(state, only(state, b, deed('boot')));
    assert.equal(state.shoes.length, 0, 'drugiego buta nie ma');
  }
});

test('po zepsutej grochówce przesiaduje się pierwszą skrzynię', () => {
  const state = packed(4);
  const who = buyer(state);
  state.players[who]!.sick = 1;
  assert.equal(canOffer(state, who, 50), false);
  wait(state, RULES.lotTicks * 2);
  assert.equal(state.sales.length >= 1, true);
});

test('w parze zysk dzieli się na pół, a w drugiej rundzie jest inny wspólnik', () => {
  const state = packed(10);
  const pairs = state.crates.map((c) => [...c.owners].sort().join());
  const crate = onTable(state);
  const who = buyer(state);
  step(state, only(state, who, offer(state, 200)));
  untilSold(state);
  for (const id of crate.owners) assert.equal(state.players[id]!.cash, RULES.cash + 100 + Math.round(leftOf(crate) / 2));
  while (state.round === 0) wait(state, 60);
  assert.equal(state.phase, 'pack');
  assert.ok(state.crates.every((c) => !pairs.includes([...c.owners].sort().join())));
  assert.ok(state.crates.every((c) => c.slots.every((item) => item < 0)) && state.players.every((p) => !p.ready));
});

test('boty zawsze kończą partię, a ta sama partia zawsze wychodzi tak samo', () => {
  const play = (players: number, seed: number): AuctionState => {
    const state = createAuction(players, seed);
    const minds = state.players.map((_, i) => createBot(BOT_SKILLS[(['easy', 'normal', 'hard'] as const)[i % 3]!], seed + i));
    while (state.phase !== 'over') {
      step(state, minds.map((mind, i) => botInput(mind, state, i)));
      assert.ok(state.tick < 60 * 60 * 6);
    }
    return state;
  };
  for (const players of [3, 5, 8, 9, 16]) {
    const state = play(players, players);
    assert.equal(state.sales.length, cratesFor(players) * roundsFor(players));
    assert.equal(state.sales.filter((sale) => sale.buyer >= 0).length * 2 > state.sales.length, true, 'większość skrzyń ktoś kupuje');
    assert.ok(state.players.every((p) => Number.isInteger(p.cash)));
    assert.equal(Math.min(...placesOf(state)), 1);
    assert.deepEqual(play(players, players), state);
  }
  assert.equal(crateOf(createAuction(3, 1), 2).owners[0], 2);
});

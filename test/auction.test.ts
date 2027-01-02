import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/auction/data/bots.ts';
import { RULES, TRAITS } from '../src/auction/data/rules.ts';
import { LABELS, THINGS, tierOf } from '../src/auction/data/things.ts';
import { askOf, buyersOf, canRaise, createAuction, dealNow, deed, IDLE_INPUT, isOpen, offersOf, placesOf, scoopOf, spareOf, step } from '../src/auction/sim/auction.ts';
import { botInput, createBot } from '../src/auction/sim/bots.ts';
import { AUCTION } from '../src/auction/sim/online.ts';
import type { AuctionState, GameEvent, Input } from '../src/auction/sim/types.ts';
import { equip } from '../src/net/kits.ts';

const tick = (state: AuctionState, inputs: Record<number, Input> = {}): GameEvent[] => {
  step(state, state.players.map((_, id) => inputs[id] ?? IDLE_INPUT));
  return state.events;
};
const wait = (state: AuctionState, ticks: number): GameEvent[] => Array.from({ length: ticks }, () => tick(state)).flat();
const until = (state: AuctionState, phase: AuctionState['phase']): GameEvent[] => {
  const events: GameEvent[] = [];
  while (state.phase !== phase) events.push(...tick(state));
  return events;
};
/** Partia doprowadzona do danej fazy. `pack` ustawia skrzynie, zanim zapadną wieka. */
function at(phase: AuctionState['phase'], pack: (state: AuctionState) => void = () => {}, players = 8, seed = 3): AuctionState {
  const state = createAuction(players, seed);
  pack(state);
  until(state, phase);
  return state;
}
const sideOf = (state: AuctionState, buyer: number, seller: number): number => offersOf(state, buyer).indexOf(seller);

test('każdy dostaje skarb, rzecz średnią i dwa graty, a w małej grupie nic się nie powtarza', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const state = createAuction(5, seed * 7);
    for (const { stock } of state.players) {
      assert.deepEqual(stock.map(tierOf), [0, 1, 2, 2]);
      assert.equal(new Set(stock).size, 4);
    }
    assert.equal(new Set(state.players.map((p) => p.stock[0])).size, 5);
  }
});

test('każdą etykietę poza prawdziwą da się obalić, a graty udają coś drogiego', () => {
  LABELS.forEach((labels, item) => {
    assert.equal(labels[0], item);
    assert.equal(new Set(labels).size, 4, THINGS[item]!.name);
    for (const label of labels.slice(1)) {
      assert.ok(THINGS[item]!.traits.some((v, k) => v !== THINGS[label]!.traits[k]), `${THINGS[item]!.name} i ${THINGS[label]!.name} są nie do odróżnienia`);
      assert.ok(THINGS[label]!.value >= 250);
    }
  });
});

test('każdą skrzynię licytują trzy osoby, nikt nie licytuje własnej, a co rundę jest ktoś nowy', () => {
  for (const players of [3, 4, 5, 8, 16]) {
    const state = createAuction(players, 11);
    const seen: string[] = [];
    for (let round = 0; round < RULES.rounds; round++) {
      state.round = round;
      for (let id = 0; id < players; id++) {
        const offers = offersOf(state, id);
        assert.equal(new Set(offers).size, Math.min(RULES.offers, players - 1));
        assert.ok(!offers.includes(id));
        for (const seller of offers) assert.ok(buyersOf(state, seller).includes(id));
      }
      seen.push([...offersOf(state, 0)].sort().join());
    }
    if (players > 4) assert.equal(new Set(seen).size, RULES.rounds);
  }
});

test('zabite wieko zamyka wybór, a gdy zabiją wszyscy, nie czeka się do końca czasu', () => {
  const state = createAuction(5, 4);
  tick(state, { 0: deed('item', 3) });
  const junk = state.players[0]!.stock[3]!;
  assert.deepEqual([dealNow(state, 0).item, dealNow(state, 0).label], [junk, junk], 'nowa rzecz zaczyna od prawdziwej etykiety');
  tick(state, { 0: deed('label', 1) });
  assert.equal(dealNow(state, 0).label, LABELS[junk]![1]);
  tick(state, { 0: deed('ready') });
  tick(state, { 0: deed('item', 0) });
  assert.equal(dealNow(state, 0).item, junk);
  tick(state, Object.fromEntries([1, 2, 3, 4].map((id) => [id, deed('ready')])));
  tick(state);
  assert.equal(state.phase, 'look');
});

test('sprawdzenie mówi prawdę o rzeczy w środku, a po łapówce pierwsze zgadza się z etykietą', () => {
  for (const bribe of [false, true]) {
    const state = at('look', (s) => {
      const p = s.players[0]!;
      p.deal.item = p.stock[3]!;
      p.deal.label = LABELS[p.stock[3]!]![1]!;
      if (bribe) tick(s, { 0: deed('bribe') });
    });
    const { item, label } = dealNow(state, 0);
    const wrong = THINGS[item]!.traits.findIndex((v, k) => v !== THINGS[label]!.traits[k]);
    for (const buyer of buyersOf(state, 0)) {
      const side = sideOf(state, buyer, 0);
      tick(state, { [buyer]: deed('check', side * TRAITS.length + wrong) });
      assert.equal(state.players[buyer]!.looks[0]!.value, THINGS[bribe ? label : item]!.traits[wrong]);
      // Drugie sprawdzenie tej samej skrzyni mówi już prawdę.
      const other = (wrong + 1) % TRAITS.length;
      tick(state, { [buyer]: deed('check', side * TRAITS.length + other) });
      assert.equal(state.players[buyer]!.looks[1]!.value, THINGS[item]!.traits[other]);
    }
    assert.equal(state.players[0]!.bribes, bribe ? 0 : RULES.bribes);
  }
});

test('łapówka jest jedna, a przed zabiciem wieka można ją cofnąć', () => {
  const state = createAuction(5, 9);
  tick(state, { 0: deed('bribe') });
  tick(state, { 0: deed('bribe') });
  assert.equal(state.players[0]!.bribes, 1);
  tick(state, { 0: deed('bribe') });
  const round = () => state.round;
  while (round() === 0) tick(state);
  tick(state, { 0: deed('bribe') });
  assert.equal(dealNow(state, 0).bribed, false);
});

test('wygrywa ostatnia oferta, płaci się dopiero po otwarciu, a grat wart jest tyle, ile jest', () => {
  const state = at('bid', (s) => {
    const p = s.players[0]!;
    p.deal.item = p.stock[3]!;
    p.deal.label = LABELS[p.stock[3]!]![1]!;
  });
  const [a, b] = buyersOf(state, 0) as [number, number];
  const { item } = dealNow(state, 0);
  tick(state, { [a]: deed('raise', sideOf(state, a, 0)) });
  const first = dealNow(state, 0).price;
  assert.equal(canRaise(state, a, sideOf(state, a, 0)), false, 'prowadzący przebija sam siebie');
  const ask = askOf(dealNow(state, 0));
  tick(state, { [b]: deed('raise', sideOf(state, b, 0)) });
  assert.ok(ask > first);
  assert.deepEqual([dealNow(state, 0).leader, dealNow(state, 0).price], [b, ask]);
  assert.equal(spareOf(state, a), RULES.cash, 'przebity odzyskuje pieniądze');
  assert.equal(spareOf(state, b), RULES.cash - ask);
  const sold = until(state, 'open');
  assert.ok(sold.some((e) => e.type === 'sold' && e.seller === 0 && e.buyer === b));
  assert.equal(state.players[b]!.cash, RULES.cash);
  wait(state, RULES.lidTicks);
  assert.ok(isOpen(state));
  assert.deepEqual([state.players[b]!.cash, state.players[0]!.cash], [RULES.cash - ask, RULES.cash + ask]);
  assert.equal(state.players[b]!.points, RULES.cash - ask + THINGS[item]!.value);
  assert.ok(!state.players[0]!.stock.includes(item));
  assert.equal(state.players[0]!.lies, 1);
  assert.equal(scoopOf(state), 0);
});

test('skrzynia, której nikt nie chce, wraca do zapasu, a w historii nie widać, co w niej było kupione', () => {
  const state = at('bid');
  const before = [...state.players[2]!.stock];
  const events = [...until(state, 'open'), ...wait(state, RULES.lidTicks)];
  assert.equal(events.filter((e) => e.type === 'unsold').length, state.players.length);
  assert.deepEqual(state.players[2]!.stock, before);
  assert.equal(state.players[2]!.sales[0]!.buyer, -1);
  assert.equal(scoopOf(state), -1);
});

test('nikt nie obieca więcej, niż ma', () => {
  const state = at('bid');
  const buyer = 0;
  state.players[buyer]!.cash = 0;
  offersOf(state, buyer).forEach((_, side) => assert.equal(canRaise(state, buyer, side), false));
  tick(state, { [buyer]: deed('raise', 0) });
  assert.equal(dealNow(state, offersOf(state, buyer)[0]!).leader, -1);
});

test('but leci w prowadzącego i zabiera mu podbijanie, a schylony go unika', () => {
  for (const ducks of [false, true]) {
    const state = at('bid');
    const [a, b] = buyersOf(state, 0) as [number, number];
    const sideB = sideOf(state, b, 0);
    tick(state, { [b]: deed('boot', sideB) });
    assert.equal(state.players[b]!.boots, 1, 'bez prowadzącego nie ma w kogo rzucić');
    tick(state, { [a]: deed('raise', sideOf(state, a, 0)) });
    tick(state, { [b]: deed('boot', sideB) });
    assert.equal(state.players[b]!.boots, 0);
    wait(state, RULES.flyTicks - 10);
    tick(state, ducks ? { [a]: deed('duck') } : {});
    const events = wait(state, 12);
    assert.equal(events.some((e) => e.type === (ducks ? 'miss' : 'hit') && e.to === a), true);
    tick(state, { [b]: deed('raise', sideB) });
    assert.equal(canRaise(state, a, sideOf(state, a, 0)), ducks);
  }
});

test('stetoskop daje czwarte sprawdzenie, ale zabiera but, a po grochówce kupuje się w ciemno', () => {
  const rules = equip(AUCTION, [{ gear: true, soup: 0 }, { gear: false, soup: 1 }, ...Array.from({ length: 4 }, () => ({ gear: false, soup: 0 }))]);
  const state = rules.create(6, 5);
  while (state.phase !== 'look') rules.step(state, state.players.map(() => IDLE_INPUT));
  assert.deepEqual(state.players.map((p) => p.left), [RULES.looks + 1, 0, RULES.looks, RULES.looks, RULES.looks, RULES.looks]);
  assert.deepEqual(state.players.map((p) => p.boots), [0, 1, 1, 1, 1, 1]);
  while (state.round === 0 || state.phase !== 'look') rules.step(state, state.players.map(() => IDLE_INPUT));
  assert.deepEqual(state.players.slice(0, 2).map((p) => p.left), [RULES.looks + 1, RULES.looks]);
});

test('boty kończą partię w każdej liczbie osób, a pieniądze się zgadzają', () => {
  for (const players of [3, 5, 8, 16]) {
    const state = createAuction(players, 21 + players);
    const bots = state.players.map((_, id) => createBot(BOT_SKILLS.normal, id * 31 + 1));
    while (state.phase !== 'over') {
      step(state, bots.map((bot, id) => botInput(bot, state, id)));
      assert.ok(state.tick < 60 * 260, 'partia się nie kończy');
      assert.ok(state.players.every((_, id) => spareOf(state, id) >= 0));
    }
    assert.equal(state.players.reduce((sum, p) => sum + p.cash, 0), players * RULES.cash, 'gotówka się nie mnoży');
    for (const p of state.players) {
      assert.equal(p.points, p.cash + p.goods);
      assert.equal(p.sales.length, RULES.rounds);
    }
    assert.equal(Math.min(...placesOf(state)), 1);
  }
});

test('mecz po przewidzeniu własnych ruchów nie zdradza wyników przed serwerem', () => {
  const sure = at('bid');
  const ahead = structuredClone(sure);
  tick(ahead, { 0: deed('raise', 0) });
  ahead.players[0]!.cash = 1;
  const seen = AUCTION.view(ahead, sure);
  assert.equal(seen.players[0]!.cash, sure.players[0]!.cash);
  assert.equal(dealNow(seen, offersOf(seen, 0)[0]!).leader, 0);
  ahead.phase = 'open';
  assert.equal(AUCTION.view(ahead, sure), sure);
});

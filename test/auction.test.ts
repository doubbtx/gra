import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/auction/data/bots.ts';
import { RULES, TRAITS, VALUES } from '../src/auction/data/rules.ts';
import { THINGS } from '../src/auction/data/things.ts';
import { cluesOf, createAuction, IDLE_INPUT, kindOf, lotNow, mayBe, placesOf, step, traitOf, worth } from '../src/auction/sim/auction.ts';
import { botInput, createBot } from '../src/auction/sim/bots.ts';
import { AUCTION } from '../src/auction/sim/online.ts';
import type { AuctionState, GameEvent, Input } from '../src/auction/sim/types.ts';
import { equip } from '../src/net/kits.ts';

const tick = (state: AuctionState, inputs: Record<number, Partial<Input>> = {}): GameEvent[] => {
  step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, ...inputs[id] })));
  return state.events;
};
const wait = (state: AuctionState, ticks: number, inputs: Record<number, Partial<Input>> = {}): GameEvent[] => Array.from({ length: ticks }, () => tick(state, inputs)).flat();
/** Licytacja już trwa, a tabliczki trzymają podani gracze. */
function bidding(holders: number[], players = 5, seed = 3): { state: AuctionState; hold: Record<number, Partial<Input>> } {
  const state = createAuction(players, seed);
  while (state.phase === 'show') tick(state);
  const hold = Object.fromEntries(holders.map((id) => [id, { hold: true }]));
  wait(state, RULES.graceTicks + 1, hold);
  return { state, hold };
}

test('każda skrzynia jest zagadką: jedna cecha mówi coś, a wszystkie razem wszystko', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const state = createAuction(8, seed * 7);
    assert.equal(new Set(state.lots.map((lot) => lot.items[lot.truth])).size, RULES.crates, 'ta sama rzecz dwa razy');
    for (const lot of state.lots) {
      assert.equal(new Set(lot.items).size, RULES.candidates);
      const real = THINGS[lot.items[lot.truth]!]!;
      for (let k = 0; k < TRAITS.length; k++) {
        const same = lot.items.filter((i) => THINGS[i]!.traits[k] === real.traits[k]).length;
        assert.ok(same >= 2 && same <= 4);
        assert.equal(lot.kinds.filter((kind) => kind === k).length, 2, 'cechy nie są rozdane po równo');
      }
      assert.equal(lot.items.filter((i) => THINGS[i]!.traits.every((v, k) => v === real.traits[k])).length, 1);
    }
  }
});

test('spis rzeczy ma tylko istniejące cechy, a każda bywa w prawdziwej skrzyni', () => {
  for (const { name, traits, value } of THINGS) {
    traits.forEach((v, k) => assert.ok(v >= 0 && v < VALUES[k]!, name));
    assert.equal(Math.abs(value) % 10, 0, name);
  }
  const seen = new Set<number>();
  for (let seed = 1; seed <= 400; seed++) for (const lot of createAuction(5, seed).lots) seen.add(lot.items[lot.truth]!);
  assert.equal(seen.size, THINGS.length);
});

test('ostatni z tabliczką płaci, a przedostatni dostaje prowizję', () => {
  const { state, hold } = bidding([1, 2, 3]);
  wait(state, 60, hold);
  const lot = lotNow(state);
  const value = worth(0, lot.items[lot.truth]!);
  tick(state, { 1: { hold: true }, 3: { hold: true } });
  assert.equal(state.players[2]!.out, true);
  wait(state, 30, { 1: { hold: true }, 3: { hold: true } });
  const events = tick(state, { 3: { hold: true } });
  assert.ok(events.some((e) => e.type === 'sold' && e.player === 3));
  const { price, second, cut } = state.sale!;
  assert.equal(second, 1);
  assert.ok(price > RULES.startPrice && cut > 0);
  assert.equal(state.players[3]!.cash, RULES.cash - price);
  assert.equal(state.players[1]!.cash, RULES.cash + cut);
  assert.equal(state.players[3]!.goods, 0, 'wartość widać dopiero po otwarciu');
  wait(state, RULES.lidTicks + 1);
  assert.equal(state.players[3]!.points, RULES.cash - price + value);
});

test('kto nie podniósł na początku, nie dołączy później, a samotny płaci cenę wywoławczą', () => {
  const { state, hold } = bidding([1, 2]);
  const events = wait(state, 20, { ...hold, 0: { hold: true } });
  assert.ok(!events.some((e) => e.type === 'up'));
  const alone = bidding([4]).state;
  assert.equal(alone.sale!.winner, 4);
  assert.equal(alone.sale!.price, RULES.startPrice);
  assert.equal(bidding([]).state.sale, null);
});

test('cena nie przekracza pieniędzy, a na remis losuje młotek', () => {
  const { state, hold } = bidding([0, 1]);
  state.players[0]!.cash = 100;
  while (state.phase === 'bid') tick(state, hold);
  assert.equal(state.sale!.winner, 1);
  assert.ok(state.sale!.price <= 105);
  const tie = bidding([0, 1]).state;
  wait(tie, 30, { 0: { hold: true }, 1: { hold: true } });
  tick(tie);
  assert.ok([0, 1].includes(tie.sale!.winner));
});

test('but wytrąca tabliczkę, a schylonego mija', () => {
  const { state, hold } = bidding([0, 1, 2]);
  tick(state, { ...hold, 4: { act: true, aim: 1 } });
  const events = wait(state, RULES.flyTicks, hold);
  assert.ok(events.some((e) => e.type === 'hit' && e.to === 1));
  assert.equal(state.players[1]!.up, false);
  assert.equal(state.players[4]!.boots, RULES.boots - 1);

  tick(state, { 0: { hold: true }, 2: { hold: true }, 4: { act: true, aim: 2 } });
  wait(state, RULES.flyTicks - 10, { 0: { hold: true }, 2: { hold: true } });
  tick(state, { 0: { hold: true }, 2: { hold: true, duck: true } });
  const missed = wait(state, 12, { 0: { hold: true }, 2: { hold: true } });
  assert.ok(missed.some((e) => e.type === 'miss' && e.to === 2));
  assert.equal(state.players[2]!.up, true);
});

test('szepnąć można raz na skrzynię, a kłamstwo jest policzone', () => {
  const state = createAuction(5, 9);
  const kind = kindOf(state, 0);
  const lie = (traitOf(state, kind) + 1) % VALUES[kind]!;
  assert.equal(tick(state, { 0: { act: true, aim: 0, claim: 0 } }).length, 0, 'do siebie się nie szepcze');
  assert.equal(tick(state, { 0: { act: true, aim: 2, claim: lie } }).length, 1);
  assert.equal(tick(state, { 0: { act: true, aim: 3, claim: lie } }).length, 0);
  assert.deepEqual(state.players[0]!.whisper, { to: 2, claim: lie });
  assert.equal(state.players[0]!.lies, 1);
});

test('stetoskop daje drugą wskazówkę za jeden but, a grochówka zabiera pierwszą skrzynię', () => {
  const state = equip(AUCTION, [{ gear: true, soup: 0 }, { gear: false, soup: 1 }, { gear: false, soup: 0 }]).create(3, 4);
  assert.equal(cluesOf(state, 0).length, 2);
  assert.equal(state.players[0]!.boots, RULES.boots - 1);
  assert.deepEqual(cluesOf(state, 1), []);
  assert.ok(lotNow(state).items.every((item) => mayBe(state, 1, item)));
  state.crate = 1;
  assert.equal(cluesOf(state, 0).length, 1);
  assert.equal(cluesOf(state, 1).length, 1);
});

test('partia botów się kończy, a majątek się zgadza', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const state = createAuction(8, seed * 31);
    const minds = state.players.map((_, i) => createBot(BOT_SKILLS.normal, seed + i * 9));
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      assert.ok(state.tick < 60 * 180, 'partia się nie kończy');
    }
    assert.ok(state.players.every((p) => p.cash >= 0 && p.points === p.cash + p.goods));
    assert.equal(Math.min(...placesOf(state)), 1);
  }
});

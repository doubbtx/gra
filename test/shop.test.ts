import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAMPAIGN } from '../src/campaign/data/rules.ts';
import { botBuy, botOrders, createCampaignBot, remember } from '../src/campaign/sim/bots.ts';
import { applyResult, canBuy, createCampaign, provincesOf, resolve, shop, shopFor } from '../src/campaign/sim/campaign.ts';
import { randomResult } from '../src/campaign/sim/minigame.ts';
import type { CampaignState } from '../src/campaign/sim/types.ts';

const { prices, tax, start } = CAMPAIGN;

/** Wojna, w której gracz 0 stoi przy pierwszym sklepie i ma pieniądze. */
function market(owner = -1): { state: CampaignState; at: number } {
  const state = createCampaign(8, 5);
  const at = state.shops[0]!;
  state.land.forEach((land, id) => state.players.some((p) => p.capital === id) || (land.owner = -1));
  state.land[provincesOf(state)[at]!.next.find((id) => state.land[id]!.owner === -1)!]!.owner = 0;
  state.land[at]!.owner = owner;
  for (const p of state.players) p.money = 10;
  return { state, at };
}

test('sklepy: trzy na wojnę, a na starcie nikt ich nie ma', () => {
  for (let seed = 1; seed < 40; seed++) {
    const state = createCampaign(5 + (seed % 4), seed);
    assert.equal(state.shops.length, 3);
    assert.ok(state.shops.every((id) => state.land[id]!.owner < 0));
  }
});

test('sklepy: kupuje tylko ten, kto ma dojście i pieniądze', () => {
  const { state, at } = market();
  assert.equal(shopFor(state, 0), at);
  assert.ok(canBuy(state, 0, { what: 'gear' }));
  const far = state.players.find((p) => shopFor(state, p.id) < 0)!.id;
  assert.ok(!canBuy(state, far, { what: 'gear' }));
  assert.ok(!canBuy(state, 0, { what: 'soup', player: 0 }) && !canBuy(state, 0, { what: 'soup', player: 9 }));
  state.players[0]!.money = prices.gear - 1;
  assert.ok(!canBuy(state, 0, { what: 'gear' }));
  shop(state, [{ what: 'gear' }]);
  assert.equal(state.players[0]!.money, prices.gear - 1);
  assert.ok(state.kits.every((k) => !k.gear && !k.soup));
});

test('sklepy: cudzy sklep bierze haracz, własny i niczyj nie', () => {
  for (const [owner, share] of [[-1, 0], [0, 0], [3, tax]] as const) {
    const { state, at } = market(owner);
    shop(state, [{ what: 'gear' }]);
    assert.equal(state.players[0]!.money, 10 - prices.gear);
    assert.equal(state.players[3]!.money, 10 + share);
    assert.deepEqual(state.kits[0], { gear: true, soup: 0 });
    assert.deepEqual(state.events, [{ type: 'buy', player: 0, buy: { what: 'gear' }, shop: at, owner: owner === 3 ? 3 : -1 }]);
    assert.throws(() => shop(state, []), /zamknięte/);
  }
});

test('sklepy: zakupy znikają po minigrze', () => {
  const { state } = market();
  shop(state, [{ what: 'gear' }]);
  applyResult(state, { places: [1, 2, 3, 4, 5, 6, 7, 8] });
  assert.deepEqual(state.kits, []);
});

test('sklepy: grochówka się sumuje, ale tylko do dwóch', () => {
  const { state } = market();
  for (const p of state.players) state.land[provincesOf(state)[p.capital]!.next[0]!]!.owner = p.id;
  state.shops = state.players.slice(0, 3).map((p) => provincesOf(state)[p.capital]!.next[0]!);
  shop(state, [1, 2, 3].map(() => ({ what: 'soup' as const, player: 7 })));
  assert.equal(state.kits[7]!.soup, CAMPAIGN.maxSoup);
});

test('sklepy: przez całą wojnę nikt nie ma długu, a boty kupują', () => {
  let bought = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const state = createCampaign(8, seed);
    const luck = { rng: seed };
    const bots = state.players.map((p) => createCampaignBot(seed + p.id * 7919));
    assert.ok(state.players.every((p) => p.money === start.money));
    while (state.phase !== 'over') {
      shop(state, bots.map((bot, id) => botBuy(bot, state, id)));
      bought += state.events.length;
      assert.ok(state.players.every((p) => p.money >= 0));
      applyResult(state, randomResult(luck, bots.map(() => 1)));
      resolve(state, bots.map((bot, id) => botOrders(bot, state, id)));
      bots.forEach((bot, id) => remember(bot, state, id));
    }
  }
  assert.ok(bought > 20 * 8, `tylko ${bought} zakupów`);
});

test('wyłączenie grochówki blokuje zakup także w rozkazie wysłanym do serwera', () => {
  const { state } = market();
  state.settings = { ...state.settings, soup: false };
  shop(state, [{ what: 'soup', player: 1 }]);
  assert.equal(state.kits[1]!.soup, 0);
  assert.equal(state.players[0]!.money, 10);
});

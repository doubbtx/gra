import assert from 'node:assert/strict';
import test from 'node:test';
import { MINIGAMES, type MinigameKey } from '../src/campaign/data/minigames.ts';
import { betPay, CAMPAIGN, DEFAULTS, payFor } from '../src/campaign/data/rules.ts';
import { FITS, STRANGE_EVERY, TWIST, TWISTS, type Twist } from '../src/campaign/data/twists.ts';
import { botBet, createCampaignBot } from '../src/campaign/sim/bots.ts';
import { applyResult, canBet, createCampaign, nextArcade, NO_ORDERS, resolve, shop } from '../src/campaign/sim/campaign.ts';
import type { CampaignState } from '../src/campaign/sim/types.ts';
import { RULES } from '../src/net/games.ts';
import { readClient } from '../src/net/messages.ts';
import { LocalRound, Referee, RemoteRound, type Packed } from '../src/net/round.ts';
import { copy, fingerprint, type State } from '../src/net/rules.ts';
import { bend } from '../src/net/twists.ts';

const ranks = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
/** Jedna runda wojny bez grania: gracz 0 wygrywa, a ostatni przegrywa. */
function round(state: CampaignState, bets: number[] = []): void {
  shop(state, [], bets);
  applyResult(state, { places: ranks(state.players.length) });
  resolve(state, state.players.map(() => NO_ORDERS));
}

test('co trzecia runda ma utrudnienie, które pasuje do minigry i się nie powtarza', () => {
  const seen = new Set<Twist>();
  for (let seed = 1; seed <= 60; seed++) {
    const state = createCampaign(5, seed, undefined, { ...DEFAULTS, rounds: 8 });
    const mine: Twist[] = [];
    let fits = 0;
    while (state.phase !== 'over') {
      const { key } = MINIGAMES[state.minigame]!;
      assert.equal(state.twist !== null, state.round % STRANGE_EVERY === 0);
      if (state.twist) {
        assert.ok(state.twist === 'double' || FITS[key].includes(state.twist), `${state.twist} nie pasuje do ${key}`);
        mine.push(state.twist);
        fits = FITS[key].length;
        seen.add(state.twist);
      }
      round(state);
    }
    assert.equal(mine.length, 2);
    if (mine[0] === mine[1]) assert.equal(fits, 0, 'było z czego wybrać inne');
  }
  assert.equal(seen.size, TWISTS.length, 'któreś utrudnienie nigdy nie wypada');
});

test('ustawienie wyłącza dziwne rundy, a w samych minigrach też wypadają', () => {
  const off = createCampaign(5, 3, undefined, { ...DEFAULTS, strange: false });
  while (off.phase !== 'over') {
    assert.equal(off.twist, null);
    round(off);
  }
  const arcade = createCampaign(5, 3, undefined, { ...DEFAULTS, arcade: true, rounds: 5 });
  const twists: (Twist | null)[] = [];
  while (arcade.phase !== 'over') {
    twists.push(arcade.twist);
    applyResult(arcade, { places: ranks(5) });
    nextArcade(arcade);
  }
  assert.deepEqual(twists.map(Boolean), [false, false, true, false, false]);
});

test('podwójna stawka podwaja wypłatę, a w samych minigrach punkty', () => {
  const state = createCampaign(5, 1);
  state.twist = 'double';
  applyResult(state, { places: ranks(5) });
  assert.equal(state.players[0]!.income.minigame, 2 * payFor(1, 5));
  const arcade = createCampaign(5, 1, undefined, { ...DEFAULTS, arcade: true });
  arcade.twist = 'double';
  applyResult(arcade, { places: ranks(5) });
  assert.equal(arcade.players[0]!.service.minigames, 8);
});

test('zakład: kto trafi ostatniego, ten bierze wypłatę, a reszta traci stawkę', () => {
  const state = createCampaign(6, 9);
  assert.equal(canBet(state, 0, 5), false, 'w pierwszej rundzie nikt nie stawia');
  round(state);
  const before = state.players.map((p) => p.money);
  assert.equal(canBet(state, 0, 0), false, 'na siebie się nie stawia');
  assert.equal(canBet(state, 0, 6), false);
  shop(state, [], [5, 3, 2, -1]);
  assert.deepEqual(state.bets, [5, 3, -1, -1, -1, -1]);
  assert.equal(state.players[0]!.money, before[0]! - CAMPAIGN.bet.price);
  applyResult(state, { places: [1, 2, 3, 4, 5, 5] });
  assert.deepEqual(state.players.map((p) => p.income.bet), [betPay(6), 0, null, null, null, null]);
  assert.deepEqual(state.bets, []);
  const { income, money } = state.players[0]!;
  assert.equal(money, before[0]! - CAMPAIGN.bet.price + income.total);
});

test('gdy wszyscy mają to samo miejsce, stawka wraca', () => {
  const state = createCampaign(4, 9);
  round(state);
  shop(state, [], [1]);
  applyResult(state, { places: [1, 1, 1, 1] });
  assert.equal(state.players[0]!.income.bet, CAMPAIGN.bet.price);
});

test('na zakład nie idą pieniądze wydane w sklepie', () => {
  const state = createCampaign(5, 4);
  round(state);
  state.shops = [...state.shops.slice(0, 2), state.players[0]!.capital];
  state.players[0]!.money = CAMPAIGN.prices.gear;
  shop(state, [{ what: 'gear' }], [1]);
  assert.equal(state.kits[0]!.gear, true);
  assert.equal(state.bets[0], -1);
  assert.equal(state.players[0]!.money, 0);
});

test('bot stawia czasem, nigdy na siebie i nie ostatnie pieniądze', () => {
  const state = createCampaign(8, 4);
  round(state);
  for (const p of state.players) p.money = 12;
  const placed = ranks(200).map((seed) => botBet(createCampaignBot(seed), state, 2, null));
  assert.ok(!placed.includes(2));
  const share = placed.filter((on) => on >= 0).length / placed.length;
  assert.ok(share > 0.2 && share < 0.7, `stawia ${share}`);
  state.players[2]!.money = 3;
  assert.ok(ranks(50).every((seed) => botBet(createCampaignBot(seed), state, 2, null) === -1));
});

test('wiadomość z zakładem przechodzi tylko z numerem gracza', () => {
  assert.deepEqual(readClient({ t: 'bet', on: 3 }), { t: 'bet', on: 3 });
  assert.deepEqual(readClient({ t: 'bet', on: -1 }), { t: 'bet', on: -1 });
  for (const on of [-2, 16, 1.5, '1', null]) assert.equal(readClient({ t: 'bet', on }), null);
});

test('każde utrudnienie ma opis, a każda minigra listę', () => {
  for (const twist of TWISTS) assert.ok(TWIST[twist].name && TWIST[twist].how.length < 110 && TWIST[twist].note.length < 60);
  for (const { key } of MINIGAMES) assert.ok(FITS[key], key);
});

/** Pary do sprawdzenia: każde utrudnienie zmieniające rozkazy albo zegar w każdej minigrze, do której pasuje. */
const PAIRS = MINIGAMES.flatMap(({ key }) => FITS[key].filter((t) => t !== 'dark' && t !== 'heads').map((twist) => [key, twist] as [MinigameKey, Twist]));

test('utrudnienie zmienia mecz, ale zostaje on powtarzalny', () => {
  for (const [key, twist] of PAIRS) {
    const run = (rules: typeof RULES[MinigameKey]) => {
      const round = new LocalRound(rules, 5, 11, 'normal');
      for (let i = 0; i < 900; i++) round.advance(null);
      return fingerprint(round.state as State);
    };
    const bent = bend(key, RULES[key], twist);
    if (twist === 'fast') {
      assert.equal(bent.tempo, 1.25, key);
      continue;
    }
    const first = run(bent);
    assert.equal(first, run(bend(key, RULES[key], twist)), `${key} ${twist}`);
    if (twist !== 'mirror') assert.notEqual(first, run(RULES[key]), `${key}: ${twist} nic nie robi`);
  }
});

test('odwrócone lewo i prawo: bot idzie tam, gdzie chciał, a człowiek na odwrót', () => {
  for (const [key, twist] of PAIRS) {
    if (twist !== 'mirror') continue;
    const bent = bend(key, RULES[key], 'mirror');
    const input = Object.fromEntries(Object.entries(bent.fields).map(([name, field], i) => [name, typeof field === 'string' ? i % 2 === 0 : (i + 1) / 20]));
    Object.assign(input, 'lookX' in input ? { lookX: 0.6, lookY: 0.8 } : {});
    let got: Record<string, unknown> = {};
    const spy = bend(key, { ...RULES[key], step: (_: unknown, inputs: readonly Record<string, unknown>[]) => void (got = inputs[0]!), think: () => input }, 'mirror');
    spy.step({}, [input]);
    assert.notDeepEqual(got, input, `${key}: nic się nie odwróciło`);
    spy.step({}, [spy.think(null, {}, 0)]);
    for (const [name, value] of Object.entries(input)) assert.ok(Math.abs(Number(got[name]) - Number(value)) < 1e-9, `${key}: bot zgubił ${name}`);
  }
});

test('przez sieć utrudnienie liczy się tak samo u wszystkich', () => {
  for (const [key, twist] of PAIRS) {
    if (twist === 'fast') continue;
    const rules = bend(key, RULES[key], twist);
    const referee = new Referee(rules, [true, false, false, false, false], 5, 'normal');
    const sent: [number, number[]][] = [];
    let drifts = 0;
    const browser = new RemoteRound(bend(key, RULES[key], twist), { players: 5, seed: 5, me: 0, lead: 4 }, (tick, order) => sent.push([tick, order]), () => drifts++);
    const mind = rules.createBot('normal', 77);
    for (let i = 0; i < 400; i++) {
      for (const [tick, order] of sent.splice(0)) referee.receive(0, tick, order);
      const orders = referee.advance();
      browser.receive({ first: referee.state.tick, orders: [orders as Packed[]], margin: referee.margin(0) });
      if (i % 40 === 0) browser.check(referee.state.tick, fingerprint(referee.state));
      browser.advance(rules.think(mind, copy(referee.state), 0));
    }
    assert.equal(drifts, 0, `${key} ${twist} rozjeżdża się w sieci`);
  }
});

test('kurs przyspieszony naprawdę przyspiesza zegar', () => {
  const round = new LocalRound(bend('swap', RULES.swap, 'fast'), 5, 1, 'easy');
  assert.equal(round.rate, 1.25);
  const remote = new RemoteRound(bend('swap', RULES.swap, 'fast'), { players: 5, seed: 1, me: 0, lead: 4 }, () => {});
  assert.ok(Math.abs(remote.rate - 1.25) < 1e-9);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play } from '../scripts/simulate-net.ts';
import { MINIGAMES, type MinigameKey } from '../src/campaign/data/minigames.ts';
import { RULES } from '../src/net/games.ts';
import { Referee, RemoteRound } from '../src/net/round.ts';
import { addPresses, copy, fingerprint, hold, pack, unpack, type State } from '../src/net/rules.ts';

for (const key of Object.keys(RULES) as MinigameKey[]) {
  const rules = RULES[key];

  test(`${key}: każdy gracz widzi ten sam mecz co serwer mimo opóźnienia`, () => {
    const { referee, guests, real, drifts } = play(rules);
    assert.equal(drifts, 0);
    for (const g of guests) {
      assert.equal(fingerprint(g.round.state), fingerprint(referee.state));
      assert.deepEqual(rules.places(g.round.state), rules.places(referee.state));
      const tally = rules.tally(referee.state);
      assert.deepEqual(rules.tally(g.round.state), tally);
      assert.equal(tally.length, rules.places(referee.state).length);
      assert.ok(tally.some((t) => t.hits > 0) && tally.some((t) => t.falls > 0), 'nikt nikogo nie trafił');
      // Zdarzenia, które rozstrzygają o meczu, pokazują się co do jednego.
      for (const [type, count] of real) {
        const got = g.events.get(type) ?? 0;
        assert.ok(Math.abs(got - count) <= Math.max(2, count * 0.05), `${type}: ${got} zamiast ${count}`);
      }
    }
  });

  test(`${key}: stan i rozkazy przechodzą przez JSON bez zmian`, () => {
    const state = rules.create(8, 3);
    const minds = Array.from({ length: 8 }, (_, i) => rules.createBot('normal', i));
    for (let tick = 0; tick < 2400; tick++) {
      const orders = minds.map((mind, i) => pack(rules.fields, rules.think(mind, state, i)));
      assert.ok(orders.flat().every(Number.isInteger));
      rules.step(state, orders.map((o) => unpack(rules.fields, o)));
      if (tick % 300) continue;
      const again = JSON.parse(JSON.stringify(state)) as State;
      assert.equal(fingerprint(again), fingerprint(state));
      assert.equal(fingerprint(copy(state)), fingerprint(state));
      // Dalszy ciąg z kopii jest taki sam, więc można wrócić do gry w środku partii.
      const other = copy(state);
      rules.step(again, []);
      rules.step(other, []);
      assert.equal(fingerprint(again), fingerprint(other));
    }
  });
}

test('wygładzanie ruchu przesuwa tylko kopie, a nie przewidywany stan', () => {
  for (const [key, rules] of Object.entries(RULES)) {
    const [ahead, sure] = [rules.create(5, 3), rules.create(5, 3)];
    const own = new Set<object>([...rules.movers(ahead), ...rules.movers(sure)]);
    for (const spot of rules.movers(rules.view(ahead, sure) as typeof ahead)) assert.ok(!own.has(spot), key);
  }
});

test('koniec meczu nie zawiesza przeglądarki, która jest daleko z tyłu', () => {
  const rules = RULES.swap;
  const sent: number[] = [];
  const round = new RemoteRound<State, Record<string, number | boolean>>(rules, { players: 5, seed: 1, me: 0, lead: 12 }, (tick) => {
    sent.push(tick);
    assert.ok(sent.length < 100_000);
  });
  const referee = new Referee<State, Record<string, number | boolean>>(rules, [false, false, false, false, false], 1, 'normal');
  const orders: number[][][] = [];
  while (referee.state.phase !== 'over') orders.push(referee.advance());
  const end = orders.length;
  // Wszystko poza ostatnimi pięcioma tickami przyszło naraz, jak po powrocie z innej karty.
  round.receive({ first: 1, orders: orders.slice(0, end - 5), margin: 3 });
  round.advance(null);
  assert.notEqual(round.state.phase, 'over');
  round.advance(null);
  round.receive({ first: end - 4, orders: orders.slice(end - 5), margin: 3 });
  round.advance(null);
  assert.equal(round.state.phase, 'over');
  assert.equal(fingerprint(round.state), fingerprint(referee.state));
});

test('minigra na liście losowania ma zasady dla sieci', () => {
  assert.deepEqual(Object.keys(RULES).sort(), MINIGAMES.map((m) => m.key).sort());
});

test('zły rozkaz jest odrzucany, a spóźnione naciśnięcie nie przepada', () => {
  const { fields, idle } = RULES['one-bullet'];
  const good = pack(fields, { ...idle, moveX: 0.5, fire: true });
  assert.deepEqual(unpack(fields, good), { ...idle, moveX: 0.5, fire: true });
  for (const bad of [null, 'x', {}, [], good.slice(1), [...good, 0], good.map(() => 0.5), good.map(() => 1e9), good.map(() => '1'), good.map(() => null)]) assert.equal(unpack(fields, bad), null);
  assert.equal(hold(fields, { ...idle, fire: true }).fire, false);
  assert.equal(addPresses(fields, idle, { ...idle, fire: true }).fire, true);
});

for (const [key, press, there, elsewhere] of [
  ['parade', 'point', { aim: 4 }, { aim: 11 }],
  ['snipers', 'fire', { x: 0.1, z: -0.02 }, { x: -0.05, z: 0.03 }],
  ['portrait', 'set', { slot: 2, pick: 3 }, { slot: 0, pick: 1 }],
  ['dictation', 'send', { sheet: 2, slot: 1, letters: 1234, sum: 987654321 }, { sheet: 2, slot: 0, letters: 77 }],
  ['dictation', 'toss', { whom: 3 }, { whom: 1 }],
  ['exam', 'send', { turn: 4, value: 1410, slot: 2, letters: 77, sum: 987654321 }, { turn: 4, value: 0, slot: 0, letters: 5 }],
  ['exam', 'hold', { show: 3 }, { show: 1 }],
  ['smuggle', 'hit', { show: 3 }, { show: 1 }],
  ['enigma', 'send', { turn: 2, value: 5000 }, { turn: 2, value: 17 }],
  ['assembly', 'fire', { aim: 3 }, { aim: 1 }],
  ['assembly', 'pick', { part: 7 }, { part: 2 }],
  ['workshop', 'use', { target: 107, work: 2 }, { target: 12, work: 0 }],
  ['liar', 'lay', { touch: 5 }, { touch: 2 }],
  ['liar', 'kick', { whom: 3 }, { whom: 1 }],
  ['bomb', 'act', { part: 2, value: -4, bomb: 1 }, { part: 0, value: 3, bomb: 0 }],
  ['bomb', 'prank', { what: 2, whom: 3 }, { what: 0, whom: 1 }],
  ['junk', 'act', { lookX: 0, lookY: 1, tilt: -0.4 }, { lookX: 1, lookY: 0, tilt: 0 }],
  ['auction', 'act', { what: 0, which: 6 }, { what: 3, which: 12 }],
  ['one-bullet', 'fire', { lookX: 0, lookY: 1, slope: 0.5 }, { lookX: 1, lookY: 0, slope: 0 }],
] as const) {
  test(`${key}, ${press}: spóźnione kliknięcie działa tam, gdzie gracz wtedy celował`, () => {
    const { fields, idle } = RULES[key];
    const referee = new Referee<State, Record<string, number | boolean>>(RULES[key], [true, false, false, false, false], 1, 'normal');
    const now = { ...idle, ...elsewhere };
    const advance = () => unpack(fields, referee.advance()[0]);
    for (let tick = 1; tick <= 5; tick++) {
      referee.receive(0, tick, pack(fields, now));
      advance();
    }
    // Kliknięcie z ticku 5 dochodzi, gdy serwer liczy już szósty, a celownik jest gdzie indziej.
    referee.receive(0, 5, pack(fields, { ...idle, ...there, [press]: true }));
    referee.receive(0, 6, pack(fields, now));
    assert.deepEqual(advance(), { ...now, ...there, [press]: true });
    // Następny rozkaz się zgubił, więc celownik wraca tam, gdzie był naprawdę.
    assert.deepEqual(advance(), now);
  });
}

test('gdy w jednym ticku zejdą się dwa kliknięcia, liczy się cel tego na czas', () => {
  const { fields, idle } = RULES.workshop;
  assert.deepEqual(addPresses(fields, { ...idle, target: 1, use: true }, { ...idle, target: 9, use: true }), { ...idle, target: 1, use: true });
});

for (const key of ['liar', 'bomb', 'planes', 'heroes', 'nail', 'scrap', 'submarine', 'fog', 'poczta', 'lopata', 'cyrk', 'palki', 'olimpiada'] as const) {
  test(`${key}: kampania dostaje miejsce każdego gracza, z remisami`, () => {
    const rules = RULES[key];
    const state = rules.create(5, 7);
    [4, 8, 2, 8, 6].forEach((points, id) => state.players[id].points = points);
    assert.deepEqual(rules.places(state), [4, 1, 5, 1, 3]);
  });
}

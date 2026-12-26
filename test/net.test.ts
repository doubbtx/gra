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

test('koniec meczu nie zawiesza przeglądarki, która jest daleko z tyłu', () => {
  const rules = RULES['trap-run'];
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

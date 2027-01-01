import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RULES } from '../src/net/games.ts';
import { Referee, RemoteRound } from '../src/net/round.ts';
import { copy } from '../src/net/rules.ts';
import { ONE_BULLET } from '../src/sim/online.ts';
import { best, col, fastest, Row, selectAwards } from '../src/results/book.ts';
import { sheets, track } from '../src/results/track.ts';
import { MINIGAMES } from '../src/campaign/data/minigames.ts';

test('Każda minigra ma arkusz z kompletem kolumn i co najmniej pięć kategorii', () => {
  for (const { key } of MINIGAMES) {
    const rows = Array.from({ length: 5 }, () => new Row());
    const state = RULES[key].create(rows.length, 7);
    const sheet = sheets[key];
    assert.ok(sheet.columns.filter((c) => c.title).length >= 5, key);
    assert.equal(sheet.cells(state, 0, rows[0]!).length, sheet.columns.length, key);
  }
});

test('Remis nie zabiera orderu. Same zera, brak próby i remis wszystkich nie dają orderów', () => {
  const rows = [new Row(), new Row(), new Row()];
  const columns = [fastest('Bieg', 'Sprinter'), col('Seria', 'Seria'), col('Trafienia', 'Strzelec'), col('Celność', 'Celność')];
  const awards = selectAwards(columns, rows, [
    [null, 0, 1, null],
    [6, 0, 1, null],
    [6, 0, 1, null],
  ]);
  assert.deepEqual(
    awards.map((a) => [a.index, a.winners]),
    [[0, [1, 2]]],
  );
});

test('Najwyżej trzy ordery, przy równorzędnych kategoriach pierwszeństwo mają różni gracze', () => {
  const rows = [new Row(), new Row(), new Row()];
  const awards = selectAwards(Array(4).fill(col('Strzały', 'Strzelec')), rows, [
    [8, 7, 0, 0],
    [0, 0, 5, 0],
    [0, 0, 0, 3],
  ]);
  assert.deepEqual(
    awards.map((a) => a.winners),
    [[0], [1], [2]],
  );
});

test('Celność z jednego strzału pozostaje w tabeli, ale nie wystarcza do orderu', () => {
  const rows = [new Row(), new Row()];
  rows[0]!.set('shots', 1);
  rows[1]!.set('shots', 5);
  assert.deepEqual(best(sheets['one-bullet'].columns[0]!, 0, rows, [[100], [80]])?.winners, [1]);
});

test('Petarda: odzyskany fotel liczy się dopiero wtedy, gdy ktoś w nim siedział', () => {
  const state = RULES.downhill.create(5, 1);
  const rows = Array.from({ length: 5 }, () => new Row());
  state.events = [
    { type: 'seat', player: 0, cart: 0, on: -1, how: 'back' },
    { type: 'seat', player: 1, cart: 1, on: 3, how: 'return' },
    { type: 'seat', player: 2, cart: 4, on: 4, how: 'steal' },
  ];
  sheets.downhill.record(state, rows);
  assert.deepEqual(rows.map((r, i) => sheets.downhill.cells(state, i, r)[2]), [0, 1, 0, 0, 0]);
});

test('Sieć: przewidywanie i powtórzone paczki nie zmieniają statystyk. Po luce nie ma zmyślonych rekordów', () => {
  const setup = { seed: 4, players: 5, me: 0, lead: 3 };
  const watch = () => track('one-bullet', ONE_BULLET, setup.players);
  const full = watch(),
    client = watch(),
    late = watch();
  const server = new Referee(full.rules, Array(setup.players).fill(false), setup.seed, 'normal');
  const remote = new RemoteRound(client.rules, setup, () => {});
  const restored = new RemoteRound(late.rules, setup, () => {});
  const playing = () => server.state.phase !== 'over';
  while (playing()) {
    const orders = [];
    const first = server.state.tick + 1;
    if (first === 501) restored.restore(copy(server.state));
    for (let i = 0; i < 5 && playing(); i++) orders.push(server.advance());
    const frames = { first, orders, margin: 3 };
    remote.receive(frames);
    remote.receive(frames);
    for (let i = 0; i < 5; i++) remote.advance(null);
    if (first > 500) {
      restored.receive(frames);
      restored.advance(null);
    }
  }
  assert.deepEqual(remote.state, server.state);
  assert.ok(full.report()?.awards.length);
  assert.deepEqual(client.report(), full.report());
  assert.equal(late.report(), null);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { equip } from '../src/net/kits.ts';
import { BOT_SKILLS } from '../src/smuggle/data/bots.ts';
import { BOOZE, DRAWN, ORDERS, RULES, SOCKS, TRAP, type Order } from '../src/smuggle/data/rules.ts';
import { botInput, createBot } from '../src/smuggle/sim/bots.ts';
import { canChoose, createSmuggle, IDLE_INPUT, NOBODY, opensAt, placesOf, rattles, shownMoney, step, turnOf, weightOf } from '../src/smuggle/sim/smuggle.ts';
import { SMUGGLE } from '../src/smuggle/sim/online.ts';
import type { Input, SmuggleState } from '../src/smuggle/sim/types.ts';

const nothing = (state: SmuggleState): Input[] => state.players.map(() => ({ ...IDLE_INPUT, turn: turnOf(state) }));
const order = (state: SmuggleState, orders: readonly (Partial<Input> | null)[]): Input[] => nothing(state).map((idle, id) => ({ ...idle, ...orders[id] }));
const until = (state: SmuggleState, done: () => boolean): void => {
  for (let i = 0; i < 20000 && !done(); i++) step(state, nothing(state));
  assert.ok(done());
};

/** Rozgrywa jeden kurs: co kto wiezie i czyją walizkę otwiera. */
function course(items: readonly number[], opens: readonly number[], name: Order = 'normal', prepare?: (state: SmuggleState) => void): SmuggleState {
  const state = createSmuggle(items.length, 3);
  state.orders[0] = name;
  prepare?.(state);
  until(state, () => state.phase === 'pack');
  step(state, order(state, items.map((item) => ({ pack: true, item }))));
  until(state, () => canChoose(state));
  step(state, order(state, opens.map((whom) => ({ open: true, whom }))));
  until(state, () => state.phase === 'reveal');
  return state;
}
const gains = (state: SmuggleState) => state.players.map((p) => p.gained);

test('bimber płaci, gdy nikt go nie otworzy, a inaczej dzielą się nim ci, którzy otworzyli', () => {
  assert.deepEqual(gains(course([BOOZE, SOCKS, SOCKS, SOCKS], [NOBODY, NOBODY, NOBODY, NOBODY])), [70, 20, 20, 20]);
  assert.deepEqual(gains(course([BOOZE, SOCKS, SOCKS, SOCKS], [NOBODY, 0, NOBODY, NOBODY])), [0, 90, 20, 20]);
  assert.deepEqual(gains(course([BOOZE, SOCKS, SOCKS, SOCKS], [NOBODY, 0, 0, 0])), [0, 43, 43, 43]);
});

test('za podpuchę płaci każdy, kto ją otworzył, a bez chętnych nie daje nic', () => {
  const state = course([TRAP, SOCKS, BOOZE, TRAP], [NOBODY, 0, 0, NOBODY]);
  assert.deepEqual(gains(state), [60, -10, 40, 0]);
  assert.deepEqual(state.players.map((p) => p.fooled), [0, 1, 1, 0]);
  assert.equal(state.players[2]!.smuggled, 1);
});

test('rozkaz dnia zmienia stawki, a w ostatnim kursie wszystko jest podwójne', () => {
  const items = [BOOZE, TRAP, SOCKS];
  const opens = [1, NOBODY, 1];
  assert.deepEqual(gains(course(items, opens, 'holiday')), [90, 60, -10]);
  assert.deepEqual(gains(course(items, opens, 'strict')), [40, 40, -10]);
  assert.deepEqual(gains(course(items, opens, 'fines')), [10, 120, -40]);
  assert.deepEqual(gains(course(items, opens, 'socks')), [40, 60, 10]);
  assert.deepEqual(gains(course(items, opens, 'last')), [80, 120, -20]);
  const quiet = course(items, opens, 'quiet');
  assert.ok(quiet.players.every((_, id) => !rattles(quiet, id)));
  for (const key of ['socks', 'booze', 'trap'] as const) assert.equal(ORDERS.last[key], ORDERS.normal[key] * 2);
});

test('w każdej partii jest zwykły pierwszy kurs, cztery różne rozkazy i podwójny ostatni', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 60; seed++) {
    const { orders } = createSmuggle(5, seed);
    assert.equal(orders.length, RULES.rounds);
    assert.deepEqual([orders[0], orders.at(-1)], ['normal', 'last']);
    const middle = orders.slice(1, -1);
    assert.equal(new Set(middle).size, middle.length);
    for (const name of middle) {
      assert.ok(DRAWN.includes(name));
      seen.add(name);
    }
  }
  assert.equal(seen.size, DRAWN.length);
});

test('waga jest wskazówką, ale nie zdradza wszystkiego, a skarpety nie brzęczą', () => {
  const weights = [new Set<number>(), new Set<number>(), new Set<number>()];
  for (let seed = 1; seed <= 300; seed++) {
    const state = createSmuggle(2, seed);
    until(state, () => state.phase === 'pack');
    for (const { kilos } of state.players) kilos.forEach((kilo, item) => weights[item]!.add(kilo));
  }
  const both = [...weights[BOOZE]!].filter((kilo) => weights[TRAP]!.has(kilo));
  assert.ok(both.length >= 7);
  assert.ok(Math.max(...weights[BOOZE]!) > Math.max(...weights[TRAP]!) && Math.min(...weights[TRAP]!) < Math.min(...weights[BOOZE]!));
  const state = course([SOCKS, BOOZE, TRAP], [NOBODY, NOBODY, NOBODY]);
  assert.deepEqual(state.players.map((_, id) => rattles(state, id)), [false, true, true]);
  assert.equal(weightOf(state.players[1]!), state.players[1]!.kilos[BOOZE]);
});

test('zdanie można zmienić do końca, a gdy wszyscy zdecydowali, nie trzeba czekać', () => {
  const state = createSmuggle(3, 9);
  until(state, () => state.phase === 'pack');
  step(state, order(state, [{ pack: true, item: BOOZE }, { pack: true, item: TRAP }, null]));
  assert.ok(state.phaseEndsAt - state.tick > 600);
  step(state, order(state, [{ pack: true, item: TRAP }, null, { pack: true, item: SOCKS }]));
  assert.equal(state.players[0]!.item, TRAP);
  assert.equal(state.phaseEndsAt - state.tick, RULES.settleTicks);
  until(state, () => canChoose(state));
  // Własnej walizki się nie otwiera, a cudzej, której nie ma, też nie.
  step(state, order(state, [{ open: true, whom: 0 }, { open: true, whom: 9 }, { open: true, whom: 1 }]));
  assert.deepEqual(state.players.map((p) => p.open), [-1, -1, 1]);
  step(state, order(state, [{ open: true, whom: 1 }, { open: true, whom: NOBODY }, { open: true, whom: 0 }]));
  assert.deepEqual(state.players.map((p) => p.open), [1, NOBODY, 0]);
  assert.equal(state.phaseEndsAt - state.tick, RULES.settleTicks);
});

test('spóźniony rozkaz z poprzedniego kursu nic nie robi, a kto nic nie wybrał, wiezie skarpety', () => {
  const state = createSmuggle(3, 9);
  until(state, () => state.round === 1 && state.phase === 'pack');
  assert.deepEqual(state.players.map((p) => p.money), [20, 20, 20]);
  step(state, state.players.map(() => ({ ...IDLE_INPUT, turn: 1, pack: true, item: BOOZE })));
  assert.deepEqual(state.players.map((p) => p.item), [-1, -1, -1]);
});

test('pies jest raz na całą partię i nie da się go wysłać do siebie', () => {
  const state = createSmuggle(3, 9);
  until(state, () => canChoose(state));
  step(state, order(state, [{ sniff: true, nose: 0 }]));
  assert.equal(state.players[0]!.dogs, 1);
  step(state, order(state, [{ sniff: true, nose: 2 }]));
  assert.deepEqual([state.players[0]!.dogs, state.players[0]!.sniff], [0, 2]);
  step(state, order(state, [{ sniff: true, nose: 1 }]));
  assert.equal(state.players[0]!.sniff, 2);
  until(state, () => state.round === 1 && canChoose(state));
  assert.equal(state.players[0]!.sniff, -1);
  step(state, order(state, [{ sniff: true, nose: 1 }]));
  assert.equal(state.players[0]!.sniff, -1);
});

test('pieniądze na pasku rosną razem z otwieranymi walizkami i na końcu zgadzają się z wynikiem', () => {
  const state = course([BOOZE, TRAP, SOCKS, BOOZE], [3, 0, 1, NOBODY], 'strict');
  const start = state.players.map((_, id) => shownMoney(state, id));
  assert.deepEqual(start, [0, 0, 0, 0]);
  const last = Math.max(...state.players.map((_, id) => opensAt(state, id)));
  let cracks = 0;
  while (state.tick < last) {
    step(state, nothing(state));
    cracks += state.events.filter((e) => e.type === 'crack').length;
  }
  assert.equal(cracks, 4);
  while (state.phase === 'reveal') step(state, nothing(state));
  assert.deepEqual(state.players.map((_, id) => shownMoney(state, id)), [70, 100, -10, -20]);
});

test('walizka z podwójnym dnem ratuje część bimbru, a grochówka zabiera pierwszy kurs', () => {
  const state = course([BOOZE, SOCKS, SOCKS], [NOBODY, 0, NOBODY], 'normal', (s) => SMUGGLE.outfit(s, 0));
  assert.deepEqual(gains(state), [RULES.lined.keeps, 90, 20]);
  const rules = equip(SMUGGLE, [{ gear: false, soup: 1 }, { gear: false, soup: 0 }]);
  const sick = rules.create(2, 4);
  while (sick.phase !== 'pack') rules.step(sick, nothing(sick));
  for (let i = 0; i < 400; i++) rules.step(sick, order(sick, [{ pack: true, item: BOOZE }, { pack: true, item: BOOZE }]));
  assert.deepEqual(sick.players.map((p) => p.item), [SOCKS, BOOZE]);
  while (sick.round === 0) rules.step(sick, order(sick, [{ open: true, whom: 1 }, { open: true, whom: NOBODY }]));
  assert.deepEqual(sick.players.map((p) => p.money), [20, 70]);
  rules.step(sick, order(sick, [{ pack: true, item: BOOZE }]));
  assert.equal(sick.players[0]!.item, BOOZE, 'w drugim kursie już zdrowy');
  // Komu gra się wolno wczytuje, tego sieć przez chwilę nie słyszy. To nie grochówka.
  const slow = createSmuggle(2, 4);
  until(slow, () => slow.phase === 'pack');
  for (let i = 0; i < 300; i++) step(slow, [IDLE_INPUT, IDLE_INPUT]);
  step(slow, order(slow, [{ pack: true, item: BOOZE }]));
  assert.equal(slow.players[0]!.item, BOOZE);
});

test('to samo ziarno i te same rozkazy dają tę samą partię, a stan przeżywa JSON w połowie', () => {
  for (const players of [2, 5, 8]) {
    const play = (json: boolean) => {
      let state = createSmuggle(players, 77);
      const minds = state.players.map((_, id) => createBot(BOT_SKILLS.normal, id + 3));
      while (state.phase !== 'over') {
        step(state, minds.map((mind, id) => botInput(mind, state, id)));
        if (json && state.tick === 3000) state = JSON.parse(JSON.stringify(state)) as SmuggleState;
      }
      return state;
    };
    const one = play(false);
    assert.deepEqual(play(true), one);
    assert.ok(placesOf(one).includes(1));
    assert.ok(one.players.every((p) => p.history.length === RULES.rounds && p.dogs >= 0));
    assert.ok(one.tick < 60 * 240, 'partia mieści się w czterech minutach');
  }
});

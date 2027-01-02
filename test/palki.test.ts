import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/palki/data/bots.ts';
import { RULES } from '../src/palki/data/rules.ts';
import { botInput, createBot } from '../src/palki/sim/bots.ts';
import { createPalki, heightPoints, IDLE_INPUT, isBomb, placesOf, pointsOf, seriesOf, step } from '../src/palki/sim/palki.ts';
import type { GameEvent, Input, PalkiState } from '../src/palki/sim/types.ts';

const idle = (state: PalkiState): Input[] => state.players.map(() => IDLE_INPUT);
const grab = (state: PalkiState, who: number, hook: number): Input[] => state.players.map((_, id) => (id === who ? { grab: true, hook } : IDLE_INPUT));
/** Przewija do tego ticku, nic nie robiąc. */
const wait = (state: PalkiState, tick: number): void => {
  while (state.tick < tick) step(state, idle(state));
};
const toRound = (state: PalkiState, round: number): void => {
  while (state.round < round) step(state, idle(state));
};
/** Kto łapie co i ile ticków po puszczeniu. */
function series(state: PalkiState, hands: (player: number, item: number) => number | null): GameEvent[] {
  const all: GameEvent[] = [];
  const { round } = state;
  while (state.round === round && state.phase !== 'show' && state.phase !== 'over') {
    const next = state.tick + 1;
    step(state, state.players.map((_, id) => {
      const i = state.items.findIndex((item, k) => hands(id, k) !== null && item.at + hands(id, k)! === next);
      return i < 0 ? IDLE_INPUT : { grab: true, hook: state.items[i]!.hook };
    }));
    all.push(...state.events);
  }
  return all;
}
/** Rozsuwa rzeczy w czasie, żeby w teście nigdy nie leciały dwie naraz. */
const spread = (state: PalkiState): void => {
  const from = state.tick + RULES.introTicks + 60;
  state.items.forEach((item, i) => (item.at = from + i * 100));
  state.twitches = [];
};

test('na łuku jest sześć pałek, każda na innym haku, i wszyscy mają to samo', () => {
  for (let seed = 1; seed < 40; seed++) {
    const state = createPalki(4, seed);
    for (let round = 0; round < RULES.rounds; round++) {
      toRound(state, round);
      assert.equal(new Set(state.items.map(({ hook }) => hook)).size, state.items.length);
      assert.equal(state.items.filter(({ kind }) => !isBomb(kind)).length, RULES.sticks);
      assert.equal(state.items.filter(({ kind }) => kind === 'grenade').length, RULES.series[round]!.grenades);
      assert.equal(state.items.filter(({ kind }) => kind === 'gold').length, round < RULES.gold.from ? 0 : 1);
      assert.ok(state.items.every(({ at }) => at > state.tick + RULES.introTicks), 'nic nie spada przed startem serii');
    }
  }
});

test('im wyżej złapana, tym więcej punktów', () => {
  assert.deepEqual([0.2, RULES.high[0].till, 0.7, 0.95, 1.2].map(heightPoints), [3, 3, 2, 1, 1]);
  const state = createPalki(3, 5);
  spread(state);
  const { fall } = seriesOf(state);
  const events = series(state, (id, k) => (k === 0 ? [Math.round(fall * 0.4), Math.round(fall * 0.75), fall - 2][id]! : null));
  const got = events.flatMap((e) => (e.type === 'catch' ? [[e.player, e.points]] : []));
  assert.deepEqual(got, [[0, 3], [1, 2], [2, 1]]);
});

test('przypadkowe złapanie w chwili puszczenia nie jest rekordem refleksu', () => {
  const state = createPalki(3, 6);
  spread(state);
  series(state, (id, k) => (k === 2 ? [2, 20, 30][id]! : null));
  assert.deepEqual(state.players.map((p) => p.fastest), [0, 20, 30]);
  assert.equal(state.players[0]!.caught, 1);
});

test('złapanie powietrza zaciska dłoń, ale nie zabiera punktów', () => {
  const state = createPalki(3, 8);
  spread(state);
  const [item] = state.items;
  const other = state.items[3]!.hook;
  wait(state, item!.at + 4);
  step(state, grab(state, 0, other));
  assert.ok(state.events.some((e) => e.type === 'empty' && e.player === 0));
  step(state, grab(state, 0, item!.hook));
  assert.equal(state.players[0]!.fates[0], 'none', 'zaciśnięta dłoń nic nie łapie');
  wait(state, state.tick + RULES.lock - 1);
  step(state, grab(state, 0, item!.hook));
  assert.equal(state.players[0]!.fates[0], 'got');
  assert.ok(pointsOf(state)[0]! > 0);
});

test('złapany granat boli i ogłusza, a ten, który spadł, nic nie robi', () => {
  const state = createPalki(3, 3);
  toRound(state, 1);
  spread(state);
  const bomb = state.items.findIndex(({ kind }) => kind === 'grenade');
  const before = pointsOf(state);
  const events = series(state, (id, k) => (id === 0 && k === bomb ? 20 : null));
  assert.deepEqual(events.filter((e) => e.type === 'boom').map((e) => e.type === 'boom' && e.player), [0]);
  assert.deepEqual(pointsOf(state).map((now, id) => now - before[id]!), [RULES.grenade.points, 0, 0]);
  assert.ok(!events.some((e) => e.type === 'lost' && e.item === bomb));
});

test('premia za złotą jest tylko dla pierwszej osoby', () => {
  const state = createPalki(3, 11);
  toRound(state, 2);
  spread(state);
  const gold = state.items.findIndex(({ kind }) => kind === 'gold');
  const events = series(state, (id, k) => (k === gold ? 20 + id * 4 : null));
  const got = events.flatMap((e) => (e.type === 'catch' ? [[e.player, e.points, e.first]] : []));
  assert.deepEqual(got, [[0, 3 + RULES.gold.extra, true], [1, 3, false], [2, 3, false]]);
});

test('za komplet jest premia, a prowadzący dostaje w następnej serii dodatkowy granat', () => {
  const play = (full: number) => {
    const state = createPalki(4, 21);
    spread(state);
    // Gracz 0 prowadzi, bo łapie wysoko. Komplet ma ten z numerem `full`.
    const events = series(state, (id, k) => (isBomb(state.items[k]!.kind) ? null : id === 0 ? (full === 0 || k > 0 ? 20 : null) : id === full ? 55 : null));
    assert.deepEqual(events.flatMap((e) => (e.type === 'full' ? [e.player] : [])), [full]);
    toRound(state, 1);
    return state;
  };
  const state = play(2);
  assert.equal(pointsOf(state)[2], RULES.sticks + RULES.full);
  assert.deepEqual(state.players.map((p) => p.extra), [true, false, false, false]);
  assert.deepEqual(play(0).players.map((p) => p.extra), [false, false, false, false], 'własny komplet nie dokłada granatu samemu sobie');
});

test('rękawice ze sklepu łapią pałkę, która już się odbiła', () => {
  const state = createPalki(3, 14);
  state.players[0]!.gear = true;
  spread(state);
  const { fall } = seriesOf(state);
  const events = series(state, (id, k) => (k === 1 && id < 2 ? fall + 8 : null));
  assert.deepEqual(events.flatMap((e) => (e.type === 'catch' ? [[e.player, e.points]] : [])), [[0, 1]]);
  assert.equal(events.filter((e) => e.type === 'empty').length, 1);
});

test('zmyłka zawsze drga tam, gdzie coś jeszcze wisi, a w pierwszej serii nie ma ich wcale', () => {
  for (let seed = 1; seed < 60; seed++) {
    const state = createPalki(3, seed);
    assert.equal(state.twitches.length, 0);
    for (let round = 1; round < RULES.rounds; round++) {
      toRound(state, round);
      for (const { hook, at } of state.twitches) assert.ok(state.items.find((item) => item.hook === hook)!.at > at + 18, 'pałka nie spada w trakcie zmyłki');
    }
  }
});

test('partia trwa nieco ponad minutę, a lepszy gracz zwykle wygrywa', () => {
  let [wins, ticks] = [0, 0];
  const games = 24;
  for (let g = 0; g < games; g++) {
    const state = createPalki(6, 100 + g);
    const minds = state.players.map((_, id) => createBot(id ? BOT_SKILLS.normal : BOT_SKILLS.hard, g * 50 + id));
    while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id)));
    wins += Number(placesOf(state)[0] === 1);
    ticks += state.tick;
  }
  assert.ok(wins >= games / 2, `wygrane ${wins} z ${games}`);
  assert.ok(ticks / games / 60 > 65 && ticks / games / 60 < 90, `${ticks / games / 60} s`);
});

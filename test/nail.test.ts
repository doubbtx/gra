import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/nail/data/bots.ts';
import { type Kind, RULES } from '../src/nail/data/rules.ts';
import { botInput, createBot } from '../src/nail/sim/bots.ts';
import { createNail, IDLE_INPUT, leanOf, nailOf, placesOf, step } from '../src/nail/sim/nail.ts';
import { NAIL } from '../src/nail/sim/online.ts';
import type { GameEvent, Input, Nail, NailState } from '../src/nail/sim/types.ts';

const MS = 1000 / 60;
const hit = (ms: number, side = 0): Input => ({ ...IDLE_INPUT, hit: true, side, ms });
const idle = (state: NailState): Input[] => state.players.map(() => IDLE_INPUT);

/** Partia, w której zaraz szeregowy puści gwóźdź podanego rodzaju. */
function ready(kind: Kind, players = 3, extra: Partial<Nail> = {}): NailState {
  const state = createNail(players, 5);
  Object.assign(state.plan[0]!, { kind, wait: 60, side: 0, fakes: [], backs: [], beat: 600, ...extra });
  while (state.phase === 'show') step(state, idle(state));
  return state;
}
/** Rozgrywa jeden gwóźdź. `blows[gracz]` to milisekundy uderzeń, ujemne przed sygnałem. */
function play(state: NailState, blows: readonly (readonly (number | [ms: number, side: number])[])[]): GameEvent[] {
  const queues = blows.map((list) => list.map((it) => (typeof it === 'number' ? ([it, 0] as [number, number]) : it)));
  const events: GameEvent[] = [];
  while (state.phase !== 'score') {
    const go = state.phase === 'go' ? state.phaseAt : state.phaseEndsAt;
    const now = (state.tick + 1 - go) * MS;
    step(state, state.players.map((_, id) => {
      const next = queues[id]?.[0];
      if (!next || next[0] > now) return IDLE_INPUT;
      queues[id]!.shift();
      return hit(next[0], next[1]);
    }));
    events.push(...state.events);
  }
  return events;
}
const gains = (state: NailState) => state.players.map((p) => p.gain);

test('Ostatni gwóźdź: ta sama partia dwa razy daje to samo i przeżywa JSON', () => {
  const run = (json: boolean) => {
    let state = createNail(8, 77);
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id % 2 ? 'hard' : 'easy'], id + 9));
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      if (json && state.tick % 97 === 0) state = JSON.parse(JSON.stringify(state)) as NailState;
    }
    return state;
  };
  assert.deepEqual(run(false), run(true));
  const state = run(false);
  assert.equal(state.nail, RULES.nails - 1);
  assert.ok(state.tick / 60 < 125, `partia trwa ${state.tick / 60} s`);
});

test('Ostatni gwóźdź: cztery serie po trzy, a śruba siedzi w ostatniej, ale nie na końcu', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed < 200; seed++) {
    const { plan } = createNail(4, seed);
    const kinds = plan.map(({ kind }) => kind);
    assert.equal(plan.length, RULES.nails);
    const series = [0, 1, 2, 3].map((n) => kinds.slice(n * RULES.series, (n + 1) * RULES.series));
    assert.deepEqual(series[0], ['plain', 'plain', 'plain']);
    for (const same of series.slice(1, 3)) assert.equal(new Set(same).size, 1, `ziarno ${seed}`);
    assert.notEqual(series[1]![0], series[2]![0]);
    seen.add(series[1]![0]!).add(series[2]![0]!);
    assert.deepEqual([...series[3]!].sort(), ['plain', 'plain', 'screw']);
    assert.equal(kinds.at(-1), 'plain');
    for (const { wait, fakes, backs, kind } of plan) {
      for (const [at] of fakes) assert.ok(at > 30 && at < wait - 20, 'fałszywy ruch nie może zlać się z puszczeniem');
      if (kind === 'long') for (const [from, to] of backs) assert.ok(from > RULES.long.reach && to < RULES.window.long!);
    }
  }
  assert.deepEqual([...seen].sort(), ['bent', 'knock', 'long', 'pair']);
});

test('Ostatni gwóźdź: wygrywa najszybszy, a remis dostaje tyle samo', () => {
  const state = ready('plain', 4);
  play(state, [[300], [250], [250], []]);
  assert.deepEqual(state.players.map((p) => p.place), [3, 1, 1, 0]);
  assert.deepEqual(gains(state), [RULES.points[2], RULES.points[0], RULES.points[0], 0]);
  assert.deepEqual(state.players.map((p) => p.picks), [false, true, true, false]);
  assert.equal(state.players[1]!.best, 250);
});

test('Ostatni gwóźdź: za wcześnie to po palcach, także zaraz po sygnale', () => {
  const state = ready('plain');
  const events = play(state, [[-400], [40], [300]]);
  assert.deepEqual(gains(state), [RULES.oops, RULES.oops, RULES.points[0]]);
  assert.deepEqual(state.players.map((p) => p.falls), [1, 1, 0]);
  assert.equal(events.filter((e) => e.type === 'fingers').length, 2);
});

test('Ostatni gwóźdź: czas liczy się z ekranu gracza, ale nie da się go zmyślić', () => {
  const state = ready('plain', 3);
  while (state.phase === 'wait') step(state, idle(state));
  while (state.tick - state.phaseAt < 36) step(state, idle(state));
  // Rozkaz dochodzi 600 ms po sygnale. Kto pisze 250, mógł mieć słabe łącze, a kto pisze 100, dostaje najwyżej tyle, ile wolno spóźnić.
  step(state, [hit(250), hit(100), hit(5000)]);
  const real = 37 * MS;
  assert.equal(state.players[0]!.ms, 250);
  assert.equal(state.players[1]!.ms, Math.round(real - RULES.late));
  assert.equal(state.players[2]!.ms, Math.round(real + 34));
});

test('Ostatni gwóźdź: śruby się nie wbija', () => {
  const state = ready('screw');
  play(state, [[300], [], [-200]]);
  assert.deepEqual(gains(state), [RULES.oops, RULES.spared, RULES.oops]);
  assert.ok(state.players.every((p) => !p.picks), 'za śrubę nikt nie robi kłopotu');
});

test('Ostatni gwóźdź: z dwóch gwoździ liczy się ten puszczony', () => {
  const state = ready('pair', 3, { side: 1 });
  play(state, [[[300, 1]], [[260, 0]], [[400, 1]]]);
  assert.deepEqual(state.players.map((p) => p.place), [1, 0, 2]);
  assert.equal(state.players[1]!.falls, 1);
});

test('Ostatni gwóźdź: krzywy dobija się tylko, gdy stoi prosto', () => {
  const quarter = RULES.bent.period / 4;
  assert.ok(Math.abs(leanOf(quarter)) < 0.01);
  assert.ok(Math.abs(leanOf(0)) > 0.9);
  const state = ready('bent');
  const events = play(state, [[300, 300 + quarter], [250, 250 + quarter * 2, 250 + quarter * 3], [280]]);
  assert.deepEqual(state.players.map((p) => p.place), [1, 0, 0], 'pudło blokuje młotek także na następne wyprostowanie');
  assert.equal(events.filter((e) => e.type === 'bounce').length, 1);
});

test('Ostatni gwóźdź: długi wbija się seriami, a ręka wraca go poprawić', () => {
  const beats = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i * 200);
  const state = ready('long', 3, { backs: [[1000, 1500]] });
  play(state, [
    [...beats(150, 4), ...beats(1600, 8)],
    beats(150, 20),
    beats(150, 4),
  ]);
  const [calm, rash, lazy] = state.players;
  assert.equal(calm!.done, 1);
  assert.equal(calm!.falls, 0);
  assert.ok(rash!.falls >= 1, 'kto wali bez patrzenia, trafia w rękę');
  assert.ok(calm!.ms < rash!.ms || rash!.done !== 1);
  assert.equal(lazy!.place, 3, 'niedobity też się liczy, tylko dalej');
});

test('Ostatni gwóźdź: przy pukaniu liczy się pomyłka w obie strony', () => {
  const state = ready('knock', 4, { beat: 600 });
  play(state, [[1800 + 30], [1800 - 20], [1800 + 90], [600]]);
  assert.deepEqual(state.players.map((p) => p.place), [2, 1, 3, 0]);
  assert.deepEqual(state.players.map((p) => p.off), [30, -20, 90, 0]);
  assert.equal(state.players[3]!.falls, 1);
});

test('Ostatni gwóźdź: najszybszy robi kłopot jednej osobie i działa on przy następnym gwoździu', () => {
  const state = ready('plain');
  Object.assign(state.plan[0]!, { gift: 0 });
  Object.assign(state.plan[1]!, { kind: 'plain', wait: 60, fakes: [], backs: [] });
  play(state, [[200], [300], [400]]);
  const pick = (whom: number): Input => ({ ...IDLE_INPUT, pick: true, whom });
  step(state, [pick(0), pick(2), IDLE_INPUT]);
  assert.ok(state.players.every((p) => !p.next), 'siebie ani bez pierwszego miejsca wybrać nie wolno');
  step(state, [pick(1), IDLE_INPUT, IDLE_INPUT]);
  assert.equal(state.players[1]!.next, 1);
  assert.equal(state.players[1]!.from, 0);
  step(state, [pick(2), IDLE_INPUT, IDLE_INPUT]);
  assert.equal(state.players[2]!.next, 0, 'tylko raz');
  while (state.phase !== 'wait') step(state, idle(state));
  assert.equal(state.players[1]!.trouble, 1);
  play(state, [[300], [200, 420], [500]]);
  assert.deepEqual(state.players.map((p) => p.place), [1, 2, 3], 'kapciem trzeba uderzyć dwa razy');
});

test('Ostatni gwóźdź: pięścią w wieko wali się dwa razy i samemu nie trzyma się wtedy młotka', () => {
  const state = ready('plain', 3, { wait: 200 });
  const slam: Input = { ...IDLE_INPUT, fist: true };
  step(state, [slam, IDLE_INPUT, IDLE_INPUT]);
  assert.equal(state.slam.by, 0);
  step(state, [hit(-3000), IDLE_INPUT, IDLE_INPUT]);
  assert.equal(state.players[0]!.done, 0, 'pięść nie trafia w palce');
  step(state, [IDLE_INPUT, slam, IDLE_INPUT]);
  assert.equal(state.players[1]!.fists, RULES.fist.each, 'dwa walnięcia naraz się nie nakładają');
  for (let i = 0; i < 60; i++) step(state, idle(state));
  step(state, [slam, IDLE_INPUT, IDLE_INPUT]);
  for (let i = 0; i < 40; i++) step(state, idle(state));
  step(state, [slam, IDLE_INPUT, IDLE_INPUT]);
  assert.equal(state.players[0]!.fists, 0);
  assert.ok(state.tick - state.slam.at > 30);
});

test('Ostatni gwóźdź: naparstek ratuje raz na gwóźdź, a po grochówce siedzi się na zwolnieniu', () => {
  const state = createNail(3, 5);
  NAIL.outfit!(state, 0);
  NAIL.sicken!(state, 1, 2);
  Object.assign(state.plan[0]!, { kind: 'plain', wait: 60, fakes: [] });
  while (state.phase === 'show') step(state, idle(state));
  play(state, [[-300, 300], [200], [250]]);
  assert.deepEqual(state.players.map((p) => p.place), [2, 0, 1]);
  assert.equal(state.players[0]!.falls, 0);
  while (state.phase !== 'wait') step(state, idle(state));
  assert.equal(state.players[1]!.done, 4, 'druga zupa, drugi gwóźdź');
  while (state.nail < 2) step(state, idle(state));
  assert.equal(state.players[1]!.done, 0);
});

test('Ostatni gwóźdź: ostatni liczy się podwójnie i nikt już nie robi kłopotu', () => {
  const state = createNail(3, 5);
  Object.assign(state, { nail: RULES.nails - 2, phase: 'score', phaseEndsAt: 1 });
  step(state, idle(state));
  assert.equal(nailOf(state), state.plan.at(-1));
  while (state.phase === 'show') step(state, idle(state));
  play(state, [[300], [-500], [400]]);
  assert.deepEqual(gains(state), [RULES.points[0] * 2, RULES.oops * 2, RULES.points[1] * 2]);
  assert.ok(!state.players[0]!.picks);
  while (state.phase !== 'over') step(state, idle(state));
  assert.deepEqual(placesOf(state), [1, 3, 2]);
});

test('Ostatni gwóźdź: gdy wszyscy skończą, nikt nie czeka', () => {
  const state = ready('plain');
  play(state, [[200], [220], [240]]);
  assert.ok(state.tick - 60 - RULES.showNew < 60);
});

test('Ostatni gwóźdź: głupie strategie przegrywają, a lepszy gracz jest wyżej', () => {
  const mean = (way: keyof typeof BOT_SKILLS) => {
    let sum = 0;
    for (let g = 0; g < 24; g++) {
      const state = createNail(8, 300 + g * 7919);
      const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id ? 'normal' : way], g * 100 + id));
      while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id)));
      sum += placesOf(state)[0]!;
    }
    return sum / 24;
  };
  for (const way of ['idle', 'masher', 'guesser'] as const) assert.ok(mean(way) > 6.5, way);
  assert.ok(mean('hard') < 3);
});

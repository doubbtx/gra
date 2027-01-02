import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/cyrk/data/bots.ts';
import { BODY, RULES } from '../src/cyrk/data/rules.ts';
import { botInput, createBot } from '../src/cyrk/sim/bots.ts';
import { createCyrk, isLast, knivesFor, margin, outcome, placesOf, step, underAim } from '../src/cyrk/sim/cyrk.ts';
import type { CyrkState, GameEvent } from '../src/cyrk/sim/types.ts';

const copy = <T>(it: T): T => JSON.parse(JSON.stringify(it)) as T;
const play = (state: CyrkState, until: (s: CyrkState) => boolean) => {
  for (let i = 0; i < 20000 && !until(state); i++) step(state, []);
  return state;
};
/** Zwykły numer, w którym już wolno rzucać, a koło prawie stoi. */
function ready(players = 4): CyrkState {
  const state = play(createCyrk(players, 3), (s) => s.phase === 'throw');
  Object.assign(state.wheels[0]!, { speed: 0, want: 0 });
  return state;
}
/** Gracz rzuca, gdy pod strzałką jest dokładnie to miejsce. */
function toss(state: CyrkState, player: number, at: number): GameEvent {
  const wheel = state.wheels[state.players[player]!.wheel]!;
  Object.assign(wheel, { angle: 180 - at, speed: 0, want: 0 });
  step(state, state.players.map((_, id) => ({ throw: id === player })));
  const e = state.events.find((one) => 'at' in one && one.type !== 'toss' && one.player === player);
  assert.ok(e, 'nóż poleciał');
  return e;
}

test('Cyrk: ta sama partia dwa razy daje to samo i przeżywa JSON', () => {
  const run = (json: boolean) => {
    let state = createCyrk(9, 21);
    const bots = state.players.map((_, i) => createBot(BOT_SKILLS.normal, i + 1));
    for (let i = 0; state.phase !== 'over' && i < 9000; i++) {
      if (json && i % 700 === 0) state = copy(state);
      step(state, bots.map((b, id) => botInput(b, state, id)));
    }
    assert.equal(state.phase, 'over');
    return JSON.stringify(state);
  };
  assert.equal(run(false), run(true));
});

test('Im bliżej szeregowego, tym więcej punktów, a trafienie w niego kosztuje', () => {
  const edge = BODY[1]!.at + BODY[1]!.half;
  const points = [edge + 1, edge + RULES.near[0].within + 1, edge + RULES.near[1].within + 1, edge - 3].map((at) => toss(ready(), 0, at));
  assert.deepEqual(points.map((e) => 'points' in e && e.points), [5, 3, 2, RULES.hurt]);
  assert.equal(points[3]!.type, 'ouch');
  assert.ok(margin(edge + 40).far > 0);
});

test('Cudzy nóż odbija, a trafiony w trzonek wylatuje z punktami', () => {
  const at = BODY[1]!.at + BODY[1]!.half + 2;
  const state = ready();
  toss(state, 1, at);
  assert.equal(toss(state, 0, at + 2).type, 'clash');
  assert.equal(state.players[0]!.round, 0);
  assert.equal(state.players[1]!.round, 5);
  state.players[0]!.readyAt = 0;
  assert.equal(toss(state, 0, at).type, 'split');
  assert.deepEqual([state.players[0]!.round, state.players[1]!.round], [5, 0]);
  assert.equal(state.wheels[0]!.knives.length, 1);
  assert.equal(state.wheels[0]!.knives[0]!.by, 0);
});

test('Własnego noża nie da się wybić dla punktów', () => {
  const at = BODY[1]!.at + BODY[1]!.half + 2;
  const state = ready();
  toss(state, 0, at);
  state.players[0]!.readyAt = 0;
  assert.equal(toss(state, 0, at).type, 'clash');
  assert.equal(state.players[0]!.round, 5);
});

test('Między rzutami trzeba odczekać, a bez noży nie rzuca się wcale', () => {
  const state = ready();
  step(state, [{ throw: true }]);
  const left = state.players[0]!.left;
  assert.equal(left, knivesFor(4) - 1);
  for (let i = 1; i < RULES.again - 1; i++) step(state, [{ throw: true }]);
  assert.equal(state.players[0]!.left, left, 'klikanie jak szalony nic nie daje');
  for (let i = 0; i < 3; i++) step(state, [{ throw: true }]);
  assert.equal(state.players[0]!.left, left - 1);
  state.players[0]!.left = 0;
  state.players[0]!.readyAt = 0;
  step(state, [{ throw: true }]);
  assert.ok(!state.events.some((e) => 'at' in e));
});

test('Szpikulce ze sklepu mieszczą się tam, gdzie zwykły nóż się odbija', () => {
  const at = BODY[1]!.at + BODY[1]!.half + 2;
  const near = at + (RULES.gap + RULES.gear.gap) / 2;
  const tried = [false, true].map((gear) => {
    const state = ready();
    state.players[0]!.gear = gear;
    toss(state, 1, at);
    return toss(state, 0, near).type;
  });
  assert.deepEqual(tried, ['clash', 'stick']);
});

test('Jabłko i baloniki są tylko w swoich numerach, a w ostatnim wszystko liczy się podwójnie', () => {
  const state = ready();
  const edge = BODY[1]!.at + BODY[1]!.half;
  assert.equal(outcome(state, state.wheels[0]!, 0, 0).what, 'ouch');
  state.tricks[0] = ['apple'];
  state.wheels[0]!.appleAt = 0;
  assert.deepEqual([outcome(state, state.wheels[0]!, 0, 0).what, outcome(state, state.wheels[0]!, 0, 0).points], ['apple', RULES.apple.points]);
  state.round = RULES.rounds - 1;
  assert.ok(isLast(state));
  assert.equal(outcome(state, state.wheels[0]!, 0, edge + 1).points, 5 * RULES.last);
  assert.equal(outcome(state, state.wheels[0]!, 0, edge - 3).points, RULES.hurt * RULES.last);
});

test('Gdy wszyscy rzucili, nikt nie czeka do końca czasu', () => {
  const state = ready();
  for (const p of state.players) p.left = 0;
  const from = state.tick;
  play(state, (s) => s.phase === 'show');
  assert.ok(state.tick - from <= RULES.doneTicks + 1);
});

test('Od dziewięciu osób są dwa koła, każde z podobnym tłokiem i tyle samo noży dla każdego', () => {
  for (const players of [3, 8, 9, 13, 16]) {
    const state = createCyrk(players, 5);
    for (let round = 0; round < RULES.rounds; round++) {
      play(state, (s) => s.round === round);
      const many = state.wheels.map((_, w) => state.players.filter((p) => p.wheel === w).length);
      assert.equal(many.length, players >= RULES.twoWheels ? 2 : 1);
      assert.ok(Math.max(...many) <= 8 && Math.max(...many) - Math.min(...many) <= 2, `${players}: ${many}`);
      assert.equal(new Set(state.players.map((p) => p.left)).size, 1);
    }
  }
});

test('Miejsca liczą się z punktów, a pod strzałką jest dół koła', () => {
  const state = createCyrk(5, 7);
  [4, 8, 2, 8, 6].forEach((points, id) => (state.players[id]!.points = points));
  assert.deepEqual(placesOf(state), [4, 1, 5, 1, 3]);
  assert.equal(underAim({ angle: 0 }), 180);
  assert.equal(underAim({ angle: 90 }), 90);
});

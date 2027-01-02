import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/szlaban/data/bots.ts';
import { RULES } from '../src/szlaban/data/rules.ts';
import { botInput, createBot } from '../src/szlaban/sim/bots.ts';
import { SZLABAN } from '../src/szlaban/sim/online.ts';
import { arrives, createSzlaban, IDLE_INPUT, placesOf, step } from '../src/szlaban/sim/szlaban.ts';
import type { GameEvent, Input, SzlabanState } from '../src/szlaban/sim/types.ts';

const copy = <T>(it: T): T => JSON.parse(JSON.stringify(it)) as T;
/** Runda, w której jest jedno ramię i dojdzie do gracza 0 za `wait` ticków. Reszta stoi daleko za nim. */
function facing(low: boolean, wait = 60, players = 4): SzlabanState {
  const state = createSzlaban(players, 5);
  while (state.phase === 'ready') step(state, []);
  for (let i = 0; i < RULES.start.lasts; i++) {
    state.players.forEach((p) => (p.landAt = state.tick + 20));
    state.players.forEach((p) => (p.jumpAt = state.tick - 10));
    step(state, []);
  }
  Object.assign(state, { way: 1, power: 1, trickAt: 1e9, flipAt: 0, jerkAt: 0, jerkUntil: 0 });
  state.players.forEach((p) => Object.assign(p, { jumpAt: -99, landAt: 0, duckAt: 0 }));
  state.arms = [{ id: 0, at: 0, low, from: 0, swapAt: 0, by: -1, byUntil: 0 }];
  state.angle = 1 - wait / 250;
  const real = arrives(state, state.arms[0]!, 0);
  state.angle += ((real - wait) / real) * (1 - state.angle);
  return state;
}
/** Gracz 0 robi swój ruch dokładnie `before` ticków przed szlabanem. Oddaje, co go spotkało. */
function dodge(state: SzlabanState, before: number, move: Partial<Input>): GameEvent {
  const probe = copy(state);
  let due = 0;
  while (!due) {
    step(probe, []);
    if (probe.events.some((e) => (e.type === 'hit' || e.type === 'helmet') && e.player === 0)) due = probe.tick;
    assert.ok(probe.tick < state.tick + 300);
  }
  while (true) {
    const now = state.tick + 1;
    const on = now >= due - before;
    step(state, [{ ...IDLE_INPUT, ...(on && (move.duck || now === due - before) ? move : {}) }]);
    const got = state.events.find((e) => (e.type === 'hit' || e.type === 'pass' || e.type === 'helmet') && e.player === 0);
    if (got) return got;
  }
}

test('Szlaban: ta sama partia dwa razy daje to samo i przeżywa JSON', () => {
  const run = (json: boolean) => {
    let state = createSzlaban(6, 21);
    const bots = state.players.map((_, i) => createBot(BOT_SKILLS.normal, i + 1));
    for (let i = 0; i < 6000; i++) {
      if (json && i % 700 === 0) state = copy(state);
      step(state, bots.map((b, id) => botInput(b, state, id)));
    }
    return JSON.stringify(state);
  };
  assert.equal(run(false), run(true));
});

test('Nad niskim się skacze, a pod wysokim kuca. Odwrotnie nie działa', () => {
  assert.equal(dodge(facing(true), 15, { jump: true }).type, 'pass');
  assert.equal(dodge(facing(true), 15, { duck: true }).type, 'hit');
  assert.equal(dodge(facing(false), 15, { duck: true }).type, 'pass');
  assert.equal(dodge(facing(false), 15, { jump: true }).type, 'hit');
});

test('Skok zrobiony za późno i za wcześnie nie ratuje, a na styk daje punkt', () => {
  const { low, air } = RULES.jump;
  const late = dodge(facing(true), low - 2, { jump: true });
  assert.ok(late.type === 'hit' && late.off >= 0, 'gra mówi, że to było za późno');
  assert.equal(dodge(facing(true), air - 2, { jump: true }).type, 'hit');
  const close = dodge(facing(true), RULES.close.jump - 1, { jump: true });
  assert.ok(close.type === 'pass' && close.close);
  const calm = dodge(facing(true), 16, { jump: true });
  assert.ok(calm.type === 'pass' && !calm.close);
});

test('Kucnięcie w powietrzu ściąga na ziemię', () => {
  const state = facing(false, 120);
  step(state, [{ jump: true, duck: false }]);
  for (let i = 0; i < 8; i++) step(state, []);
  step(state, [{ jump: false, duck: true }]);
  assert.equal(state.players[0]!.landAt, state.tick + RULES.jump.slam);
});

test('Skok wciśnięty tuż przed lądowaniem wychodzi zaraz po nim', () => {
  const state = facing(false, 200);
  step(state, [{ jump: true, duck: false }]);
  const land = state.players[0]!.landAt;
  while (state.tick < land - 3) step(state, []);
  step(state, [{ jump: true, duck: false }]);
  step(state, []);
  step(state, []);
  assert.equal(state.players[0]!.jumpAt, land);
});

test('Korba odpadniętego zawraca oś po zapowiedzi i bierze punkt za ofiarę', () => {
  const state = facing(true, 100);
  Object.assign(state.players[2]!, { in: false, outAt: state.tick, crankAt: 0 });
  state.freeAt = 0;
  step(state, [IDLE_INPUT, IDLE_INPUT, { jump: true, duck: false }]);
  assert.ok(state.events.some((e) => e.type === 'warn' && e.trick === 'flip' && e.by === 2));
  assert.equal(state.way, 1);
  for (let i = 0; i < RULES.trick.warn; i++) step(state, []);
  assert.equal(state.way, -1);
  let hit: GameEvent | undefined;
  while (!hit) {
    step(state, []);
    hit = state.events.find((e) => e.type === 'hit');
  }
  assert.ok(hit.type === 'hit' && hit.by === 2);
  assert.equal(state.players[2]!.cranked, 1);
  const before = state.freeAt;
  step(state, [IDLE_INPUT, IDLE_INPUT, { jump: true, duck: false }]);
  assert.equal(state.freeAt, before, 'korba musi się nakręcić');
});

test('Kask wytrzymuje jeden wysoki szlaban, a niskiego wcale', () => {
  const state = facing(false);
  state.players[0]!.helmet = true;
  assert.equal(dodge(state, 0, {}).type, 'helmet');
  assert.ok(state.players[0]!.in && !state.players[0]!.helmet);
  const low = facing(true);
  low.players[0]!.helmet = true;
  assert.equal(dodge(low, 0, {}).type, 'hit');
});

test('Boty dogrywają trzy rundy, a kto ustał najdłużej, dostaje komplet punktów', () => {
  for (const players of [3, 8, 16]) {
    const state = createSzlaban(players, 40 + players);
    const bots = state.players.map((_, i) => createBot(BOT_SKILLS.normal, i + 9));
    let rounds = 0;
    while (state.phase !== 'over') {
      step(state, bots.map((b, id) => botInput(b, state, id)));
      const score = state.events.find((e) => e.type === 'score');
      if (score?.type !== 'score') continue;
      rounds++;
      if (score.last >= 0) assert.ok(score.gains[score.last]! >= RULES.points.round);
      assert.ok(state.tick < 240 * 60);
    }
    assert.equal(rounds, RULES.rounds);
    assert.equal(Math.min(...placesOf(state)), 1);
  }
});

test('Kto odpadł, mówi dopiero serwer', () => {
  const sure = facing(true, 30);
  const ahead = copy(sure);
  while (!ahead.events.some((e) => e.type === 'hit')) step(ahead, []);
  assert.ok(SZLABAN.view!(ahead, sure).players[0]!.in);
});

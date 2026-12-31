import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RULES, TICKS_PER_SECOND } from '../src/exam/data/rules.ts';
import { createExam, IDLE_INPUT, step, turnOf } from '../src/exam/sim/exam.ts';
import { timing } from '../src/exam/ui/timing.ts';

function question(players: number, round = 0) {
  const state = createExam(players, 11);
  while (state.round !== round || state.phase !== 'ask') step(state, []);
  return state;
}

test('Egzamin: zegar pokazuje skrócenie po połowie odpowiedzi i znika po ostatniej', () => {
  for (const n of [5, 8]) {
    const s = question(n);
    const vote = { ...IDLE_INPUT, turn: turnOf(s), send: true, value: 1 };
    const half = Math.ceil(n / 2);
    assert.equal(timing(s)?.seconds, 14);
    step(s, Array(half - 1).fill(vote));
    assert.equal(timing(s)?.shortened, false);
    step(s, Array(half).fill(vote));
    assert.equal(timing(s)?.shortened, true);
    assert.equal(timing(s)?.seconds, 5);
    assert.equal(timing(s)?.done, half);
    for (let i = 0; i < TICKS_PER_SECOND; i++) step(s, []);
    assert.equal(timing(s)?.seconds, 4);
    step(s, Array(n).fill(vote));
    assert.equal(timing(s), null);
  }
});

test('Egzamin: późna połowa nie wywołuje fałszywego alarmu', () => {
  const s = question(8);
  while (s.phaseEndsAt - s.tick > 2 * TICKS_PER_SECOND) step(s, []);
  step(s, Array(4).fill({ ...IDLE_INPUT, turn: turnOf(s), send: true, value: 1 }));
  assert.equal(timing(s)?.shortened, false);
  assert.equal(timing(s)?.seconds, 2);
});

test('Egzamin: oddzielne czasy na liczbę, pisanie i głosowanie, także po powrocie do gry', () => {
  for (const [phase, round, full, rush] of [['ask', 1, 17, 6], ['ask', 6, 30, 11], ['vote', 6, 18, 6]] as const) {
    const s = question(8, round);
    if (phase === 'vote') while (s.phase !== 'vote') step(s, []);
    assert.equal(timing(s)?.seconds, full);
    s.phaseEndsAt = s.tick + (phase === 'vote' ? RULES.voteRushTicks : RULES.rushTicks[RULES.tasks[round]!.kind]);
    const clock = timing(structuredClone(s));
    assert.equal(clock?.seconds, rush);
    assert.equal(clock?.shortened, true);
    assert.equal(clock?.fraction, rush / full);
  }
});

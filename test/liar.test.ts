import test from 'node:test';
import assert from 'node:assert/strict';
import { LIAR } from '../src/liar/sim/online.ts';
import { click, idle } from '../src/net/board.ts';
test('Podrzucona karta obciąża gospodarza tylko raz mimo dwóch oskarżeń', () => {
  const s = LIAR.create(3, 1),
    p = s.players[0]!,
    q = s.players[1]!;
  p.hand[0] = (s.rank + 1) % 3;
  LIAR.step(s, [click(1), idle, idle]);
  LIAR.step(s, [click(11), idle, idle]);
  while (s.phase === 'play') LIAR.step(s, [idle, idle, idle]);
  assert.equal(q.pile.length, 1);
  LIAR.step(s, [click(11), idle, click(11)]);
  while (s.tick < 1020) LIAR.step(s, [idle, idle, idle]);
  assert.equal(q.pulls, 1);
  assert.equal(p.points, 2);
});

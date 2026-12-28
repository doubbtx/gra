import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANES, damage } from '../src/planes/sim/online.ts';
test('Skrzydło daje punkt, drugie powoduje upadek i powrót', () => {
  const s = PLANES.create(3, 5),
    p = s.players[0]!,
    q = s.players[1]!;
  for (const k of [2, 2, 3, 3]) damage(s, p, k, q);
  assert.equal(q.points, 5);
  assert.equal(p.fall, 480);
  for (let t = 0; t < 480; t++) PLANES.step(s, []);
  assert.equal(p.fall, 0);
  assert.equal(p.hp[2], 2);
});

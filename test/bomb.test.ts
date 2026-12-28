import test from 'node:test';
import assert from 'node:assert/strict';
import { BOMB, create, answerOf } from '../src/bomb/sim/online.ts';
import { click, idle } from '../src/net/board.ts';
test('Tysiąc bomb ma cztery różne klapki i wykonalne odpowiedzi', () => {
  const seen = new Set();
  for (let n = 1; n <= 1000; n++) {
    const s = create(5, n * 935);
    assert.equal(new Set(s.modules.map((m) => m.kind)).size, 4);
    while (!s.players[0]!.done && s.tick < 6000) {
      const p = s.players[0]!,
        m = s.modules[p.hits]!,
        a = answerOf(m, p.progress);
      seen.add(m.kind);
      assert.ok(a >= 0 && a < (m.kind === 3 ? 10 : 4));
      BOMB.step(s, [
        m.kind === 3 ? (Math.ceil(p.time / 60) % 10 === a && p.time % 60 !== 1 ? click(1) : idle) : click(a + 1),
        idle,
        idle,
        idle,
        idle,
      ]);
    }
    assert.equal(s.players[0]!.hits, 4);
    assert.equal(s.players[0]!.falls, 0);
  }
  assert.equal(seen.size, 6);
});

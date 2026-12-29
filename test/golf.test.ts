import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGolf, step, IDLE, placesOf, distance } from '../src/golf/sim/golf.ts';
import { botInput, createBot } from '../src/golf/sim/bots.ts';
import { RULES } from '../src/golf/data/rules.ts';

function start() {
  const s = createGolf(5, 42);
  while (s.phase === 'ready') step(s, []);
  return s;
}
test('Golf: trzy różne dołki, po minucie zamyka się nawet pusty dołek', () => {
  const s = start();
  assert.equal(new Set(s.plan).size, 3);
  while (s.phase !== 'over') step(s, []);
  assert.equal(s.tick, 3 * (RULES.ready + 3600));
});
test('Golf: proch nabija się do pełna, po puszczeniu leci generał', () => {
  const s = start(),
    p = s.players[0]!;
  for (let i = 0; i < 120; i++) step(s, [{ ...IDLE, hold: true }]);
  assert.equal(p.charge, RULES.charge);
  step(s, [{ ...IDLE, fire: true }]);
  assert.equal(p.shots, 1);
  assert.ok(p.flying);
  while (p.flying) step(s, []);
  assert.ok(p.y > 65);
  assert.equal(p.charge, 0);
});
test('Golf: dwa asy w tym samym momencie są równorzędne, flagę wolno przesunąć raz', () => {
  const s = start(),
    cup = { ...s.cup };
  for (const p of s.players.slice(0, 2)) Object.assign(p, cup, { flying: true, shots: 1 });
  step(s, []);
  assert.deepEqual(
    s.players.map((p) => p.points),
    [7, 7, 0, 0, 0],
  );
  assert.deepEqual(placesOf(s), [1, 1, 3, 3, 3]);
  for (let i = 0; i < 2; i++) step(s, [{ ...IDLE, fire: true }]);
  assert.equal(distance(s.cup, cup), 2);
});
test('Golf: trafienie w armatę odwraca ją i przerywa ładowanie', () => {
  const s = start(),
    [a, b] = s.players;
  Object.assign(a!, { x: b!.x, y: b!.y, flying: true, shots: 1 });
  b!.charge = 32;
  step(s, []);
  assert.equal(a!.points, 1);
  assert.equal(b!.charge, 0);
  assert.ok(b!.dy < 0);
});
test('Golf: po przesłaniu stanu przez JSON boty kończą identycznie', () => {
  function play(copy: boolean) {
    let s = start();
    const bots = s.players.map((_, i) => createBot('normal', i));
    while (s.phase !== 'over') {
      if (copy && s.tick % 53 === 0) s = JSON.parse(JSON.stringify(s));
      step(
        s,
        bots.map((b, i) => botInput(b, s, i)),
      );
    }
    return s;
  }
  assert.deepEqual(play(true), play(false));
});

test('Golf: różne położenia flagi i faktyczne przeszkody na każdym polu', () => {
  const seen = new Set<number>();
  for (let seed = 1; seed < 100 && seen.size < 4; seed++) {
    const s = createGolf(5, seed),
      id = s.plan[0]!;
    if (seen.has(id)) continue;
    seen.add(id);
    const p = s.players[0]!;
    s.phase = 'play';
    s.phaseEndsAt = 3600;
    Object.assign(p, { flying: true, shots: 1, z: 0.001, vz: -1, fromX: -7, fromY: 0 });
    if (id === 0 || id === 1) {
      assert.ok(id === 0 ? s.cup.x > 0 && s.cup.y > 65 : s.cup.x < 0 && s.cup.y < 60);
      p.x = id === 0 ? -18 : -14;
      p.y = id === 0 ? 24 : 28;
      p.z = 4;
      step(s, []);
      assert.equal(s.events[0]!.type, 'wall');
      assert.equal(p.x, -7);
    } else if (id === 2) {
      p.x = 0;
      p.y = 40;
      p.vy = 12;
      step(s, []);
      assert.equal(s.events[0]!.type, 'ice');
      assert.ok(p.flying && p.vy > 0 && p.vy < 12);
    } else {
      assert.ok(s.cup.y > 100);
      p.y = 26;
      p.x = 0;
      step(s, []);
      assert.equal(s.events[0]!.type, 'out');
      assert.equal(p.y, 0);
      Object.assign(p, { flying: true, x: -11, y: 36 });
      step(s, []);
      assert.equal(s.events[0]!.type, 'mine');
      assert.ok(p.vz > 0);
    }
  }
  assert.equal(seen.size, 4);
});

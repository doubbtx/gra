import { test } from 'node:test';
import assert from 'node:assert/strict';
import { create, step, hit, cost, draft, idle, editable, maxSpeed, target, dist, mount } from '../scrap/sim/game.ts';
import { createBot, think } from '../scrap/sim/online.ts';
import { budget } from '../scrap/data/parts.ts';
function battle() {
  const s = create(5, 42);
  s.phase = 'fight';
  s.phaseEndsAt = 2700;
  s.yard = 1;
  s.repair = 9999;
  const [p, q] = [s.players[0]!, s.players[1]!];
  Object.assign(p, { x: 0, y: 0, dx: 0, dy: 1, kit: [-1, 10, -1, -1, -1, -1, -1, -1, 0] });
  Object.assign(q, { x: 0, y: 8, dx: 0, dy: 1, kit: [-1, -1, -1, -1, -1, -1, -1, -1, 0] });
  return { s, p, q };
}
test('Złom • wspólna oferta, budżet, montaż w dowolnym miejscu i zwrot śrub', () => {
  for (let j = 0; j < 100; j++) {
    const s = create(8, j),
      p = s.players[0]!;
    assert.equal(new Set(s.offer).size, 13);
    assert.ok(cost(p.kit) <= budget);
    assert.deepEqual(p.kit, s.players[1]!.kit);
    assert.equal(draft(s, p, 8, 16), null);
    assert.equal(draft(s, p, 2, 1), null);
    for (const k of [1, 4, 6]) p.kit = draft(s, p, k, -1)!;
    for (const k of [2, 3, 7]) p.kit = draft(s, p, k, 16)!;
    assert.equal(draft(s, p, 5, 16), null);
  }
});
test('Złom • cel zależy od kierunku lufy i miejsca montażu, brak autonamierzania', () => {
  const { s, p, q } = battle();
  assert.equal(target(s, p, 1).victim, q);
  p.aim = 1;
  assert.notEqual(target(s, p, 1).victim, q);
  step(s, [{ ...idle, fire: true }]);
  assert.ok(q.hp < 155);
  assert.ok(p.vy < 0);
  assert.equal(mount(p, 3).x, -0.87);
});
test('Złom • odsłonięty tył, silnik i koła zmieniają jazdę', () => {
  const { s, p, q } = battle(),
    speed = maxSpeed(q);
  hit(s, p, q, 81);
  assert.equal(q.engine, false);
  assert.equal(q.wheels.filter(Boolean).length, 3);
  assert.ok(maxSpeed(q) < speed / 2);
});
test('Złom • trafiony moduł odpada, pozostałe zostają', () => {
  const { s, p, q } = battle();
  q.kit[6] = 11;
  q.kit[0] = 4;
  hit(s, p, q, 24);
  assert.equal(q.kit[6], -1);
  assert.equal(q.kit[0], 4);
  assert.ok(s.events.some((e) => e.type === 'break' && e.id === 11));
});
test('Złom • pojedyncza wymiana i ostatni wybiera na końcu', () => {
  const { s, p } = battle();
  p.points = 15;
  s.phaseEndsAt = 1;
  step(s, []);
  assert.equal(s.phase, 'swap');
  assert.ok(editable(s, 0));
  assert.ok(!editable(s, 1));
  p.kit = draft(s, p, 0, s.offer[3]!)!;
  p.kit = draft(s, p, 2, s.offer[3]!)!;
  assert.equal(p.kit[0], p.original[0]);
  s.tick = s.phaseEndsAt - 240;
  assert.ok(editable(s, 1));
  assert.ok(!editable(s, 0));
});
test('Złom • zrzut ma sekundę ostrzeżenia, a kierowca może odjechać', () => {
  const { s, p, q } = battle();
  hit(s, q, p, 200);
  s.tick = 60;
  p.x = q.x;
  p.y = q.y;
  step(s, [{ ...idle, fire: true }]);
  assert.equal(s.drops.length, 1);
  for (let j = 0; j < 59; j++) step(s, []);
  assert.equal(q.hp, 155);
  step(s, []);
  assert.equal(q.hp, 140);
  s.tick = p.crane;
  step(s, [{ ...idle, fire: true }]);
  q.x += 5;
  for (let j = 0; j < 60; j++) step(s, []);
  assert.equal(q.hp, 140);
});
test('Złom • trzy różne areny, pełna partia i powtarzalne wyniki', () => {
  function run() {
    const s = create(8, 19),
      bots = s.players.map((_, i) => createBot('normal', i + 42)),
      arenas = new Set<number>();
    while (s.phase !== 'over' && s.tick < 12000) {
      step(
        s,
        bots.map((b, i) => think(b, s, i)),
      );
      if (s.phase === 'fight') arenas.add(s.yard);
    }
    assert.equal(arenas.size, 3);
    assert.equal(s.phase, 'over');
    assert.ok(s.players.every((p) => Number.isFinite(dist(p, s.players[0]!)) && cost(p.kit) <= budget));
    return s;
  }
  assert.deepEqual(run(), run());
});
test('Złom • prądnica po zmoczeniu zadaje podwójne obrażenia, olej chroni', () => {
  function electricity(oil: number) {
    const { s, p, q } = battle();
    q.y = 5;
    q.oil = oil;
    p.kit[1] = 9;
    p.kit[6] = 13;
    step(s, [{ ...idle, fire: true }]);
    const hp = q.hp;
    step(s, [{ ...idle, use: true }]);
    return hp - q.hp;
  }
  assert.equal(electricity(0), 24);
  assert.equal(electricity(120), 12);
});
test('Złom • klin z rakietą przewraca buggy, gąsienice zostają na ziemi', () => {
  for (const id of [0, 1]) {
    const { s, p, q } = battle();
    q.y = 2.9;
    q.kit[8] = id;
    p.kit[1] = 5;
    p.kit[6] = 15;
    step(s, [{ ...idle, use: true }]);
    assert.equal(q.flip > 0, id === 0);
  }
});
test('Złom • podczas prezentacji nie można strzelać ani zmieniać części', () => {
  const s = create(8, 15);
  s.phaseEndsAt = 1;
  step(s, []);
  const kit = s.players[0]!.kit.slice();
  step(s, [{ ...idle, fire: true, fit: true, slot: 0, id: 16 }]);
  assert.deepEqual(s.players[0]!.kit, kit);
  assert.equal(s.events.length, 0);
});

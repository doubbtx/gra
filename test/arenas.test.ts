import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, BARRACKS_YARD, KINDS } from '../src/data/arena.ts';
import { BOT_SKILLS } from '../src/data/bots.ts';
import { RULES } from '../src/data/rules.ts';
import { botInput, createBot } from '../src/sim/bots.ts';
import { distance, isFree, solidAt } from '../src/sim/geometry.ts';
import { createMatch, isLethal, step } from '../src/sim/match.ts';
import { buildGrid } from '../src/sim/navigation.ts';
import { arenaOf, ONE_BULLET } from '../src/sim/online.ts';
import { freshSeed } from '../src/net/fresh.ts';

/** Plac sprawdza `match.test.ts`, a tu są pozostałe areny i to, jak się je losuje. */
test('ziarno trafia na każdą arenę, a następna partia jest gdzie indziej', () => {
  const seen = ARENAS.map(() => 0);
  for (let seed = 0; seed < 900; seed++) for (const players of [8, 9]) seen[arenaOf(seed, players)]!++;
  for (const count of seen) assert.ok(count > 230, `areny: ${seen}`);
  // Do ośmiu osób zwykłe areny, a powyżej te same, tylko duże.
  for (const players of [2, 8, 9, 16]) assert.equal(ARENAS[arenaOf(5, players)]!.width > 2700, players > 8);
  ARENAS.slice(KINDS).forEach((big, i) => assert.ok(big.look === ARENAS[i]!.look && big.width * big.height > 1.5 * ARENAS[i]!.width * ARENAS[i]!.height));

  const past = {};
  let roll = 1;
  let last = -1;
  for (let i = 0; i < 12; i++) {
    const seed = freshSeed(ONE_BULLET, 5, past, () => (roll += 13));
    const { arena } = ONE_BULLET.create(5, seed);
    assert.notEqual(arena, last, 'dwa razy z rzędu ta sama arena');
    last = arena;
  }
});

ARENAS.forEach((arena, number) => {
  const name = number < KINDS ? arena.look : `${arena.look}, duża wersja`;
  test(`${name}: każdy startuje na wolnym miejscu, z dala od innych, i wszędzie da się dojść`, () => {
    assert.ok(arena.spawns.length >= RULES.maxPlayers);
    arena.spawns.forEach((spawn, i) => {
      assert.ok(isFree(arena, spawn.x, spawn.y, RULES.playerRadius + 4), `start ${i} stoi w murze`);
      for (const other of arena.spawns.slice(i + 1)) assert.ok(distance(spawn, other) > 150, `starty za blisko: ${JSON.stringify([spawn, other])}`);
    });
    // Tam idą boty, które nie wiedzą, dokąd iść.
    assert.ok(isFree(arena, arena.width / 2, arena.height / 4, RULES.playerRadius));

    const { cols, free } = buildGrid(arena);
    const first = free.indexOf(true);
    const reached = new Set([first]);
    const queue = [first];
    for (const cell of queue) {
      for (const next of [cell % cols ? cell - 1 : -1, (cell + 1) % cols ? cell + 1 : -1, cell - cols, cell + cols]) {
        if (free[next] && !reached.has(next)) queue.push(next), reached.add(next);
      }
    }
    assert.equal(reached.size, free.filter(Boolean).length, 'jest miejsce odcięte od reszty');
  });

  test(`${name}: obrót o 180 stopni daje te same osłony`, () => {
    const key = (x: number, y: number, solid: (typeof arena.solids)[number]) => [solid.kind, solid.height, Math.round(x), Math.round(y)].join();
    const here = arena.solids.map((s) => key(s.x, s.y, s)).sort();
    const turned = arena.solids.map((s) => (s.kind === 'disc' ? key(arena.width - s.x, arena.height - s.y, s) : key(arena.width - s.x - s.w, arena.height - s.y - s.h, s))).sort();
    assert.deepEqual(turned, here);
  });

  if (arena === BARRACKS_YARD) return;
  test(`${name}: przez cały mecz nikt nie wchodzi w mur, a nabój nigdzie nie utyka`, () => {
    const grid = buildGrid(arena);
    const state = createMatch(arena, number < KINDS ? 8 : 16, 7, number);
    const minds = state.players.map((p) => createBot(BOT_SKILLS.normal, 7 + p.id));
    const stuck: number[] = [];
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id, grid)), arena);
      for (const p of state.players) if (p.alive) assert.ok(isFree(arena, p.x, p.y, RULES.playerRadius - 6), `gracz w murze: ${p.x}, ${p.y}`);
      for (const b of state.bullets) {
        const under = b.holder < 0 ? solidAt(arena, b, 0.01) : null;
        if (under) assert.ok(b.z >= under.height, `nabój w murze: ${b.x}, ${b.y}, ${b.z}`);
        stuck[b.id] = under !== null && !isLethal(b) ? (stuck[b.id] ?? 0) + 1 : 0;
        assert.ok(stuck[b.id]! < 90, `nabój został na murze: ${b.x}, ${b.y}, ${b.z}`);
      }
    }
  });

  test(`${name}: z wierzchu każdej przeszkody czapka spada na ziemię`, () => {
    for (const solid of arena.solids) {
      const state = createMatch(arena, 2, 1, number);
      while (state.phase === 'countdown') step(state, [], arena);
      const { height } = solid;
      const spots = solid.kind === 'disc' ? [[0, 0], [solid.r - 1, 0], [0, 1 - solid.r]] : [[1, 1], [solid.w - 1, 1], [1, solid.h - 1], [solid.w - 1, solid.h - 1], [solid.w / 2, 1], [1, solid.h / 2], [solid.w / 2, solid.h / 2]];
      state.hats = spots.map(([dx, dy], id) => ({ id, owner: 0, x: solid.x + dx!, y: solid.y + dy!, z: height + 5, vx: 0, vy: 0, vz: 0, pickableAt: Infinity }));
      for (let i = 0; i < 260; i++) step(state, [], arena);
      for (const hat of state.hats) assert.ok(hat.z === 0 && !solidAt(arena, hat, 0.01), `${solid.look} (${solid.x}, ${solid.y}): czapka w ${hat.x}, ${hat.y}, ${hat.z}`);
    }
  });
});

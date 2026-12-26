import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GENERALS } from '../src/data/generals.ts';
import { COMMON_LINES, OWN_LINES } from '../src/data/voices.ts';
import { BOT_SKILLS } from '../src/loop/data/bots.ts';
import { floorFor } from '../src/loop/data/floor.ts';
import { RULES, UNITS } from '../src/loop/data/rules.ts';
import { COMMON_FIT, OWN_FIT } from '../src/loop/data/voices.ts';
import { botInput, createBot } from '../src/loop/sim/bots.ts';
import { createLoop, GRAB_DISTANCE, IDLE_INPUT, placesOf, step } from '../src/loop/sim/loop.ts';
import type { Input, LoopState } from '../src/loop/sim/types.ts';
import { BODY_SCALE, CRATE, DOCK, handReach } from '../src/loop/ui/shapes.ts';
import { generalModel } from '../src/ui/model.ts';

const FLOOR = floorFor(5);
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

function untilWork(state: LoopState, round = 0): void {
  while (state.phase !== 'work' || state.round !== round) step(state, [], FLOOR);
}

function playBots(seed: number, players: number, through: (state: LoopState) => LoopState = (s) => s): LoopState {
  const floor = floorFor(players);
  let state = createLoop(floor);
  const minds = state.players.map((p) => createBot(BOT_SKILLS.normal, seed + p.id * 31));
  while (state.phase !== 'over') {
    if (state.tick % 500 === 0) state = through(state);
    step(state, minds.map((mind, id) => botInput(mind, state, id, floor)), floor);
  }
  return state;
}

test('ta sama partia daje ten sam wynik, także po zapisie do JSON w środku', () => {
  const plain = playBots(4, 6);
  assert.deepEqual(playBots(4, 6, (s) => JSON.parse(JSON.stringify(s)) as LoopState), plain);
  assert.notDeepEqual(playBots(5, 6).players, plain.players);
  assert.equal(Math.min(...placesOf(plain)), 1);
  assert.equal(plain.tapes.length, RULES.rounds * 6);
});

test('kopia powtarza zmianę i przynosi te same skrzynie', () => {
  const state = createLoop(FLOOR);
  const mind = createBot(BOT_SKILLS.hard, 3);
  while (state.round === 0) step(state, [state.phase === 'work' ? { ...botInput(mind, state, 0, FLOOR), shove: false } : IDLE_INPUT], FLOOR);
  const first = state.players[0]!.points;
  assert.ok(first > 3, `żywy przyniósł tylko ${first}`);
  while (state.phase !== 'break') step(state, [], FLOOR);
  assert.equal(state.players[0]!.copyPoints, first);
  assert.deepEqual(state.players[0]!.rounds, [first, first]);
});

test('żywy może ubiec cudzą kopię, a popchnięta kopia leży do końca zmiany i gubi skrzynię', () => {
  const state = createLoop(FLOOR);
  untilWork(state);
  const mind = createBot(BOT_SKILLS.hard, 3);
  while (state.round === 0) step(state, [state.phase === 'work' ? { ...botInput(mind, state, 0, FLOOR), shove: false } : IDLE_INPUT], FLOOR);
  untilWork(state, 1);
  const copy = state.actors.find((a) => a.tape >= 0 && a.owner === 0)!;
  while (copy.crate < 0) step(state, [], FLOOR);
  const crate = copy.crate;
  const rival = state.actors[1]!;
  Object.assign(rival, { x: copy.x + 60, y: copy.y, faceX: -1, faceY: 0 });
  step(state, [IDLE_INPUT, { ...IDLE_INPUT, shove: true }], FLOOR);
  assert.ok(copy.down);
  assert.equal(copy.crate, -1);
  assert.equal(state.crates[crate]!.state, 'floor');
  const at = { x: copy.x, y: copy.y };
  while (state.phase === 'work') step(state, [], FLOOR);
  assert.deepEqual({ x: copy.x, y: copy.y }, at);
  assert.equal(state.players[1]!.shoves, 1);
});

test('własnych kopii nie da się przewrócić', () => {
  const state = createLoop(FLOOR);
  untilWork(state, 1);
  const me = state.actors[0]!;
  const copy = state.actors.find((a) => a.tape >= 0 && a.owner === 0)!;
  Object.assign(me, { x: copy.x + 40, y: copy.y, faceX: -1, faceY: 0 });
  step(state, [{ ...IDLE_INPUT, shove: true }], FLOOR);
  assert.equal(copy.down, false);
});

test('popchnięty żywy gubi skrzynię, wstaje i przez chwilę jest bezpieczny', () => {
  const state = createLoop(FLOOR);
  untilWork(state);
  step(state, [], FLOOR);
  const [me, rival] = [state.actors[0]!, state.actors[1]!];
  const crate = state.crates.find((c) => c.state === 'floor')!;
  Object.assign(rival, { x: crate.x, y: crate.y });
  step(state, [], FLOOR);
  assert.equal(rival.crate, crate.id);
  Object.assign(me, { x: rival.x - 60, y: rival.y, faceX: 1, faceY: 0 });
  const push: Input[] = [{ ...IDLE_INPUT, shove: true }];
  step(state, push, FLOOR);
  assert.equal(rival.crate, -1);
  assert.ok(rival.stunnedUntil > state.tick);
  assert.ok(rival.mercyUntil > rival.stunnedUntil);
});

for (const players of [5, 6, 7, 8]) {
  test(`magazyn dla ${players} graczy jest równy dla wszystkich i nic na siebie nie nachodzi`, () => {
    const { docks, crates, pillars, radius } = floorFor(players);
    assert.equal(docks.length, players);
    const reachOf = (dock: number) => crates.map((c) => Math.round(far(c, docks[dock]!) / 2)).sort((a, b) => a - b);
    for (let i = 1; i < players; i++) assert.deepEqual(reachOf(i), reachOf(0));
    for (const c of crates) {
      assert.ok(far(c, { x: 0, y: 0 }) + RULES.crateHalf < radius);
      for (const p of pillars) assert.ok(far(c, p) > p.r + RULES.crateHalf * 1.42, `skrzynia w słupie, ${far(c, p)}`);
      for (const d of docks) assert.ok(far(c, d) > RULES.dockRadius + RULES.crateHalf, 'skrzynia na palecie');
      for (const other of crates) if (other !== c) assert.ok(far(c, other) > RULES.crateHalf * 2.2, `skrzynie ${far(c, other)}`);
    }
  });
}

test('to, co widać, zgadza się z tym, co się liczy', () => {
  // Brzuch: największa odległość od osi ciała na wysokości pasa, bez rąk, które ma tylko z boków.
  for (const general of GENERALS) {
    const { root } = generalModel(general);
    root.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(0.3, 0.86, 5), new THREE.Vector3(0, 0, -1));
    const hit = ray.intersectObject(root, true)[0]!.point;
    const belly = Math.sqrt(hit.x * hit.x + hit.z * hit.z) * BODY_SCALE * UNITS;
    assert.ok(Math.abs(belly - RULES.playerRadius) < 5, `${general.name}: brzuch ${belly.toFixed(1)}, w zasadach ${RULES.playerRadius}`);
  }
  // Ręka kończy się tam, gdzie brzuch najdalszego, kogo da się pchnąć.
  const reach = RULES.playerRadius + RULES.shoveReach;
  assert.ok(Math.abs(handReach() * UNITS - reach) < 5, `ręka ${(handReach() * UNITS).toFixed(1)}, w zasadach ${reach}`);
  // Skrzynię bierze się z tak bliska, że prawie dotyka brzucha.
  const gap = GRAB_DISTANCE - RULES.playerRadius - (CRATE / 2) * UNITS;
  assert.ok(gap >= 0 && gap < 15, `przerwa ${gap}`);
  assert.equal(Math.round(DOCK * UNITS), RULES.dockRadius);
});

test('w Pętli padają tylko zatwierdzone kwestie, a własne tylko od ich właściciela', () => {
  const common = Object.values(COMMON_LINES).flat();
  for (const line of Object.values(COMMON_FIT).flat()) assert.ok(common.includes(line), `Nie ma już w src/data/voices.ts, usuń też z loop: ${line}`);
  for (const [name, fits] of Object.entries(OWN_FIT)) {
    const own = Object.values(OWN_LINES[name] ?? {}).flat();
    for (const line of Object.values(fits).flat()) assert.ok(own.includes(line), `${name} nie ma już takiej kwestii, usuń też z loop: ${line}`);
  }
});

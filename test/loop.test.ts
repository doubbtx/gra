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
import { BODY_SCALE, CRATE, DOCK, handReach, SHOVE_FAR } from '../src/loop/ui/shapes.ts';
import { Figure } from '../src/ui/figure.ts';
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

/** Pierwsza zmiana, skrzynie leżą, a gracz `by` trzyma jedną danego rodzaju. */
function holding(state: LoopState, by: number, kind: 'box' | 'heavy' = 'box'): number {
  if (!state.crates.some((c) => c.state === 'floor')) step(state, [], FLOOR);
  const crate = state.crates.find((c) => c.state === 'floor' && c.kind === kind && c.freeAt <= state.tick)!;
  const actor = state.actors[by]!;
  Object.assign(actor, { x: crate.x, y: crate.y });
  step(state, [], FLOOR);
  assert.equal(actor.crate, crate.id);
  for (let i = 0; i < RULES.gripTicks; i++) step(state, [], FLOOR);
  return crate.id;
}
const press = (by: number): Input[] => [0, 1, 2, 3, 4].map((id) => ({ ...IDLE_INPUT, shove: id === by }));
const wait = (state: LoopState, ticks: number) => {
  for (let i = 0; i < ticks; i++) step(state, [], FLOOR);
};
/** Puste miejsce, daleko od skrzyń, słupów i palet. */
const EMPTY = (() => {
  for (let i = 0; ; i++) {
    const p = { x: -300 + (i % 40) * 15, y: -300 + Math.floor(i / 40) * 15 };
    if ([...FLOOR.crates, ...FLOOR.docks].every((c) => far(c, p) > 75 && far(c, { x: p.x + 70, y: p.y }) > 60) && FLOOR.pillars.every((c) => far(c, p) > 130)) return p;
  }
})();

test('rzucona skrzynia przewraca rywala i zostaje na podłodze, a rzucona na własną paletę daje punkt', () => {
  const state = createLoop(FLOOR);
  untilWork(state);
  const crate = holding(state, 0);
  const [me, rival] = [state.actors[0]!, state.actors[1]!];
  Object.assign(me, { ...EMPTY, faceX: 1, faceY: 0 });
  Object.assign(rival, { x: EMPTY.x + 90, y: EMPTY.y + 12 });
  step(state, press(0), FLOOR);
  assert.equal(state.crates[crate]!.state, 'flying');
  wait(state, 20);
  assert.ok(rival.stunnedUntil > state.tick, 'rywal stoi');
  assert.equal(state.crates[crate]!.state, 'floor');
  assert.equal(state.players[0]!.shoves, 1);

  const next = holding(state, 0);
  const dock = FLOOR.docks[0]!;
  const d = far(dock, { x: 0, y: 0 });
  Object.assign(me, { x: dock.x * (1 - 150 / d), y: dock.y * (1 - 150 / d), faceX: dock.x / d, faceY: dock.y / d });
  step(state, press(0), FLOOR);
  wait(state, 14);
  assert.equal(state.crates[next]!.state, 'done');
  assert.equal(state.players[0]!.points, 1);
});

test('z cudzej palety bierze się skrzynię z wierzchu, a właściciel od razu traci punkty', () => {
  const state = createLoop(FLOOR);
  untilWork(state);
  for (const kind of ['box', 'heavy', 'box'] as const) {
    holding(state, 1, kind);
    Object.assign(state.actors[1]!, FLOOR.docks[1]!);
    step(state, [], FLOOR);
  }
  assert.equal(state.players[1]!.points, 5);
  Object.assign(state.actors[1]!, EMPTY);
  const me = state.actors[0]!;
  Object.assign(me, FLOOR.docks[1]!);
  step(state, press(0), FLOOR);
  assert.equal(state.players[1]!.points, 4);
  assert.equal(state.players[0]!.steals, 1);
  assert.ok(me.crate >= 0);
  // Druga osoba musi poczekać, a złodziej ma punkty dopiero u siebie.
  const other = state.actors[2]!;
  Object.assign(other, FLOOR.docks[1]!);
  Object.assign(me, FLOOR.docks[0]!);
  step(state, press(2), FLOOR);
  assert.equal(other.crate, -1);
  assert.equal(state.players[0]!.points, 1);
  wait(state, RULES.robbedTicks);
  step(state, press(2), FLOOR);
  assert.equal(state.players[1]!.points, 1);
  assert.equal(state.players[1]!.rounds[0], 1);
  // Ze swojej palety nikt niczego nie zabierze.
  Object.assign(state.actors[1]!, FLOOR.docks[1]!);
  wait(state, RULES.robbedTicks);
  step(state, press(1), FLOOR);
  assert.equal(state.players[1]!.points, 1);
});

test('kopia powtarza kradzież i rzut, a gdy paleta jest pusta, nie ma czego ukraść', () => {
  for (const empty of [false, true]) {
    const state = createLoop(FLOOR);
    untilWork(state);
    holding(state, 1);
    Object.assign(state.actors[1]!, FLOOR.docks[1]!);
    wait(state, 12);
    Object.assign(state.actors[1]!, EMPTY);
    Object.assign(state.actors[0]!, { ...FLOOR.docks[1]!, faceX: 0, faceY: 1 });
    wait(state, 12);
    step(state, press(0), FLOOR);
    assert.equal(state.players[0]!.steals, 1);
    wait(state, RULES.gripTicks);
    step(state, press(0), FLOOR);
    assert.equal(state.recording[0]!.throws.length, 1);
    untilWork(state, 1);
    const copies = state.actors.filter((a) => a.tape >= 0);
    if (empty) copies.find((a) => a.owner === 1)!.down = true;
    const mine = copies.find((a) => a.owner === 0)!.id;
    const done: string[] = [];
    while (state.phase === 'work') {
      step(state, [], FLOOR);
      for (const e of state.events) if ((e.type === 'steal' || e.type === 'throw') && e.actor === mine) done.push(e.type);
    }
    assert.deepEqual(done, empty ? [] : ['steal', 'throw']);
  }
});

test('o rzuconą skrzynię potyka się cudza kopia, a własna nie', () => {
  for (const owner of [0, 1]) {
    const state = createLoop(FLOOR);
    untilWork(state);
    // Gracz 1 całą pierwszą zmianę stoi w pustym miejscu, więc jego kopia też tam stoi.
    while (state.phase === 'work') {
      Object.assign(state.actors[1]!, EMPTY);
      step(state, [], FLOOR);
    }
    untilWork(state, 1);
    const crate = holding(state, owner);
    const copy = state.actors.find((a) => a.tape >= 0 && a.owner === 1)!;
    Object.assign(state.actors[owner]!, { x: 0, y: 0 });
    state.actors[owner]!.crate = -1;
    Object.assign(state.crates[crate]!, { ...EMPTY, state: 'floor', by: owner, of: owner, freeAt: state.tick + 60 });
    wait(state, 3);
    assert.equal(copy.down, owner === 0);
  }
});

test('punkty zawsze zgadzają się z tym, co leży na paletach, i żadna skrzynia się nie gubi', () => {
  for (const seed of [4, 9]) {
    const floor = floorFor(6);
    const state = createLoop(floor);
    const minds = state.players.map((p) => createBot(BOT_SKILLS.hard, seed + p.id * 31));
    let [stolen, thrown] = [0, 0];
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id, floor)), floor);
      stolen += state.events.filter((e) => e.type === 'steal').length;
      thrown += state.events.filter((e) => e.type === 'throw').length;
      if (state.phase !== 'work') continue;
      for (const p of state.players) {
        const lying = state.crates.filter((c) => c.state === 'done' && c.of === p.id).reduce((sum, c) => sum + RULES.points[c.kind], 0);
        assert.equal(p.rounds[state.round], lying);
      }
      for (const c of state.crates) {
        if (c.state === 'carried') assert.equal(state.actors.filter((a) => a.crate === c.id).length, 1);
        assert.equal(state.flights.some((f) => f.crate === c.id), c.state === 'flying');
        if (c.state === 'floor') assert.ok(far(c, { x: 0, y: 0 }) < floor.radius && floor.pillars.every((p) => far(c, p) > p.r + 10), 'skrzynia w ścianie');
      }
    }
    assert.ok(stolen > 5 && thrown > 50, `kradzieże ${stolen}, rzuty ${thrown}`);
  }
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
  for (const general of [GENERALS[2]!, GENERALS[7]!]) {
    const f = new Figure({ generals: [generalModel(general)], hats: [] }, 0, false);
    f.act('shove', 10, 0, SHOVE_FAR);
    f.pose({ loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: 0, dt: 1 / 60, act: f.actAt(10) });
    f.root.updateMatrixWorld(true);
    const tip = f.palms[1].localToWorld(new THREE.Vector3(0, 0, 0.135)).z;
    assert.ok(Math.abs(tip * BODY_SCALE - handReach()) < 0.09, `${general.name}: dłoń ${tip * BODY_SCALE}, ma być ${handReach()}`);
  }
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

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/trap-run/data/bots.ts';
import { RULES, TRAP_KINDS } from '../src/trap-run/data/rules.ts';
import { WINTER_RANGE } from '../src/trap-run/data/track.ts';
import { botInput, createBot } from '../src/trap-run/sim/bots.ts';
import { createRun, IDLE_INPUT, mayBuild, results, step } from '../src/trap-run/sim/race.ts';
import { buildWay, canBuild, distanceToFinish, footprint, kettleAt, WALL_HEIGHT } from '../src/trap-run/sim/track.ts';
import { BODY_SCALE, CENTRE, centreOf, reach, tiltOf, type Fall } from '../src/trap-run/ui/fall.ts';
import type { GameEvent, Input, RunState, Track, Trap, TrapKind } from '../src/trap-run/sim/types.ts';
import { COMMON_LINES, OWN_LINES } from '../src/data/voices.ts';
import { COMMON_FIT, linesFor, OWN_FIT } from '../src/trap-run/data/voices.ts';

const EMPTY: Track = { ...WINTER_RANGE, walls: [], ditches: [] };
const way = buildWay(WINTER_RANGE);
const RUN: Input = { ...IDLE_INPUT, moveX: 1 };

function playBots(state: RunState, until: (s: RunState) => boolean, seed = 5): GameEvent[] {
  const minds = state.players.map((p) => createBot(BOT_SKILLS.normal, seed + p.id));
  const seen: GameEvent[] = [];
  while (!until(state)) {
    step(state, minds.map((mind, id) => botInput(mind, state, id, WINTER_RANGE, way)), WINTER_RANGE);
    seen.push(...state.events);
  }
  return seen;
}

/** Dwóch graczy tuż po starcie biegu. Drugi stoi z boku i nie przeszkadza. */
function racing(track: Track): RunState {
  const state = createRun(track, 2, 1);
  while (state.phase === 'countdown') step(state, [], track);
  Object.assign(state.players[0]!, { x: 600, y: 450 });
  Object.assign(state.players[1]!, { x: 60, y: 60 });
  return state;
}

function addTrap(state: RunState, kind: TrapKind, col: number, row: number, owner = 1, round = 0): Trap {
  const trap: Trap = { id: state.nextTrapId++, kind, owner, col, row, round, spent: false, caught: [] };
  state.traps.push(trap);
  return trap;
}

function run(state: RunState, track: Track, ticks: number, input: Input = RUN): GameEvent[] {
  const seen: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    step(state, [input], track);
    seen.push(...state.events);
  }
  return seen;
}

test('to samo ziarno i te same rozkazy dają ten sam przebieg, także po zapisie do JSON', () => {
  const a = createRun(WINTER_RANGE, 8, 42);
  playBots(a, (s) => s.round === 1 && s.phase === 'race');
  const b = JSON.parse(JSON.stringify(a)) as RunState;
  assert.deepEqual(b, a);
  playBots(a, (s) => s.phase === 'over', 9);
  playBots(b, (s) => s.phase === 'over', 9);
  assert.deepEqual(b, a);
});

test('cała gra: cztery biegi, trzy przerwy, każdy stawia po jednej pułapce', () => {
  const state = createRun(WINTER_RANGE, 8, 7);
  const events = playBots(state, (s) => s.phase === 'over');
  assert.equal(events.filter((e) => e.type === 'raceOver').length, RULES.rounds);
  assert.equal(state.traps.length, 8 * (RULES.rounds - 1));
  for (const p of state.players) {
    assert.equal(p.places.length, RULES.rounds);
    assert.equal(state.traps.filter((t) => t.owner === p.id).length, RULES.rounds - 1);
  }
  const { places } = results(state);
  assert.equal(places.length, 8);
  assert.ok(places.includes(1) && places.every((place) => place >= 1 && place <= 8));
});

test('remis daje to samo miejsce, a następne miejsce przepada', () => {
  const state = createRun(WINTER_RANGE, 4, 1);
  const points = [9, 20, 9, 3];
  state.players.forEach((p, i) => Object.assign(p, { points: points[i], places: [2] }));
  assert.deepEqual(results(state), { places: [2, 1, 2, 4] });
  // Przy równych punktach rozstrzyga ostatni bieg.
  state.players[2]!.places = [1];
  assert.deepEqual(results(state), { places: [3, 1, 2, 4] });
});

test('kto dobiegnie w tym samym ticku, ma to samo miejsce i tyle samo punktów', () => {
  const state = racing(EMPTY);
  for (const p of state.players) Object.assign(p, { x: EMPTY.finishX - 30, y: 200 + p.id * 300, vx: RULES.runSpeed });
  while (state.phase === 'race') step(state, [RUN, RUN], EMPTY);
  assert.deepEqual(state.players.map((p) => p.places), [[1], [1]]);
  assert.deepEqual(state.players.map((p) => p.points), [RULES.racePoints[0], RULES.racePoints[0]]);
});

test('rów: z rozbiegu da się przeskoczyć, bez skoku się wpada i wraca z miejscem na rozbieg', () => {
  const track = { ...EMPTY, ditches: [11] };
  const jumper = racing(track);
  Object.assign(jumper.players[0]!, { x: 900 });
  while (jumper.players[0]!.x < 1050) step(jumper, [RUN], track);
  assert.ok(!run(jumper, track, 60, { ...RUN, jump: true }).some((e) => e.type === 'ditch'));
  assert.ok(jumper.players[0]!.x > 1200);

  const walker = racing(track);
  Object.assign(walker.players[0]!, { x: 900 });
  assert.ok(run(walker, track, 60).some((e) => e.type === 'ditch'));
  while (walker.players[0]!.ditchUntil > 0) step(walker, [], track);
  assert.equal(walker.players[0]!.x, 1100 - RULES.ditchRunUp);
});

test('muru nie da się przeskoczyć', () => {
  assert.ok((RULES.jumpSpeed * RULES.jumpSpeed) / (2 * RULES.gravity) < WALL_HEIGHT);
});

test('każda pułapka łapie biegnącego prosto i płaci właścicielowi raz na bieg', () => {
  for (const kind of TRAP_KINDS) {
    const state = racing(EMPTY);
    const trap = addTrap(state, kind, 8, kind === 'kettle' ? 3 : 4);
    if (kind === 'kettle') {
      // Czeka, aż kuchnia będzie przejeżdżać przez środek toru akurat wtedy, gdy dobiegnie.
      const p = state.players[0]!;
      const arrival = Math.round((850 - p.x) / RULES.runSpeed);
      while (Math.abs(kettleAt(EMPTY, trap, state.tick + arrival).y - p.y) > 25) step(state, [], EMPTY);
    }
    const hits = run(state, EMPTY, 110).filter((e) => e.type === 'caught');
    assert.deepEqual(hits.map((e) => [e.kind, e.victim, e.owner]), [[kind, 0, 1]], kind);
    assert.equal(state.players[1]!.points, RULES.trapPoints[kind], kind);
    // Ten sam gracz drugi raz w tym samym biegu już nic nie płaci.
    Object.assign(state.players[0]!, { x: 600, y: 450, z: 0, vx: 0, vy: 0, vz: 0, stunnedUntil: 0, mercyUntil: 0 });
    run(state, EMPTY, 110);
    assert.equal(state.players[1]!.points, RULES.trapPoints[kind], kind);
  }
});

test('zasieki i lód da się przeskoczyć', () => {
  for (const [kind, from] of [['wire', 750], ['ice', 790]] as const) {
    const state = racing(EMPTY);
    addTrap(state, kind, 8, 4);
    while (state.players[0]!.x < from) step(state, [RUN], EMPTY);
    const events = [...run(state, EMPTY, 1, { ...RUN, jump: true }), ...run(state, EMPTY, 70)];
    assert.ok(!events.some((e) => e.type === 'caught'), kind);
    assert.ok(state.players[0]!.x > 1000, kind);
  }
});

test('za własną pułapkę nie ma punktów', () => {
  const state = racing(EMPTY);
  addTrap(state, 'mine', 8, 4, 0);
  const hit = run(state, EMPTY, 80).find((e) => e.type === 'caught');
  assert.ok(hit?.type === 'caught' && hit.points === 0);
  assert.equal(state.players[0]!.points, 0);
});

test('mina wybucha raz na bieg, a świeża pułapka czeka do następnego', () => {
  const state = racing(EMPTY);
  const mine = addTrap(state, 'mine', 8, 4);
  addTrap(state, 'mine', 12, 4, 1, 1);
  const blasts = run(state, EMPTY, 60).filter((e) => e.type === 'blast');
  assert.equal(blasts.length, 1);
  assert.ok(mine.spent);
  Object.assign(state.players[0]!, { x: 1150, y: 450, z: 0, stunnedUntil: 0, mercyUntil: 0 });
  assert.ok(!run(state, EMPTY, 40).some((e) => e.type === 'blast'));
  while (state.round === 0) step(state, [], EMPTY);
  assert.ok(!mine.spent);
});

test('pułapki nie staną na murze, w rowie, na starcie ani jedna na drugiej', () => {
  const state = createRun(WINTER_RANGE, 2, 1);
  const wall = WINTER_RANGE.walls[0]!;
  assert.ok(!canBuild(WINTER_RANGE, [], footprint(WINTER_RANGE, 'mine', wall.col, wall.row)));
  assert.ok(!canBuild(WINTER_RANGE, [], footprint(WINTER_RANGE, 'wire', WINTER_RANGE.ditches[0]!, 4)));
  assert.equal(footprint(WINTER_RANGE, 'mine', 0, 0).col, WINTER_RANGE.firstTrapCol);
  const spot = footprint(WINTER_RANGE, 'ice', 9, 4);
  assert.ok(canBuild(WINTER_RANGE, [], spot));
  assert.ok(!canBuild(WINTER_RANGE, [addTrap(state, 'ice', spot.col, spot.row)], footprint(WINTER_RANGE, 'mine', 9, 4)));
});

test('kto dobiegł, stawia od razu, a kto nie zdążył, temu pułapka staje sama', () => {
  const state = racing(EMPTY);
  const [first, second] = state.players as [RunState['players'][number], RunState['players'][number]];
  assert.ok(!mayBuild(state, first));
  Object.assign(first, { x: EMPTY.finishX - 5, vx: RULES.runSpeed });
  run(state, EMPTY, 3);
  assert.ok(mayBuild(state, first) && !mayBuild(state, second) && state.phase === 'race');
  step(state, [{ ...IDLE_INPUT, col: 10, row: 3, place: true }], EMPTY);
  assert.equal(state.traps.length, 1);
  assert.equal(first.hand, null);
  while (state.round === 0) step(state, [], EMPTY);
  assert.equal(state.traps.length, 2);
  assert.equal(state.traps[1]!.owner, 1);
});

test('w ostatnim biegu nie ma już czego stawiać', () => {
  const state = createRun(WINTER_RANGE, 8, 3);
  playBots(state, (s) => s.round === RULES.rounds - 1);
  assert.ok(state.players.every((p) => p.hand === null));
});

test('pchnięcie działa tylko przed siebie', () => {
  const state = racing(EMPTY);
  Object.assign(state.players[1]!, { x: 660, y: 450 });
  assert.ok(run(state, EMPTY, 1, { ...IDLE_INPUT, moveX: 1, shove: true }).some((e) => e.type === 'shoved'));
  const back = racing(EMPTY);
  Object.assign(back.players[1]!, { x: 540, y: 450 });
  assert.ok(!run(back, EMPTY, 1, { ...IDLE_INPUT, moveX: 1, shove: true }).some((e) => e.type === 'shoved'));
});

test('z każdego miejsca startu jest droga do mety, a na pustym torze dobiega każdy bot', () => {
  for (let y = 50; y < 800; y += 100) assert.ok(distanceToFinish(way, WINTER_RANGE.startX, y) < 4500);
  const state = createRun(WINTER_RANGE, 8, 11);
  const events = playBots(state, (s) => s.phase === 'build');
  assert.equal(events.filter((e) => e.type === 'finish').length, 8);
});

test('generałowie mówią tylko zatwierdzone kwestie, a własne tylko ich właściciel', () => {
  const common = Object.values(COMMON_LINES).flat();
  for (const [line] of COMMON_FIT) assert.ok(common.includes(line), `Nie ma już w src/data/voices.ts, usuń też z trap-run: ${line}`);
  for (const [name, fits] of Object.entries(OWN_FIT)) {
    const own = Object.values(OWN_LINES[name] ?? {}).flat();
    for (const [line] of fits) assert.ok(own.includes(line), `${name} nie ma już takiej kwestii, usuń też z trap-run: ${line}`);
  }
  for (const kind of TRAP_KINDS) for (const moment of [`caught-${kind}`, `got-${kind}`] as const) assert.ok(linesFor('Klopsik', moment).common.length >= 3, moment);
});

test('przewrócony generał nie wpada pod śnieg i wstaje dokładnie na koniec', () => {
  for (const kind of ['mine', 'kettle', 'ice'] as const) {
    const track = EMPTY;
    const state = racing(track);
    const p = state.players[0]!;
    state.traps.push({ id: 90, kind, owner: 1, col: kind === 'kettle' ? 5 : 7, row: kind === 'kettle' ? 3 : 4, round: 0, spent: false, caught: [] });
    let fall: Fall | null = null;
    let lowest = Infinity;
    let lying = 0;
    for (let i = 0; i < 400; i++) {
      step(state, [kind === 'kettle' ? IDLE_INPUT : { ...RUN, moveX: 0.5 }], track);
      if (!fall && state.events.some((e) => e.type === 'caught')) fall = { how: kind, since: state.tick, air: (2 * p.vz) / RULES.gravity, until: p.stunnedUntil };
      if (!fall || state.tick > fall.until) continue;
      for (const calm of [false, true]) {
        const tilt = tiltOf(fall, state.tick, calm);
        lowest = Math.min(lowest, centreOf(tilt, p.z / 44) - reach(tilt));
        if (p.z === 0 && Math.abs(tilt + Math.PI / 2) < 0.01) lying++;
      }
    }
    assert.ok(fall, `${kind}: nikt nie wpadł`);
    assert.ok(lowest > -0.001, `${kind}: pod śniegiem o ${-lowest} m`);
    assert.ok(lying > 8, `${kind}: leży tylko ${lying} ticków`);
    assert.equal(tiltOf(fall, fall.until, false), 0);
    assert.ok(Math.abs(tiltOf(fall, fall.until - 1, false)) < 0.1, `${kind}: na koniec gwałtownie się prostuje`);
  }
  assert.ok(Math.abs(centreOf(0, 0) - CENTRE) < 1e-9, 'stojący stoi na śniegu');
  assert.ok(BODY_SCALE < 1);
});

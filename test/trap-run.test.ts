import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/trap-run/data/bots.ts';
import { HARD_TRAPS, RULES, TRAP_KINDS } from '../src/trap-run/data/rules.ts';
import { WINTER_RANGE } from '../src/trap-run/data/track.ts';
import { botInput, createBot } from '../src/trap-run/sim/bots.ts';
import { canFire, createRun, IDLE_INPUT, isRunning, reloadTicks, results, step } from '../src/trap-run/sim/race.ts';
import { blockOf, buildWay, distanceToFinish, kettleAt, middleOf, phaseOf, WALL_HEIGHT } from '../src/trap-run/sim/track.ts';
import { BODY_SCALE, CENTRE, centreOf, reach, tiltOf, type Fall } from '../src/trap-run/ui/fall.ts';
import type { Block, GameEvent, Input, RunState, Track, Trap, TrapKind } from '../src/trap-run/sim/types.ts';
import { COMMON_LINES, OWN_LINES } from '../src/data/voices.ts';
import { COMMON_FIT, linesFor, OWN_FIT } from '../src/trap-run/data/voices.ts';

const EMPTY: Track = { ...WINTER_RANGE, walls: [], ditches: [], traps: [] };
/** Pusty tor z jedną pułapką na prawej połowie. */
const withTrap = (kind: TrapKind, col = 8): Track => ({ ...EMPTY, traps: [{ kind, col, row: 4 }] });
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
  Object.assign(state.players[0]!, { x: 600, y: 600 });
  Object.assign(state.players[1]!, { x: 60, y: 60 });
  return state;
}

/** Odpala pułapkę tak, żeby zadziałała za `ticks`. */
function fire(state: RunState, id: number, by: number, ticks: number = RULES.warnTicks): Trap {
  return Object.assign(state.traps[id]!, { firedAt: state.tick + ticks - RULES.warnTicks, by, caught: [] });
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

test('cała gra: trzy biegi, w każdym ktoś dobiega i ktoś odpala pułapki', () => {
  const state = createRun(WINTER_RANGE, 8, 7);
  const events = playBots(state, (s) => s.phase === 'over');
  assert.equal(events.filter((e) => e.type === 'raceOver').length, RULES.rounds);
  assert.ok(events.filter((e) => e.type === 'fired').length > 20);
  assert.ok(events.some((e) => e.type === 'finish'));
  for (const p of state.players) assert.equal(p.places.length, RULES.rounds);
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

test('każda odpalona pułapka łapie, płaci raz i zabiera czapkę tylko wtedy, gdy ma zabierać', () => {
  for (const kind of TRAP_KINDS) {
    const track = withTrap(kind);
    const state = racing(track);
    const runner = state.players[0]!;
    const trap = state.traps[0]!;
    const middle = middleOf(track, trap);
    // Odpalona tak, żeby zadziałała, gdy biegnący jest w środku pola. Kuchnia potrzebuje chwili na dojazd.
    const arrival = Math.round((middle.x - runner.x) / RULES.runSpeed);
    const early = { mine: 0, wire: 20, ice: 20, trapdoor: 20, kettle: 40 }[kind];
    fire(state, 0, 1, arrival - early);
    const hits = run(state, track, 160).filter((e) => e.type === 'caught');
    assert.deepEqual(hits.map((e) => [e.kind, e.victim, e.owner, e.points]), [[kind, 0, 1, RULES.trapPoints[kind]]], kind);
    assert.equal(state.players[1]!.points, RULES.trapPoints[kind], kind);
    assert.equal(runner.lives, RULES.lives - (HARD_TRAPS.includes(kind) ? 1 : 0), kind);
    assert.ok(isRunning(runner), kind);
  }
});

test('nieodpalona pułapka nie robi nic, a po odpaleniu najpierw ostrzega', () => {
  for (const kind of TRAP_KINDS) {
    const track = withTrap(kind);
    const state = racing(track);
    assert.ok(!run(state, track, 120).some((e) => e.type === 'caught' || e.type === 'ditch'), kind);
    assert.ok(state.players[0]!.x > 1200, kind);
    const trap = fire(state, 0, 1);
    assert.equal(phaseOf(trap, state.tick + RULES.warnTicks - 1), 'warning');
    assert.equal(phaseOf(trap, state.tick + RULES.warnTicks), 'active');
    assert.equal(phaseOf(trap, state.tick + RULES.warnTicks + RULES.activeTicks[kind]), 'resting');
    assert.equal(phaseOf(trap, state.tick + RULES.warnTicks + RULES.activeTicks[kind] + RULES.restTicks), 'idle');
  }
});

test('zasieki i zapadnię da się przeskoczyć, a przed miną zahamować', () => {
  for (const [kind, from] of [['wire', 750], ['trapdoor', 750]] as const) {
    const track = withTrap(kind);
    const state = racing(track);
    fire(state, 0, 1, 1);
    while (state.players[0]!.x < from) step(state, [RUN], track);
    const events = [...run(state, track, 1, { ...RUN, jump: true }), ...run(state, track, 70)];
    assert.ok(!events.some((e) => e.type === 'caught' || e.type === 'ditch'), kind);
    assert.ok(state.players[0]!.x > 1000, kind);
  }
  const track = withTrap('mine');
  const state = racing(track);
  Object.assign(state.players[0]!, { x: 700, vx: RULES.runSpeed });
  fire(state, 0, 1);
  assert.ok(!run(state, track, 60, IDLE_INPUT).some((e) => e.type === 'caught'));
});

test('druga utrata czapki wyrzuca z biegu, a kto odpadł, dalej odpala pułapki i zbiera punkty', () => {
  const track: Track = { ...EMPTY, traps: [{ kind: 'mine', col: 8, row: 4 }, { kind: 'mine', col: 40, row: 0 }] };
  const state = racing(track);
  const [a, b] = state.players as [RunState['players'][number], RunState['players'][number]];
  Object.assign(a, { x: 900, lives: 1 });
  fire(state, 0, 1, 1);
  const events = run(state, track, 40, IDLE_INPUT);
  assert.ok(events.some((e) => e.type === 'out' && e.player === 0));
  assert.ok(!isRunning(a) && a.lives === 0);
  // Nie wstaje i nie biegnie dalej.
  const { x } = a;
  run(state, track, 60);
  assert.ok(a.x <= x);

  Object.assign(b, { x: 4090, y: 200 });
  const before = a.points;
  a.triggerReadyAt = 0;
  assert.ok(canFire(state, a, state.traps[1]!, track));
  step(state, [{ ...IDLE_INPUT, target: 1, fire: true }], track);
  assert.equal(state.traps[1]!.by, 0);
  run(state, track, RULES.warnTicks + 2, IDLE_INPUT);
  assert.equal(a.points, before + RULES.trapPoints.mine);
  assert.equal(b.lives, 1);
});

test('detonator: ładuje się, nie sięga daleko od biegnącego i nie rusza pułapki, która już działa', () => {
  const track: Track = { ...EMPTY, traps: [{ kind: 'wire', col: 8, row: 4 }, { kind: 'wire', col: 50, row: 4 }, { kind: 'ice', col: 12, row: 0 }] };
  const state = racing(track);
  const p = state.players[0]!;
  const click = (target: number) => {
    step(state, [{ ...IDLE_INPUT, target, fire: true }], track);
    return state.events.map((e) => e.type);
  };
  assert.deepEqual(click(0), ['refused'], 'zaraz po starcie jeszcze nie');
  run(state, track, RULES.triggerDelay, IDLE_INPUT);
  assert.deepEqual(click(1), ['refused'], 'za daleko');
  for (const bad of [-1, 99, 0.5]) assert.deepEqual(click(bad), ['refused']);
  assert.deepEqual(click(0), ['fired']);
  assert.equal(p.triggerReadyAt, state.tick + reloadTicks(state, p));
  assert.deepEqual(click(2), ['refused'], 'jeszcze się ładuje');
  run(state, track, reloadTicks(state, p), IDLE_INPUT);
  assert.deepEqual(click(0), ['refused'], 'ta już działa');
  assert.deepEqual(click(2), ['fired']);
  const slow = reloadTicks(state, p);
  p.finishedAt = state.tick;
  assert.ok(reloadTicks(state, p) < slow, 'po biegu ładuje się szybciej');
  assert.ok(!canFire(state, state.players[1]!, state.traps[1]!, track) && Math.abs(middleOf(track, state.traps[1]!).x - p.x) > RULES.triggerReach);
});

test('za własną pułapkę nie ma punktów', () => {
  const track = withTrap('mine');
  const state = racing(track);
  Object.assign(state.players[0]!, { x: 900 });
  fire(state, 0, 0, 1);
  const hit = run(state, track, 5, IDLE_INPUT).find((e) => e.type === 'caught');
  assert.ok(hit?.type === 'caught' && hit.points === 0);
  assert.equal(state.players[0]!.points, 0);
  assert.equal(state.players[0]!.lives, 1);
});

test('kuchnia polowa czeka za brzegiem toru i tam nikogo nie dosięgnie', () => {
  for (const row of [0, 4]) {
    const track: Track = { ...EMPTY, traps: [{ kind: 'kettle', col: 8, row }] };
    const state = racing(track);
    const trap = state.traps[0]!;
    const parked = kettleAt(track, trap, state.tick);
    assert.ok(parked.y < -RULES.kettleRadius || parked.y > track.rows * track.cell + RULES.kettleRadius);
    fire(state, 0, 1);
    let deepest = parked.y;
    for (let i = 0; i < RULES.warnTicks + RULES.activeTicks.kettle; i++) {
      const { y } = kettleAt(track, trap, state.tick + i);
      if (row === 0 ? y > deepest : y < deepest) deepest = y;
    }
    // Dojeżdża do środka toru, ale nie na drugą połowę.
    assert.ok(Math.abs(deepest - 400) < RULES.kettleRadius + 12);
    assert.ok(row === 0 ? deepest < 400 : deepest > 400);
  }
});

test('każda pułapka na torze ma swoje miejsce: bez murów, rowów i innych pułapek', () => {
  const { walls, ditches, traps, cols, rows, startX, finishX, cell } = WINTER_RANGE;
  const overlaps = (a: Block, b: Block) => a.col < b.col + b.cols && b.col < a.col + a.cols && a.row < b.row + b.rows && b.row < a.row + a.rows;
  traps.forEach((trap, i) => {
    const block = blockOf(trap);
    assert.ok(block.col * cell > startX + 200 && (block.col + block.cols) * cell < finishX && block.col + block.cols <= cols && block.row + block.rows <= rows);
    assert.ok(!walls.some((wall) => overlaps(wall, block)), `${trap.kind} ${trap.col} w murze`);
    assert.ok(!ditches.some((col) => col >= block.col && col < block.col + block.cols), `${trap.kind} ${trap.col} w rowie`);
    assert.ok(!traps.some((other, k) => k !== i && overlaps(blockOf(other), block)), `${trap.kind} ${trap.col} na innej`);
  });
  assert.deepEqual([...new Set(traps.map((t) => t.kind))].sort(), [...TRAP_KINDS].sort());
});

test('gdy pierwszy dobiegnie, reszta ma już tylko chwilę', () => {
  const state = racing(EMPTY);
  Object.assign(state.players[0]!, { x: EMPTY.finishX - 5, vx: RULES.runSpeed });
  run(state, EMPTY, 3);
  assert.ok(state.players[0]!.finishedAt >= 0 && state.phase === 'race');
  assert.equal(state.phaseEndsAt, state.players[0]!.finishedAt + RULES.closingTicks);
  run(state, EMPTY, RULES.closingTicks, IDLE_INPUT);
  assert.equal(state.phase, 'break');
  assert.deepEqual(state.players.map((p) => p.places), [[1], [2]]);
});

test('po przerwie wszyscy znów mają czapki, a pułapki są gotowe', () => {
  const state = createRun(WINTER_RANGE, 8, 3);
  playBots(state, (s) => s.round === 1);
  assert.ok(state.players.every((p) => p.lives === RULES.lives && isRunning(p) && p.x === WINTER_RANGE.startX));
  assert.ok(state.traps.every((t) => t.firedAt < 0 && phaseOf(t, state.tick) === 'idle'));
});

test('pchnięcie działa tylko przed siebie', () => {
  const state = racing(EMPTY);
  Object.assign(state.players[1]!, { x: 660, y: 600 });
  assert.ok(run(state, EMPTY, 1, { ...IDLE_INPUT, moveX: 1, shove: true }).some((e) => e.type === 'shoved'));
  const back = racing(EMPTY);
  Object.assign(back.players[1]!, { x: 540, y: 600 });
  assert.ok(!run(back, EMPTY, 1, { ...IDLE_INPUT, moveX: 1, shove: true }).some((e) => e.type === 'shoved'));
});

test('z każdego miejsca startu jest droga do mety, a bez odpalania dobiega każdy bot', () => {
  for (let y = 50; y < 800; y += 100) assert.ok(distanceToFinish(way, WINTER_RANGE.startX, y) < 8000);
  const state = createRun(WINTER_RANGE, 8, 11);
  const minds = state.players.map((p) => createBot(BOT_SKILLS.normal, 5 + p.id));
  let finished = 0;
  while (state.phase !== 'break') {
    step(state, minds.map((mind, id) => ({ ...botInput(mind, state, id, WINTER_RANGE, way), fire: false })), WINTER_RANGE);
    finished += state.events.filter((e) => e.type === 'finish').length;
  }
  assert.equal(finished, 8);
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
    const track = withTrap(kind, 5);
    const state = racing(track);
    const p = state.players[0]!;
    p.x = 550;
    fire(state, 0, 1, 1);
    let fall: Fall | null = null;
    let lowest = Infinity;
    let lying = 0;
    for (let i = 0; i < 400; i++) {
      step(state, [IDLE_INPUT], track);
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

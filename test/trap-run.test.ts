import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COMMON_LINES, OWN_LINES } from '../src/data/voices.ts';
import { BOT_SKILLS } from '../src/trap-run/data/bots.ts';
import { roundsFor, RULES, towerSize, TRAP_KINDS, TRAP_SIZE } from '../src/trap-run/data/rules.ts';
import { WINTER_RANGE } from '../src/trap-run/data/track.ts';
import { COMMON_FIT, linesFor, OWN_FIT } from '../src/trap-run/data/voices.ts';
import { botInput, createBot } from '../src/trap-run/sim/bots.ts';
import { createRun, IDLE_INPUT, isRunning, results, sitters, step } from '../src/trap-run/sim/race.ts';
import { ballAt, blockOf, buildWay, distanceToFinish, holeAt, logAt, middleOf, phaseOf, PIT, SOLID, strikes, WALL_HEIGHT } from '../src/trap-run/sim/track.ts';
import type { Block, GameEvent, Input, Player, RunState, Track, TrapKind } from '../src/trap-run/sim/types.ts';
import { BODY_SCALE, CENTRE, centreOf, reach, tiltOf, type Fall } from '../src/trap-run/ui/fall.ts';

const EMPTY: Track = { ...WINTER_RANGE, walls: [], ditches: [], chasm: null, snow: [], shortcuts: [], traps: [] };
/** Pusty tor z jedną pułapką. */
const withTrap = (kind: TrapKind, col = 8): Track => ({ ...EMPTY, traps: [{ kind, col, row: 0 }] });
const RUN: Input = { ...IDLE_INPUT, moveX: 1 };

function playBots(state: RunState, until: (s: RunState) => boolean, seed = 5, change: (input: Input) => Input = (i) => i): GameEvent[] {
  const minds = state.players.map((p) => createBot(BOT_SKILLS.normal, seed + p.id));
  const seen: GameEvent[] = [];
  while (!until(state)) {
    step(state, minds.map((mind, id) => change(botInput(mind, state, id, WINTER_RANGE))), WINTER_RANGE);
    seen.push(...state.events);
  }
  return seen;
}

type Scene = { state: RunState; runner: Player; other: Player; lever: Player };
/** Pierwszy bieg w pięć osób, tuż po starcie: dwoje siedzi w wieży, jeden stoi na środku toru, reszta z boku na starcie. */
function racing(track: Track): Scene {
  const state = createRun(track, 5, 1);
  while (state.phase === 'countdown') step(state, [], track);
  const runners = state.players.filter((p) => p.side === 'runner');
  runners.forEach((p, i) => Object.assign(p, { x: 60, y: 60 + i * 60 }));
  Object.assign(runners[0]!, { x: 600, y: 450 });
  return { state, runner: runners[0]!, other: runners[1]!, lever: state.players.find((p) => p.side === 'tower')! };
}

function run({ state, runner }: Scene, track: Track, ticks: number, input: Input = RUN): GameEvent[] {
  const seen: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    const inputs: Input[] = [];
    inputs[runner.id] = input;
    step(state, inputs, track);
    seen.push(...state.events);
  }
  return seen;
}

/** Odpala pułapkę tak, żeby zadziałała za `ticks`. */
const fire = ({ state, lever }: Scene, ticks: number, id = 0) => Object.assign(state.traps[id]!, { firedAt: state.tick + ticks - RULES.warnTicks[state.traps[id]!.kind], by: lever.id, caught: [] });

test('to samo ziarno i te same rozkazy dają ten sam przebieg, także po zapisie do JSON', () => {
  const a = createRun(WINTER_RANGE, 8, 42);
  playBots(a, (s) => s.round === 1 && s.stormAt >= 0);
  const b = JSON.parse(JSON.stringify(a)) as RunState;
  assert.deepEqual(b, a);
  playBots(a, (s) => s.phase === 'over', 9);
  playBots(b, (s) => s.phase === 'over', 9);
  assert.deepEqual(b, a);
});

test('każdy siedzi w wieży dokładnie raz, a poza tym biega', () => {
  for (let players = 2; players <= RULES.maxPlayers; players++) {
    const state = createRun(WINTER_RANGE, players, players);
    const seats = Array.from({ length: roundsFor(players) }, (_, round) => sitters(state, round));
    assert.deepEqual(seats.flat().sort(), state.players.map((p) => p.id), `${players} graczy`);
    assert.ok(seats.every((seat) => seat.length >= 1 && seat.length <= towerSize(players)));
  }
});

test('cała gra: ktoś dobiega, ktoś wpada w pułapki i ktoś leci z wieży', () => {
  const state = createRun(WINTER_RANGE, 8, 7);
  const events = playBots(state, (s) => s.phase === 'over');
  assert.equal(events.filter((e) => e.type === 'raceOver').length, roundsFor(8));
  for (const type of ['fired', 'caught', 'back', 'finish', 'storm', 'thrown'] as const) assert.ok(events.some((e) => e.type === type), type);
  for (const p of state.players) {
    assert.equal(p.places.length, roundsFor(8));
    assert.equal(p.places.filter((place) => place === 0).length, 1, 'jeden bieg w wieży');
  }
  const { places } = results(state);
  assert.ok(places.includes(1) && places.every((place) => place >= 1 && place <= 8));
  // Trzy, cztery minuty to jeszcze minigra.
  assert.ok(state.tick / 60 < 210);
});

test('remis daje to samo miejsce, a przy równych punktach liczy się, ilu kto złapał i zrzucił', () => {
  const state = createRun(WINTER_RANGE, 4, 1);
  const points = [9, 20, 9, 3];
  state.players.forEach((p, i) => Object.assign(p, { points: points[i] }));
  assert.deepEqual(results(state), { places: [2, 1, 2, 4] });
  state.players[2]!.thrown = 1;
  assert.deepEqual(results(state), { places: [3, 1, 2, 4] });
});

test('rów: z rozbiegu da się przeskoczyć, a kto wpadnie, wraca pod ostatnią chorągiewkę', () => {
  const track = { ...EMPTY, ditches: [36] };
  const jumper = racing(track);
  Object.assign(jumper.runner, { x: 3400 });
  run(jumper, track, 26);
  assert.ok(!run(jumper, track, 60, { ...RUN, jump: true }).some((e) => e.type === 'ditch'));
  assert.ok(jumper.runner.x > 3700);

  const walker = racing(track);
  Object.assign(walker.runner, { x: 3400 });
  const fell = run(walker, track, 60);
  assert.ok(fell.some((e) => e.type === 'ditch') && !fell.some((e) => e.type === 'caught'), 'sam wpadł, więc wieża nic nie dostaje');
  assert.ok(run(walker, track, RULES.downTicks, IDLE_INPUT).some((e) => e.type === 'back'));
  assert.equal(walker.runner.x, WINTER_RANGE.flags[1]);
  assert.equal(walker.runner.z, 0);
});

test('muru nie da się przeskoczyć', () => {
  assert.ok((RULES.jumpSpeed * RULES.jumpSpeed) / (2 * RULES.gravity) < WALL_HEIGHT);
});

test('każda pułapka łapie tego, kto stoi w niej w złej chwili, i płaci raz', () => {
  for (const kind of TRAP_KINDS) {
    const chasm = kind === 'bridge' ? { col: 8, cols: 3, beam: { row: 6, rows: 1 } } : null;
    // Za lodem jest rów i to on łapie. Lód tylko odbiera nogi.
    const track: Track = { ...withTrap(kind), chasm, ditches: kind === 'ice' ? [11] : [] };
    const scene = racing(track);
    const { state, runner, lever } = scene;
    const { x } = middleOf(track, state.traps[0]!);
    Object.assign(runner, { x: kind === 'ice' ? x - 100 : x, y: 150, vx: kind === 'ice' ? RULES.runSpeed : 0 });
    fire(scene, 1);
    const seen = run(scene, track, 240, kind === 'ice' ? RUN : IDLE_INPUT);
    const hits = seen.filter((e) => e.type === 'caught');
    assert.equal(hits.length, 1, kind);
    const [hit] = hits;
    assert.ok(hit?.type === 'caught' && hit.victim === runner.id && hit.owner === lever.id);
    assert.deepEqual([lever.points, runner.points], [RULES.catchPoints, 0], kind);
    assert.deepEqual([lever.victims, runner.caught], [1, 1]);
  }
});

test('nieodpalona pułapka nie robi nic, a odpalona najpierw ostrzega i działa raz na bieg', () => {
  for (const kind of TRAP_KINDS) {
    const track = withTrap(kind);
    const scene = racing(track);
    const { state } = scene;
    const middle = middleOf(track, state.traps[0]!);
    Object.assign(scene.runner, { x: middle.x, y: 150 });
    assert.ok(!run(scene, track, 100, IDLE_INPUT).some((e) => e.type === 'caught' || e.type === 'slip'), kind);
    const trap = fire(scene, RULES.warnTicks[kind]);
    assert.equal(phaseOf(trap, state.tick + RULES.warnTicks[kind] - 1), 'warning');
    assert.equal(phaseOf(trap, state.tick + RULES.warnTicks[kind]), 'active');
    // Z najkrótszego ostrzeżenia zostaje ponad jedna trzecia sekundy.
    assert.ok(RULES.warnTicks[kind] >= 22);
  }
});

test('dźwignie: tylko z wieży, jedna po drugiej i każda pułapka raz', () => {
  const track: Track = { ...EMPTY, traps: [{ kind: 'mine', col: 8, row: 0 }, { kind: 'ice', col: 20, row: 0 }] };
  const { state, runner, lever } = racing(track);
  const click = (player: number, target: number) => {
    const inputs: Input[] = [];
    inputs[player] = { ...IDLE_INPUT, target, fire: true };
    step(state, inputs, track);
    return state.events.map((e) => e.type);
  };
  const wait = (ticks: number) => {
    for (let i = 0; i < ticks; i++) step(state, [], track);
  };
  assert.deepEqual(click(lever.id, 0), ['refused'], 'zaraz po starcie jeszcze nie');
  wait(RULES.triggerDelay);
  assert.deepEqual(click(runner.id, 0), [], 'biegnący nie ma dźwigni');
  for (const bad of [-1, 99, 0.5]) assert.deepEqual(click(lever.id, bad), ['refused']);
  assert.deepEqual(click(lever.id, 0), ['fired']);
  assert.deepEqual(click(lever.id, 1), ['refused'], 'dźwignia jeszcze wraca');
  wait(RULES.triggerTicks);
  assert.deepEqual(click(lever.id, 0), ['refused'], 'ta jest już zużyta');
  assert.deepEqual(click(lever.id, 1), ['fired']);
});

test('bal i zapadnię da się przeskoczyć, a przed kotłem i miną wystarczy stanąć', () => {
  const pit = withTrap('trapdoor');
  const jumper = racing(pit);
  Object.assign(jumper.runner, { x: 640, y: 150 });
  fire(jumper, 1);
  run(jumper, pit, 26);
  assert.ok(!run(jumper, pit, 40, { ...RUN, jump: true }).some((e) => e.type === 'caught'));
  assert.ok(jumper.runner.x > 900);

  const hill = withTrap('logs');
  const hopper = racing(hill);
  Object.assign(hopper.runner, { x: 1000, y: 150 });
  fire(hopper, 1);
  let caught = false;
  for (let i = 0; i < 260 && !caught; i++) {
    // Skacze, gdy bal jest krok przed nim.
    const near = [0, 1, 2].some((n) => {
      const log = logAt(hill, hopper.state.traps[0]!, n, hopper.state.tick);
      return log !== null && log.from === 0 && log.x > hopper.runner.x && log.x - hopper.runner.x < 110;
    });
    caught = run(hopper, hill, 1, { ...IDLE_INPUT, jump: near }).some((e) => e.type === 'caught');
  }
  assert.ok(!caught, 'bal da się przeskoczyć w miejscu');

  for (const kind of ['mine', 'ball'] as const) {
    const track = withTrap(kind);
    const waiter = racing(track);
    Object.assign(waiter.runner, { x: 800 - RULES.ballRadius - RULES.playerRadius });
    fire(waiter, 1);
    assert.ok(!run(waiter, track, RULES.activeTicks[kind], IDLE_INPUT).some((e) => e.type === 'caught'), kind);
  }
});

test('pole minowe zawsze zostawia bezpieczne kratki, a kocioł czeka za brzegiem toru', () => {
  const track = withTrap('mine');
  const scene = racing(track);
  const trap = fire(scene, 1);
  for (let y = 100; y < 800; y += 200) for (let x = 900; x < 1200; x += 200) {
    const waves = [0, 1].map((wave) => strikes(track, trap, x, y, 0, scene.state.tick + 1 + wave * RULES.mineGapTicks));
    assert.deepEqual([...waves].sort(), [false, true], `${x},${y} wybucha dokładnie w jednej fali`);
  }
  const crane = withTrap('ball');
  const kettle = racing(crane).state.traps[0]!;
  const parked = ballAt(crane, kettle, 0).y;
  assert.ok(parked < -RULES.ballRadius - RULES.playerRadius);
});

test('rozpadlina: po moście i kładce się przechodzi, a po zawaleniu zostaje sama kładka', () => {
  const { chasm, cell, traps } = WINTER_RANGE;
  const { state } = racing(WINTER_RANGE);
  const x = (chasm!.col + 1.5) * cell;
  const bridge = state.traps[traps.findIndex((t) => t.kind === 'bridge')]!;
  const at = (row: number, tick: number) => holeAt(WINTER_RANGE, state.traps, x, (row + 0.5) * cell, tick);
  assert.deepEqual([at(0, 0), at(2, 0), at(6, 0), at(7, 0)], [PIT, SOLID, SOLID, PIT]);
  bridge.firedAt = 0;
  const falls = RULES.warnTicks.bridge;
  assert.deepEqual([at(2, falls), at(2, falls + 3000), at(6, falls + 3000)], [bridge.id, PIT, SOLID]);
});

test('każda pułapka na torze ma swoje miejsce: bez murów, śniegu, rowów i innych pułapek', () => {
  const { walls, snow, ditches, flags, traps, cols, rows, startX, finishX, cell, chasm } = WINTER_RANGE;
  const overlaps = (a: Block, b: Block) => a.col < b.col + b.cols && b.col < a.col + a.cols && a.row < b.row + b.rows && b.row < a.row + a.rows;
  traps.forEach((trap, i) => {
    const block = blockOf(trap);
    assert.ok(block.col * cell > startX + 200 && (block.col + block.cols) * cell < finishX && block.col + block.cols <= cols && block.row + block.rows <= rows);
    for (const other of [...walls, ...snow]) assert.ok(!overlaps(other, block), `${trap.kind} ${trap.col} w murze albo w śniegu`);
    assert.ok(!ditches.some((col) => col >= block.col && col < block.col + block.cols), `${trap.kind} ${trap.col} w rowie`);
    assert.ok(!traps.some((other, k) => k !== i && overlaps(blockOf(other), block)), `${trap.kind} ${trap.col} na innej`);
    // Kto wraca pod chorągiewkę, nie może wrócić w pułapkę.
    for (const x of flags) assert.ok(x < block.col * cell - RULES.playerRadius || x > (block.col + block.cols) * cell + RULES.playerRadius, `${trap.kind} ${trap.col} przy chorągiewce`);
  });
  const bridge = traps.find((t) => t.kind === 'bridge')!;
  assert.equal(bridge.col, chasm!.col);
  assert.equal(TRAP_SIZE.bridge.cols, chasm!.cols);
  assert.deepEqual([...new Set(traps.map((t) => t.kind))].sort(), [...TRAP_KINDS].sort());
});

test('pierwszy na mecie zaczyna szturm: pułapki gasną, a sterujący stoją jak wryci', () => {
  const track = withTrap('mine', 30);
  const scene = racing(track);
  const { state, runner, lever } = scene;
  Object.assign(runner, { x: track.finishX - 5, vx: RULES.runSpeed });
  const seen = run(scene, track, 3);
  assert.ok(seen.some((e) => e.type === 'finish') && seen.some((e) => e.type === 'storm'));
  assert.deepEqual([runner.place, state.stormAt, state.phaseEndsAt], ['tower', runner.finishedAt, runner.finishedAt + RULES.stormTicks]);
  assert.ok(lever.stunnedUntil > state.tick);
  const inputs: Input[] = [];
  inputs[lever.id] = { ...IDLE_INPUT, target: 0, fire: true };
  step(state, inputs, track);
  assert.equal(state.traps[0]!.firedAt, -1, 'dźwignie już nie działają');
  run(scene, track, RULES.stormTicks, IDLE_INPUT);
  assert.equal(state.phase, 'break');
  assert.equal(runner.points, RULES.finishPoints[0]);
  assert.ok(state.players.filter((p) => p.side === 'runner' && p !== runner).every((p) => p.points === 0), 'kto nie dobiegł, nic nie dostaje');
});

test('na wieży pchnięcie zrzuca, a za sterującego jest więcej', () => {
  for (const side of ['tower', 'runner'] as const) {
    const scene = racing(EMPTY);
    const { state, runner, other, lever } = scene;
    const victim = side === 'tower' ? lever : other;
    const { tower } = EMPTY;
    state.stormAt = state.tick;
    Object.assign(runner, { place: 'tower', finishedAt: state.tick, x: tower.x + 150, y: 400, faceX: -1, faceY: 0 });
    for (const p of state.players) if (p !== runner && p.side === 'tower') p.y = 700;
    Object.assign(victim, { place: 'tower', x: tower.x + 90, y: 400 });
    const seen = run(scene, EMPTY, 40, { ...IDLE_INPUT, shove: true });
    const fall = seen.find((e) => e.type === 'thrown');
    assert.ok(fall?.type === 'thrown' && fall.player === runner.id && fall.victim === victim.id, side);
    assert.equal(fall.points, RULES.throwPoints[side]);
    assert.equal(victim.place, 'below');
    assert.equal(runner.thrown, 1);
  }
});

test('gdy nikt nie dobiegnie, punkty dostaje wieża', () => {
  const state = createRun(EMPTY, 5, 3);
  while (state.phase !== 'break') step(state, [], EMPTY);
  assert.ok(state.events.some((e) => e.type === 'held'));
  for (const p of state.players) assert.equal(p.points, p.side === 'tower' ? RULES.holdPoints : 0);
});

test('wepchnięcie rywala w pułapkę płaci i wieży, i pchającemu', () => {
  const track = withTrap('trapdoor');
  const scene = racing(track);
  Object.assign(scene.runner, { x: 700, y: 150 });
  Object.assign(scene.other, { x: 760, y: 150 });
  fire(scene, 1);
  const seen = run(scene, track, 40, { ...IDLE_INPUT, moveX: 0.01, shove: true });
  assert.ok(seen.some((e) => e.type === 'caught' && e.victim === scene.other.id));
  assert.ok(seen.some((e) => e.type === 'pushedIn' && e.player === scene.runner.id));
  assert.equal(scene.runner.points, RULES.pushPoints);
  assert.equal(scene.lever.points, RULES.catchPoints);
});

test('pchnięcie działa tylko przed siebie', () => {
  for (const [x, hits] of [[660, true], [540, false]] as const) {
    const scene = racing(EMPTY);
    Object.assign(scene.other, { x, y: 450 });
    assert.equal(run(scene, EMPTY, 1, { ...RUN, shove: true }).some((e) => e.type === 'shoved'), hits);
  }
});

test('po przerwie w wieży siedzi kto inny, a pułapki znów są gotowe', () => {
  const state = createRun(WINTER_RANGE, 8, 3);
  playBots(state, (s) => s.round === 1);
  assert.deepEqual(state.players.filter((p) => p.side === 'tower').map((p) => p.id).sort(), sitters(state, 1).sort());
  assert.ok(state.players.every((p) => p.side === 'tower' || (isRunning(p) && p.x === WINTER_RANGE.startX && p.flag === 0)));
  assert.ok(state.traps.every((t) => t.firedAt < 0) && state.stormAt < 0);
});

test('z każdego miejsca startu jest droga do mety, a bez odpalania dobiega każdy bot', () => {
  for (const noBridge of [false, true]) {
    const way = buildWay(WINTER_RANGE, noBridge);
    for (let y = 50; y < 800; y += 100) assert.ok(distanceToFinish(way, WINTER_RANGE.startX, y) < 12000);
  }
  const state = createRun(WINTER_RANGE, 8, 11);
  const events = playBots(state, (s) => s.phase === 'break', 5, (input) => ({ ...input, fire: false }));
  assert.equal(events.filter((e) => e.type === 'finish').length, 6);
});

test('generałowie mówią tylko zatwierdzone kwestie, a własne tylko ich właściciel', () => {
  const common = Object.values(COMMON_LINES).flat();
  for (const [line] of COMMON_FIT) assert.ok(common.includes(line), `Nie ma już w src/data/voices.ts, usuń też z trap-run: ${line}`);
  for (const [name, fits] of Object.entries(OWN_FIT)) {
    const own = Object.values(OWN_LINES[name] ?? {}).flat();
    for (const [line] of fits) assert.ok(own.includes(line), `${name} nie ma już takiej kwestii, usuń też z trap-run: ${line}`);
  }
  for (const kind of TRAP_KINDS) for (const moment of [`caught-${kind}`, `got-${kind}`] as const) assert.ok(linesFor('Klopsik', moment).common.length >= 3, moment);
  assert.ok(linesFor('Klopsik', 'threw').common.length >= 3);
});

test('przewrócony generał nie wpada pod śnieg i wstaje dokładnie na koniec', () => {
  for (const kind of ['mine', 'ball', 'logs'] as const) {
    const track = withTrap(kind, 5);
    const scene = racing(track);
    const { state, runner: p } = scene;
    Object.assign(p, { x: middleOf(track, state.traps[0]!).x, y: 250 });
    fire(scene, 1);
    let fall: Fall | null = null;
    let lowest = Infinity;
    let lying = 0;
    for (let i = 0; i < 400; i++) {
      const caught = run(scene, track, 1, IDLE_INPUT).some((e) => e.type === 'caught');
      if (!fall && caught) fall = { how: kind, since: state.tick, air: (2 * p.vz) / RULES.gravity, until: p.downUntil };
      if (!fall || state.tick >= fall.until) continue;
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

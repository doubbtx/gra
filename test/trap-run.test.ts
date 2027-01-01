import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COMMON_LINES, OWN_LINES } from '../src/data/voices.ts';
import { BOT_SKILLS } from '../src/trap-run/data/bots.ts';
import { roundsFor, RULES, towerSize, TRAP_KINDS } from '../src/trap-run/data/rules.ts';
import { LAYOUT, RANGE } from '../src/trap-run/data/track.ts';
import { COMMON_FIT, linesFor, OWN_FIT } from '../src/trap-run/data/voices.ts';
import { botInput, createBot } from '../src/trap-run/sim/bots.ts';
import { buildTrack, nextTrack, trackOf } from '../src/trap-run/sim/build.ts';
import { bulletOf, canKneel, gunnerOf, LYING, sightOf, SPENT } from '../src/trap-run/sim/gun.ts';
import { airTime, createRun, IDLE_INPUT, isRunning, results, sitters, step } from '../src/trap-run/sim/race.ts';
import { ballAt, blockOf, buildWay, distanceToFinish, gapAt, holeAt, isStone, logAt, middleOf, phaseOf, PIT, SOLID, strikes, WALL_HEIGHT } from '../src/trap-run/sim/track.ts';
import type { Block, GameEvent, Gap, Input, Player, RunState, Track, TrapKind } from '../src/trap-run/sim/types.ts';
import { BODY_SCALE, CENTRE, centreOf, reach, tiltOf, type Fall } from '../src/trap-run/ui/fall.ts';

/** Prawdziwy tor, taki jak w grze. */
const TRACK = trackOf(7);
const EMPTY: Track = { ...RANGE, walls: [], gaps: [], snow: [], shortcuts: [], traps: [], flags: [90, 3000, 4900], bullets: [{ x: 1500, y: 450 }, { x: 2500, y: 450 }], gun: { x: 4000, y: 30 } };
const DITCH = (col: number): Gap => ({ col, cols: 1, stones: [], hop: false });
/** Pusty tor z jedną pułapką. */
const withTrap = (kind: TrapKind, col = 8): Track => ({ ...EMPTY, traps: [{ kind, col, row: 0 }] });
const RUN: Input = { ...IDLE_INPUT, moveX: 1 };

function playBots(state: RunState, until: (s: RunState) => boolean, seed = 5, change: (input: Input) => Input = (i) => i): GameEvent[] {
  const minds = state.players.map((p) => createBot(BOT_SKILLS.normal, seed + p.id));
  const seen: GameEvent[] = [];
  while (!until(state)) {
    step(state, minds.map((mind, id) => change(botInput(mind, state, id, trackOf(state.track)))), trackOf(state.track), nextTrack);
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
  const a = createRun(trackOf(42), 8, 42);
  playBots(a, (s) => s.round === 1 && s.stormAt >= 0);
  const b = JSON.parse(JSON.stringify(a)) as RunState;
  assert.deepEqual(b, a);
  playBots(a, (s) => s.phase === 'over', 9);
  playBots(b, (s) => s.phase === 'over', 9);
  assert.deepEqual(b, a);
});

test('każdy siedzi w wieży dokładnie raz, a poza tym biega', () => {
  for (let players = 2; players <= RULES.maxPlayers; players++) {
    const state = createRun(TRACK, players, players);
    const seats = Array.from({ length: roundsFor(players) }, (_, round) => sitters(state, round));
    assert.deepEqual(seats.flat().sort((a, b) => a - b), state.players.map((p) => p.id), `${players} graczy`);
    assert.ok(seats.every((seat) => seat.length >= 1 && seat.length <= towerSize(players)));
  }
});

test('cała gra: ktoś dobiega, ktoś wpada w pułapki i ktoś leci z wieży', () => {
  const state = createRun(TRACK, 8, 7);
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
  const state = createRun(TRACK, 4, 1);
  const points = [9, 20, 9, 3];
  state.players.forEach((p, i) => Object.assign(p, { points: points[i] }));
  assert.deepEqual(results(state), { places: [2, 1, 2, 4] });
  state.players[2]!.thrown = 1;
  assert.deepEqual(results(state), { places: [3, 1, 2, 4] });
});

test('rów: z rozbiegu da się przeskoczyć, a kto wpadnie, wraca pod ostatnią chorągiewkę', () => {
  const track = { ...EMPTY, gaps: [DITCH(36)] };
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
  assert.equal(walker.runner.x, EMPTY.flags[1]);
  assert.equal(walker.runner.z, 0);
});

test('muru nie da się przeskoczyć', () => {
  assert.ok((RULES.jumpSpeed * RULES.jumpSpeed) / (2 * RULES.gravity) < WALL_HEIGHT);
});

test('każda pułapka łapie tego, kto stoi w niej w złej chwili, i płaci raz', () => {
  for (const kind of TRAP_KINDS) {
    const wide: Gap[] = kind === 'bridge' ? [{ col: 8, cols: 3, stones: [], hop: true }] : kind === 'stones' ? [{ col: 8, cols: 7, stones: [{ col: 11, row: 1, cols: 1, rows: 1, loose: true }], hop: true }] : [];
    // Za lodem jest rów i to on łapie. Lód tylko odbiera nogi.
    const track: Track = { ...withTrap(kind), gaps: kind === 'ice' ? [DITCH(11)] : wide };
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

/** Tory, na których sprawdzamy to, co ma być prawdą zawsze. */
const MANY = Array.from({ length: 300 }, (_, seed) => buildTrack(seed * 7919 + 1));

test('rozpadlina: po moście się przechodzi, a po zawaleniu zostaje jeden klocek', () => {
  const track = MANY.find((t) => t.traps.some((trap) => trap.kind === 'bridge'))!;
  const { state } = racing(track);
  const { cell } = track;
  const bridge = state.traps.find((t) => t.kind === 'bridge')!;
  const [stone] = gapAt(track, bridge.col * cell)!.stones;
  const at = (col: number, row: number, tick: number) => holeAt(track, state.traps, col * cell, row * cell, tick);
  const middle = [stone!.col + stone!.cols / 2, stone!.row + stone!.rows / 2] as const;
  assert.deepEqual([at(bridge.col + 0.5, bridge.row + 1, 0), at(...middle, 0), at(bridge.col + 0.5, middle[1], 0)], [SOLID, SOLID, PIT]);
  bridge.firedAt = 0;
  const falls = RULES.warnTicks.bridge;
  assert.deepEqual([at(bridge.col + 0.5, bridge.row + 1, falls), at(bridge.col + 0.5, bridge.row + 1, falls + 3000), at(...middle, falls + 3000)], [bridge.id, PIT, SOLID]);
});

test('klocki: palety spadają, gdy odpali je wieża, a małe klocki zostają', () => {
  const gap = gapAt(TRACK, (TRACK.traps.find((t) => t.kind === 'stones')!.col + 0.5) * TRACK.cell)!;
  const scene = racing(TRACK);
  const trap = scene.state.traps.find((t) => t.kind === 'stones')!;
  const middle = (s: Block) => [(s.col + s.cols / 2) * TRACK.cell, (s.row + s.rows / 2) * TRACK.cell] as const;
  const under = (tick: number) => gap.stones.map((s) => (holeAt(TRACK, scene.state.traps, ...middle(s), tick) === SOLID ? 'stoi' : s.loose ? 'paleta' : 'klocek'));
  assert.ok(under(0).every((s) => s === 'stoi'));
  fire(scene, 0, trap.id);
  assert.deepEqual([...new Set(under(scene.state.tick))].sort(), ['paleta', 'stoi']);
  assert.equal(under(scene.state.tick).filter((s) => s === 'paleta').length, 3);
  // Kto stał na palecie, leci razem z nią i płaci wieży.
  const [x, y] = middle(gap.stones.find((s) => s.loose)!);
  Object.assign(scene.runner, { x, y });
  assert.ok(run(scene, TRACK, 2, IDLE_INPUT).some((e) => e.type === 'caught' && e.kind === 'stones' && e.owner === scene.lever.id));
});

test('na mały klocek da się wskoczyć, a kto skoczy byle jak, ten spada', () => {
  const block = { col: 9.1, row: 4.1, cols: 0.8, rows: 0.8 };
  const track: Track = { ...EMPTY, gaps: [{ col: 8, cols: 3, stones: [block], hop: true }] };
  const good = racing(track);
  Object.assign(good.runner, { x: 640, y: 450 });
  // Rozbieg, skok sprzed krawędzi i puszczenie klawisza nad klockiem.
  run(good, track, 22);
  const flight = [run(good, track, 1, { ...RUN, jump: true }), run(good, track, 20), run(good, track, 24, IDLE_INPUT)].flat();
  assert.ok(!flight.some((e) => e.type === 'ditch') && good.runner.z === 0 && isStone(track, track.gaps[0]!, good.runner.x, good.runner.y), `${good.runner.x}`);

  const bad = racing(track);
  Object.assign(bad.runner, { x: 640, y: 380 });
  assert.ok(run(bad, track, 90, { ...RUN, jump: true }).some((e) => e.type === 'ditch'));
});

test('każdy wylosowany tor trzyma się zasad', () => {
  const overlaps = (a: Block, b: Block) => a.col < b.col + b.cols && b.col < a.col + a.cols && a.row < b.row + b.rows && b.row < a.row + a.rows;
  const longest = (2 * RULES.jumpSpeed * RULES.runSpeed) / RULES.gravity;
  const seen = new Set<TrapKind>();
  MANY.forEach(({ walls, snow, gaps, flags, traps, cols, rows, startX, finishX, cell }, n) => {
    const name = `tor ${n}`;
    for (const kind of traps) seen.add(kind.kind);
    assert.ok(traps.length >= 7 && traps.length <= 13, `${name}: ${traps.length} pułapek`);
    assert.ok(gaps.filter((g) => g.stones.length).length >= LAYOUT.always.length, `${name}: za mało skakania`);
    traps.forEach((trap, i) => {
      const block = blockOf(trap);
      const what = `${name}: ${trap.kind} ${trap.col}`;
      assert.ok(block.col * cell > startX + 200 && (block.col + block.cols) * cell < finishX && block.col + block.cols <= cols && block.row + block.rows <= rows, what);
      for (const other of [...walls, ...snow]) assert.ok(!overlaps(other, block), `${what} w murze albo w śniegu`);
      // Nad dziurą wiszą tylko te pułapki, które do niej należą.
      if (trap.kind !== 'ball' && trap.kind !== 'bridge' && trap.kind !== 'stones') assert.ok(!gaps.some((g) => g.col < block.col + block.cols && block.col < g.col + g.cols), `${what} w dziurze`);
      assert.ok(!traps.some((other, k) => k !== i && overlaps(blockOf(other), block)), `${what} na innej`);
      // Kto wraca pod chorągiewkę, nie może wrócić w pułapkę.
      for (const x of flags) assert.ok(x < block.col * cell - RULES.playerRadius || x > (block.col + block.cols) * cell + RULES.playerRadius, `${what} przy chorągiewce`);
    });
    assert.ok(flags.every((x, i) => !i || x > flags[i - 1]!), `${name}: chorągiewki po kolei`);
    for (const gap of gaps) {
      // Za każdą dziurą i przed nią jest równy tor na rozbieg i lądowanie.
      const clear = (from: number, to: number) => !gaps.some((g) => g !== gap && g.col < to && g.col + g.cols > from);
      assert.ok(clear(gap.col - 1, gap.col) && clear(gap.col + gap.cols, gap.col + gap.cols + 2), `${name}: dziura przy dziurze ${gap.col}`);
      if (!gap.hop) continue;
      // Od brzegu do brzegu da się doskoczyć po samych klockach, których wieża nie zrzuci.
      const steps = [...new Set(gap.stones.map((s) => Math.floor(s.col)))].sort((a, b) => a - b);
      let from = gap.col;
      for (const step of steps) {
        const firm = gap.stones.filter((s) => Math.floor(s.col) === step && !s.loose);
        assert.ok(firm.length > 0 && firm.every((s) => (s.col - from) * cell < longest * 0.7), `${name}: za daleko na klocek ${step}`);
        from = Math.max(...firm.map((s) => s.col + s.cols));
      }
      assert.ok((gap.col + gap.cols - from) * cell < longest * 0.7, `${name}: za daleko na brzeg`);
    }
  });
  assert.deepEqual([...seen].sort(), [...TRAP_KINDS].sort());
  assert.ok(new Set(MANY.map((t) => JSON.stringify(t))).size > 290, 'tory się powtarzają');
  assert.equal(trackOf(9), trackOf(9), 'ten sam tor nie liczy się dwa razy');
  assert.deepEqual(buildTrack(9), trackOf(9));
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
  const state = createRun(trackOf(3), 8, 3);
  playBots(state, (s) => s.round === 1);
  assert.deepEqual(state.players.filter((p) => p.side === 'tower').map((p) => p.id).sort(), sitters(state, 1).sort());
  assert.ok(state.players.every((p) => p.side === 'tower' || (isRunning(p) && p.x === RANGE.startX && p.flag === 0)));
  assert.ok(state.traps.every((t) => t.firedAt < 0) && state.stormAt < 0);
});

test('z każdego miejsca startu jest droga do mety, a bez odpalania i pchania dobiega prawie każdy bot', () => {
  let finished = 0;
  for (const seed of [11, 12, 13, 14]) {
    const track = trackOf(seed);
    for (const noBridge of [false, true]) {
      const way = buildWay(track, noBridge);
      for (let y = 50; y < 800; y += 100) assert.ok(distanceToFinish(way, track.startX, y) < 12000);
    }
    const state = createRun(track, 8, seed);
    finished += playBots(state, (s) => s.phase === 'break', 5, (input) => ({ ...input, fire: false, shove: false })).filter((e) => e.type === 'finish').length;
  }
  assert.ok(finished >= 20, `dobiegło ${finished} z 24`);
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

test('co bieg jest inny tor, a każdy podobnie trudny', () => {
  const state = createRun(trackOf(5), 8, 5);
  const seeds = [state.track];
  playBots(state, (s) => {
    if (s.track !== seeds.at(-1)) seeds.push(s.track);
    assert.deepEqual(s.traps.map((t) => [t.kind, t.col, t.row]), trackOf(s.track).traps.map((t) => [t.kind, t.col, t.row]), 'pułapki są z tego toru');
    return s.phase === 'over';
  });
  assert.equal(seeds.length, roundsFor(8));
  assert.equal(new Set(seeds.map((seed) => JSON.stringify(trackOf(seed).traps))).size, roundsFor(8));
  for (const track of MANY) {
    const count = (kind: TrapKind) => track.traps.filter((t) => t.kind === kind).length;
    const { hard, hardness } = LAYOUT;
    // Kotły stoją parami, ale po jednym należy do belek i do rowów, a za drzwiami są dwie zapadnie.
    const sum = count('mine') * hard.mine + count('ice') * hard.ice + ((count('ball') - 2) / 2) * hard.balls + (count('trapdoor') / 2) * hard.doors + count('logs') * hard.logs + count('bridge') * hard.bridge;
    assert.ok(sum >= hardness[0] && sum <= hardness[1], `trudność ${sum}`);
  }
});

/** Biegnie prosto i skacze, gdy `press` tak każe. Oddaje kolejne skoki z numerem w rytmie i drogę po `ticks`. */
function hops(ticks: number, press: (p: Player, tick: number) => boolean): { flows: number[]; far: number } {
  const scene = racing(EMPTY);
  Object.assign(scene.runner, { x: 200, y: 450 });
  const flows: number[] = [];
  for (let i = 0; i < ticks; i++) for (const e of run(scene, EMPTY, 1, { ...RUN, jump: press(scene.runner, i) })) if (e.type === 'jump') flows.push(e.flow);
  return { flows, far: scene.runner.x - 200 };
}

test('skok wciśnięty równo z lądowaniem idzie od razu i przyspiesza, a trzymanie spacji i stukanie na oślep nie', () => {
  const still = hops(400, () => false);
  const beat = hops(400, (p) => (p.z <= 0 ? !p.held : airTime(p) <= RULES.rhythm.before - 1));
  assert.deepEqual(beat.flows.slice(0, 5), [0, 1, 2, 3, 3]);
  assert.ok(beat.far > still.far * 1.03, `rytm ${beat.far}, bieg ${still.far}`);
  // Można też chwilę po lądowaniu.
  const late = hops(120, (p, i) => i === 0 || (p.z <= 0 && p.landedAt > 0 && !p.held));
  assert.deepEqual(late.flows.slice(0, 3), [0, 1, 2]);
  for (const [name, press] of [['trzymanie', () => true], ['stukanie', (_: Player, i: number) => i % 8 < 4]] as const) {
    const { flows, far } = hops(400, press);
    assert.ok(flows.length > 3 && flows.every((flow) => flow === 0), `${name}: ${flows}`);
    assert.ok(far < still.far, `${name} ${far}, bieg ${still.far}`);
  }
});

test('nabój: podnosi go ten, kto po niego wejdzie, w pułapce wraca na miejsce, a pchnięcie go zabiera', () => {
  const scene = racing(EMPTY);
  const { state, runner, other } = scene;
  runner.x = 1450;
  assert.ok(run(scene, EMPTY, 2, IDLE_INPUT).some((e) => e.type === 'picked' && e.player === runner.id));
  assert.equal(bulletOf(state, runner), 0);
  // Drugiego już nie uniesie.
  runner.x = 2500;
  run(scene, EMPTY, 2, IDLE_INPUT);
  assert.deepEqual(state.bullets, [runner.id, LYING]);
  // Kto go pchnie, ten zabiera nabój.
  Object.assign(other, { x: runner.x - 55, y: runner.y, faceX: 1, faceY: 0 });
  const inputs: Input[] = [];
  inputs[other.id] = { ...IDLE_INPUT, shove: true };
  step(state, inputs, EMPTY);
  assert.ok(state.events.some((e) => e.type === 'lost' && e.player === runner.id && e.thief === other.id));
  assert.equal(bulletOf(state, other), 0);
  // W dziurze nabój przepada i wraca na swoje miejsce.
  const pit: Track = { ...EMPTY, gaps: [DITCH(20)] };
  Object.assign(other, { x: 2050, y: 300, vx: 0, vy: 0 });
  step(state, [], pit);
  assert.deepEqual([other.downUntil > 0, state.bullets[0]], [true, LYING]);
});

test('nabój doniesiony na metę daje punkty', () => {
  const scene = racing(EMPTY);
  const { state, runner } = scene;
  state.bullets[1] = runner.id;
  runner.x = EMPTY.finishX - 3;
  const seen = run(scene, EMPTY, 3);
  assert.ok(seen.some((e) => e.type === 'delivered' && e.player === runner.id));
  assert.deepEqual([runner.points, state.bullets[1]], [RULES.bulletPoints, SPENT]);
});

/** Biegnący leży przy karabinie, a lufa patrzy dokładnie w sterującego. */
function aimed(): Scene {
  const scene = racing(EMPTY);
  const { state, runner, lever } = scene;
  state.bullets[0] = runner.id;
  Object.assign(runner, { x: EMPTY.gun.x - 20, y: 60 });
  assert.ok(canKneel(state, runner, EMPTY));
  run(scene, EMPTY, 1, { ...IDLE_INPUT, fire: true });
  assert.equal(gunnerOf(state), runner);
  run(scene, EMPTY, RULES.gun.waitTicks, IDLE_INPUT);
  point(scene, lever.y, 50);
  return scene;
}

/** Ustawia celownik tak, żeby w następnym ticku, razem z bujaniem, trafił w to miejsce. */
function point({ state, runner }: Scene, y: number, z: number): void {
  const sight = sightOf({ tick: state.tick + 1 }, runner);
  runner.aimY += y - sight.y;
  runner.aimZ += z - sight.z;
}

test('strzał z karabinu zrzuca sterującego, a ten wraca dopiero na szturm', () => {
  const scene = aimed();
  const { state, runner, lever } = scene;
  assert.ok(run(scene, EMPTY, 1, { ...IDLE_INPUT, fire: true }).some((e) => e.type === 'downed' && e.victim === lever.id));
  assert.deepEqual([lever.place, runner.points, runner.kneelAt, state.bullets[0]], ['below', RULES.shotPoints, -1, SPENT]);
  // Z zaspy niczego nie odpali.
  const armed: Track = { ...EMPTY, traps: [{ kind: 'ice', col: 60, row: 0 }] };
  state.traps = [{ id: 0, kind: 'ice', col: 60, row: 0, firedAt: -1, by: -1, caught: [] }];
  const inputs: Input[] = [];
  inputs[lever.id] = { ...IDLE_INPUT, target: 0, fire: true };
  for (let i = 0; i < 60; i++) step(state, inputs, armed);
  assert.equal(state.traps[0]!.firedAt, -1);
  runner.x = EMPTY.finishX + 1;
  step(state, [], armed);
  assert.deepEqual([lever.place, lever.z], ['tower', 0]);
});

test('kto kuca za pulpitem, tego nie da się trafić, ale nic wtedy nie odpali', () => {
  const scene = aimed();
  const { state, runner, lever } = scene;
  const track = withTrap('ice', 60);
  state.traps = [{ id: 0, kind: 'ice', col: 60, row: 0, firedAt: -1, by: -1, caught: [] }];
  const inputs: Input[] = [];
  inputs[lever.id] = { ...IDLE_INPUT, jump: true, target: 0 };
  for (let i = 0; i < RULES.duck.hidden + 1; i++) step(state, inputs, track);
  point(scene, lever.y, 50);
  inputs[lever.id] = { ...IDLE_INPUT, jump: true, target: 0, fire: true };
  inputs[runner.id] = { ...IDLE_INPUT, fire: true };
  step(state, inputs, track);
  assert.ok(state.events.some((e) => e.type === 'shot') && !state.events.some((e) => e.type === 'downed'));
  assert.deepEqual([lever.place, state.traps[0]!.firedAt, state.bullets[0]], ['tower', -1, SPENT]);
});

test('przy karabinie buja, a pchnięty wstaje i traci nabój', () => {
  const scene = aimed();
  const { state, runner, other } = scene;
  const seen: number[] = [];
  for (let i = 0; i < 180; i++) {
    run(scene, EMPTY, 1, IDLE_INPUT);
    seen.push(sightOf(state, runner).y);
  }
  assert.ok(Math.max(...seen) - Math.min(...seen) > 60, 'celownik stoi w miejscu');
  Object.assign(other, { x: runner.x - 50, y: runner.y, faceX: 1, faceY: 0 });
  const inputs: Input[] = [];
  inputs[other.id] = { ...IDLE_INPUT, shove: true };
  step(state, inputs, EMPTY);
  assert.deepEqual([runner.kneelAt, bulletOf(state, other)], [-1, 0]);
});

test('na każdym torze leżą trzy naboje, da się po nie wejść, a karabin stoi za połową', () => {
  let two = 0;
  for (const track of MANY) {
    assert.equal(track.bullets.length, 3);
    for (const b of track.bullets) assert.equal(holeAt(track, [], b.x, b.y, 0), SOLID);
    const { gun } = track;
    assert.ok(gun.x > 3000 && gun.x < 6700, `karabin na ${gun.x}`);
    for (const dx of [-60, 0, 60]) assert.equal(gapAt(track, gun.x + dx), undefined, 'karabin nad dziurą');
    assert.ok(!track.walls.some((w) => gun.x > w.col * 100 - 30 && gun.x < (w.col + w.cols) * 100 + 30), 'karabin w murze');
    const before = track.bullets.filter((b) => b.x < gun.x).length;
    assert.ok(before >= 1);
    if (before >= 2) two++;
  }
  assert.ok(two > MANY.length * 0.8, `tylko na ${two} torach są dwa naboje przed karabinem`);
});

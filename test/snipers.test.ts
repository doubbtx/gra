import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { BOT_SKILLS } from '../src/snipers/data/bots.ts';
import { GUNS } from '../src/snipers/data/guns.ts';
import { GROUND, RULES } from '../src/snipers/data/rules.ts';
import { botInput, createBot } from '../src/snipers/sim/bots.ts';
import { aimFor, cowAt, cowsWalk, COW_TICKS, flightOf, groundAt, heldBy, inSmoke, isRearming, laneOf, swayOf } from '../src/snipers/sim/flight.ts';
import { createSnipers, IDLE_INPUT, placesOf, reloadOf, step } from '../src/snipers/sim/snipers.ts';
import type { GameEvent, Input, SniperState } from '../src/snipers/sim/types.ts';

const TENDER = GUNS.findIndex((gun) => gun.key === 'tender');
/** Gra tuż po starcie, z wiatrem o stałej sile i z wybraną bronią. */
function started(players = 6, seed = 3, wind = 0, gun = 0): SniperState {
  const state = createSnipers(players, seed);
  state.guns[0] = { gun, bend: { x: gun === TENDER ? 7 : 0, z: gun === TENDER ? -2 : 0 } };
  while (state.phase !== 'shoot') step(state, []);
  Object.assign(state.wind, { now: wind, from: wind, to: wind, turnAt: 1e9 });
  return state;
}
function run(state: SniperState, ticks: number, inputs: (Partial<Input> | undefined)[] = []): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    step(state, inputs.map((input) => input && { ...IDLE_INPUT, ...input }));
    events.push(...state.events);
  }
  return events;
}
/** Strzał w ten cel z poprawką na wszystko, razem z bujaniem lunety. */
function snipe(state: SniperState, player: number, index: number, miss = { x: 0, z: 0 }): GameEvent[] {
  const target = state.targets[index]!;
  const aim = aimFor(target, laneOf(player, state.players.length), { ...heldBy(state), wind: state.wind.now });
  const p = state.players[player]!;
  p.shake = 0;
  const inputs: Partial<Input>[] = state.players.map(() => ({}));
  inputs[player] = { x: aim.x + miss.x, z: aim.z + miss.z, hold: true, fire: true };
  const events = run(state, 1, inputs);
  return [...events, ...run(state, 160)];
}
const rowOf = (state: SniperState, row: number) => state.targets.findIndex((t) => t.row === row);

test('z każdej broni trafia się w każdy rząd, a bez poprawek tylko blisko i nie z krzywej lufy', () => {
  for (const [gun, { name }] of GUNS.entries()) for (const wind of [0, 5, -6]) {
    RULES.rows.forEach(({ points, cart, kind }, row) => {
      const state = started(6, 3 + row, wind, gun);
      const index = rowOf(state, row);
      const { y } = state.targets[index]!;
      const hit = snipe(state, 2, index).find((e) => e.type === 'hit');
      assert.ok(hit && hit.type === 'hit' && hit.kind === kind && hit.points === (cart || points), `${name}, rząd ${row}, wiatr ${wind}`);
      assert.equal(state.players[2]!.points, cart || points);
      assert.equal(state.players[2]!.farthest, Math.round(y));
    });
  }
  // Krzyż prosto na celu, bez poprawek.
  const straight = (row: number, gun: number) => {
    const state = started(6, 5, 4, gun);
    const t = state.targets[rowOf(state, row)]!;
    const aim = aimFor(t, laneOf(2, 6), { ...heldBy(state), wind: 4 });
    return snipe(state, 2, rowOf(state, row), { x: (t.x - laneOf(2, 6)) / t.y - aim.x, z: (t.z - RULES.eye) / t.y - aim.z }).some((e) => e.type === 'hit');
  };
  GUNS.forEach(({ name }, gun) => {
    assert.equal(straight(0, gun), gun !== TENDER, name);
    for (const row of [2, 3, 4]) assert.ok(!straight(row, gun), `${name}, rząd ${row}`);
  });
});

test('pocisk leci najpierw tam, gdzie patrzy lufa, a im dalej, tym mocniej opada i skręca', () => {
  const { driftAt, dropAt, zero } = flightOf(0);
  /** O ile tysięcznych pocisk jest obok krzyża: w dół i z wiatrem. */
  const off = (y: number) => ({ down: (dropAt(y) / y - zero) * 1000, side: (driftAt(y, 4) / y) * 1000 });
  for (const y of [40, 70, 100, 130]) assert.ok(Math.abs(off(y).down) < 1 && off(y).side < 1.2, `${y} m`);
  const [near, middle, far] = [[100, 300], [300, 500], [500, 700]].map(([a, b]) => ({ down: off(b!).down - off(a!).down, side: off(b!).side - off(a!).side }));
  assert.ok(middle!.down > near!.down * 1.3 && far!.down > middle!.down * 1.3);
  assert.ok(middle!.side > near!.side * 1.1 && far!.side > middle!.side * 1.1);
  // Lot w partii zgadza się z tym, na czym boty opierają celowanie.
  const state = started(6, 3, 4);
  for (const t of state.targets) t.upAt = Infinity;
  state.players[2]!.shake = 0;
  run(state, 1, state.players.map((_, id) => (id === 2 ? { x: 0.02, z: 0.1, hold: true, fire: true } : {})));
  state.players[2]!.shake = 0;
  while (state.bullets[0]!.y < 600) run(state, 1);
  const { x, y, z } = state.bullets[0]!;
  assert.ok(Math.abs((z - RULES.eye) / y - (0.1 + zero - dropAt(y) / y)) < 0.001);
  assert.ok(Math.abs((x - laneOf(2, 6)) / y - (0.02 + driftAt(y, 4) / y)) < 0.001);
});

test('każdy rząd widać nad poprzednim, a cele stoją na ziemi, w zasięgu lufy i nie jeden na drugim', () => {
  for (let y = GROUND[1]![0]; y < 990; y += 10) assert.ok((groundAt(y + 10) - RULES.eye) / (y + 10) > (groundAt(y) - RULES.eye) / y, `${y} m`);
  for (let seed = 1; seed < 40; seed++) {
    const state = createSnipers(5 + (seed % 4), seed);
    assert.ok(state.rows.every((far, i) => i === 0 || far > state.rows[i - 1]! + 40));
    state.targets.forEach((t, i) => {
      if (t.kind === 'gold') return;
      assert.ok(Math.abs(t.z - groundAt(t.y) - RULES.size[t.kind].up) < 1e-9);
      for (let id = 0; id < state.players.length; id++) for (const wind of [-RULES.wind.most, RULES.wind.most]) {
        for (const gun of GUNS.keys()) {
          const aim = aimFor(t, laneOf(id, state.players.length), { gun, bend: { x: 0, z: 0 }, wind });
          assert.ok(Math.abs(aim.x) < RULES.aim.side && aim.z > RULES.aim.down && aim.z < RULES.aim.up, `${GUNS[gun]!.name}: ${t.kind} ${t.y}`);
        }
      }
      state.targets.forEach((o, j) => j > i && o.row === t.row && t.row >= 0 && assert.ok(Math.abs(o.x - t.x) > 2 * RULES.size[t.kind].w, `${t.kind} na ${o.kind}`));
    });
  }
});

test('cel bierze pierwszy trafiony pocisk, a potem wstaje gdzie indziej', () => {
  const state = started();
  const index = rowOf(state, 2);
  const before = { ...state.targets[index]! };
  const inputs = state.players.map((p, id) => {
    p.shake = 0;
    return { ...aimFor(before, laneOf(id, 6), { ...heldBy(state), wind: 0 }), hold: true, fire: id === 1 || id === 4 };
  });
  const hits = [...run(state, 1, inputs), ...run(state, 80)].filter((e) => e.type === 'hit');
  assert.equal(hits.length, 1);
  assert.equal(state.players[1]!.points + state.players[4]!.points, RULES.rows[2]!.cart);
  const after = state.targets[index]!;
  assert.ok(after.upAt > state.tick && after.x !== before.x);
  assert.ok(after.upAt - state.tick <= RULES.rows[2]!.back[1]);
});

test('przeładowanie trwa, a wiatromierz je wydłuża', () => {
  const state = started();
  state.players[1]!.gauge = true;
  const shots = [0, 0];
  for (const e of run(state, 301, [{ fire: true, z: 0.1 }, { fire: true, z: 0.1 }])) if (e.type === 'shot') shots[e.player]!++;
  assert.deepEqual(shots, [Math.ceil(301 / GUNS[0]!.reload), Math.ceil(301 / reloadOf(state, { gauge: true }))]);
  assert.ok(reloadOf(state, { gauge: true }) > GUNS[0]!.reload);
});

test('co partię losują się trzy różne bronie, a przy zmianie przez chwilę nikt nie strzela', () => {
  const first = new Set<number>();
  for (let seed = 1; seed < 60; seed++) {
    const { guns } = createSnipers(6, seed);
    first.add(guns[0]!.gun);
    assert.equal(new Set(guns.map(({ gun }) => gun)).size, RULES.rearm.guns);
    for (const { gun, bend } of guns) {
      const [least, most] = GUNS[gun]!.bend;
      assert.ok(Math.abs(bend.x) >= least && Math.abs(bend.x) <= most);
    }
  }
  assert.equal(first.size, GUNS.length);

  const state = started();
  run(state, RULES.rearm.every - 1);
  assert.equal(state.slot, 0);
  assert.ok(run(state, 1).some((e) => e.type === 'rearm') && isRearming(state));
  assert.ok(heldBy(state) === state.guns[1]);
  assert.ok(!run(state, RULES.rearm.ticks - 1, [{ fire: true }]).some((e) => e.type === 'shot'));
  run(state, RULES.rearm.every - RULES.rearm.ticks + 1);
  assert.ok(heldBy(state) === state.guns[2], 'trzecia broń na ostatnią część');
  run(state, RULES.rearm.ticks - 1);
  assert.ok(run(state, 1, [{ fire: true }]).some((e) => e.type === 'shot'));
});

test('wózek jeździ po swoim torze i jest wart więcej, a żeby go trafić, trzeba celować przed niego', () => {
  const state = started(8);
  const carts = state.targets.filter((t) => t.cart);
  assert.deepEqual(carts.map((t) => t.row), [2, 3, 4]);
  const far = carts[2]!;
  const index = state.targets.indexOf(far);
  const seen = new Set<number>();
  for (let i = 0; i < 1500; i++) {
    run(state, 1);
    seen.add(Math.sign(far.vx));
    for (const t of carts) assert.ok(Math.abs(t.x - t.mid) <= t.roam + 0.1);
  }
  assert.equal(seen.size, 2);
  while (Math.abs(far.x - far.mid) > 2) run(state, 1);
  const lead = (far.vx * flightOf(0).ticksTo(far.y)) / 60 / far.y;
  assert.ok(Math.abs(lead) > RULES.size.board.w / far.y);
  const late = structuredClone(state);
  assert.ok(!snipe(late, 1, index, { x: -lead, z: 0 }).some((e) => e.type === 'hit'));
  assert.ok(snipe(state, 1, index).some((e) => e.type === 'hit' && e.points === RULES.rows[4]!.cart));
});

test('wstrzymany oddech uspokaja lunetę, ale kończy się i wtedy buja bardziej', () => {
  const state = started();
  const span = (ticks: number, hold: boolean) => {
    let most = 0;
    for (let i = 0; i < ticks; i++) {
      run(state, 1, [{ hold }]);
      const { x, z } = swayOf(state, 0);
      most = Math.max(most, Math.abs(x), Math.abs(z));
    }
    return most;
  };
  const free = span(400, false);
  span(70, true);
  const held = span(90, true);
  assert.ok(held < free / 3, `${held} ${free}`);
  span(40, true);
  assert.ok(state.players[0]!.winded && !state.players[0]!.holding);
  assert.ok(span(60, true) > free * 0.9);
  run(state, RULES.breath.back);
  assert.ok(!state.players[0]!.winded && state.players[0]!.breath === 1);
});

test('beczka zadymia wszystkich oprócz strzelca, na tak samo krótko', () => {
  const state = started();
  state.players.forEach((p, id) => (p.points = id * 3));
  const barrel = state.targets.findIndex((t) => t.kind === 'barrel');
  assert.ok(state.targets[barrel]!.upAt > state.tick);
  state.targets[barrel]!.upAt = 0;
  const events = snipe(state, 0, barrel);
  assert.ok(events.some((e) => e.type === 'smoke' && e.by === 0));
  assert.equal(state.smoke.until[0], 0);
  for (let id = 1; id < 6; id++) assert.ok(state.smoke.until[id] === state.smoke.until[1] && state.smoke.until[id]! > state.tick && state.smoke.until[id]! <= state.tick + RULES.smoke);
  assert.ok(!inSmoke(state, 0) && inSmoke(state, 5) && state.players[5]!.spited === 1 && state.players[0]!.spited === 0);
  run(state, RULES.smoke);
  assert.ok(!inSmoke(state, 5));
});

test('dzwon sprowadza krowy: rywalom zatrzymują pociski, a dzwoniącemu nie przeszkadzają', () => {
  const state = started();
  const bell = state.targets.findIndex((t) => t.kind === 'bell');
  state.targets[bell]!.upAt = 0;
  assert.ok(snipe(state, 3, bell).some((e) => e.type === 'cows' && e.by === 3));
  assert.ok(cowsWalk(state));
  const lane = laneOf(2, 6);
  const near = () => Math.min(...Array.from({ length: RULES.cows.count }, (_, i) => Math.abs(cowAt(state, i) - lane)));
  while (cowsWalk(state) && near() > 0.2) run(state, 1);
  const points = state.players.map((p) => p.points);
  const events = run(state, 60, [undefined, undefined, { fire: true }, { fire: true }]);
  assert.ok(events.some((e) => e.type === 'cow' && e.player === 2) && !events.some((e) => e.type === 'cow' && e.player === 3));
  assert.equal(state.players[2]!.points, points[2]!);
  run(state, COW_TICKS);
  assert.ok(!cowsWalk(state));
  const last = RULES.cows.count - 1;
  assert.ok(Math.abs(cowAt({ tick: state.cows.since + COW_TICKS, cows: state.cows }, last)) >= laneOf(7, 8) + RULES.cows.halfLength);
});

test('beczka i dzwon stają najwyżej raz na każdą broń', () => {
  const state = started();
  const counts = { smoke: 0, cows: 0 };
  while (state.phase === 'shoot') {
    // Trafiane od razu, gdy tylko staną.
    state.targets.forEach((t, i) => {
      if (t.kind !== 'barrel' && t.kind !== 'bell') return;
      if (state.tick < t.upAt || state.tick < state.armedAt) return;
      for (const e of snipe(state, 0, i)) if (e.type === 'smoke' || e.type === 'cows') counts[e.type]++;
    });
    run(state, 30);
  }
  assert.ok(counts.smoke >= 2 && counts.smoke <= RULES.rearm.guns, `dym ${counts.smoke}`);
  assert.ok(counts.cows >= 2 && counts.cows <= RULES.rearm.guns, `krowy ${counts.cows}`);
});

test('złoty krasnal wychodzi raz, na ostatnie 20 sekund, i chodzi tylko po swoim kawałku', () => {
  const state = started(6, 9);
  const gold = state.targets.length - 1;
  let since = 0;
  while (state.phase === 'shoot') {
    step(state, []);
    if (state.events.some((e) => e.type === 'gold')) since = state.phaseEndsAt - state.tick;
    if (since) assert.ok(Math.abs(state.targets[gold]!.x) < RULES.gold.roam + 1);
  }
  assert.equal(since, RULES.gold.last);
  const again = started(6, 9);
  while (!again.events.some((e) => e.type === 'gold')) step(again, []);
  const hit = snipe(again, 1, gold).find((e) => e.type === 'hit');
  assert.ok(hit && hit.type === 'hit' && hit.points === RULES.gold.points);
  assert.ok(again.targets[gold]!.upAt > again.phaseEndsAt);
});

test('wiatr zmienia się wyraźnie, ale nigdy nie przekracza największej siły', () => {
  const state = createSnipers(5, 21);
  let turns = 0;
  while (state.phase !== 'over') {
    step(state, []);
    assert.ok(Math.abs(state.wind.now) <= RULES.wind.most + 1e-9);
    if (!state.events.some((e) => e.type === 'wind')) continue;
    turns++;
    assert.ok(Math.abs(state.wind.to - state.wind.from) >= RULES.wind.least - 1e-9);
  }
  assert.ok(turns >= 6 && turns <= 10, `${turns}`);
});

test('miejsca liczy się z punktów, a przy remisie z najdalszego trafienia', () => {
  const state = started(5);
  state.players.forEach((p, i) => Object.assign(p, { points: [4, 9, 9, 2, 4][i], farthest: [100, 350, 700, 200, 100][i] }));
  assert.deepEqual(placesOf(state), [3, 2, 1, 5, 3]);
});

test('ten sam seed i te same rozkazy dają ten sam mecz, a lepszy bot jest wyżej', () => {
  const play = (seed: number) => {
    const state = createSnipers(6, seed);
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id ? 'easy' : 'hard'], seed + id));
    while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id)));
    return state;
  };
  assert.deepEqual(play(4), play(4));
  let places = 0;
  for (let seed = 1; seed <= 12; seed++) places += placesOf(play(seed))[0]!;
  assert.ok(places < 24, `${places / 12}`);
});

test('symulacja nie używa funkcji, które mogą dać różne wyniki w różnych przeglądarkach', () => {
  const banned = /\bMath\.(?!abs|ceil|floor|imul|max|min|round|sign|sqrt|trunc)\w+|\bDate\b|\*\*|performance/;
  for (const dir of ['src/snipers/sim', 'src/snipers/data']) {
    for (const file of readdirSync(dir)) {
      const code = readFileSync(`${dir}/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      assert.doesNotMatch(code, banned, `${dir}/${file}`);
    }
  }
});

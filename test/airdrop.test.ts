import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/airdrop/data/bots.ts';
import { WEATHER } from '../src/airdrop/data/look.ts';
import { RULES } from '../src/airdrop/data/rules.ts';
import { birdsOf, braveryOf, createAirdrop, IDLE_INPUT, isTumbling, placesOf, preyOf, step } from '../src/airdrop/sim/airdrop.ts';
import { botInput, createBot } from '../src/airdrop/sim/bots.ts';
import { AIRDROP } from '../src/airdrop/sim/online.ts';
import type { AirdropState, GameEvent, Input } from '../src/airdrop/sim/types.ts';
import { equip } from '../src/net/kits.ts';

const tick = (state: AirdropState, inputs: Record<number, Partial<Input>> = {}): GameEvent[] => {
  step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, ...inputs[id] })));
  return state.events;
};
const wait = (state: AirdropState, ticks: number, inputs: Record<number, Partial<Input>> = {}): GameEvent[] => Array.from({ length: ticks }, () => tick(state, inputs)).flat();

/** Wszyscy już spadają, daleko od siebie i bez puszek, a w bok nikt nie leci. */
function falling(players = 5, seed = 3): AirdropState {
  const state = createAirdrop(players, seed);
  while (state.phase !== 'fall') tick(state);
  state.cans = [];
  state.flocks = [];
  state.players.forEach((p, id) => Object.assign(p, { x: id * 100, y: 200, z: 600, vx: 0, vy: 0, fall: RULES.flat.fall }));
  return state;
}
const beside = (state: AirdropState, player: number, whom: number) => {
  const { x, y, z } = state.players[whom]!;
  Object.assign(state.players[player]!, { x: x + 3, y, z });
};

test('partia botów kończy się po trzech skokach i jest powtarzalna', () => {
  const play = () => {
    const state = createAirdrop(8, 11);
    const minds = state.players.map((_, i) => createBot(BOT_SKILLS.normal, 50 + i));
    let jumps = 0;
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      jumps += state.events.filter((e) => e.type === 'jump').length;
      assert.ok(state.tick < 60 * 200, 'partia się nie kończy');
    }
    return { jumps, state };
  };
  const a = play();
  assert.equal(a.jumps, RULES.jumps);
  assert.deepEqual(JSON.parse(JSON.stringify(a.state)), JSON.parse(JSON.stringify(play().state)));
  assert.equal(WEATHER.length, RULES.jumps);
});

test('kto nie otworzy, robi dziurę i nic nie dostaje', () => {
  const state = falling(3);
  state.players[0]!.loot = 7;
  const events = wait(state, 60 * 40);
  assert.equal(events.filter((e) => e.type === 'crash').length, 3);
  assert.deepEqual(state.players.map((p) => p.points), [0, 0, 0]);
});

test('spadochron otwarty w porę ratuje, a za nisko już nie', () => {
  const landing = (z: number, dive = false) => {
    const state = falling(2);
    Object.assign(state.players[0]!, { z, fall: dive ? RULES.dive.fall : RULES.flat.fall });
    tick(state, { 0: { open: true } });
    wait(state, 60 * 8);
    return !state.players[0]!.crashed;
  };
  assert.ok(landing(60));
  assert.ok(!landing(18));
  assert.ok(landing(90, true));
  assert.ok(!landing(38, true), 'z nurkowania trzeba więcej miejsca');
});

test('kto otworzył najniżej, dostaje najwięcej, a koło podwaja', () => {
  const state = falling(4);
  [80, 60, 120, 100].forEach((z, id) => Object.assign(state.players[id]!, { z, x: state.spot.x, y: state.spot.y }));
  Object.assign(state.players[1]!, { x: state.spot.x + 90 });
  tick(state, { 0: { open: true }, 1: { open: true }, 2: { open: true }, 3: { open: true } });
  while (state.phase === 'fall') tick(state);
  assert.deepEqual(braveryOf(state), [3, 4, 1, 2]);
  assert.deepEqual(state.players.map((p) => p.gained), [6, 4, 2, 4]);
  assert.deepEqual(placesOf(state), [1, 2, 4, 2]);
});

test('kopniak wytrąca z równowagi i spycha w bok', () => {
  const state = falling();
  beside(state, 1, 0);
  assert.equal(preyOf(state, 1), 0);
  const events = tick(state, { 1: { kick: true } });
  assert.ok(events.some((e) => e.type === 'kick' && e.player === 1 && e.whom === 0));
  const p = state.players[0]!;
  assert.ok(isTumbling(state, p));
  assert.ok(p.vx < -20, 'leci od kopiącego');
  tick(state, { 0: { open: true } });
  assert.equal(p.how, 'air', 'koziołkując, nie da się otworzyć');
  assert.equal(tick(state, { 1: { kick: true } }).length, 0, 'drugi kopniak od razu nie działa');
});

test('linka trzymana do końca otwiera cudzy spadochron, a kopniak ją wyrywa', () => {
  const state = falling();
  beside(state, 1, 0);
  const events = wait(state, RULES.tug.ticks + 2, { 1: { tug: true } });
  assert.ok(events.some((e) => e.type === 'open' && e.player === 0 && e.by === 1));
  assert.equal(state.players[0]!.how, 'chute');
  assert.equal(state.players[1]!.loot, RULES.tug.points);

  const other = falling();
  beside(other, 1, 0);
  wait(other, RULES.tug.ticks - 20, { 1: { tug: true } });
  assert.equal(other.players[1]!.tugWhom, 0);
  tick(other, { 0: { kick: true }, 1: { tug: true } });
  assert.equal(other.players[1]!.tugWhom, -1);
  wait(other, 40, { 1: { tug: true } });
  assert.equal(other.players[0]!.how, 'air');
});

test('puszkę bierze ten, kto przez nią przeleci, i tylko raz', () => {
  const state = falling(2);
  const { x, y, z } = state.players[0]!;
  state.cans = [{ x: x + 2, y, z: z - 40, worth: 3, by: -1 }];
  Object.assign(state.players[1]!, { x, y, z: z + 10 });
  wait(state, 120);
  assert.equal(state.players[0]!.loot, 3);
  assert.equal(state.players[1]!.loot, 0);
});

test('spadochron z atestem otwiera się niżej, a grochówka zabiera początek skoku', () => {
  const rated = falling(2);
  rated.players[0]!.rated = true;
  Object.assign(rated.players[0]!, { z: 26 });
  Object.assign(rated.players[1]!, { z: 26 });
  tick(rated, { 0: { open: true }, 1: { open: true } });
  wait(rated, 60 * 5);
  assert.deepEqual(rated.players.map((p) => p.crashed), [false, true]);

  const rules = equip(AIRDROP, [{ gear: false, soup: 1 }, { gear: true, soup: 0 }]);
  const state = rules.create(2, 5);
  while (state.phase !== 'fall') rules.step(state, [IDLE_INPUT, IDLE_INPUT]);
  assert.ok(isTumbling(state, state.players[0]!));
  assert.ok(!isTumbling(state, state.players[1]!));
  assert.ok(state.players[1]!.rated);
});

test('do koła da się dolecieć z samolotu, a do puszek po drodze też', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const state = createAirdrop(8, seed * 13);
    const mind = createBot(BOT_SKILLS.hard, seed);
    for (let jump = 0; jump < 1; jump++) while (state.phase !== 'show') step(state, state.players.map((_, id) => (id ? { ...IDLE_INPUT, open: true } : botInput(mind, state, id))));
    assert.ok(!state.players[0]!.crashed, `ziarno ${seed}: rozbity`);
  }
});

/** Klucz tuż pod graczem, lecący w głąb ekranu. */
const flockUnder = (state: AirdropState, player: number) => {
  const { x, y, z } = state.players[player]!;
  state.flocks = [{ x, y, z: z - 20, vx: 0, vy: -0.01, gone: Array.from({ length: RULES.geese.birds }, () => false) }];
};

test('gęś siada na plecach, spowalnia, zjada punkty i opóźnia spadochron', () => {
  const state = falling(3);
  state.players[0]!.loot = 3;
  flockUnder(state, 0);
  const events = wait(state, 60);
  assert.deepEqual(events.filter((e) => e.type === 'goose'), [{ type: 'goose', player: 0, from: -1 }]);
  assert.equal(state.flocks[0]!.gone.filter(Boolean).length, 1, 'z klucza ubyła jedna');
  wait(state, RULES.goose.eats);
  assert.equal(state.players[0]!.loot, 2);
  const steer = wait(state, 120, { 0: { x: 1 }, 1: { x: 1 } });
  assert.equal(steer.filter((e) => e.type === 'shoo').length, 0);
  assert.ok(state.players[0]!.vx < state.players[1]!.vx * 0.7, 'w bok leci wolniej');
  assert.ok(state.players[0]!.fall < state.players[1]!.fall - 4, 'w dół też');

  for (const player of [0, 1]) Object.assign(state.players[player]!, { z: 42, fall: RULES.flat.fall });
  tick(state, { 0: { open: true }, 1: { open: true } });
  wait(state, 60 * 5);
  assert.deepEqual([state.players[0]!.crashed, state.players[1]!.crashed], [true, false]);
});

test('gęś strząsa się nurkowaniem albo oddaje kopniakiem', () => {
  const state = falling(3);
  flockUnder(state, 0);
  wait(state, 60);
  assert.ok(state.players[0]!.goose >= 0);
  beside(state, 0, 1);
  const events = tick(state, { 0: { kick: true } });
  assert.ok(events.some((e) => e.type === 'goose' && e.player === 1 && e.from === 0));
  assert.equal(state.players[0]!.goose, -1);
  wait(state, RULES.kick.tumble);
  wait(state, RULES.goose.shake - 5, { 1: { dive: true } });
  assert.ok(state.players[1]!.goose >= 0);
  assert.ok(wait(state, 10, { 1: { dive: true } }).some((e) => e.type === 'shoo' && e.player === 1));
  assert.equal(state.players[1]!.goose, -1);
});

test('kto odleci w bok, ten wyminie klucz, a kto spada prosto, ten na niego wpadnie', () => {
  const met = (x: number) => {
    const state = falling(2);
    const p = state.players[0]!;
    state.flocks = [{ x: p.x + 25, y: p.y, z: p.z - 150, vx: 0, vy: -7, gone: Array.from({ length: RULES.geese.birds }, () => false) }];
    return wait(state, 60 * 5, { 0: { x } }).some((e) => e.type === 'goose' && e.player === 0);
  };
  assert.ok(met(0));
  assert.ok(!met(-1));
});

test('co skok jest więcej gęsi i mocniej wieje, a pierwszy skok jest bez wiatru', () => {
  const state = createAirdrop(8, 21);
  const seen: [number, number][] = [];
  while (state.phase !== 'over') {
    if (state.phase === 'ready' && seen.length === state.jump) {
      seen.push([state.flocks.length, Math.round(Math.sqrt(state.wind.x * state.wind.x + state.wind.y * state.wind.y))]);
      for (const flock of state.flocks) assert.equal(new Set(birdsOf(flock).map((b) => `${b.x.toFixed(2)},${b.y.toFixed(2)}`)).size, RULES.geese.birds);
    }
    tick(state, Object.fromEntries(state.players.map((_, id) => [id, { open: true }])));
  }
  assert.deepEqual(seen, RULES.geese.flocks.map((count, i) => [count, RULES.wind[i]!]));
  const calm = falling(2);
  calm.wind = { x: 8, y: 0 };
  wait(calm, 180);
  assert.ok(calm.players[0]!.vx > 7, 'wiatr znosi');
});

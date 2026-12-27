import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/airdrop/data/bots.ts';
import { WEATHER } from '../src/airdrop/data/look.ts';
import { RULES } from '../src/airdrop/data/rules.ts';
import { braveryOf, createAirdrop, IDLE_INPUT, isTumbling, placesOf, preyOf, step } from '../src/airdrop/sim/airdrop.ts';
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

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/fog/data/bots.ts';
import { RULES } from '../src/fog/data/rules.ts';
import { botInput, createBot } from '../src/fog/sim/bots.ts';
import { aliveOf, createFog, far, flightOf, IDLE_INPUT, isClear, placesOf, sees, step } from '../src/fog/sim/fog.ts';
import type { FogState, GameEvent, Input } from '../src/fog/sim/types.ts';

/** Jeden tick, w którym coś robią tylko wskazani. */
function tick(state: FogState, inputs: Record<number, Partial<Input>> = {}): GameEvent[] {
  step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, ...inputs[id] })));
  return state.events;
}
function run(state: FogState, ticks: number, inputs: Record<number, Partial<Input>> = {}): GameEvent[] {
  return Array.from({ length: ticks }, () => [...tick(state, inputs)]).flat();
}
/** Partia tuż po starcie na pustym polu. Działa stoją w rzędzie co dziesięć metrów, a krów i skrzyń nie ma. */
function started(players = 4): FogState {
  const state = createFog(players, 5);
  while (state.phase === 'ready') tick(state);
  Object.assign(state, { blocks: [], cows: [], crateAt: 1e9 });
  state.players.forEach((p, id) => Object.assign(p, { x: 4 + id * 10, y: 10, vx: 0, vy: 0, sneezeAt: 1e9 }));
  return state;
}
const at = (x: number, y: number, more: Partial<Input> = {}): Partial<Input> => ({ lookX: x, lookY: y, ...more });
/** Strzał w miejsce i wszystko, co się stało do wybuchu. */
function shoot(state: FogState, by: number, x: number, y: number): GameEvent[] {
  state.players[by]!.loadAt = 0;
  const first = [...tick(state, { [by]: at(x, y, { act: true }) })];
  return [...first, ...run(state, flightOf(far(state.players[by]!, { x, y })) + 12)];
}
const of = (events: GameEvent[], type: GameEvent['type']) => events.filter((e) => e.type === type);

function play(players: number, seed: number, json = false, first: keyof typeof BOT_SKILLS = 'normal'): FogState {
  let state = createFog(players, seed);
  const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id ? 'normal' : first], seed + id * 9));
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    if (json && state.tick % 97 === 0) state = JSON.parse(JSON.stringify(state)) as FogState;
  }
  return state;
}

test('Artyleria: ta sama partia dwa razy daje to samo i przeżywa JSON', () => {
  assert.deepEqual(play(8, 77), play(8, 77, true));
});

test('Artyleria: od dwóch do szesnastu osób partia się kończy, a punkty się zgadzają', () => {
  for (const players of [2, 3, 5, 16]) {
    const state = play(players, players + 40);
    const { kill, graze, flare, alive } = RULES.points;
    assert.equal(state.round, RULES.rounds - 1);
    for (const p of state.players) assert.equal(p.points, p.kills * kill + p.grazes * graze + p.flares * flare + (RULES.rounds - p.downs) * alive);
    assert.equal(Math.min(...placesOf(state)), 1);
  }
});

test('Artyleria: trafienie tuż obok urywa koło, a dwa celne rozwalają działo i sadzają w balonie', () => {
  const state = started();
  const near = shoot(state, 0, 14, 12.5);
  assert.equal(of(near, 'graze').length, 1);
  assert.equal(state.players[1]!.hp, RULES.gun.hp - 1);
  assert.equal(state.players[0]!.points, RULES.points.graze);
  const hit = shoot(state, 0, state.players[1]!.x, state.players[1]!.y);
  assert.deepEqual(of(hit, 'kill'), [{ type: 'kill', by: 0, on: 1 }]);
  assert.ok(state.players[1]!.out);
  assert.equal(state.players[0]!.points, RULES.points.graze + RULES.points.kill);
});

test('Artyleria: we mgle widać tylko to, co blisko, i to, co odsłonił wybuch', () => {
  const state = started();
  const spot = { x: 34, y: 10 };
  assert.ok(!sees(state, 0, spot));
  assert.ok(sees(state, 0, { x: 7, y: 10 }));
  shoot(state, 0, 34, 14);
  assert.ok(sees(state, 0, spot), 'wybuch robi dziurę we mgle');
  run(state, RULES.blast.light + 5);
  assert.ok(!sees(state, 0, spot), 'dziura się zasklepia');
  state.clearAt = state.tick;
  assert.ok(sees(state, 0, spot));
});

test('Artyleria: szybkie pchanie skrzypi, ciche nie, a po urwaniu koła skrzypi zawsze', () => {
  const squeaks = (more: Partial<Input>, change: Partial<FogState['players'][number]> = {}) => {
    const state = started();
    Object.assign(state.players[0]!, change);
    return of(run(state, 150, { 0: { moveY: 1, ...more } }), 'squeak').length;
  };
  assert.ok(squeaks({}) >= 4);
  assert.equal(squeaks({ soft: true }), 0);
  assert.ok(squeaks({ soft: true }, { hp: RULES.gun.hp - 1 }) >= 1);
  assert.equal(squeaks({}, { oilUntil: 1e9 }), 0);
});

test('Artyleria: kto nie strzela, temu szeregowy kicha, a strzał to odkłada', () => {
  const state = started();
  state.players[0]!.sneezeAt = state.tick + 60;
  state.players[1]!.sneezeAt = state.tick + 60;
  const events = [...tick(state, { 1: at(14, 25, { act: true }) }), ...run(state, 80)];
  assert.deepEqual(of(events, 'sneeze').map((e) => 'by' in e && e.by), [0]);
});

test('Artyleria: petarda błyska jak działo i wiadomo, kto dał się nabrać', () => {
  const state = started();
  const events = [...tick(state, { 0: at(4, 20, { trick: true }) }), ...run(state, RULES.cracker.fly)];
  const flash = of(events, 'flash')[0]!;
  assert.ok(flash.type === 'flash' && !flash.real && Math.abs(flash.y - 20) < 0.01);
  assert.equal(state.players[0]!.crackers, RULES.cracker.start - 1);
  state.players[2]!.loadAt = 0;
  assert.deepEqual(of([...tick(state, { 2: at(5, 19, { act: true }) })], 'fooled'), [{ type: 'fooled', by: 0, on: 2 }]);
  assert.equal(state.players[0]!.fooled, 1);
});

test('Artyleria: gdy zostaje dwóch, mgła opada, a runda nie ciągnie się dalej', () => {
  const state = started(3);
  Object.assign(state.players[2]!, { out: true, outAt: state.tick });
  run(state, RULES.duel + 2);
  assert.ok(isClear(state));
  assert.equal(aliveOf(state).length, 2);
  run(state, RULES.clear + 2);
  assert.equal(state.phase, 'rest');
  assert.equal(state.players[0]!.gain, RULES.points.alive);
  assert.equal(state.players[2]!.gain, 0);
});

test('Artyleria: raca daje punkt, gdy ktoś oberwie w jej świetle, a worek ogłusza', () => {
  const state = started();
  Object.assign(state.players[3]!, { out: true, x: 14, y: 11, loadAt: 0 });
  run(state, 1, { 3: { act: true } });
  const events = run(state, RULES.balloon.fall + 1);
  assert.equal(of(events, 'flare').length, 1);
  assert.ok(sees(state, 0, state.players[1]!), 'raca świeci wszystkim');
  assert.equal(of(shoot(state, 0, 14, 10), 'paid').length, 1);
  assert.equal(state.players[3]!.points, RULES.points.flare);

  Object.assign(state.players[3]!, { x: 24, y: 10, loadAt: 0 });
  run(state, 1, { 3: { trick: true } });
  const sack = of(run(state, RULES.balloon.fall + 1), 'sack')[0]!;
  assert.ok(sack.type === 'sack' && sack.on === 2);
  assert.ok(state.players[2]!.stun > state.tick);
});

test('Artyleria: skrzynia daje salwę z trzech pocisków albo wielki wybuch', () => {
  const state = started();
  const p = state.players[0]!;
  state.crate = { x: p.x, y: p.y, kind: 'salvo', landAt: state.tick };
  assert.equal(of([...tick(state)], 'take').length, 1);
  p.loadAt = 0;
  tick(state, { 0: at(20, 22, { act: true }) });
  assert.equal(state.flights.length, 3);
  assert.equal(p.loot, '');
  run(state, 150);
  p.loot = 'big';
  const blast = of(shoot(state, 0, 4, 24), 'blast')[0]!;
  assert.ok(blast.type === 'blast' && blast.big);
});

test('Artyleria: siedzenie cicho, walenie na oślep i nicnierobienie przegrywa', () => {
  for (const way of ['camper', 'spammer', 'blind', 'idle'] as const) {
    const places = Array.from({ length: 8 }, (_, i) => placesOf(play(6, 300 + i * 17, false, way))[0]!);
    const mean = places.reduce((a, b) => a + b, 0) / places.length;
    assert.ok(mean > 4.5, `${way}: średnie miejsce ${mean}`);
  }
});

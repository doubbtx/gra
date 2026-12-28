import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/heroes/data/bots.ts';
import { BLINK, CLAP, FIST, GHOST, GROUPS, LASER, MAGNET, POWERS, REWIND, SPEED, THIEF } from '../src/heroes/data/powers.ts';
import { RULES } from '../src/heroes/data/rules.ts';
import { CHUNK, fullMask, townOf } from '../src/heroes/data/town.ts';
import { botInput, createBot } from '../src/heroes/sim/bots.ts';
import { createHeroes, gap, hurt, IDLE_INPUT, isGhost, isSafe, pickTarget, powerOf, step } from '../src/heroes/sim/heroes.ts';
import { HEROES } from '../src/heroes/sim/online.ts';
import { chunkAt } from '../src/heroes/sim/town.ts';
import type { GameEvent, HeroesState, Input } from '../src/heroes/sim/types.ts';

type Inputs = Record<number, Partial<Input>>;
const NORTH = { x: 0, y: 1, z: 0 };
const tick = (state: HeroesState, inputs: Inputs = {}): GameEvent[] => {
  step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, ...inputs[id] })));
  return state.events;
};
const wait = (state: HeroesState, ticks: number, inputs: Inputs = {}): GameEvent[] => Array.from({ length: ticks }, () => tick(state, inputs)).flat();

/** Walka wysoko nad dachami: gracz 0 patrzy na północ, a gracz 1 wisi przed nim w tej odległości. */
function fight(far: number, power = SPEED, players = 3): HeroesState {
  const state = createHeroes(players, 5);
  while (state.phase !== 'play') tick(state, { 0: { ...NORTH, pick: 1 } });
  wait(state, RULES.safeTicks + 1);
  state.players.forEach((p, id) => Object.assign(p, { how: 'fly', x: id < 2 ? 0 : -60, y: id === 1 ? far - 30 : -30, z: 45, vx: 0, vy: 0, vz: 0, ax: 0, ay: 1, az: 0, power, ready: 0 }));
  return state;
}

test('partia botów kończy się po czasie, jest powtarzalna i przeżywa JSON', () => {
  const play = (copy: boolean) => {
    let state = createHeroes(8, 11);
    const minds = state.players.map((_, i) => createBot(BOT_SKILLS.normal, 50 + i));
    while (state.phase !== 'over') {
      if (copy && state.tick % 700 === 0) state = JSON.parse(JSON.stringify(state)) as HeroesState;
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      for (const p of state.players) {
        for (const n of [p.x, p.y, p.z, p.vx, p.vy, p.vz, p.ax, p.ay, p.az, p.hp, p.charge, p.energy]) assert.ok(Number.isFinite(n), 'zepsuta liczba w stanie');
        assert.ok(p.how === 'gone' || Math.hypot(p.x, p.y) < RULES.field.hard + 25, 'nikt nie odlatuje za płot');
        assert.ok(p.how === 'gone' || p.z >= RULES.field.ground - 1e-6, 'nikt nie wchodzi pod ziemię');
      }
    }
    // JSON nie zna minus zera, więc porównujemy to, co po nim zostaje.
    return JSON.parse(JSON.stringify(state)) as HeroesState;
  };
  const once = play(false);
  assert.deepEqual(play(true), once);
  assert.equal(once.half, RULES.halves - 1);
  assert.ok(once.players.some((p) => p.kos > 0) && once.players.some((p) => p.walls > 0));
});

test('każdy dostaje po jednej mocy z każdej grupy, a w drugiej połowie trzy inne', () => {
  const state = createHeroes(8, 3);
  const first = state.players.map((p) => [...p.offer]);
  for (const offer of first) assert.deepEqual(offer.map((power) => POWERS[power]!.group), GROUPS.map((_, i) => i));
  tick(state, { 2: { pick: 3 } });
  assert.equal(state.players[2]!.power, first[2]![2]);
  tick(state, { 2: { pick: 1 } });
  assert.equal(state.players[2]!.power, first[2]![2], 'raz wybranej mocy się nie zmienia');
  while (!state.half) tick(state);
  state.players.forEach((p, id) => p.offer.forEach((power) => assert.ok(!first[id]!.includes(power), 'ta sama moc drugi raz')));
});

test('gdy wszyscy wybrali, nie trzeba czekać', () => {
  const state = createHeroes(3, 3);
  tick(state, { 0: { pick: 1 }, 1: { pick: 2 }, 2: { pick: 3 } });
  wait(state, RULES.pickedTicks + 1);
  assert.equal(state.phase, 'ready');
});

test('zwykły cios sam doskakuje do rywala, a trzeci z serii odrzuca', () => {
  const state = fight(8);
  const events = wait(state, 90, { 0: { ...NORTH, hit: true } });
  const hits = events.filter((e) => e.type === 'hit' && e.player === 1);
  assert.ok(hits.length >= 3);
  assert.ok(state.players[1]!.hp < RULES.hp - 2 * RULES.jab.damage);
  assert.ok(state.players[1]!.y > state.players[0]!.y + 3);
});

test('im dłużej ładowany cios, tym dalej się leci', () => {
  const flight = (charge: number) => {
    const state = fight(9);
    wait(state, charge, { 0: { ...NORTH, heavy: true } });
    wait(state, 100, { 0: NORTH });
    return state.players[1]!.y;
  };
  const [weak, strong] = [flight(RULES.heavy.least + 2), flight(RULES.heavy.most)];
  assert.ok(weak > -10 && strong > weak + 12, `${weak} i ${strong}`);
});

test('dwa mocne ciosy naraz odrzucają obu', () => {
  const state = fight(9);
  const south = { x: 0, y: -1, z: 0 };
  Object.assign(state.players[1]!, { ay: -1 });
  wait(state, RULES.heavy.most, { 0: { ...NORTH, heavy: true }, 1: { ...south, heavy: true } });
  const events = wait(state, 40, { 0: NORTH, 1: south });
  assert.ok(events.some((e) => e.type === 'clash'));
  assert.ok(gap(state.players[0]!, state.players[1]!) > 14);
  assert.equal(state.players[0]!.kos + state.players[1]!.kos, 0);
});

test('zryw omija cios, a w locie po ciosie hamuje', () => {
  const dodged = fight(9);
  wait(dodged, RULES.heavy.most, { 0: { ...NORTH, heavy: true } });
  tick(dodged, { 0: NORTH, 1: { x: 1, y: 0, z: 0, dash: true } });
  assert.ok(isSafe(dodged, dodged.players[1]!));
  wait(dodged, 40, { 0: NORTH });
  assert.equal(dodged.players[1]!.hp, RULES.hp);

  const state = fight(9);
  wait(state, RULES.heavy.most, { 0: { ...NORTH, heavy: true } });
  while (state.players[1]!.how !== 'flung') tick(state, { 0: NORTH });
  wait(state, RULES.dash.from, { 0: NORTH });
  tick(state, { 0: NORTH, 1: { dash: true } });
  assert.equal(state.players[1]!.how, 'fly');
});

test('rzucony w dom przelatuje przez ściany, a ten, kto uderzył, dostaje punkt', () => {
  const state = fight(9);
  const town = townOf(state.town);
  const b = town.buildings.findIndex((one) => one.h >= 4 && one.w >= 2);
  const { x, y, d } = town.buildings[b]!;
  const south = y - (d * CHUNK.wide) / 2;
  Object.assign(state.players[0]!, { x: x + 3, y: south - 9, z: 8 });
  Object.assign(state.players[1]!, { x: x + 3, y: south - 3, z: 8 });
  const before = state.players[0]!.points;
  wait(state, RULES.heavy.most, { 0: { ...NORTH, heavy: true } });
  const events = wait(state, 60, { 0: NORTH });
  assert.ok(events.some((e) => e.type === 'through' && e.by === 0));
  assert.notEqual(state.masks[b], fullMask(town.buildings[b]!));
  assert.equal(state.players[0]!.walls, 1);
  assert.ok(state.players[0]!.points >= before + RULES.points.wall);
});

test('nokaut: punkty dla tego, kto bił, pomoc dla poprzedniego i powrót z nieba', () => {
  const state = fight(8);
  hurt(state, 1, 2, 30);
  state.events = [];
  hurt(state, 1, 0, 500);
  assert.equal(state.players[0]!.points, RULES.points.ko);
  assert.equal(state.players[2]!.points, RULES.points.assist);
  const p = state.players[1]!;
  assert.equal(p.how, 'gone');
  while ((p.how as string) !== 'drop') tick(state);
  assert.ok(p.z > 60);
  // Spada na podwórko, bo na dachu zatrzymałby się wyżej.
  const yard = townOf(state.town).yards[0]!;
  Object.assign(p, { x: yard.x, y: yard.y });
  while ((p.how as string) === 'drop') {
    Object.assign(state.players[2]!, { x: p.x + 1, y: p.y, z: RULES.field.ground, how: 'fly' });
    tick(state);
  }
  assert.ok(state.players[2]!.hp < RULES.hp, 'kto stał pod spodem, dostał z nieba');
  assert.equal(p.points, RULES.points.drop);
});

test('laser pali rywala, topi ścianę i sam się kończy', () => {
  const state = fight(20, LASER);
  wait(state, 60, { 0: { ...NORTH, power: true } });
  assert.ok(state.players[1]!.hp < RULES.hp - 15);
  wait(state, 60, { 0: { ...NORTH, power: true } });
  assert.ok(state.players[0]!.energy < 12);
});

test('wielka pięść rzuca przed siebie, a klaśnięcie zrywa dachy', () => {
  const state = fight(7, FIST);
  tick(state, { 0: { ...NORTH, power: true } });
  wait(state, 60, { 0: NORTH });
  assert.ok(state.players[1]!.y > 0);

  const clap = fight(12, CLAP);
  const town = townOf(clap.town);
  const b = town.buildings.findIndex((one) => one.h >= 4);
  const one = town.buildings[b]!;
  const top = chunkAt(one, one.w * one.d * (one.h - 1));
  Object.assign(clap.players[0]!, { x: top.x, y: top.y - 16, z: top.z });
  tick(clap, { 0: { ...NORTH, power: true } });
  wait(clap, 30, { 0: NORTH });
  assert.notEqual(clap.masks[b], fullMask(one));
});

test('prędkość trafia każdego po drodze tylko raz', () => {
  const state = fight(12);
  const events = wait(state, RULES.speed.ticks, { 0: { ...NORTH, power: true } });
  assert.equal(events.filter((e) => e.type === 'hit' && e.player === 1).length, 1);
  assert.equal(state.players[1]!.hp, RULES.hp - RULES.speed.damage);
});

test('skok ląduje za plecami i wzmacnia następny cios', () => {
  const state = fight(30, BLINK);
  Object.assign(state.players[1]!, { ay: -1 });
  tick(state, { 0: { ...NORTH, power: true }, 1: { x: 0, y: -1, z: 0 } });
  assert.ok(state.players[0]!.y > state.players[1]!.y + 2);
  assert.ok(state.players[0]!.ay < -0.9);
  assert.ok(state.players[0]!.bonus > state.tick);
});

test('magnes przyciąga, a z S odpycha', () => {
  const pull = fight(25, MAGNET);
  tick(pull, { 0: { ...NORTH, power: true } });
  wait(pull, 40, { 0: NORTH });
  assert.ok(gap(pull.players[0]!, pull.players[1]!) < 8);
  const push = fight(12, MAGNET);
  tick(push, { 0: { ...NORTH, power: true, go: -1 } });
  wait(push, 40, { 0: NORTH });
  assert.ok(gap(push.players[0]!, push.players[1]!) > 25);
});

test('niewidzialnego nikt nie łapie na cel z daleka, a znika po czasie', () => {
  const state = fight(14, GHOST);
  assert.equal(pickTarget(state, 0, 30, 0.9), 1);
  tick(state, { 1: { ...NORTH, power: true } });
  assert.ok(isGhost(state, state.players[1]!));
  assert.equal(pickTarget(state, 0, 30, 0.9), -1);
  wait(state, RULES.ghost.ticks);
  assert.ok(!isGhost(state, state.players[1]!));
});

test('cofnięcie wraca na stare miejsce z dawnymi siłami, także w locie', () => {
  const state = fight(9, REWIND);
  wait(state, 200, { 0: NORTH });
  const old = state.players[1]!.y;
  wait(state, RULES.heavy.most, { 0: { ...NORTH, heavy: true } });
  while (state.players[1]!.how !== 'flung') tick(state, { 0: NORTH });
  wait(state, 8, { 0: NORTH });
  tick(state, { 1: { power: true } });
  assert.equal(state.players[1]!.how, 'fly');
  assert.equal(state.players[1]!.hp, RULES.hp);
  assert.ok(Math.abs(state.players[1]!.y - old) < 1);
});

test('złodziej zabiera moc, a okradziony przez chwilę nie ma żadnej', () => {
  const state = fight(10, THIEF);
  state.players[1]!.power = LASER;
  tick(state, { 0: { ...NORTH, power: true } });
  wait(state, 25, { 0: NORTH });
  assert.equal(powerOf(state, state.players[0]!), LASER);
  assert.equal(powerOf(state, state.players[1]!), -1);
  wait(state, RULES.thief.ticks);
  assert.equal(powerOf(state, state.players[0]!), THIEF);
  assert.equal(powerOf(state, state.players[1]!), LASER);
});

test('zupa leczy, a kocioł przez chwilę jest pusty', () => {
  const state = fight(20);
  const pot = townOf(state.town).pots[0]!;
  const p = state.players[0]!;
  Object.assign(p, { hp: 40, byAt: state.tick, x: pot.x, y: pot.y, z: RULES.field.ground });
  const events = wait(state, 3);
  assert.ok(events.some((e) => e.type === 'soup'));
  assert.ok(p.hp > 40);
  assert.ok(state.soup[0]! > state.tick);
});

test('atest na pelerynę: zryw wraca szybciej, ale mocny cios ładuje się dłużej', () => {
  const state = fight(9);
  HEROES.outfit!(state, 0);
  const p = state.players[0]!;
  wait(state, 30, { 0: { ...NORTH, heavy: true }, 2: { ...NORTH, heavy: true } });
  assert.ok(p.charge < state.players[2]!.charge);
  wait(state, 60);
  tick(state, { 0: { dash: true }, 2: { dash: true } });
  wait(state, Math.ceil(RULES.dash.every * RULES.kit.dash) + 1);
  const events = tick(state, { 0: { dash: true }, 2: { dash: true } });
  assert.deepEqual(events.flatMap((e) => (e.type === 'dash' ? [e.player] : [])), [0]);
});

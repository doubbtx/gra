import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/crew/data/bots.ts';
import { RULES } from '../src/crew/data/rules.ts';
import { botInput, createBot } from '../src/crew/sim/bots.ts';
import { barrelOf, createCrew, heightAt, IDLE_INPUT, isBroken, isDown, isLoaded, keysOf, placesOf, rosterOf, seatOf, speedOf, step, tanksFor } from '../src/crew/sim/crew.ts';
import { fits, flightTo, gapTo, gardenOf, wayTo } from '../src/crew/sim/garden.ts';
import { CREW } from '../src/crew/sim/online.ts';
import type { CrewState, Input } from '../src/crew/sim/types.ts';

const LETTERS = ['w', 'a', 's', 'd'] as const;

/** Partia zaraz po „naprzód”, z czołgami w pustych miejscach alejki. */
function started(players = 8, seed = 5): CrewState {
  const state = createCrew(players, seed);
  while (state.phase === 'seats') step(state, []);
  return state;
}
/** Ustawia dwa czołgi w alejce naprzeciw siebie, a resztę odsuwa na bok. */
function duel(far: number, seed = 5): CrewState {
  const state = started(8, seed);
  const y = RULES.tank.radius + 2.4;
  state.crates = [];
  state.tanks.forEach((tank, i) => Object.assign(tank, { x: i < 2 ? 20 + i * far : 20 + i * 12, y: i < 2 ? y : 84, dirX: 1, dirY: 0, gunX: 1, gunY: 0 }));
  return state;
}
const orders = (state: CrewState, tank: number, driver: Partial<Input>, gunner: Partial<Input> = {}): Input[] => {
  const [one, two] = state.roster[state.round]![tank]!;
  return state.players.map((_, id) => ({ ...IDLE_INPUT, ...(id === one ? driver : id === two ? gunner : {}) }));
};

test('każdy siedzi dokładnie w jednym miejscu, co rundę z kim innym, a w dwóch kolejnych rundach raz prowadzi i raz strzela', () => {
  for (let players = 2; players <= RULES.maxPlayers; players++) {
    for (let seed = 1; seed <= 40; seed++) {
      const roster = rosterOf(players, { rng: seed });
      const seats = tanksFor(players) * 2;
      const mates = Array.from({ length: seats }, () => new Set<number>());
      for (const round of roster) {
        assert.deepEqual(round.flat().sort((a, b) => a - b), Array.from({ length: seats }, (_, i) => i));
        for (const [a, b] of round) {
          mates[a]!.add(b);
          mates[b]!.add(a);
        }
      }
      for (const [who, list] of mates.entries()) assert.equal(list.size, RULES.rounds, `gracz ${who} powtarza towarzystwo`);
      for (let round = 0; round < RULES.rounds; round += 2) {
        for (let who = 0; who < seats; who++) {
          const drives = [round, round + 1].filter((r) => roster[r]!.some(([driver]) => driver === who));
          assert.equal(drives.length, 1, `gracz ${who} w rundach ${round} i ${round + 1}`);
        }
      }
    }
  }
});

test('na każdej mapie da się dojechać z każdego skrzyżowania na każde, a sklepy z ziarna wychodzą takie same', () => {
  for (let seed = 1; seed <= 60; seed++) {
    for (const tanks of [3, 4]) {
      const garden = gardenOf(seed, tanks);
      for (const spot of garden.crossings) {
        for (const solid of garden.solids) assert.ok(gapTo(solid, spot.x, spot.y) > RULES.tank.radius);
        // Krok po kroku, tak jak jedzie bot.
        const goal = garden.crossings[(seed * 7) % garden.crossings.length]!;
        let { x, y } = spot;
        for (let i = 0; i < 60 && (x !== goal.x || y !== goal.y); i++) ({ x, y } = wayTo(garden, x, y, goal.x, goal.y));
        assert.deepEqual([x, y], [goal.x, goal.y], `ziarno ${seed}`);
      }
      assert.ok(garden.things.length <= createCrew(tanks * 2, seed).broken.length * 30);
    }
  }
});

test('jedna gąsienica skręca, dwie jadą prosto, a przeciwne kręcą w miejscu', () => {
  const run = (left: number, right: number) => {
    const state = duel(40);
    for (let i = 0; i < 60; i++) step(state, orders(state, 0, { left, right }));
    return state.tanks[0]!;
  };
  const straight = run(1, 1);
  assert.ok(straight.x > 23 && Math.abs(straight.dirY) < 1e-9, `${straight.x} ${straight.dirY}`);
  const one = run(1, 0);
  assert.ok(one.dirY > 0.2 && speedOf(one) > 3, 'sama lewa gąsienica skręca w prawo');
  const both = run(1, -1);
  assert.ok(both.dirY > 0.3 && Math.abs(both.x - 20) < 0.6);
  // Czołg ma rozpęd: po puszczeniu dźwigni jeszcze jedzie.
  const state = duel(40);
  for (let i = 0; i < 60; i++) step(state, orders(state, 0, { left: 1, right: 1 }));
  step(state, []);
  assert.ok(speedOf(state.tanks[0]!) > 8);
});

test('wieża nie nadąża za myszą, a skręcający kadłub zabiera ją ze sobą', () => {
  const state = duel(40);
  step(state, orders(state, 0, {}, { lookX: 0, lookY: 1 }));
  assert.ok(state.tanks[0]!.gunX > 0.99);
  for (let i = 0; i < 90; i++) step(state, orders(state, 0, {}, { lookX: 0, lookY: 1 }));
  assert.ok(state.tanks[0]!.gunY > 0.999);
  for (let i = 0; i < 60; i++) step(state, orders(state, 0, { left: 1, right: -1 }));
  assert.ok(state.tanks[0]!.gunY < 0.9, 'nikt nie trzyma wieży, więc odjechała z kadłubem');
});

test('blisko trafia się na wprost, a dalej trzeba podnieść lufę', () => {
  const shoot = (far: number, lift: number) => {
    const state = duel(far);
    const [me, foe] = [state.tanks[0]!, state.tanks[1]!];
    Object.assign(me, { lift, rock: 0 });
    step(state, orders(state, 0, {}, { lookX: 1, lift, fire: true }));
    for (let i = 0; i < 120; i++) step(state, []);
    return foe.health < RULES.tank.health;
  };
  assert.ok(shoot(9, 0));
  assert.ok(!shoot(30, 0));
  assert.ok(shoot(24, 0.2));
  assert.ok(!shoot(9, 0.3), 'nad bliskim przelatuje');
  assert.ok(heightAt(RULES.turret.lift.high, 40) > 0, 'najwyższa lufa donosi na 40 metrów');
});

test('w ruchu lufa się buja, a gdy czołg stoi, uspokaja się', () => {
  const state = duel(60);
  for (let i = 0; i < 40; i++) step(state, orders(state, 0, { left: 1, right: 1 }, { lookX: 1 }));
  const wild = state.tanks[0]!.rock;
  assert.ok(wild > 0.3);
  let widest = 0;
  for (let i = 0; i < 74; i++) {
    const { x, y } = barrelOf({ tick: state.tick + i }, state.tanks[0]!);
    widest = Math.max(widest, Math.abs(state.tanks[0]!.gunX * y - state.tanks[0]!.gunY * x));
  }
  assert.ok(widest > 0.015);
  for (let i = 0; i < 100; i++) step(state, []);
  assert.ok(state.tanks[0]!.rock < 0.05);
});

test('po strzale trzeba załadować: dobre klawisze po kolei, a zły zaczyna od nowa', () => {
  const state = duel(60);
  step(state, orders(state, 0, {}, { lookX: 1, fire: true }));
  assert.equal(state.tanks[0]!.ammo, RULES.ammo.start - 1);
  assert.ok(!isLoaded(state, 0));
  const wait = (ticks: number) => {
    for (let i = 0; i < ticks; i++) step(state, []);
  };
  const press = (key: number) => {
    step(state, orders(state, 0, {}, { [LETTERS[key]!]: true }));
    return state.events.filter((e) => 'tank' in e && e.tank === 0).map((e) => e.type);
  };
  wait(RULES.load.gapTicks);
  const keys = keysOf(state, 0);
  assert.equal(keys.length, 3);
  assert.deepEqual(press(keys[0]!), ['click']);
  wait(RULES.load.gapTicks);
  assert.deepEqual(press((keys[1]! + 1) % 4), ['drop']);
  assert.equal(state.tanks[0]!.step, 0);
  assert.deepEqual(press(keys[0]!), [], 'schyla się po pocisk');
  wait(RULES.load.dropTicks);
  for (const key of keys) {
    press(key);
    wait(RULES.load.gapTicks);
  }
  assert.ok(isLoaded(state, 0));
  // Sama luneta bez ładowania nic nie da.
  step(state, orders(state, 0, {}, { lookX: 1, fire: true }));
  step(state, orders(state, 0, {}, { lookX: 1, fire: true }));
  assert.equal(state.tanks[0]!.ammo, RULES.ammo.start - 2);
});

test('punkty dostaje cała załoga, a strzał w tył zrywa dwie blachy', () => {
  const state = duel(9);
  step(state, orders(state, 0, {}, { lookX: 1, fire: true }));
  while (!state.events.some((e) => e.type === 'hit') && state.tick < 1000) step(state, []);
  assert.equal(state.tanks[1]!.health, RULES.tank.health - 2);
  const [driver, gunner] = state.roster[0]![0]!;
  for (const [id, p] of state.players.entries()) assert.equal(p.points, id === driver || id === gunner ? 2 : 0);
  assert.equal(state.players[gunner]!.hits, 2);
});

test('zryw w kogoś zrywa blachę, a wracający czołg przez chwilę jest nietykalny', () => {
  const state = duel(9);
  state.tanks[1]!.dirX = 0;
  state.tanks[1]!.dirY = 1;
  state.tanks[1]!.health = 1;
  step(state, orders(state, 0, { boost: true }));
  for (let i = 0; i < 90 && !isDown(state, state.tanks[1]!); i++) step(state, []);
  assert.ok(isDown(state, state.tanks[1]!));
  const [driver] = state.roster[0]![0]!;
  assert.equal(state.players[driver]!.points, RULES.points.plate + RULES.points.wreck);
  for (let i = 0; i < RULES.downTicks; i++) step(state, []);
  assert.equal(state.tanks[1]!.health, RULES.tank.health);
  assert.ok(state.tick < state.tanks[1]!.safeUntil);
});

test('rozjechane zostaje rozjechane do końca partii, a szkody idą na rachunek kierowcy', () => {
  const state = started(8, 11);
  const garden = gardenOf(11, 4);
  const thing = garden.things.findIndex((t) => t.kind === 'fence' && !t.along);
  const { x, y } = garden.things[thing]!;
  Object.assign(state.tanks[0]!, { x: x - 3, y, dirX: 1, dirY: 0 });
  for (let i = 0; i < 60 && !isBroken(state, thing); i++) step(state, orders(state, 0, { left: 1, right: 1 }));
  assert.ok(isBroken(state, thing));
  assert.ok(state.players[state.roster[0]![0]![0]]!.mess >= 80);
  while (state.round === 0) step(state, []);
  assert.ok(isBroken(state, thing));
});

test('pocisk nie przelatuje przez altankę, a nad studnią tak', () => {
  for (let seed = 1; seed < 20; seed++) {
    const garden = gardenOf(seed, 4);
    const shed = garden.solids.find((s) => s.kind === 'shed')!;
    assert.ok(flightTo(garden, shed.x - 7, shed.y, shed.x + 7, shed.y, 2) < 1);
    const well = garden.solids.find((s) => s.kind === 'well');
    if (!well || !fits(garden, well.x - 3, well.y, well.x - 3, well.y)) continue;
    assert.ok(flightTo(garden, well.x - 2, well.y, well.x + 2, well.y, 0.5) < 1);
    assert.equal(flightTo(garden, well.x - 2, well.y, well.x + 2, well.y, 2), 1);
  }
});

test('to samo ziarno i te same rozkazy dają tę samą partię, a stan przeżywa JSON w połowie', () => {
  for (const players of [2, 5, 8]) {
    const play = (json: boolean) => {
      let state = createCrew(players, 77);
      const minds = state.players.map((_, id) => createBot(BOT_SKILLS.normal, id + 3));
      while (state.phase !== 'over') {
        step(state, minds.map((mind, id) => botInput(mind, state, id)));
        for (const tank of state.tanks) assert.ok(Number.isFinite(tank.x + tank.y + tank.rock + tank.lift));
        if (json && state.tick === 4000) state = JSON.parse(JSON.stringify(state)) as CrewState;
      }
      return state;
    };
    const one = play(false);
    assert.deepEqual(play(true), one);
    assert.equal(placesOf(one).length, players);
    assert.ok(placesOf(one).includes(1));
    assert.equal(one.tick, (RULES.seatsTicks + RULES.playTicks + RULES.pauseTicks) * RULES.rounds);
  }
});

test('ładowniczy ze sklepu skraca ładowanie do dwóch klawiszy, a zły rozkaz niczego nie psuje', () => {
  const state = duel(60);
  const { tank } = seatOf(state, 0);
  CREW.outfit(state, 0);
  assert.equal(keysOf(state, tank).length, 2);
  assert.ok(isLoaded(state, tank));
  step(state, state.players.map(() => ({ ...IDLE_INPUT, left: 99, right: -99, lookX: 1e6, lookY: -1e6, lift: 50, fire: true, w: true, a: true, s: true, d: true })));
  for (const t of state.tanks) assert.ok(Math.abs(t.left) < 1 && t.lift <= RULES.turret.lift.high);
});

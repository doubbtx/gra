import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCampaign } from '../src/campaign/sim/campaign.ts';
import { MINIGAMES } from '../src/campaign/data/minigames.ts';
import { BOT_SKILLS } from '../src/scrap/data/bots.ts';
import {
  CANNON, CHASSIS, COMBOS, combosOf, FLAME, FRONT, HARPOON, HOVER, JEEP, MAGNET, MINES, OIL, PARTS, PLATE, PROD, REAR, ROCKET, ROOF, SAW, SMOKE, SPIKES, TRACKS, TRUCK, WATER, WEDGE,
} from '../src/scrap/data/parts.ts';
import { RULES as R } from '../src/scrap/data/rules.ts';
import { botInput, createBot } from '../src/scrap/sim/bots.ts';
import { SCRAP } from '../src/scrap/sim/online.ts';
import { BARREL, BEAM, BUTTON, GRILL, LIFT, MACHINES, PRESS, YARDS } from '../src/scrap/data/yards.ts';
import { inZone, machinesOf, phaseOf } from '../src/scrap/sim/machines.ts';
import { aloft, createScrap, fullHp, gap, halfOf, IDLE_INPUT, pilesOf, placesOf, step } from '../src/scrap/sim/scrap.ts';
import type { GameEvent, Input, ScrapState } from '../src/scrap/sim/types.ts';

const input = (more: Partial<Input> = {}): Input => ({ ...IDLE_INPUT, ...more });
const pass = (state: ScrapState, ticks: number, inputs: readonly Partial<Input>[] = []): GameEvent[] => {
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    step(state, state.players.map((p, id) => input({ x: p.ax, y: p.ay, ...inputs[id] })));
    events.push(...state.events);
  }
  return events;
};
/** Bitwa na środku placu, na którym nic tam nie stoi: pierwszy patrzy na północ, drugi stoi przed nim w odległości `d` i też patrzy na północ, czyli tyłem do niego. */
function duel(cars: readonly (readonly number[])[], d = 8, turned = 1, yard = 1): ScrapState {
  const state = createScrap(Math.max(3, cars.length), 5);
  state.yard = yard;
  state.players.forEach((p, id) => Object.assign(p, { done: true, car: [...(cars[id] ?? [JEEP, SAW, CANNON, OIL])] }));
  while (state.phase !== 'fight') step(state, state.players.map(() => input()));
  state.players.forEach((p, id) => Object.assign(p, { x: id > 1 ? 30 : 0, y: id > 1 ? 30 - id * 5 : id * d - 4, hx: 0, hy: id === 1 ? turned : 1, ax: 0, ay: 1, vx: 0, vy: 0 }));
  return state;
}

test('Wojna złomów: ta sama partia dwa razy daje to samo i przeżywa JSON', () => {
  const run = (json: boolean) => {
    let state = createScrap(8, 77);
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id % 2 ? 'hard' : 'easy']!, id + 9));
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      if (json && state.tick % 97 === 0) state = JSON.parse(JSON.stringify(state)) as ScrapState;
    }
    return state;
  };
  const one = run(false);
  assert.deepEqual(one, run(true));
  const seconds = one.tick / 60;
  assert.ok(seconds > 90 && seconds < 240, `partia trwa ${seconds} s`);
});

test('Wojna złomów: kafelki są po trzy, bez powtórek, i zawsze da się złożyć co najmniej dwa połączenia', () => {
  for (let seed = 0; seed < 200; seed++) {
    const { offer } = createScrap(8, seed);
    offer.forEach((three, slot) => {
      assert.equal(new Set(three).size, 3);
      assert.ok(three.every((part) => PARTS[slot]![part]));
    });
    assert.ok(COMBOS.filter(({ parts }) => parts.every(([slot, part]) => offer[slot]!.includes(part))).length >= 2, `ziarno ${seed}`);
  }
});

test('Wojna złomów: przy wymianie ponad limit wraca najstarsza zmiana, a ostatni wybiera dłużej', () => {
  const state = duel([]);
  state.players.forEach((p, id) => (p.points = id));
  state.phaseEndsAt = state.tick + 1;
  pass(state, R.restTicks + 3);
  assert.equal(state.phase, 'build');
  const [last, , first] = state.players;
  assert.deepEqual([last!.swaps, first!.swaps], [R.swapsLast, R.swaps]);
  assert.ok(last!.lockAt > first!.lockAt);
  const was = [...first!.car];
  const other = (slot: number) => state.offer[slot]!.findIndex((part) => part !== was[slot]) + 1 + slot * 3;
  pass(state, 1, [{}, {}, { pick: other(FRONT) }]);
  pass(state, 1, [{}, {}, { pick: other(ROOF) }]);
  assert.equal(first!.car[FRONT], was[FRONT]);
  assert.notEqual(first!.car[ROOF], was[ROOF]);
  assert.deepEqual(first!.changed, [ROOF]);
});

test('Wojna złomów: blacha z przodu chroni, a tył boli, chyba że jest pancerz', () => {
  const hit = (turned: number, tail: number) => {
    const state = duel([[JEEP, SAW, CANNON, OIL], [TRUCK, SAW, CANNON, tail]], 10, turned);
    pass(state, 30, [{ roof: true }]);
    return fullHp(state.players[1]!) - state.players[1]!.hp;
  };
  const [back, front, plated] = [hit(1, OIL), hit(-1, OIL), hit(1, PLATE)];
  assert.ok(back > front * 2.5, `tył ${back}, przód ${front}`);
  assert.ok(plated < back * 0.6, `pancerz ${plated}`);
});

test('Wojna złomów: część odpada po dość mocnych trafieniach i daje punkt temu, kto trafił', () => {
  const state = duel([[JEEP, SAW, CANNON, OIL], [TRUCK, SAW, CANNON, MINES]], 10);
  state.players[1]!.parts[REAR] = 5;
  const events = pass(state, 30, [{ roof: true }]);
  assert.ok(events.some((e) => e.type === 'tear' && e.player === 1 && e.slot === REAR && e.by === 0));
  assert.equal(state.players[0]!.torn, 1);
  assert.equal(pass(state, 20, [{}, { rear: true }]).filter((e) => e.type === 'rear').length, 0);
});

test('Wojna złomów: olej zarzuca, a podpalony zamienia się w ogień. Poduszkowiec nad nim sunie, a gąsienice się nie ślizgają', () => {
  const oily = (chassis: number) => {
    const state = duel([[JEEP, SAW, CANNON, OIL], [chassis, SAW, CANNON, MINES]], 20);
    state.spots.push({ kind: 'oil', by: 0, x: 0, y: 16, r: 3, since: state.tick, until: state.tick + 400 });
    pass(state, 3);
    return state.tick < state.players[1]!.oily;
  };
  assert.deepEqual([JEEP, TRUCK, TRACKS, HOVER].map(oily), [true, true, false, false]);
  const state = duel([[JEEP, FLAME, CANNON, OIL], [JEEP, SAW, CANNON, MINES]], 11);
  state.spots.push({ kind: 'oil', by: 0, x: 0, y: 6.5, r: 3, since: state.tick, until: state.tick + 800 });
  assert.ok(pass(state, 20, [{ front: true }]).some((e) => e.type === 'ignite'));
  assert.ok(state.tick < state.players[1]!.burning);
});

test('Wojna złomów: mokrego prąd kopie dwa razy mocniej', () => {
  const shock = (wet: boolean) => {
    const state = duel([[JEEP, PROD, WATER, OIL], [TRUCK, SAW, CANNON, MINES]], 4.5, 1);
    if (wet) state.players[1]!.wet = state.tick + 200;
    const { tick } = state;
    pass(state, 1, [{ front: true }]);
    return state.players[1]!.stun - tick;
  };
  assert.ok(shock(true) > shock(false) * 1.8);
});

test('Wojna złomów: klin przewraca lżejszego, a harpun z kolcami nabija', () => {
  const state = duel([[JEEP, WEDGE, CANNON, ROCKET], [JEEP, SAW, CANNON, MINES]], 9);
  state.players[0]!.vy = 0.3;
  assert.ok(pass(state, 40, [{ gas: 1 }]).some((e) => e.type === 'flip' && e.player === 1 && e.by === 0));
  const other = duel([[TRACKS, SPIKES, HARPOON, OIL], [JEEP, SAW, CANNON, MINES]], 14);
  const events = pass(other, 150, [{ roof: true }]);
  assert.ok(events.some((e) => e.type === 'hook' && e.player === 1));
  assert.ok(gap(other.players[0]!, other.players[1]!) < 8 || other.players[1]!.how !== 'drive');
});

/** Ustawia pierwszego na przycisku, a drugiego pod maszyną tego rodzaju. */
function trapped(kind: number): { state: ScrapState; k: number } {
  const yard = YARDS.findIndex((one) => one.machines.some((machine) => machine.kind === kind));
  const state = duel([], 8, 1, yard);
  const k = machinesOf(state).findIndex((machine) => machine.kind === kind);
  const { x, y, buttons, hx, hy } = machinesOf(state)[k]!;
  Object.assign(state.players[0]!, { x: buttons[0]![0], y: buttons[0]![1] });
  // Przy kręciole drugi stoi na końcu belki, bo w środku jest słup.
  const off = kind === BEAM ? 6 : 0;
  Object.assign(state.players[1]!, { x: x + hy * off, y: y - hx * off });
  return { state, k };
}

test('Wojna złomów: na każdym placu da się wszędzie wjechać, a nic na niczym nie stoi', () => {
  for (const [yard, { machines, barrels }] of YARDS.entries()) {
    const state = duel([], 8, 1, yard);
    const buttons = machines.flatMap((m) => m.buttons.map(([x, y]) => ({ x, y, r: BUTTON })));
    const heaps = pilesOf(state).filter((pile) => pile.heap);
    const solid = [...heaps, ...barrels.map(([x, y]) => ({ x, y, r: BARREL.r }))];
    for (const spot of buttons) {
      for (const other of pilesOf(state)) assert.ok(gap(spot, other) > spot.r + other.r + 2.3, `plac ${yard}: przycisk ${spot.x},${spot.y} przy stercie ${other.x},${other.y}`);
      for (const machine of machines) assert.ok(!inZone(machine, spot, 2), `plac ${yard}: przycisk ${spot.x},${spot.y} leży pod maszyną`);
    }
    for (const machine of machines) for (const pile of solid) assert.ok(!inZone(machine, pile, pile.r + 0.6), `plac ${yard}: ${pile.x},${pile.y} stoi pod maszyną ${machine.x},${machine.y}`);
    solid.forEach((one, i) => solid.slice(i + 1).forEach((other) => assert.ok(gap(one, other) > one.r + other.r || (one.r === BARREL.r && other.r === BARREL.r), `plac ${yard}: ${one.x},${one.y} wchodzi na ${other.x},${other.y}`)));
    for (const one of [...solid, ...buttons]) assert.ok(Math.max(Math.abs(one.x), Math.abs(one.y)) + one.r < R.yard.half);
    for (const p of state.players) assert.ok(solid.every((pile) => gap(p, pile) > pile.r));
  }
});

test('Wojna złomów: co bitwę inny plac', () => {
  const state = duel([]);
  const yards = [state.yard];
  while (state.phase !== 'over') {
    const { battle } = state;
    state.phaseEndsAt = state.tick + 1;
    pass(state, 1);
    if (state.battle !== battle) yards.push(state.yard);
  }
  assert.equal(new Set(yards).size, 3);
});

test('Wojna złomów: najechany przycisk uruchamia maszynę, a ta po syrenie rani tego, kto pod nią stoi', () => {
  for (const kind of [PRESS, GRILL, BEAM, LIFT]) {
    const { state, k } = trapped(kind);
    const { warn, on } = MACHINES[kind]!;
    pass(state, 1);
    assert.equal(phaseOf(state, k).phase, 'warn');
    const hp = state.players[1]!.hp;
    pass(state, warn - 2);
    assert.equal(state.players[1]!.hp, hp, `${MACHINES[kind]!.name} rani przed końcem syreny`);
    if (kind === LIFT) {
      pass(state, 30);
      assert.ok(aloft(state, state.players[1]!));
    }
    pass(state, on + 20);
    assert.ok(state.players[1]!.hp < hp - 15, `${MACHINES[kind]!.name}: ${hp - state.players[1]!.hp}`);
    assert.ok(state.players[0]!.dealt > 15);
    assert.equal(phaseOf(state, k).phase, 'idle');
  }
});

test('Wojna złomów: przycisk można trafić z działa i przygnieść złomem z dźwigu', () => {
  const state = duel([[JEEP, SAW, CANNON, OIL]]);
  const [x, y] = machinesOf(state)[0]!.buttons[0]!;
  Object.assign(state.players[0]!, { x, y: y + 2.5 + R.cannon.range / 4 });
  state.shots.push({ kind: 'shell', by: 0, x, y: y + 3, vx: 0, vy: -0.72, left: 3 });
  assert.ok(pass(state, 6).some((e) => e.type === 'machine' && e.by === 0));
  const other = duel([]);
  other.players[2]!.y = -30;
  other.junk.push({ by: 2, x, y, at: other.tick + 2, look: 0 });
  assert.ok(pass(other, 4).some((e) => e.type === 'machine' && e.by === 2));
});

test('Wojna złomów: trafiona beczka wybucha i zapala sąsiednią', () => {
  const state = duel([[JEEP, SAW, CANNON, OIL]]);
  const [a] = state.barrels;
  const near = state.barrels.filter((barrel) => barrel !== a && gap(a!, barrel) < BARREL.blast).length;
  assert.ok(near);
  Object.assign(state.players[1]!, { x: a!.x - 2.5, y: a!.y });
  state.shots.push({ kind: 'shell', by: 0, x: a!.x, y: a!.y - 3, vx: 0, vy: 0.72, left: 20 });
  const count = state.barrels.length;
  const events = pass(state, BARREL.fuse * 2 + 8);
  assert.equal(events.filter((e) => e.type === 'boom' && e.what === 'barrel').length, near + 1);
  assert.equal(state.barrels.length, count - near - 1);
  assert.ok(events.some((e) => e.type === 'hit' && e.player === 1 && e.cause === 'barrel' && e.by === 0));
});

test('Wojna złomów: dym zrywa linę i magnes', () => {
  const state = duel([[TRACKS, SAW, MAGNET, OIL], [JEEP, SAW, CANNON, SMOKE]], 10);
  pass(state, 2, [{ roof: true }]);
  assert.equal(state.players[0]!.held, 1);
  pass(state, 3, [{ roof: true }, { rear: true }]);
  assert.equal(state.players[0]!.held, -1);
});

test('Wojna złomów: rozbity siada do dźwigu i trafia złomem, za co ma punkt', () => {
  const state = duel([]);
  state.players[2]!.hp = 1;
  state.players[2]!.burning = state.tick + 200;
  pass(state, 120);
  assert.equal(state.players[2]!.how, 'crane');
  const aim = { x: state.players[0]!.x / R.yard.half, y: state.players[0]!.y / R.yard.half };
  const events = pass(state, 420, [{}, {}, { ...aim, roof: true }]);
  assert.ok(events.some((e) => e.type === 'junk' && e.by === 2 && e.hits > 0));
  assert.ok(state.players[2]!.points >= 1);
});

test('Wojna złomów: prasa zjeżdża się na koniec i nikogo nie zostawia w ścianie', () => {
  const state = duel([]);
  state.players.forEach((p, id) => Object.assign(p, { x: -30 + id * 30, y: 30 }));
  while (state.phase === 'fight') pass(state, 1);
  assert.equal(halfOf(state), R.yard.squeezed);
  for (const p of state.players) assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y)) <= R.yard.squeezed, `${p.x} ${p.y}`);
});

test('Wojna złomów: głupie strategie przegrywają', () => {
  const games = 16;
  for (const odd of ['still', 'spam', 'unarmed']) {
    let won = 0;
    for (let seed = 1; seed <= games; seed++) {
      const state = createScrap(5, seed * 7);
      const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id ? 'normal' : odd]!, seed * 31 + id));
      while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id)));
      won += Number(placesOf(state)[0] === 1);
    }
    assert.ok(won / games < 0.3, `${odd} wygrywa ${won} z ${games}`);
  }
});

test('Wojna złomów: rzecz ze sklepu daje prąd, ale dokłada wagi', () => {
  const state = duel([]);
  SCRAP.outfit(state, 0);
  state.players.forEach((p) => (p.energy = 0));
  pass(state, 25, [{ gas: 1 }, { gas: 1 }]);
  assert.ok(state.players[0]!.energy > state.players[1]!.energy * 1.2);
  assert.ok(state.players[0]!.vy < state.players[1]!.vy);
});

test('Wojna złomów: połączenie rozpoznaje się po częściach', () => {
  assert.deepEqual(combosOf([JEEP, SPIKES, HARPOON, PLATE]).map((c) => c.name), ['Szaszłyk']);
  assert.deepEqual(combosOf([JEEP, FLAME, CANNON, OIL]).map((c) => c.name), ['Płonąca kałuża', 'Odrzutowiec']);
  assert.equal(PARTS[CHASSIS]!.length, 4);
});

test('jeżdżące minigry nie idą w wojnie jedna po drugiej', () => {
  const wheels = ['rally', 'crew', 'workshop', 'scrap'];
  for (let seed = 1; seed <= 200; seed++) {
    const state = createCampaign(8, seed);
    const order = [...state.bag, state.minigame].map((id) => wheels.includes(MINIGAMES[id]!.key));
    assert.ok(!order.some((on, i) => on && order[i + 1]), `ziarno ${seed}`);
  }
});

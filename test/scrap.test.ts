import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCampaign } from '../src/campaign/sim/campaign.ts';
import { MINIGAMES } from '../src/campaign/data/minigames.ts';
import { BOT_SKILLS } from '../src/scrap/data/bots.ts';
import {
  BALL, BASKET, BATTERY, BIKE, BLADES, CANNON, CLAWS, COIL, COMBOS, combosOf, DIESEL, DRILL, ELECTRIC, ENGINE, FIST, FLAME, FRONT, HARPOON, HOVER, JEEP, MAGNET, MINES, MOONSHINE, MORTAR, OIL,
  ORDER, PARTS, PLATE, PROD, RACE, REAR, ROCKET, ROLLER, ROOF, RUBBER, SAW, SHEETS, SIDES, SLOTS, SMOKE, SOUP, SPIKES, SPRING, TOOLS, TRACKS, TRACTOR, TRUCK, TYRES, WATER, WEDGE,
} from '../src/scrap/data/parts.ts';
import { RULES as R } from '../src/scrap/data/rules.ts';
import { botInput, createBot } from '../src/scrap/sim/bots.ts';
import { SCRAP } from '../src/scrap/sim/online.ts';
import { BARREL, BEAM, BUTTON, GRILL, LIFT, MACHINES, PRESS, YARDS } from '../src/scrap/data/yards.ts';
import { inZone, machinesOf, phaseOf } from '../src/scrap/sim/machines.ts';
import { aloft, createScrap, fullEnergy, fullHp, gap, halfOf, hurt, IDLE_INPUT, pilesOf, placesOf, step, wholeOf } from '../src/scrap/sim/scrap.ts';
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
  state.players.forEach((p, id) => {
    const [chassis = JEEP, front = SAW, roof = CANNON, rear = OIL, engine = BATTERY, sides = BASKET] = cars[id] ?? [];
    Object.assign(p, { done: true, car: [chassis, front, roof, rear, engine, sides] });
  });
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
  assert.ok(seconds > 120 && seconds < 400, `partia trwa ${seconds} s`);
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
  assert.deepEqual(first!.changed, [FRONT, ROOF]);
  pass(state, 1, [{}, {}, { pick: other(SIDES) }]);
  assert.equal(first!.car[FRONT], was[FRONT]);
  assert.notEqual(first!.car[ROOF], was[ROOF]);
  assert.deepEqual(first!.changed, [ROOF, SIDES]);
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

test('Wojna złomów: bez tyłu widać bak, a trafiony bak boli dużo mocniej, ale nie od ściany', () => {
  const hit = (turned: number, left: number) => {
    const state = duel([[JEEP, SAW, CANNON, OIL], [TRUCK, SAW, CANNON, OIL]], 10, turned);
    state.players[1]!.parts[REAR] = left;
    const events = pass(state, 30, [{ roof: true }]);
    return { lost: fullHp(state.players[1]!) - state.players[1]!.hp, tank: events.some((e) => e.type === 'hit' && e.player === 1 && e.tank) };
  };
  const [whole, bare, front] = [hit(1, 200), hit(1, 0), hit(-1, 0)];
  assert.ok(bare.tank && !whole.tank && !front.tank);
  assert.ok(bare.lost > whole.lost * 2, `bak ${bare.lost}, tył ${whole.lost}`);
  assert.ok(front.lost < bare.lost / 5, `przód ${front.lost}`);
  const state = duel([[JEEP, SAW, CANNON, OIL], [TRUCK, SAW, CANNON, OIL]], 10);
  const p = state.players[1]!;
  p.parts[REAR] = 0;
  const before = p.hp;
  hurt(state, 1, -1, 50, 'wall', p.x - p.hx * 3, p.y - p.hy * 3);
  assert.ok(before - p.hp < 50 * R.rear + 0.01);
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
    for (const one of [...solid, ...buttons]) assert.ok(Math.max(Math.abs(one.x), Math.abs(one.y)) + one.r < YARDS[yard]!.half);
    for (const p of state.players) assert.ok(solid.every((pile) => gap(p, pile) > pile.r));
  }
});

test('Wojna złomów: powyżej ośmiu osób plac rośnie, a każdy zaczyna z dala od reszty', () => {
  for (let seed = 1; seed <= 8; seed++) for (const players of [8, 9, 16]) {
    const state = createScrap(players, seed);
    const big = players > 8;
    assert.equal(wholeOf(state) > 40, big);
    state.players.forEach((p, id) => {
      assert.ok(pilesOf(state).every((pile) => gap(p, pile) > pile.r + 2), `ziarno ${seed}, ${players} osób: ${id} stoi na stercie`);
      assert.ok(state.players.every((q, other) => other === id || gap(p, q) > 6), `ziarno ${seed}, ${players} osób: ${id} stoi na kimś`);
    });
    // Następna bitwa też jest na placu dla tylu osób.
    while (state.battle === 0) {
      state.phaseEndsAt = state.tick + 1;
      pass(state, 1);
    }
    assert.equal(wholeOf(state) > 40, big);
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
  assert.equal(yards.length, R.battles);
  assert.equal(new Set(yards).size, R.battles);
});

test('Wojna złomów: odwet na tym, kto Cię rozbił, daje punkt więcej, i to raz', () => {
  const state = duel([]);
  const fall = (id: number, by: number) => {
    Object.assign(state.players[id]!, { how: 'drive', hp: 0.5, by, byAt: state.tick });
    const before = state.players[by]!.points;
    hurt(state, id, by, 1, 'saw', 0, 0);
    return { won: state.players[by]!.points - before, revenge: state.events.some((e) => e.type === 'revenge' && e.player === by && e.whom === id) };
  };
  assert.deepEqual(fall(0, 1), { won: R.points.wreck, revenge: false });
  assert.equal(state.players[0]!.foe, 1);
  state.players[0]!.how = 'drive';
  assert.deepEqual(fall(1, 0), { won: R.points.wreck + R.points.revenge, revenge: true });
  assert.equal(state.players[0]!.foe, -1);
});

test('Wojna złomów: żadne jedno zderzenie nie zabiera pół auta', () => {
  const state = duel([[TRUCK, SPIKES, CANNON, OIL, RACE, SHEETS], [BIKE]], 14);
  Object.assign(state.players[0]!, { vy: 0.9 });
  const before = state.players[1]!.hp;
  const hits = pass(state, 40, [{ gas: 1 }]).filter((e) => e.type === 'hit' && e.player === 1);
  assert.ok(hits.length > 0);
  for (const e of hits) assert.ok(e.type === 'hit' && e.damage < before / 3, JSON.stringify(e));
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
  const aim = { x: state.players[0]!.x / wholeOf(state), y: state.players[0]!.y / wholeOf(state) };
  const events = pass(state, 420, [{}, {}, { ...aim, roof: true }]);
  assert.ok(events.some((e) => e.type === 'junk' && e.by === 2 && e.hits > 0));
  assert.ok(state.players[2]!.points >= 1);
});

test('Wojna złomów: prasa zjeżdża się na koniec i nikogo nie zostawia w ścianie', () => {
  const state = duel([]);
  state.players.forEach((p, id) => Object.assign(p, { x: -30 + id * 30, y: 30 }));
  while (state.phase === 'fight') pass(state, 1);
  assert.equal(halfOf(state), YARDS[state.yard]!.squeezed);
  for (const p of state.players) assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y)) <= YARDS[state.yard]!.squeezed, `${p.x} ${p.y}`);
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
});

test('jeżdżące minigry nie idą w wojnie jedna po drugiej', () => {
  const wheels = ['rally', 'crew', 'workshop', 'scrap'];
  for (let seed = 1; seed <= 200; seed++) {
    const state = createCampaign(8, seed);
    const order = [...state.bag, state.minigame].map((id) => wheels.includes(MINIGAMES[id]!.key));
    assert.ok(!order.some((on, i) => on && order[i + 1]), `ziarno ${seed}`);
  }
});

// ——— Nowe części ———

/** Ile życia traci drugi, gdy pierwszy przez tyle ticków robi to samo. */
const lost = (state: ScrapState, ticks: number, input: Partial<Input>): number => {
  const before = state.players[1]!.hp;
  pass(state, ticks, [input]);
  return before - state.players[1]!.hp;
};

test('Wojna złomów: każde miejsce ma nazwę i klawisz, a na ekranie każde jest raz', () => {
  assert.equal(PARTS.length, SLOTS.length);
  assert.deepEqual([...ORDER].sort(), SLOTS.map((_, slot) => slot));
  for (const { parts } of COMBOS) assert.ok(parts.every(([slot, part]) => PARTS[slot]![part]));
  const keys = PARTS.flat().map((part) => part.key);
  assert.equal(new Set(keys).size, keys.length);
});

test('Wojna złomów: bok zasłania dach, a przód silnik', () => {
  const state = duel([[JEEP, SAW, MAGNET, OIL], [TRUCK, SAW, CANNON, MINES]], 8);
  const q = state.players[1]!;
  q.hp = 9999;
  Object.assign(q, { hx: 1, hy: 0 });
  q.parts[SIDES] = 1;
  const slots = pass(state, 400, [{ roof: true }, { x: 0, y: 1 }]).flatMap((e) => (e.type === 'tear' && e.player === 1 ? [e.slot] : []));
  assert.equal(slots[0], SIDES);
  const other = duel([[JEEP, DRILL], [TRUCK]], 4.6, -1);
  other.players[1]!.hp = 9999;
  other.players[1]!.parts[FRONT] = 1;
  const torn = pass(other, 500, [{ gas: 1, front: true }]).flatMap((e) => (e.type === 'tear' && e.player === 1 ? [e.slot] : []));
  assert.deepEqual(torn.slice(0, 2), [FRONT, ENGINE]);
});

test('Wojna złomów: wiertło wchodzi coraz głębiej i nie przeszkadza mu blacha z przodu', () => {
  const state = duel([[TRUCK, DRILL], [TRUCK]], 4.6, -1);
  const first = lost(state, 30, { front: true, gas: 1 });
  const later = lost(state, 30, { front: true, gas: 1 });
  assert.ok(later > first * 1.3, `najpierw ${first}, potem ${later}`);
  const saw = duel([[TRUCK, SAW], [TRUCK]], 4.6, -1);
  assert.ok(first + later > lost(saw, 60, { front: true, gas: 1 }) * 1.5);
});

test('Wojna złomów: pięść odrzuca daleko, a uderzona w przycisk go wciska', () => {
  const state = duel([[TRUCK, FIST], [JEEP]], 5.5);
  const { y } = state.players[1]!;
  assert.ok(pass(state, 60, [{ front: true }]).some((e) => e.type === 'punch'));
  assert.ok(state.players[1]!.y - y > 7, `${state.players[1]!.y - y}`);
  const other = duel([[TRUCK, FIST]]);
  const [bx, by] = machinesOf(other)[0]!.buttons[0]!;
  Object.assign(other.players[0]!, { x: bx, y: by - 5 });
  assert.ok(pass(other, 2, [{ front: true }]).some((e) => e.type === 'machine' && e.by === 0));
});

test('Wojna złomów: szczypce trzymają i wiozą, a puszczają z przyciskiem albo gdy złapany odpali rakietę', () => {
  const grab = (own: number) => {
    const state = duel([[TRUCK, CLAWS], [JEEP, SAW, CANNON, own]], 5);
    assert.ok(pass(state, 3, [{ front: true }]).some((e) => e.type === 'grab' && e.player === 1));
    return state;
  };
  const state = grab(MINES);
  const [p, q] = state.players;
  pass(state, 70, [{ front: true, gas: 1, steer: 0.4 }, { gas: -1 }]);
  assert.equal(p!.grab, 1);
  assert.ok(gap(p!, q!) < 5.5 && p!.y > -1, `${gap(p!, q!)}`);
  pass(state, 2, [{}]);
  assert.equal(p!.grab, -1);
  const other = grab(ROCKET);
  pass(other, 4, [{ front: true }, { rear: true }]);
  assert.equal(other.players[0]!.grab, -1);
});

test('Wojna złomów: moździerz trafia zza sterty, a grochówka oślepia, dopóki jej nie zmyje woda', () => {
  const state = duel([[JEEP, SAW, MORTAR]], 20, 1, 2);
  Object.assign(state.players[0]!, { x: 0, y: 2 });
  Object.assign(state.players[1]!, { x: 0, y: 22 });
  assert.ok(pilesOf(state).some((pile) => pile.heap && pile.x === 0 && pile.y > 2 && pile.y < 22));
  assert.ok(pass(state, R.mortar.fall + 4, [{ roof: true }]).some((e) => e.type === 'hit' && e.player === 1 && e.cause === 'mortar'));
  const soup = duel([[JEEP, SAW, SOUP], [TRUCK]], 12);
  assert.ok(pass(soup, 30, [{ roof: true }]).some((e) => e.type === 'splat' && e.player === 1));
  const q = soup.players[1]!;
  assert.ok(q.blind > soup.tick + 200);
  soup.players[0]!.car[ROOF] = WATER;
  pass(soup, 35, [{ roof: true }]);
  assert.ok(q.blind < soup.tick);
});

test('Wojna złomów: piorun skacze z auta na auto, a guma na bokach osłabia prąd i ogień', () => {
  const state = duel([[JEEP, SAW, COIL], [TRUCK], [TRUCK], [TRUCK]], 9);
  Object.assign(state.players[2]!, { x: 6, y: 8 });
  Object.assign(state.players[3]!, { x: 12, y: 8 });
  const arc = pass(state, 1, [{ roof: true }]).find((e) => e.type === 'arc');
  assert.deepEqual(arc?.type === 'arc' && arc.path, [1, 2, 3]);
  const burnt = (sides: number) => lost(duel([[JEEP, FLAME], [TRUCK, SAW, CANNON, MINES, ELECTRIC, sides]], 9), 60, { front: true });
  assert.ok(burnt(RUBBER) < burnt(SHEETS) * 0.65);
});

test('Wojna złomów: sprężyna przeskakuje nad stertą i ląduje komuś na dachu, a ciężarówka boli mocniej', () => {
  const jump = (chassis: number) => {
    const state = duel([[chassis, SAW, CANNON, SPRING], [TRUCK]], 9);
    state.players[0]!.vy = 0.1;
    const before = state.players[1]!.hp;
    const events = pass(state, R.spring.ticks + 2, [{ rear: true }]);
    assert.ok(events.some((e) => e.type === 'land' && e.player === 0));
    assert.equal(state.players[0]!.hp, fullHp(state.players[0]!));
    return before - state.players[1]!.hp;
  };
  assert.ok(jump(TRUCK) > jump(JEEP) && jump(JEEP) > 10);
  const state = duel([[JEEP, SAW, CANNON, SPRING]], 20, 1, 2);
  const pile = pilesOf(state).find((one) => one.heap && one.x === 0 && one.y > 0)!;
  Object.assign(state.players[0]!, { x: 0, y: pile.y - 5, vy: 0.15 });
  pass(state, R.spring.ticks + 2, [{ rear: true }]);
  assert.ok(state.players[0]!.y > pile.y + pile.r);
});

test('Wojna złomów: kula na łańcuchu kosi, gdy gąsienice kręcą się w miejscu', () => {
  const state = duel([[TRACKS, SAW, CANNON, BALL], [TRUCK]], 7.4);
  const events = pass(state, 240, [{ steer: 1 }]);
  assert.ok(events.some((e) => e.type === 'clang' && e.player === 1));
  assert.ok(state.players[1]!.hp < fullHp(state.players[1]!) - 15);
  const { ball, x, y, hx, hy } = state.players[0]!;
  assert.ok(gap(ball, { x: x - hx * 2.4, y: y - hy * 2.4 }) < R.ball.chain + 1.5);
});

test('Wojna złomów: skrzynka z narzędziami łata blachę i przykręca to, co odpadło', () => {
  const state = duel([[JEEP, SAW, CANNON, TOOLS]], 30);
  const p = state.players[0]!;
  p.hp = 100;
  p.parts[FRONT] = 0;
  assert.ok(pass(state, 1, [{ rear: true }]).some((e) => e.type === 'fix' && e.slot === FRONT));
  assert.deepEqual([p.hp, p.parts[FRONT]! > 0], [100 + R.tools.hp, true]);
});

test('Wojna złomów: silniki różnią się naprawdę', () => {
  const speed = (engine: number, more: Record<string, number> = {}, chassis = JEEP) => {
    const state = duel([[chassis, SAW, CANNON, PLATE, engine]], 60);
    Object.assign(state.players[0]!, { y: -30 }, more);
    pass(state, 120, [{ gas: 1 }]);
    return Math.hypot(state.players[0]!.vx, state.players[0]!.vy);
  };
  assert.ok(speed(RACE) > speed(BATTERY) * 1.1);
  assert.ok(speed(DIESEL) > speed(BATTERY));
  assert.ok(speed(MOONSHINE, { hp: 60 }) > speed(MOONSHINE) * 1.1);
  const wet = duel([[JEEP, SAW, CANNON, OIL, ELECTRIC]], 60);
  Object.assign(wet.players[0]!, { wet: wet.tick + 999, energy: 10 });
  const dry = duel([[JEEP, SAW, CANNON, OIL, ELECTRIC]], 60);
  dry.players[0]!.energy = 10;
  pass(wet, 60);
  pass(dry, 60);
  assert.ok(dry.players[0]!.energy > wet.players[0]!.energy + 5);
  assert.equal(fullEnergy(duel([[JEEP, SAW, CANNON, OIL, BATTERY]]).players[0]!), R.battery.full);
});

test('Wojna złomów: walec rozjeżdża, kosy tną obok, opony chronią przy zderzeniu, a kosz oddaje blachę', () => {
  const flat = duel([[ROLLER, WEDGE], [JEEP]], 5.2);
  assert.ok(pass(flat, 60, [{ gas: 1 }]).some((e) => e.type === 'crush' && e.player === 1));
  const side = duel([[RACE, SAW, CANNON, OIL, RACE, BLADES], [TRUCK]], 0);
  Object.assign(side.players[1]!, { x: 2.7, y: -4 });
  assert.ok(lost(side, 20, {}) > 3);
  const crash = (sides: number) => {
    const state = duel([[TRUCK, SAW, CANNON, OIL, DIESEL, SHEETS], [JEEP, SAW, CANNON, MINES, ELECTRIC, sides]], 9);
    state.players[0]!.vy = 0.4;
    return lost(state, 40, { gas: 1 });
  };
  assert.ok(crash(TYRES) < crash(RUBBER) * 0.6);
  const greedy = duel([[JEEP, SAW, CANNON, OIL, ELECTRIC, BASKET], [TRUCK]], 10);
  greedy.players[0]!.hp = 50;
  pass(greedy, 40, [{ roof: true }]);
  assert.ok(greedy.players[0]!.hp > 52);
});

test('Wojna złomów: traktor ciągnie na linie mocniej niż motocykl', () => {
  const drag = (chassis: number) => {
    const state = duel([[chassis, SAW, HARPOON], [TRUCK]], 16);
    pass(state, 90, [{ roof: true }]);
    return 12 - state.players[1]!.y;
  };
  assert.ok(drag(TRACTOR) > drag(BIKE) * 1.3, `${drag(TRACTOR)} i ${drag(BIKE)}`);
});

test('Wojna złomów: mocne trafienie gasi silnik, trzy równe ruchy korbą go odpalają, a broń strzela cały czas', () => {
  const hit = () => {
    const state = duel([[], []]);
    hurt(state, 0, 1, R.stall.force * 2.1, 'ram', 0, 20);
    return state;
  };
  let state = hit();
  assert.ok(state.players[0]!.stall > state.tick);
  const at = state.players[0]!.y;
  pass(state, 20, [{ gas: 1 }]);
  assert.ok(Math.abs(state.players[0]!.y - at) < 0.01, 'bez silnika nie jedzie');
  assert.ok(pass(state, 1, [{ roof: true }]).some((e) => e.type === 'fire'));
  // W rytm: trzy ruchy.
  state = hit();
  const events: GameEvent[] = [];
  for (let i = 0; i < R.stall.times; i++) events.push(...pass(state, R.stall.beat - 1), ...pass(state, 1, [{ rear: true }]));
  assert.equal(events.filter((e) => e.type === 'crank' && e.good).length, R.stall.times);
  assert.ok(events.some((e) => e.type === 'running'));
  assert.ok(!events.some((e) => e.type === 'rear'), 'Spacja kręci korbą, a nie leje olej');
  // Zaraz potem nie zgaśnie drugi raz.
  hurt(state, 0, 1, R.stall.force * 2.1, 'ram', 0, 20);
  assert.equal(state.players[0]!.stall, 0);
  // Trzymana Spacja nic nie daje, a silnik i tak w końcu odpala sam.
  state = hit();
  assert.ok(!pass(state, R.stall.ticks - 2, [{ rear: true }]).some((e) => e.type === 'running'));
  assert.ok(pass(state, 3, [{ rear: true }]).some((e) => e.type === 'running'));
  // Klepanie Spacji na oślep nie jest szybsze niż czekanie.
  state = hit();
  let taps = 0;
  while (state.players[0]!.stall) pass(state, 1, [{ rear: taps++ % 8 < 4 }]);
  assert.ok(taps > R.stall.ticks * 0.8, `odpalił po ${taps}`);
});

test('Wojna złomów: prąd wyssany do zera też gasi silnik', () => {
  const state = duel([[JEEP, PROD], []], 3.5);
  state.players[1]!.energy = 5;
  assert.ok(pass(state, 30, [{ gas: 1, front: true }]).some((e) => e.type === 'stall' && e.player === 1));
});

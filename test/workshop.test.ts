import assert from 'node:assert/strict';
import { test } from 'node:test';
import { equip } from '../src/net/kits.ts';
import { BOT_SKILLS } from '../src/workshop/data/bots.ts';
import { BAYS, HEAP, SPOTS } from '../src/workshop/data/hall.ts';
import { CAR, PARTS, SLOTS, VEHICLES } from '../src/workshop/data/parts.ts';
import { RULES, TICKS_PER_SECOND } from '../src/workshop/data/rules.ts';
import { NAMES } from '../src/workshop/data/texts.ts';
import { botInput, createBot } from '../src/workshop/sim/bots.ts';
import { CRANK, dist, inHall, isClear, route, settle, standBy } from '../src/workshop/sim/hall.ts';
import { WORKSHOP } from '../src/workshop/sim/online.ts';
import type { GameEvent, Input, WorkshopState } from '../src/workshop/sim/types.ts';
import { bayOf, beatOf, createWorkshop, deedAt, hammerAt, IDLE_INPUT, inReach, isGone, isStunned, isWhole, partTarget, placesOf, sizeOf, slotTarget, socketsOf, spotsOf, step, TARGET, taskOf, wireOf, zoneOf } from '../src/workshop/sim/workshop.ts';

/** Jeden tick, w którym coś robi tylko `player`. Oddaje zdarzenia. */
const tick = (state: WorkshopState, player = 0, input: Partial<Input> = {}): GameEvent[] => {
  step(state, state.players.map((_, id) => (id === player ? { ...IDLE_INPUT, ...input } : IDLE_INPUT)));
  return state.events;
};
const wait = (state: WorkshopState, ticks: number, player = 0, input: Partial<Input> = {}): GameEvent[] => Array.from({ length: ticks }, () => tick(state, player, input)).flat();
function playing(players = 5, seed = 3): WorkshopState {
  const state = createWorkshop(players, seed);
  while (state.phase !== 'play') tick(state);
  return state;
}
const place = (state: WorkshopState, player: number, x: number, y: number) => Object.assign(state.players[player]!, { x, y, vx: 0, vy: 0 });
/** Stawia gracza przy miejscu na część w czyimś pojeździe. */
const standAt = (state: WorkshopState, player: number, car: number, slot: number) => {
  const at = standBy(bayOf(state, car), spotsOf(state)[slot]!);
  place(state, player, at.x, at.y);
};
const looseOf = (state: WorkshopState, car: number) => state.cars[car]!.slots.findIndex((s) => s.on && s.tight < 1);
const missingOf = (state: WorkshopState, car: number) => state.cars[car]!.slots.findIndex((s) => !s.on);
/** Dokręca zaczętą część bez jednej pomyłki. */
function finish(state: WorkshopState, player: number): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < 900; i++) {
    const { job } = state.players[player]!;
    if (job?.kind !== 'work') return events;
    const { tight } = state.cars[player]!.slots[job.slot]!;
    const task = taskOf(spotsOf(state)[job.slot]!.type);
    const wire = wireOf(tight);
    const zone = zoneOf(job.seed, tight);
    const input: Partial<Input> = task === 'turn' ? { work: 0.3 }
      : task === 'hit' ? { use: Math.abs(hammerAt(state.tick + 1, job.at, tight)) < 0.1 }
        : task === 'pump' ? { use: state.tick + 1 - job.at >= beatOf(job.pull) }
        : task === 'wires' ? { use: true, work: socketsOf(job.seed, wire).indexOf(wire) }
          : job.pull < zone + 0.05 ? { hold: true, work: job.pull + 0.05 } : {};
    events.push(...tick(state, player, input));
  }
  throw new Error('nie dokręcone');
}
/** Pojazd z kompletem luźnych części. */
const fill = (state: WorkshopState, car: number, tight = 0) => state.cars[car]!.slots.forEach((s) => Object.assign(s, { on: true, tight }));
const crankAt = (state: WorkshopState, player: number) => {
  const at = inHall(bayOf(state, player), CRANK.x, CRANK.y + 0.7);
  place(state, player, at.x, at.y);
};

test('każdemu brakuje tyle samo małych, średnich i dużych części, a w hali leży ich mniej, niż brakuje', () => {
  for (let seed = 1; seed < 40; seed++) {
    const state = createWorkshop(8, seed);
    for (const car of state.cars) {
      const lost = car.slots.flatMap((s, i) => (s.on ? [] : [sizeOf(spotsOf(state)[i]!.type)]));
      assert.deepEqual([0, 1, 2].map((size) => lost.filter((x) => x === size).length), [...RULES.missing]);
    }
    const missing = new Set(state.cars.flatMap((car) => car.slots.flatMap((s, i) => (s.on ? [] : [spotsOf(state)[i]!.type]))));
    for (const type of missing) assert.ok(state.parts.some((p) => p.type === type), PARTS[type]!.key);
    assert.ok(state.parts.length < 8 * 5);
  }
});

test('części leżą tam, gdzie da się po nie dojść, a po każdą część pojazdu da się stanąć', () => {
  for (const at of SPOTS) {
    const stand = settle(at, RULES.body, () => false);
    assert.ok(dist(stand.x, stand.y, at.x, at.y) <= RULES.reach, JSON.stringify(at));
  }
  for (const bay of BAYS) for (const { slots } of VEHICLES) {
    assert.equal(slots.length, SLOTS);
    assert.deepEqual([0, 1, 2].map((size) => slots.filter((s) => sizeOf(s.type) === size).length), [2, 3, 3]);
    for (const slot of slots) {
      const at = standBy(bay, slot);
      const real = settle(at, RULES.body, () => false);
      const spot = inHall(bay, slot.x, slot.y);
      assert.ok(dist(real.x, real.y, at.x, at.y) < 0.05 && dist(at.x, at.y, spot.x, spot.y) <= RULES.reach);
    }
  }
  assert.equal(new Set(PARTS.map((p) => NAMES[p.key][0])).size, PARTS.length);
});

test('stanowisko jest obrócone, a nie odbite: przód pojazdu patrzy na środek hali', () => {
  for (const bay of BAYS) {
    const front = inHall(bay, 0, CAR.l);
    assert.ok(Math.abs(front.y) < Math.abs(bay.y));
    const [a, b, c] = [inHall(bay, 0, 0), inHall(bay, 1, 0), inHall(bay, 0, 1)];
    assert.equal((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), 1);
  }
});

test('część z podłogi wkłada się tylko tam, gdzie pasuje, a dokręcona daje punkt i nikt jej nie ruszy', () => {
  const state = playing();
  const slot = missingOf(state, 0);
  const { type } = spotsOf(state)[slot]!;
  const part = state.parts.find((p) => p.type === type)!;
  place(state, 0, part.x + 0.8, part.y);
  assert.equal(deedAt(state, 0, partTarget(part.id)), 'pick');
  assert.ok(tick(state, 0, { use: true, target: partTarget(part.id) }).some((e) => e.type === 'pick'));
  assert.equal(state.players[0]!.held, type);
  // Do cudzego pojazdu nic się nie wkłada.
  standAt(state, 0, 1, slot);
  assert.equal(deedAt(state, 0, slotTarget(1, slot)), 'throw');
  standAt(state, 0, 0, slot);
  assert.equal(deedAt(state, 0, slotTarget(0, slot)), 'fit');
  tick(state, 0, { use: true, target: slotTarget(0, slot) });
  assert.equal(state.players[0]!.held, -1);
  assert.ok(finish(state, 0).some((e) => e.type === 'tight'));
  assert.equal(state.players[0]!.points, RULES.points.tight);
  standAt(state, 1, 0, slot);
  place(state, 0, 0, 3);
  // Koło można jeszcze przepompować, ale wykręcić się już nie da.
  assert.equal(deedAt(state, 1, slotTarget(0, slot)), taskOf(spotsOf(state)[slot]!.type) === 'pump' ? 'burst' : null);
});

test('pasującą część wkłada się z większej odległości niż wszystko inne, ale tylko do swojego pojazdu', () => {
  const state = playing();
  const slot = missingOf(state, 0);
  const spot = inHall(bayOf(state, 0), spotsOf(state)[slot]!.x, spotsOf(state)[slot]!.y);
  place(state, 0, spot.x + (RULES.reach + RULES.fitReach) / 2, spot.y);
  assert.equal(inReach(state, 0, slotTarget(0, slot)), false);
  state.players[0]!.held = spotsOf(state)[slot]!.type;
  assert.equal(deedAt(state, 0, slotTarget(0, slot)), 'fit');
  const theirs = inHall(bayOf(state, 1), spotsOf(state)[slot]!.x, spotsOf(state)[slot]!.y);
  place(state, 0, theirs.x + (RULES.reach + RULES.fitReach) / 2, theirs.y);
  assert.equal(inReach(state, 0, slotTarget(1, slot)), false);
});

test('każdą z pięciu robótek da się zrobić, a pomyłka tylko zabiera czas', () => {
  for (const task of ['turn', 'hit', 'wires', 'pull', 'pump']) {
    let state = playing();
    let slot = -1;
    for (let seed = 1; slot < 0; seed++) {
      state = playing(5, seed);
      slot = state.cars[0]!.slots.findIndex((s, i) => s.on && taskOf(spotsOf(state)[i]!.type) === task);
    }
    standAt(state, 0, 0, slot);
    tick(state, 0, { use: true, target: slotTarget(0, slot) });
    const { job } = state.players[0]!;
    assert.equal(job?.kind, 'work');
    if (job?.kind !== 'work') return;
    const before = state.tick;
    if (task === 'wires') {
      assert.deepEqual([...socketsOf(job.seed, 0)].sort(), [0, 1, 2, 3]);
      assert.equal(tick(state, 0, { use: true, work: (socketsOf(job.seed, 0).indexOf(0) + 1) % 4 })[0]!.type, 'slip');
    }
    if (task === 'pump') assert.equal(tick(state, 0, { use: true })[0]!.type, 'slip');
    if (task === 'pull') assert.equal(tick(state, 0, { hold: true, work: 1.2 })[0]!.type, 'slip');
    if (task === 'hit') {
      while (Math.abs(hammerAt(state.tick + 1, job.at, 0)) < 0.6) tick(state);
      assert.equal(tick(state, 0, { use: true })[0]!.type, 'slip');
    }
    assert.equal(state.cars[0]!.slots[slot]!.tight, 0);
    finish(state, 0);
    assert.equal(state.cars[0]!.slots[slot]!.tight, 1);
    assert.ok(state.tick - before < 6 * TICKS_PER_SECOND, task);
  }
});

test('cudze napompowane koło można przepompować, aż pęknie, ale tylko raz na rundę', () => {
  let state = playing();
  for (let seed = 1; state.vehicles[0] === 2; seed++) state = playing(5, seed);
  const slot = spotsOf(state).findIndex((s) => taskOf(s.type) === 'pump');
  const car = state.cars[1]!;
  Object.assign(car.slots[slot]!, { on: true, tight: 1 });
  standAt(state, 0, 1, slot);
  state.players[0]!.held = -1;
  place(state, 1, state.players[0]!.x + 0.8, state.players[0]!.y);
  const points = state.players[0]!.points;
  tick(state, 0, { use: true, target: slotTarget(1, slot) });
  const events: GameEvent[] = [];
  for (let i = 0; i < 900 && state.players[0]!.job?.kind === 'burst'; i++) {
    const { job } = state.players[0]!;
    events.push(...tick(state, 0, { use: job?.kind === 'burst' && state.tick + 1 - job.at >= beatOf(job.pull) }));
  }
  assert.equal(events.filter((e) => e.type === 'puff').length, RULES.burst.times);
  assert.ok(events.some((e) => e.type === 'burst' && e.whom === 1));
  assert.ok(events.some((e) => e.type === 'bonk' && e.whom === 1 && e.with === 'burst'));
  assert.equal(state.players[0]!.points, points + RULES.points.burst);
  assert.equal(car.slots[slot]!.on, false);
  // Nowe koło jest już bezpieczne.
  Object.assign(car.slots[slot]!, { on: true, tight: 1 });
  assert.equal(deedAt(state, 0, slotTarget(1, slot)), null);
});

test('z niedopompowanego cudzego koła powietrze samo schodzi', () => {
  let state = playing();
  for (let seed = 1; state.vehicles[0] === 2; seed++) state = playing(5, seed);
  const slot = spotsOf(state).findIndex((s) => taskOf(s.type) === 'pump');
  Object.assign(state.cars[1]!.slots[slot]!, { on: true, tight: 1, over: 0.5 });
  wait(state, 7 * TICKS_PER_SECOND);
  assert.equal(state.cars[1]!.slots[slot]!.over, 0);
});

test('luźną część wykręca się koledze, a za włożenie jej u siebie jest dodatkowy punkt', () => {
  const state = playing();
  // Część, której brakuje złodziejowi, a kolega ma ją luźną.
  const slot = state.cars[0]!.slots.findIndex((s, i) => !s.on && state.cars.some((car, k) => k && car.slots[i]!.on));
  const whose = state.cars.findIndex((car, k) => k && car.slots[slot]!.on);
  place(state, whose, 0, 3);
  standAt(state, 0, whose, slot);
  const target = slotTarget(whose, slot);
  assert.equal(deedAt(state, 0, target), 'steal');
  tick(state, 0, { use: true, hold: true, target });
  // Kto puści przycisk, ten zaczyna od nowa.
  wait(state, 20, 0, { hold: true });
  tick(state);
  assert.equal(state.players[0]!.job, null);
  tick(state, 0, { use: true, hold: true, target });
  assert.ok(wait(state, RULES.steal.ticks, 0, { hold: true }).some((e) => e.type === 'stolen' && e.whom === whose));
  assert.equal(state.cars[whose]!.slots[slot]!.on, false);
  assert.equal(state.players[0]!.held, spotsOf(state)[slot]!.type);
  standAt(state, 0, 0, slot);
  assert.ok(tick(state, 0, { use: true, target: slotTarget(0, slot) }).some((e) => e.type === 'loot'));
  assert.equal(state.players[0]!.points, RULES.points.stolen);
});

test('części, którą ktoś właśnie dokręca, nie da się wykręcić', () => {
  const state = playing();
  const slot = looseOf(state, 1);
  standAt(state, 1, 1, slot);
  standAt(state, 0, 1, slot);
  tick(state, 1, { use: true, target: slotTarget(1, slot) });
  assert.equal(state.players[1]!.job?.kind, 'work');
  assert.equal(deedAt(state, 0, slotTarget(1, slot)), null);
});

test('klucz w głowę przerywa kradzież i wytrąca część z rąk, a potem jest chwila spokoju', () => {
  const state = playing();
  const slot = looseOf(state, 1);
  standAt(state, 0, 1, slot);
  tick(state, 0, { use: true, hold: true, target: slotTarget(1, slot) });
  const thief = state.players[0]!;
  thief.held = 0;
  const count = state.parts.length;
  place(state, 1, thief.x + 0.9, thief.y);
  step(state, state.players.map((_, id) => (id === 1 ? { ...IDLE_INPUT, lookX: -1, swing: true } : id === 0 ? { ...IDLE_INPUT, hold: true } : IDLE_INPUT)));
  assert.ok(state.events.some((e) => e.type === 'bonk' && e.whom === 0));
  assert.ok(isStunned(state, thief) && !thief.job && thief.held === -1 && state.parts.length === count + 1);
  place(state, 1, thief.x + 0.9, thief.y);
  while (state.tick < state.players[1]!.swingReady) tick(state);
  assert.ok(state.tick < thief.mercyUntil);
  assert.ok(!tick(state, 1, { lookX: -1, swing: true }).some((e) => e.type === 'bonk'));
});

test('rzucona część leci, a trafiony staje', () => {
  const state = playing();
  state.players.forEach((_, i) => place(state, i, -11 + i * 1.5, 9));
  place(state, 0, -4, 3);
  place(state, 1, -1.5, 3);
  Object.assign(state.players[0]!, { held: PARTS.findIndex((p) => p.key === 'bolt') });
  tick(state, 0, { lookX: 1, use: true });
  assert.ok(wait(state, 40).some((e) => e.type === 'bonk' && e.whom === 1 && e.with === 'part'));
  assert.ok(state.parts.every((p) => !p.vx && !p.vy));
});

test('w złomie zawsze znajdzie się coś, czego brakuje, tylko trwa to długo', () => {
  const state = playing();
  place(state, 0, HEAP.x, HEAP.y + HEAP.r + 0.8);
  tick(state, 0, { use: true, hold: true, target: TARGET.heap });
  wait(state, RULES.dig.ticks - 2, 0, { hold: true });
  assert.equal(state.players[0]!.held, -1);
  wait(state, 3, 0, { hold: true });
  const { held } = state.players[0]!;
  assert.ok(state.cars[0]!.slots.some((s, i) => !s.on && spotsOf(state)[i]!.type === held));
});

test('korba działa dopiero przy komplecie, a pierwszy silnik zostawia reszcie dwadzieścia sekund', () => {
  const state = playing();
  crankAt(state, 0);
  assert.equal(deedAt(state, 0, TARGET.crank), null);
  fill(state, 0);
  assert.ok(isWhole(state.cars[0]!));
  tick(state, 0, { use: true, hold: true, target: TARGET.crank });
  const events = wait(state, RULES.crank.ticks, 0, { hold: true });
  assert.ok(events.some((e) => e.type === 'leave' && e.place === 1 && e.lost === SLOTS) && events.some((e) => e.type === 'rush'));
  assert.equal(state.players[0]!.points, RULES.points.engine[0]);
  assert.ok(state.phaseEndsAt - state.tick <= RULES.rushTicks);
  // Po odjeździe miejsce jest puste i nie ma z czego kraść.
  assert.ok(isGone(state, 0));
  const { x, y } = bayOf(state, 0);
  place(state, 0, x, y);
  tick(state);
  assert.ok(dist(state.players[0]!.x, state.players[0]!.y, x, y) < 0.1);
  standAt(state, 1, 0, 0);
  assert.equal(deedAt(state, 1, slotTarget(0, 0)), null);
});

test('w drugiej rundzie jest inny pojazd, a kto stał bliżej sterty, stoi dalej', () => {
  for (let seed = 1; seed < 12; seed++) {
    const state = createWorkshop(8, seed);
    const before = state.players.map((p) => BAYS[p.bay]!.inner);
    const first = state.vehicles[0];
    while (state.round === 0) tick(state);
    assert.notEqual(state.vehicles[state.round], first);
    assert.deepEqual(state.players.map((p) => BAYS[p.bay]!.inner), before.map((inner) => !inner));
    assert.equal(new Set(state.players.map((p) => p.bay)).size, 8);
  }
});

test('szukanie drogi omija pojazdy i stertę', () => {
  const from = inHall(BAYS[0]!, -1.6, 0);
  const to = inHall(BAYS[7]!, 1.6, 0);
  let at = { x: from.x, y: from.y };
  let left = Infinity;
  for (let i = 0; i < 20 && dist(at.x, at.y, to.x, to.y) > 0.01; i++) {
    const next = route(at.x, at.y, to.x, to.y);
    assert.ok(isClear(at.x, at.y, next.x, next.y) && next.far < left);
    left = next.far;
    at = { x: next.x, y: next.y };
  }
  assert.ok(dist(at.x, at.y, to.x, to.y) < 0.01);
});

test('taśma przyspiesza dokręcanie i spowalnia chodzenie, a po grochówce stoi się na początku każdej rundy', () => {
  const run = (kits: { gear: boolean; soup: number }[]) => {
    const rules = equip(WORKSHOP, kits);
    const state = rules.create(4, 3);
    while (state.phase !== 'play') rules.step(state, []);
    const start = { ...state.players[0]! };
    for (let i = 0; i < 60; i++) rules.step(state, [{ ...IDLE_INPUT, moveY: -bayOf(state, 0).side }]);
    return { state, rules, far: dist(start.x, start.y, state.players[0]!.x, state.players[0]!.y) };
  };
  const [plain, tape, soup] = [run([]), run([{ gear: true, soup: 0 }]), run([{ gear: false, soup: 1 }])];
  assert.ok(tape.far < plain.far * 0.95);
  assert.ok(soup.far < 0.01);
  while (soup.state.round === 0 || soup.state.phase !== 'play') soup.rules.step(soup.state, []);
  assert.ok(isStunned(soup.state, soup.state.players[0]!));
  const work = (state: WorkshopState) => {
    const slot = state.cars[0]!.slots.findIndex((s, i) => s.on && s.tight < 1 && taskOf(spotsOf(state)[i]!.type) === 'turn');
    if (slot < 0) return null;
    standAt(state, 0, 0, slot);
    tick(state, 0, { use: true, target: slotTarget(0, slot) });
    const from = state.tick;
    finish(state, 0);
    return state.tick - from;
  };
  const [slow, fast] = [work(plain.state), work(tape.state)];
  assert.ok(slow && fast && fast < slow * 0.75);
});

test('warsztat: stan i rozkazy przechodzą przez JSON, a partia jest powtarzalna', () => {
  const play = (copy: boolean) => {
    let state = createWorkshop(6, 77);
    const minds = state.players.map((_, i) => createBot(BOT_SKILLS.normal, i + 1));
    for (let i = 0; i < 4000; i++) {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      if (copy && i % 500 === 0) state = JSON.parse(JSON.stringify(state)) as WorkshopState;
    }
    return JSON.stringify(state);
  };
  assert.equal(play(true), play(false));
});

test('boty same kończą partię, wyjeżdżają i kradną', () => {
  const state = createWorkshop(8, 5);
  const minds = state.players.map((_, i) => createBot(BOT_SKILLS.hard, i + 1));
  const seen = new Set<string>();
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    for (const e of state.events) seen.add(e.type);
    for (const p of state.players) assert.ok(Number.isFinite(p.x + p.y));
  }
  for (const type of ['pick', 'fit', 'tight', 'stolen', 'loot', 'dug', 'bonk', 'leave', 'rush', 'tally']) assert.ok(seen.has(type), type);
  assert.ok(state.tick < 220 * TICKS_PER_SECOND);
  assert.equal(Math.min(...placesOf(state)), 1);
});

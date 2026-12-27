import assert from 'node:assert/strict';
import { test } from 'node:test';
import { equip } from '../src/net/kits.ts';
import { BOT_SKILLS } from '../src/smuggle/data/bots.ts';
import { BOTTLES, CASE, RULES, TURNS } from '../src/smuggle/data/rules.ts';
import { HEAP, THINGS } from '../src/smuggle/data/things.ts';
import { botInput, createBot } from '../src/smuggle/sim/bots.ts';
import { bottlesOf, canCheck, clarityOf, createSmuggle, IDLE_INPUT, NOBODY, ownerOf, packedOf, placesOf, settle, SLOTS, spotOf, step, thingOf, turnOf } from '../src/smuggle/sim/smuggle.ts';
import { SMUGGLE } from '../src/smuggle/sim/online.ts';
import type { Input, SmuggleState } from '../src/smuggle/sim/types.ts';

const nothing = (state: SmuggleState): Input[] => state.players.map(() => ({ ...IDLE_INPUT, turn: turnOf(state) }));
const order = (state: SmuggleState, orders: Readonly<Record<number, Partial<Input>>>): Input[] => nothing(state).map((idle, id) => ({ ...idle, ...orders[id] }));
const until = (state: SmuggleState, done: () => boolean): void => {
  for (let i = 0; i < 30000 && !done(); i++) step(state, nothing(state));
  assert.ok(done());
};
const put = (slot: number, x = 30, y = 20, angle = 0): Partial<Input> => ({ place: true, inside: true, slot, x, y, angle });

/** Partia zatrzymana na pierwszej walizce z pełnym obrazem. `loads` to liczba butelek kolejnych graczy, a walizki jadą po numerach. */
function lineUp(loads: readonly number[], prepare?: (state: SmuggleState) => void): SmuggleState {
  const state = createSmuggle(loads.length, 3);
  prepare?.(state);
  until(state, () => state.phase === 'pack');
  for (let slot = 0; slot < BOTTLES; slot++) step(state, order(state, Object.fromEntries(loads.flatMap((n, id) => (slot < n ? [[id, put(slot, 30, 8 + slot * 12)]] : [])))));
  until(state, () => state.phase === 'scan');
  state.queue = loads.map((_, id) => id);
  until(state, () => state.tick >= state.phaseAt + RULES.enterTicks);
  return state;
}
const hit = (state: SmuggleState, ...players: number[]): void => step(state, order(state, Object.fromEntries(players.map((id) => [id, { hit: true, show: turnOf(state) }]))));
const money = (state: SmuggleState) => state.players.map((p) => p.money);

test('butelka, która przejedzie, płaci właścicielowi', () => {
  const state = lineUp([2, 0, 1]);
  until(state, () => state.phase === 'verdict');
  assert.deepEqual(state.events, [{ type: 'pass', player: 0, bottles: 2 }]);
  assert.deepEqual(money(state), [60, 0, 0]);
  assert.deepEqual([state.players[0]!.bottles, state.players[0]!.runs], [2, 1]);
});

test('kto znajdzie bimber, dostaje nagrodę, a kto trafi na pustą walizkę, płaci właścicielowi', () => {
  const caught = lineUp([3, 0, 0]);
  hit(caught, 2);
  assert.deepEqual(caught.events, [{ type: 'check', player: 2, whom: 0, bottles: 3 }]);
  assert.deepEqual(money(caught), [0, 0, 30]);
  assert.deepEqual([caught.players[2]!.checks, caught.players[2]!.found], [RULES.checks - 1, 1]);
  const empty = lineUp([0, 3, 0]);
  hit(empty, 1);
  assert.deepEqual(money(empty), [60, -60, 0]);
  assert.equal(empty.players[1]!.fooled, 1);
});

test('walizkę otwiera tylko pierwszy, a gdy zdążyło dwoje naraz, rozstrzyga los', () => {
  const state = lineUp([1, 0, 0, 0]);
  hit(state, 3);
  hit(state, 1, 2);
  assert.equal(state.by, 3);
  assert.deepEqual(state.players.map((p) => p.checks), [3, 3, 3, 2]);
  const winners = new Set<number>();
  for (let rng = 1; rng < 40; rng++) {
    const tie = lineUp([1, 0, 0, 0]);
    tie.rng = rng * 7919;
    hit(tie, 1, 2);
    winners.add(tie.by);
  }
  assert.deepEqual([...winners].sort(), [1, 2]);
});

test('własnej walizki nie da się skontrolować, a kopnąć w maszynę można raz i tylko przy swojej', () => {
  const state = lineUp([1, 0]);
  hit(state, 0);
  assert.deepEqual(state.events, [{ type: 'kick', player: 0 }]);
  hit(state, 0);
  assert.deepEqual(state.events, []);
  assert.equal(state.by, NOBODY);
  assert.deepEqual(money(state), [0, 0]);
});

test('kontrole się kończą, wracają w następnej rundzie, a bez nich walizki jadą szybciej', () => {
  const state = lineUp([1, 1, 1, 1, 0]);
  for (let i = 0; i < RULES.checks; i++) {
    until(state, () => canCheck(state, 4));
    hit(state, 4);
    until(state, () => state.phase === 'scan' && state.at === i + 1);
  }
  assert.equal(state.players[4]!.checks, 0);
  hit(state, 4);
  assert.equal(state.phase, 'scan');
  for (const p of state.players) p.checks = 0;
  step(state, nothing(state));
  assert.ok(state.phaseEndsAt - state.tick <= RULES.hurryTicks);
  until(state, () => state.round === 1);
  assert.deepEqual(state.players.map((p) => p.checks), state.players.map(() => RULES.checks));
  assert.ok(state.players.every((p) => packedOf(p) === 0));
});

test('w trzeciej rundzie wszystko jest podwójne', () => {
  for (const rates of [RULES.bottle, RULES.find, RULES.fine]) assert.deepEqual([rates[1], rates[2]], [rates[0], rates[0]! * 2]);
  assert.equal(RULES.packTicks.length, RULES.rounds);
  assert.equal(RULES.scanTicks.length, RULES.rounds);
});

test('spóźniony rozkaz z pakowania albo z poprzedniej walizki nic nie robi', () => {
  const state = lineUp([1, 1, 0]);
  const late = turnOf(state);
  until(state, () => state.phase === 'scan' && state.at === 1);
  step(state, order(state, { 2: { hit: true, show: late } }));
  assert.equal(state.by, NOBODY);
  step(state, order(state, { 0: { ...put(2), turn: 1 } }));
  assert.equal(bottlesOf(state.players[0]!), 1);
});

test('walizka mieści siedem rzeczy, a wyjęcie robi miejsce', () => {
  const state = createSmuggle(2, 5);
  until(state, () => state.phase === 'pack');
  for (let slot = 0; slot < SLOTS; slot++) step(state, order(state, { 0: put(slot) }));
  assert.equal(packedOf(state.players[0]!), RULES.room);
  assert.equal(state.players[0]!.places[RULES.room]!.inside, false);
  step(state, order(state, { 0: { ...put(0), inside: false } }));
  step(state, order(state, { 0: put(RULES.room) }));
  assert.equal(state.players[0]!.places[RULES.room]!.inside, true);
  // Przełożenie rzeczy, która już tam jest, zawsze się udaje.
  step(state, order(state, { 0: put(RULES.room, 12, 14, 5) }));
  assert.equal(state.players[0]!.places[RULES.room]!.angle, 5);
});

test('gdy wszyscy są gotowi, nie czeka się do końca', () => {
  const state = createSmuggle(3, 5);
  until(state, () => state.phase === 'pack');
  step(state, order(state, { 0: { ready: true }, 1: { ready: true } }));
  assert.ok(state.phaseEndsAt - state.tick > 1000);
  step(state, order(state, { 2: { ready: true } }));
  assert.equal(state.phaseEndsAt - state.tick, RULES.settleTicks);
});

test('każda rzecz mieści się w walizce w każdym obrocie i nic z niej nie wystaje', () => {
  for (const thing of THINGS) {
    for (let angle = 0; angle < TURNS; angle++) {
      for (const [x, y] of [[-50, -50], [200, 200], [30, 20]] as const) {
        const at = { ...settle(thing, x, y, angle), angle };
        assert.ok(Number.isInteger(at.x) && Number.isInteger(at.y));
        for (const [dx, dy, r] of thing.dots) {
          const spot = spotOf(at, dx, dy);
          assert.ok(spot.x - r > -1.01 && spot.x + r < CASE.w + 1.01 && spot.y - r > -1.01 && spot.y + r < CASE.h + 1.01, `${thing.name}, obrót ${angle}`);
        }
      }
    }
  }
});

test('obrót o ćwierć i o pół zgadza się z tym, co widać', () => {
  const close = (a: { x: number; y: number }, x: number, y: number) => assert.ok(Math.abs(a.x - x) < 1e-9 && Math.abs(a.y - y) < 1e-9);
  const at = (angle: number) => spotOf({ x: 0, y: 0, angle }, 10, 0);
  close(at(0), 10, 0);
  close(at(6), 0, 10);
  close(at(12), -10, 0);
  close(at(18), 0, -10);
  for (let angle = 0; angle < TURNS; angle++) {
    const { x, y } = at(angle);
    assert.ok(Math.abs(x * x + y * y - 100) < 1e-9);
  }
});

test('metal chowa butelkę, kapcie tylko ją przyciemniają, a goła jest widoczna w całości', () => {
  const state = createSmuggle(2, 1);
  const find = (key: string) => THINGS.findIndex((t) => t.key === key);
  state.piles[0] = [find('helmet'), find('slippers'), 3, 4, 5, 6, 7, 8];
  const places = state.players[0]!.places;
  Object.assign(places[0]!, { inside: true, x: 30, y: 20 });
  assert.equal(clarityOf(state, places, 0), 1);
  Object.assign(places[BOTTLES + 1]!, { inside: true, x: 30, y: 25 });
  const soft = clarityOf(state, places, 0);
  assert.ok(soft > 0.4 && soft < 0.9, `pod kapciami ${soft}`);
  Object.assign(places[BOTTLES + 1]!, { inside: false });
  Object.assign(places[BOTTLES]!, { inside: true, x: 30, y: 20 });
  assert.ok(clarityOf(state, places, 0) < 0.12);
});

test('na każdym stosie jest ten sam układ grup, bez powtórek, i co rundę leży co innego', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { piles } = createSmuggle(5, seed);
    for (const pile of piles) {
      assert.equal(pile.length, SLOTS - BOTTLES);
      assert.equal(new Set(pile).size, pile.length);
      let at = 0;
      for (const { from, take } of HEAP) for (const thing of pile.slice(at, (at += take))) assert.ok(from.includes(thing));
    }
    assert.equal(new Set(piles.map((pile) => pile.join())).size, piles.length);
  }
});

test('podwójne dno ratuje jedną butelkę, ale zabiera jedno miejsce', () => {
  const state = lineUp([2, 0], (s) => SMUGGLE.outfit(s, 0));
  hit(state, 1);
  assert.deepEqual(money(state), [30, 30]);
  const small = createSmuggle(2, 5);
  SMUGGLE.outfit(small, 0);
  until(small, () => small.phase === 'pack');
  for (let slot = 0; slot < SLOTS; slot++) step(small, order(small, { 0: put(slot), 1: put(slot) }));
  assert.deepEqual(small.players.map(packedOf), [RULES.room - 1, RULES.room]);
});

test('po zepsutej grochówce później siada się do pakowania i w tej rundzie nie ma kontroli', () => {
  const state = equip(SMUGGLE, [{ gear: false, soup: 1 }, { gear: false, soup: 0 }]).create(2, 9);
  until(state, () => state.phase === 'pack');
  step(state, order(state, { 0: put(0), 1: put(0) }));
  assert.deepEqual(state.players.map(packedOf), [0, 1]);
  assert.deepEqual(state.players.map((p) => p.checks), [0, RULES.checks]);
  until(state, () => state.tick >= state.phaseAt + RULES.sickTicks);
  step(state, order(state, { 0: put(0) }));
  assert.equal(packedOf(state.players[0]!), 1);
  until(state, () => state.round === 1);
  assert.equal(state.players[0]!.checks, RULES.checks);
});

test('partia botów kończy się w rozsądnym czasie, a to samo ziarno daje to samo', () => {
  const play = () => {
    const state = createSmuggle(8, 77);
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS.normal, id + 3));
    const seen: { packed: number; checks: number } = { packed: 0, checks: 0 };
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      for (const e of state.events) {
        if (e.type === 'scan') seen.packed += Number(packedOf(state.players[e.player]!) >= 3);
        if (e.type === 'check') seen.checks++;
      }
    }
    return { state, seen };
  };
  const { state, seen } = play();
  assert.deepEqual(play().state, state);
  assert.equal(seen.packed, 24);
  assert.ok(seen.checks > 5);
  assert.ok(state.tick < 240 * 60, `${state.tick / 60} s`);
  assert.ok(placesOf(state).includes(1));
});

test('bot nie zagląda do walizki: butelki schowanej pod hełmem nie kontroluje częściej niż czegokolwiek innego', () => {
  const checked = (slots: readonly number[]) => {
    let hits = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const state = createSmuggle(2, 1);
      state.piles[0]![0] = THINGS.findIndex((t) => t.key === 'helmet');
      Object.assign(state, { phase: 'scan', phaseAt: 0, phaseEndsAt: 400, tick: RULES.enterTicks + 5, queue: [0, 1] });
      for (const slot of [BOTTLES, ...slots]) Object.assign(state.players[0]!.places[slot]!, { inside: true, x: 30, y: 20 });
      state.players[1]!.checks = 3;
      const mind = createBot(BOT_SKILLS.hard, seed * 31);
      for (; state.tick < 380 && !hits; state.tick++) if (botInput(mind, state, 1).hit) hits++;
    }
    return hits;
  };
  assert.equal(ownerOf({ queue: [0, 1], at: 0 }), 0);
  assert.equal(thingOf(createSmuggle(2, 1), 0).key, 'booze');
  const [booze, other] = [checked([0]), checked([BOTTLES + 3])];
  assert.ok(Math.abs(booze - other) <= 6 && booze < 20, `${booze} i ${other} na 200`);
});

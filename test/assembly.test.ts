import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/assembly/data/bots.ts';
import { BARREL, STOCK, TYPES } from '../src/assembly/data/parts.ts';
import { RULES } from '../src/assembly/data/rules.ts';
import { angleFor, BULLET, createAssembly, fits, IDLE_INPUT, isAlive, isArmed, isHidden, isWhole, moveOf, placesOf, slideAt, step, twistOf, typeOf } from '../src/assembly/sim/assembly.ts';
import { botInput, createBot } from '../src/assembly/sim/bots.ts';
import { ASSEMBLY } from '../src/assembly/sim/online.ts';
import type { AssemblyState, GameEvent, Input } from '../src/assembly/sim/types.ts';
import { equip } from '../src/net/kits.ts';

const nothing = (state: AssemblyState): Input[] => state.players.map(() => IDLE_INPUT);
/** Jeden tick, w którym rusza się tylko `player`. Oddaje zdarzenia. */
const tick = (state: AssemblyState, player = 0, input: Partial<Input> = {}): GameEvent[] => {
  step(state, nothing(state).map((idle, id) => (id === player ? { ...idle, ...input } : idle)));
  return state.events;
};
const wait = (state: AssemblyState, ticks: number, input: Partial<Input> = {}, player = 0): GameEvent[] => Array.from({ length: ticks }, () => tick(state, player, input)).flat();
const until = (state: AssemblyState, done: () => boolean): void => {
  for (let i = 0; i < 30000 && !done(); i++) step(state, nothing(state));
  assert.ok(done());
};
/** Partia, w której już się składa. Druga i dalsze rundy mają utrudnienia, więc zwykle bierzemy pierwszą. */
function ready(players = 5, seed = 3, round = 0): AssemblyState {
  const state = createAssembly(players, seed);
  until(state, () => state.phase === 'build' && state.round === round);
  return state;
}
const real = (state: AssemblyState): number[] => state.parts.flatMap((part, i) => (part.fake ? [] : [i]));

/** Robi to, czego chce ruch, aż część siądzie. */
function fasten(state: AssemblyState, player: number): void {
  const { bench } = state.players[player]!;
  for (let i = 0; i < 1200 && bench.work; i++) {
    const { work } = bench;
    const move = moveOf(state.parts[work.part]!);
    if (move === 'screw') tick(state, player, { crank: RULES.screw.most });
    if (move === 'spring') tick(state, player, { press: work.amount < 0.85 });
    if (move === 'slide') tick(state, player, { hit: Math.abs(slideAt(state.tick + 1, work)) < 0.1 && state.tick > work.at + RULES.slide.miss });
    if (move === 'fist') tick(state, player, { hit: state.tick - work.at > RULES.fist.gap });
  }
  assert.equal(bench.work, null);
}
function mount(state: AssemblyState, player: number, part: number): void {
  const { bench } = state.players[player]!;
  tick(state, player, { pick: true, part });
  while (bench.turns[part]) tick(state, player, { right: true });
  tick(state, player, { put: true, stack: typeOf(state.parts[part]!).stack });
  assert.equal(bench.work?.part, part, 'część nie weszła');
  fasten(state, player);
}
function build(state: AssemblyState, player: number, swap: Record<number, number> = {}): void {
  const { bench } = state.players[player]!;
  while (!isWhole(state, bench)) {
    const next = real(state).find((i) => !bench.on.includes(i) && !bench.on.includes(swap[i] ?? -1) && fits(state, bench, i))!;
    mount(state, player, swap[next] ?? next);
  }
  tick(state, player, { pick: true, part: BULLET });
  tick(state, player, { put: true });
  assert.ok(isArmed(state.players[player]!));
}

test('wszyscy dostają te same części tak samo pomieszane, a lufa i kolba są w każdej broni', () => {
  for (let seed = 0; seed < 60; seed++) {
    const state = createAssembly(8, seed);
    const { parts, size, players, stain } = state;
    assert.equal(size, RULES.rounds[0]);
    assert.equal(parts.length, size + RULES.fakes);
    for (const type of [BARREL, STOCK]) assert.ok(parts.slice(0, size).some((part) => part.type === type));
    assert.equal(new Set(parts.slice(0, size).map((part) => part.type)).size, size);
    for (const p of players) assert.deepEqual(p.bench, players[0]!.bench);
    // Fałszywa część zawsze ma bliźniaka, a instrukcja akurat jego zasłania.
    const fake = parts.at(-1)!;
    const twin = parts.findIndex((part) => !part.fake && part.type === fake.type);
    assert.notEqual(parts[twin]!.variant, fake.variant);
    assert.ok(stain.includes(twin));
    assert.equal(new Set(stain).size, RULES.stain);
  }
});

test('broń co rundę jest inna, a każde utrudnienie trafia się najwyżej raz', () => {
  for (let seed = 0; seed < 30; seed++) {
    const { barrels, twists } = createAssembly(5, seed);
    assert.equal(new Set(barrels).size, RULES.rounds.length);
    assert.equal(twists[0], null);
    assert.equal(new Set(twists).size, RULES.rounds.length);
  }
  const state = createAssembly(5, 1);
  const seen: number[] = [];
  while (state.phase !== 'over') {
    tick(state);
    if (state.events.some((e) => e.type === 'show')) seen.push(state.parts[0]!.variant);
  }
  assert.deepEqual(seen, state.barrels);
});

test('część wchodzi tylko z dobrej strony, dobrze obrócona i we właściwej kolejności', () => {
  const state = ready();
  const { bench } = state.players[0]!;
  const barrel = 0;
  const stack = TYPES[BARREL]!.stack;
  // Złe gniazdo.
  tick(state, 0, { pick: true, part: barrel });
  bench.turns[barrel] = 0;
  assert.ok(tick(state, 0, { put: true, stack: 2 }).some((e) => e.type === 'clank'));
  assert.equal(bench.held, barrel);
  // Po pomyłce ręce chwilę bolą.
  tick(state, 0, { put: true, stack });
  assert.equal(bench.work, null);
  wait(state, RULES.clankTicks);
  // Zły obrót.
  bench.turns[barrel] = 1;
  assert.ok(tick(state, 0, { put: true, stack }).some((e) => e.type === 'clank'));
  wait(state, RULES.clankTicks);
  tick(state, 0, { left: true });
  assert.equal(bench.turns[barrel], 0);
  // Sprężyna siedzi pod lufą, więc musi wejść pierwsza.
  state.parts = [{ type: BARREL, variant: 0, fake: false }, { type: STOCK, variant: 0, fake: false }, { type: 0, variant: 0, fake: false }, ...state.parts.slice(3)];
  assert.equal(fits(state, bench, barrel), false);
  assert.equal(fits(state, bench, 2), true);
  bench.on = [2];
  assert.equal(fits(state, bench, barrel), true);
  bench.on = [barrel];
  assert.equal(fits(state, bench, 2), false);
});

test('każdy ruch mocuje się po swojemu', () => {
  for (let seed = 1, seen = new Set<string>(); seen.size < 4; seed++) {
    const state = ready(3, seed);
    for (const part of state.parts) if (!part.fake) seen.add(moveOf(part));
    build(state, 0);
    assert.equal(state.players[0]!.bench.on.length, state.size);
  }
});

test('zamocowaną część da się zdjąć, dopóki nic na niej nie siedzi', () => {
  const state = ready();
  state.parts = [{ type: BARREL, variant: 0, fake: false }, { type: STOCK, variant: 0, fake: false }, { type: 2, variant: 0, fake: false }, ...state.parts.slice(3)];
  const { bench } = state.players[0]!;
  bench.on = [0, 2];
  tick(state, 0, { pick: true, part: 0 });
  assert.equal(bench.held, -1);
  tick(state, 0, { pick: true, part: 2 });
  assert.equal(bench.held, 2);
  assert.deepEqual(bench.on, [0]);
});

test('przeciągnięta sprężyna leci w twarz sąsiadowi, a za wcześnie puszczona nic nie robi', () => {
  const state = ready();
  const { bench } = state.players[0]!;
  const coil = state.parts.findIndex((_, i) => i >= state.size - 1);
  state.parts[coil] = { type: 0, variant: 0, fake: false };
  bench.work = { part: coil, since: state.tick, amount: 0, at: 0 };
  wait(state, 20, { press: true });
  tick(state);
  assert.equal(bench.work?.amount, 0);
  const events = wait(state, 90, { press: true });
  const hit = events.find((e) => e.type === 'spring');
  assert.ok(hit && [1, 4].includes(hit.at));
  assert.ok(state.players[hit.at]!.blindUntil > state.tick);
  assert.equal(bench.work, null);
  assert.ok(!bench.on.includes(coil));
});

test('kto bije w kolbę za szybko, ten trafia w palec', () => {
  const state = ready();
  mountStock(state);
  const { bench } = state.players[0]!;
  tick(state, 0, { hit: true });
  assert.equal(bench.work!.amount, 1);
  const events = tick(state, 0, { hit: true });
  assert.ok(events.some((e) => e.type === 'work' && !e.good));
  assert.equal(bench.work!.amount, 1);
  tick(state, 0, { hit: true });
  assert.equal(bench.work!.amount, 1);
});
function mountStock(state: AssemblyState): void {
  const { bench } = state.players[0]!;
  tick(state, 0, { pick: true, part: 1 });
  bench.turns[1] = 0;
  tick(state, 0, { put: true, stack: 2 });
  assert.equal(moveOf(state.parts[bench.work!.part]!), 'fist');
}

test('kto złożył, ten ma pięć sekund i jeden strzał', () => {
  const state = ready();
  build(state, 0);
  const [me, other] = state.players as [typeof state.players[0], typeof state.players[0]];
  assert.equal(me!.points, RULES.points.built);
  // Broń trzeba najpierw podnieść.
  tick(state, 0, { aim: 1, fire: true });
  assert.ok(isAlive(other!));
  wait(state, RULES.aim.raise, { aim: 1 });
  assert.ok(tick(state, 0, { aim: 1, fire: true }).some((e) => e.type === 'shot' && e.hit));
  assert.equal(other!.by, 0);
  assert.equal(me!.points, RULES.points.built + RULES.points.shot);
  tick(state, 0, { aim: 2, fire: true });
  assert.ok(isAlive(state.players[2]!));

  const late = ready();
  build(late, 0);
  assert.ok(wait(late, RULES.aim.raise + RULES.aim.ticks + 2, { aim: 1 }).some((e) => e.type === 'wasted'));
  tick(late, 0, { aim: 1, fire: true });
  assert.ok(isAlive(late.players[1]!));
});

test('pod stołem kula nie sięga, ale długo się tam nie wytrzyma i nic się nie złoży', () => {
  const state = ready();
  build(state, 0);
  wait(state, RULES.aim.raise, { aim: 1 });
  const down = () => step(state, nothing(state).map((idle, id) => (id === 1 ? { ...idle, duck: true } : id === 0 ? { ...idle, aim: 1 } : idle)));
  tick(state, 1, { pick: true, part: 0 });
  assert.equal(state.players[1]!.bench.held, 0);
  for (let i = 0; i < RULES.duck.hidden; i++) down();
  assert.ok(isHidden(state.players[1]!));
  assert.equal(state.players[1]!.bench.held, -1);
  step(state, nothing(state).map((idle, id) => (id === 1 ? { ...idle, duck: true } : id === 0 ? { ...idle, aim: 1, fire: true } : idle)));
  assert.ok(state.events.some((e) => e.type === 'shot' && !e.hit));
  assert.ok(isAlive(state.players[1]!));
  for (let i = 0; i < RULES.duck.most; i++) down();
  assert.ok(state.players[1]!.winded);
  for (let i = 0; i < RULES.duck.hidden; i++) down();
  assert.equal(state.players[1]!.down, 0);
});

test('z częścią z innej broni nabój wybucha w rękach', () => {
  const state = ready();
  const fake = state.parts.findIndex((part) => part.fake);
  const twin = state.parts.findIndex((part) => !part.fake && part.type === state.parts[fake]!.type);
  build(state, 0, { [twin]: fake });
  wait(state, RULES.aim.raise, { aim: 1 });
  assert.ok(tick(state, 0, { aim: 1, fire: true }).some((e) => e.type === 'burst'));
  assert.ok(isAlive(state.players[1]!));
  assert.equal(state.players[0]!.by, -1);
  assert.equal(state.players[0]!.deaths, 1);
  assert.equal(state.players[0]!.points, RULES.points.built);
});

test('pięść w stół wytrąca i miesza części sąsiadom, raz na rundę', () => {
  const state = ready(8);
  tick(state, 1, { pick: true, part: 0 });
  tick(state, 4, { pick: true, part: 0 });
  const before = [...state.players[1]!.bench.places];
  tick(state, 0, { slam: true });
  assert.equal(state.players[1]!.bench.held, -1);
  assert.notDeepEqual(state.players[1]!.bench.places, before);
  assert.equal(new Set(state.players[1]!.bench.places).size, state.parts.length);
  assert.equal(state.players[4]!.bench.held, 0);
  assert.equal(state.players[0]!.slam, false);
  wait(state, 60);
  assert.ok(!tick(state, 0, { slam: true }).some((e) => e.type === 'slam'));
});

test('zastrzelony pstryka łuską i wytrąca część z ręki', () => {
  const state = ready();
  build(state, 0);
  wait(state, RULES.aim.raise, { aim: 1 });
  tick(state, 0, { aim: 1, fire: true });
  tick(state, 2, { pick: true, part: 0 });
  tick(state, 1, { aim: 2, fire: true });
  assert.equal(state.players[2]!.bench.held, 0, 'za wcześnie po śmierci');
  wait(state, RULES.flick.every);
  tick(state, 1, { aim: 2, fire: true });
  assert.equal(state.players[2]!.bench.held, -1);
});

test('stół się obraca i każdy dostaje robotę sąsiada', () => {
  const state = ready();
  state.twists[0] = 'table';
  state.players.forEach((p, id) => (p.bench.on = [id]));
  assert.ok(wait(state, RULES.table.at).some((e) => e.type === 'table'));
  assert.deepEqual(state.players.map((p) => p.bench.on), [[4], [0], [1], [2], [3]]);
});

test('w rękawicach część w końcu wypada, a śrubę kręci się dłużej', () => {
  const state = ready();
  const plain = angleFor(state, state.players[0]!);
  state.twists[0] = 'gloves';
  assert.ok(angleFor(state, state.players[0]!) > plain);
  tick(state, 0, { pick: true, part: 0 });
  wait(state, RULES.gloveTicks);
  assert.equal(state.players[0]!.bench.held, -1);
});

test('runda kończy się, gdy zostaje jedna osoba albo nikt już nie ma naboju, a żywi dostają punkty', () => {
  const state = ready(3);
  build(state, 0);
  wait(state, RULES.aim.raise, { aim: 1 });
  tick(state, 0, { aim: 1, fire: true });
  assert.equal(state.phase, 'build');
  build(state, 2);
  wait(state, RULES.aim.raise, { aim: 0 }, 2);
  tick(state, 2, { aim: 0, fire: true });
  assert.equal(state.phase, 'tally');
  assert.deepEqual(state.players.map((p) => p.points), [RULES.points.built + RULES.points.shot, 0, RULES.points.built + RULES.points.shot + RULES.points.alive]);
  assert.deepEqual(placesOf(state), [2, 3, 1]);
});

test('rzecz ze sklepu skraca dokręcanie, ale zabiera pięść, a grochówka opóźnia ręce w każdej rundzie', () => {
  const rules = equip(ASSEMBLY, [{ gear: true, soup: 0 }, { gear: false, soup: 1 }, { gear: false, soup: 0 }]);
  const state = rules.create(3, 3);
  assert.ok(angleFor(state, state.players[0]!) < angleFor(state, state.players[1]!));
  assert.equal(state.players[0]!.slam, false);
  assert.equal(state.players[1]!.slam, true);
  until(state, () => state.phase === 'build' && state.round === 1);
  assert.equal(state.players[1]!.readyAt, state.tick + RULES.soupTicks);
  assert.equal(state.players[2]!.readyAt, state.tick);
  assert.equal(state.players[0]!.slam, false);
});

test('boty rozgrywają całą partię, składają i strzelają', () => {
  for (const [players, skill] of [[5, 'easy'], [8, 'hard'], [2, 'normal']] as const) {
    const state = createAssembly(players, 11);
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS[skill], id * 31 + 5));
    const twists = new Set<unknown>();
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      twists.add(twistOf(state));
      assert.ok(state.tick < 5 * (RULES.showTicks + RULES.buildTicks + RULES.tallyTicks) + 400);
      for (const { bench } of state.players) assert.equal(new Set(bench.places).size, state.parts.length);
    }
    assert.equal(twists.size, RULES.rounds.length);
    assert.ok(state.players.reduce((sum, p) => sum + p.built, 0) > players);
    assert.ok(state.players.some((p) => p.shots));
    assert.equal(state.players.reduce((sum, p) => sum + p.shots, 0) <= state.players.reduce((sum, p) => sum + p.deaths, 0), true);
  }
});

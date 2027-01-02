import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/corporal/data/bots.ts';
import { COVERS, RULES } from '../src/corporal/data/rules.ts';
import { botInput, createBot } from '../src/corporal/sim/bots.ts';
import { brakeOf, createCorporal, IDLE_INPUT, isJailed, placesOf, speedOf, step } from '../src/corporal/sim/corporal.ts';
import type { CorporalState, GameEvent, Input } from '../src/corporal/sim/types.ts';
import { isLit } from '../src/corporal/sim/yard.ts';

const tick = (state: CorporalState, inputs: Record<number, Partial<Input>> = {}): GameEvent[] => {
  step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, ...inputs[id] })));
  return state.events;
};
const wait = (state: CorporalState, ticks: number, inputs: Record<number, Partial<Input>> = {}): GameEvent[] => Array.from({ length: ticks }, () => tick(state, inputs)).flat();
/** Pusty plac po starcie, z kapralem, który długo nie zamierza się odwracać. */
function open(players = 5): CorporalState {
  const state = createCorporal(players, 7);
  state.covers = [];
  state.buckets = [];
  while (state.phase === 'ready') tick(state);
  state.guard.calm = 1e9;
  return state;
}
const put = (state: CorporalState, id: number, x: number, y: number) => Object.assign(state.players[id]!, { x, y, vx: 0, vy: 0 });
const look = (state: CorporalState) => Object.assign(state.guard, { mode: 'look', since: state.tick - RULES.seen.grace, until: state.tick + 100 });

test('kto się rusza w świetle, wpada i gubi skrzynki, a kto stoi, ten nie', () => {
  const state = open();
  put(state, 0, 12, 3);
  put(state, 1, 12, 8);
  state.players[0]!.crates = 2;
  look(state);
  const events = wait(state, 20, { 0: { x: 1 } });
  assert.ok(events.some((e) => e.type === 'caught' && e.player === 0 && e.crates === 2));
  assert.equal(state.players[1]!.caught, 0);
  assert.equal(state.players[0]!.crates, 0);
  assert.equal(state.loose.length, 2);
  wait(state, RULES.caught.stand);
  assert.ok(state.players[0]!.x < RULES.home, 'złapany wraca do koszar');
  assert.ok(isJailed(state, state.players[0]!));
  wait(state, RULES.caught.pushups);
  assert.ok(!isJailed(state, state.players[0]!));
});

test('za osłoną i w koszarach można się ruszać', () => {
  const state = open();
  state.covers = [{ x: 14, y: 5.5, kind: 'bags' }];
  assert.equal(isLit(state, 12, 5.5), false);
  assert.equal(isLit(state, 16, 5.5), true, 'przed osłoną nie ma cienia');
  assert.equal(isLit(state, 12, 1.5), true);
  put(state, 0, 12.4, 5.5);
  put(state, 1, 1, 5);
  look(state);
  assert.ok(!wait(state, 10, { 0: { x: -1, sneak: true }, 1: { y: 1 } }).some((e) => e.type === 'caught'));
});

test('im szybciej i ciężej, tym dłużej się hamuje', () => {
  const stop = (run: number, crates: number, felt = false): number => {
    const state = open();
    put(state, 0, 4, 5.5);
    Object.assign(state.players[0]!, { crates, felt });
    wait(state, run, { 0: { x: 1 } });
    let ticks = 0;
    while (speedOf(state.players[0]!) > RULES.seen.speed) ticks += tick(state).length * 0 + 1;
    return ticks;
  };
  assert.ok(stop(15, 0) < stop(60, 0));
  assert.ok(stop(60, 0) < stop(60, 3));
  assert.ok(stop(60, 0, true) < stop(60, 0));
  // Skradając się, zdąży stanąć każdy, kto ma zwykły refleks.
  assert.ok((RULES.run.sneak / brakeOf({ ...open().players[0]!, crates: 3 })) * 60 < RULES.watch.warn - 10);
});

test('za wpadkę popchniętego dostaje punkt ten, kto pchnął', () => {
  const state = open();
  put(state, 0, 12, 5);
  put(state, 1, 13.2, 5);
  look(state);
  const events = [...tick(state, { 0: { act: true } }), ...wait(state, 5)];
  assert.ok(events.some((e) => e.type === 'shove' && e.whom === 1));
  assert.ok(events.some((e) => e.type === 'caught' && e.player === 1 && e.by === 0));
  assert.equal(state.players[0]!.caught, 0, 'pchający stoi, więc nic mu nie grozi');
  assert.equal(state.players[0]!.points, RULES.points.tip);
  assert.ok(!tick(state, { 0: { act: true } }).some((e) => e.type === 'shove' || e.type === 'swing'), 'na następne pchnięcie trzeba poczekać');
});

test('wiadro odwraca kaprala naprawdę i prawie od razu', () => {
  const state = open();
  state.buckets = [{ x: 12, y: 5, vx: 0, vy: 0 }];
  put(state, 0, 11, 5);
  wait(state, RULES.watch.rest);
  assert.ok(tick(state, { 0: { act: true } }).some((e) => e.type === 'clang'));
  const events = wait(state, 8 + RULES.watch.warn);
  assert.deepEqual(events.filter((e) => e.type === 'turn' || e.type === 'look' || e.type === 'feint').map((e) => e.type), ['turn', 'look']);

  const quiet = open();
  quiet.buckets = [{ x: 12, y: 5, vx: 0, vy: 0 }];
  put(quiet, 0, 10.5, 5);
  assert.ok(!wait(quiet, 60, { 0: { x: 1, sneak: true } }).some((e) => e.type === 'clang'), 'skradający się tylko je przesuwa');
});

test('w sklepie bierze się skrzynki, a w koszarach zamienia je na punkty', () => {
  const state = open();
  put(state, 0, RULES.shop + 1, 2);
  wait(state, RULES.load.takeTicks * 5);
  assert.equal(state.players[0]!.crates, RULES.load.most);
  put(state, 0, RULES.home - 0.5, 2);
  tick(state);
  assert.equal(state.players[0]!.points, RULES.load.most * RULES.points.crate[0]!);
  assert.equal(state.players[0]!.crates, 0);

  put(state, 1, RULES.shop + 1, 9);
  look(state);
  wait(state, RULES.load.takeTicks + 5);
  assert.equal(state.players[1]!.crates, 0, 'gdy kapral patrzy, nie bierze się nic');
});

test('powyżej ośmiu osób plac jest szerszy, a każdy ma w koszarach swoje miejsce', () => {
  const [few, many] = [8, 9].map((players) => createCorporal(players, 5));
  assert.ok(few!.h === 11 && many!.h === 16);
  assert.ok(many!.covers.length > few!.covers.length && many!.buckets.length > few!.buckets.length);
  const { players } = createCorporal(16, 5);
  players.forEach((p, id) => assert.ok(!id || p.y - players[id - 1]!.y > 2 * RULES.radius, 'nikt nie stoi na nikim'));
});

test('na każdym placu da się przejść, a wiadra nie stoją w osłonach', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const { covers, buckets, h } = createCorporal(seed % 2 ? 8 : 16, seed * 13);
    for (const b of buckets) assert.ok(covers.every((c) => Math.abs(c.x - b.x) > COVERS[c.kind].w / 2 || Math.abs(c.y - b.y) > COVERS[c.kind].h / 2));
    for (const c of covers) {
      // Wolna luka w rzędzie musi być szersza niż dwóch generałów.
      const row = covers.filter((o) => Math.abs(o.x - c.x) < 2).sort((a, b) => a.y - b.y);
      const edges = [0, ...row.flatMap((o) => [o.y - COVERS[o.kind].h / 2, o.y + COVERS[o.kind].h / 2]), h];
      const gaps = edges.filter((_, i) => i % 2 === 0).map((from, i) => edges[i * 2 + 1]! - from);
      assert.ok(Math.max(...gaps) > 4 * RULES.radius);
    }
  }
});

test('partia botów kończy się na czas i nikt nie wypada z placu', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const state = createCorporal(seed % 2 ? 8 : 16, seed * 31);
    const minds = state.players.map((_, i) => createBot(BOT_SKILLS.normal, seed + i * 9));
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      for (const p of [...state.players, ...state.buckets]) assert.ok(p.x >= 0 && p.x <= RULES.yard.w && p.y >= 0 && p.y <= state.h);
    }
    assert.equal(state.tick, RULES.readyTicks + RULES.playTicks * RULES.nights + RULES.restTicks);
    assert.ok(state.players.some((p) => p.delivered > 0));
    assert.equal(Math.min(...placesOf(state)), 1);
  }
});

test('druga noc jest na innym placu, po deszczu, i wszyscy zaczynają ją z koszar bez skrzynek', () => {
  const state = createCorporal(4, 5);
  const first = JSON.stringify(state.covers);
  assert.deepEqual(state.puddles, []);
  while (state.phase === 'ready') tick(state);
  state.guard.calm = 1e9;
  put(state, 0, 12, 5);
  state.players[0]!.crates = 2;
  state.players[0]!.points = 7;
  while (state.phase === 'play') tick(state);
  assert.equal(state.phase, 'rest');
  assert.notEqual(JSON.stringify(state.covers), first);
  assert.equal(state.puddles.length, RULES.puddle.count[0]);
  const me = state.players[0]!;
  assert.ok(me.x < RULES.home && me.crates === 0 && me.points === 7);
  while (state.phase === 'rest') tick(state, { 0: { x: 1 } });
  assert.ok(me.x < RULES.home, 'na odprawie nikt nie biega');
  assert.equal(state.phase, 'play');
  me.crates = 1;
  tick(state);
  assert.equal(me.points, 7 + RULES.points.crate[1]!);
});

test('w kałuży hamuje się dużo dłużej', () => {
  const stop = (wet: boolean): number => {
    const state = open();
    state.puddles = wet ? [{ x: 10, y: 5.5, r: 5 }] : [];
    put(state, 0, 8, 5.5);
    Object.assign(state.players[0]!, { vx: 4, vy: 0 });
    const from = state.players[0]!.x;
    wait(state, 90);
    return state.players[0]!.x - from;
  };
  assert.ok(stop(true) > stop(false) * 2, `${stop(true)} i ${stop(false)}`);
});

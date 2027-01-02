import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/poczta/data/bots.ts';
import { KINDS, type Kind, RULES } from '../src/poczta/data/rules.ts';
import { botInput, createBot } from '../src/poczta/sim/bots.ts';
import { POCZTA } from '../src/poczta/sim/online.ts';
import { createPoczta, IDLE_INPUT, placesOf, step, timesOf } from '../src/poczta/sim/poczta.ts';
import type { GameEvent, Input, PocztaState } from '../src/poczta/sim/types.ts';

const copy = <T>(it: T): T => JSON.parse(JSON.stringify(it)) as T;
/** Partia w toku z pustą taśmą, na którą nic samo nie wjeżdża. */
function running(players = 4): PocztaState {
  const state = createPoczta(players, 7);
  while (state.phase !== 'play') step(state, []);
  state.packs = [];
  state.due = -1e9;
  return state;
}
function lay(state: PocztaState, kind: Kind, x = 0.2, more: Partial<PocztaState['packs'][number]> = {}): number {
  const id = state.next++;
  state.packs.push({ id, kind, look: 0, plain: false, x, lane: 0, born: state.tick, seenAt: x > RULES.scan ? state.tick : 0, fake: -1, by: -1, takeAt: 0, ...more });
  return id;
}
const grab = (pick: number): Input => ({ ...IDLE_INPUT, grab: true, pick });
const mark = (id: number): Input => ({ ...IDLE_INPUT, stamp: true, mark: id });
/** Gracz `id` bierze paczkę i czeka, aż łapa wróci. */
function fetch(state: PocztaState, id: number, pick: number): GameEvent[] {
  const all: GameEvent[] = [];
  step(state, state.players.map((_, i) => (i === id ? grab(pick) : IDLE_INPUT)));
  all.push(...state.events);
  for (let i = 0; i < RULES.grab.fly + RULES.grab.back; i++) {
    step(state, []);
    all.push(...state.events);
  }
  return all;
}

test('Poczta: ta sama partia dwa razy daje to samo i przeżywa JSON', () => {
  const run = (json: boolean) => {
    let state = createPoczta(6, 21);
    const bots = state.players.map((_, i) => createBot(BOT_SKILLS.normal, i + 1));
    for (let i = 0; i < 5000; i++) {
      if (json && i % 700 === 0) state = copy(state);
      step(state, bots.map((b, id) => botInput(b, state, id)));
    }
    return JSON.stringify(state);
  };
  assert.equal(run(false), run(true));
});

test('Kto pierwszy kliknie, ten ma paczkę, a spóźniony dostaje po palcach', () => {
  const state = running();
  const id = lay(state, 'cash');
  step(state, [IDLE_INPUT, grab(id)]);
  for (let i = 0; i < 4; i++) step(state, []);
  step(state, [grab(id)]);
  assert.deepEqual(state.events, [{ type: 'reach', player: 0 }, { type: 'late', player: 0, by: 1, late: 5 }]);
  for (let i = 0; i < RULES.grab.fly; i++) step(state, []);
  assert.ok(state.players[1]!.points > 0 && state.players[0]!.points === 0);
  const other = lay(state, 'cash');
  step(state, [grab(other)]);
  assert.equal(state.packs.find((p) => p.id === other)!.by, -1, 'bolące palce jeszcze nie łapią');
});

test('Przed prześwietleniem dobra paczka daje więcej, a zła tyle samo', () => {
  const state = running();
  fetch(state, 0, lay(state, 'sausage', 0.2));
  assert.equal(state.players[0]!.points, KINDS.sausage.points + RULES.dark);
  fetch(state, 1, lay(state, 'sausage', 0.7));
  assert.equal(state.players[1]!.points, KINDS.sausage.points);
  fetch(state, 2, lay(state, 'bill', 0.2));
  assert.equal(state.players[2]!.points, KINDS.bill.points);
});

test('Seria podnosi mnożnik, gaśnie po czasie, a bomba ją zeruje i ogłusza', () => {
  const state = running();
  const p = state.players[0]!;
  for (let i = 0; i < RULES.streak.steps[0]; i++) fetch(state, 0, lay(state, 'mum', 0.7));
  assert.equal(timesOf(p), 2);
  const faded = copy(state);
  for (let i = 0; i <= RULES.streak.fade; i++) step(faded, []);
  assert.equal(faded.players[0]!.run, 0);
  fetch(state, 0, lay(state, 'bomb', 0.7));
  assert.equal(p.run, 0);
  const next = lay(state, 'mum', 0.7);
  step(state, [grab(next)]);
  assert.equal(state.packs.find((it) => it.id === next)!.by, -1, 'po wybuchu chwilę się stoi');
});

test('Rękawice sapera ratują serię przed bombą, ale nie przed gęsią', () => {
  const state = running();
  const p = state.players[0]!;
  p.gear = true;
  for (let i = 0; i < 3; i++) fetch(state, 0, lay(state, 'mum', 0.7));
  fetch(state, 0, lay(state, 'bomb', 0.7));
  assert.equal(p.run, 3);
  while (state.tick < p.stunUntil) step(state, []);
  fetch(state, 0, lay(state, 'goose', 0.7));
  assert.equal(p.run, 0);
});

test('Fałszywe serduszko daje punkty temu, kto je przykleił, i trzeba na nie czekać', () => {
  const state = running();
  for (const p of state.players) p.stampAt = 0;
  const id = lay(state, 'bomb', 0.1);
  step(state, [mark(id)]);
  for (let i = 0; i < RULES.stamp.fly; i++) step(state, []);
  assert.equal(state.packs[0]!.fake, 0);
  const got = fetch(state, 1, id).find((e) => e.type === 'take');
  assert.ok(got?.type === 'take' && got.fake === 0 && got.points < 0);
  assert.equal(state.players[0]!.points, RULES.stamp.reward);
  const second = lay(state, 'bomb', 0.1);
  while (state.tick < state.players[0]!.busyUntil) step(state, []);
  step(state, [mark(second)]);
  assert.equal(state.players[0]!.reach, null, 'serduszko jeszcze schnie');
  // Prześwietlonej nie da się już podrobić.
  const seen = lay(state, 'bomb', 0.7);
  step(state, [IDLE_INPUT, IDLE_INPUT, mark(seen)]);
  assert.equal(state.players[2]!.reach, null);
});

test('Bomba zabiera też dziesiątą część punktów, ale nie spycha głębiej tego, kto jest na minusie', () => {
  const state = running();
  state.players[0]!.points = 200;
  fetch(state, 0, lay(state, 'bomb', 0.7));
  assert.equal(state.players[0]!.points, 200 + KINDS.bomb.points - 200 * RULES.blast);
  state.players[1]!.points = -30;
  fetch(state, 1, lay(state, 'bomb', 0.7));
  assert.equal(state.players[1]!.points, -30 + KINDS.bomb.points);
});

test('Trzy zmiany: każda rusza szybciej niż poprzednia', () => {
  const state = running();
  const shift = RULES.time / 3;
  const paces: number[] = [];
  let rang = 0;
  while (state.phase === 'play') {
    const played = state.tick - state.phaseAt;
    if (played % shift === shift - 1) paces.push(state.pace);
    step(state, []);
    if (state.events.some((e) => e.type === 'shift')) {
      rang++;
      assert.equal(state.tick - state.phaseAt, shift);
    }
  }
  assert.equal(rang, 1);
  assert.ok(paces.length === 3 && paces[1]! > paces[0]! * 1.4 && paces[2]! > paces[0]! * 1.8);
});

test('Ostatnia dostawa: taśma zawraca i wszystko liczy się podwójnie', () => {
  const state = running();
  while (state.phaseEndsAt - state.tick > RULES.last.from) step(state, []);
  assert.equal(state.way, -1);
  const id = lay(state, 'sausage', 0.3, { seenAt: 1 });
  const before = state.packs.find((p) => p.id === id)!.x;
  for (let i = 0; i < RULES.last.stop + 20; i++) step(state, []);
  assert.ok(state.packs.find((p) => p.id === id)!.x < before);
  fetch(state, 0, id);
  assert.equal(state.players[0]!.points, KINDS.sausage.points * RULES.last.times);
});

test('Boty dogrywają partię w 3, 8 i 16 osób, a numery paczek mieszczą się w rozkazie', () => {
  for (const players of [3, 8, 16]) {
    const state = createPoczta(players, 50 + players);
    const bots = state.players.map((_, i) => createBot(BOT_SKILLS.normal, i + 9));
    while (state.phase !== 'over') {
      step(state, bots.map((b, id) => botInput(b, state, id)));
      assert.ok(state.tick < 200 * 60);
    }
    const { pick } = POCZTA.fields;
    assert.ok(typeof pick === 'object' && state.next < pick.limit);
    assert.equal(Math.min(...placesOf(state)), 1);
    assert.ok(state.players.every((p) => p.good > 8));
  }
});

test('Własna łapa rusza od razu, ale punkty mówi dopiero serwer', () => {
  const sure = running();
  const id = lay(sure, 'cash');
  const ahead = copy(sure);
  fetch(ahead, 0, id);
  const shown = POCZTA.view!(ahead, sure);
  assert.equal(shown.players[0]!.points, 0);
});

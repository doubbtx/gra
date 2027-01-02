import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/palant/data/bots.ts';
import { RULES } from '../src/palant/data/rules.ts';
import { botInput, createBot } from '../src/palant/sim/bots.ts';
import { PALANT } from '../src/palant/sim/online.ts';
import { createPalant, FUSE, IDLE_INPUT, isIn, livesOf, nextBall, placesOf, step } from '../src/palant/sim/palant.ts';
import type { GameEvent, Input, PalantState } from '../src/palant/sim/types.ts';

const S = RULES.swing;
/** Partia z jednym granatem, który leci do gracza 0. */
function serve(players = 4, gear: number[] = []): PalantState {
  const state = createPalant(players, 3);
  for (const id of gear) state.players[id]!.gear = true;
  while (state.phase === 'ready') step(state, state.players.map(() => IDLE_INPUT));
  state.serveAt = state.tick + 99999;
  state.balls = [{ id: 1, from: -1, to: 0, at: state.tick, land: state.tick + 60, fly: 60, hits: 0, tapped: false, by: -1, crowd: -1, early: 0 }];
  state.next = 2;
  return state;
}
/** Gracz 0 robi `what` dokładnie `off` ticków po chwili trafienia. */
function play(state: PalantState, off: number, what: Partial<Input> = { hit: true }): GameEvent[] {
  const due = state.balls[0]!.land + off;
  const events: GameEvent[] = [];
  const last = state.balls[0]!.land + FUSE + 2;
  while (state.tick < last) {
    const now = state.tick + 1 === due;
    step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, aim: 2, ...(now && id === 0 ? what : {}) })));
    events.push(...state.events);
    if (events.some((e) => e.type === 'hit' || e.type === 'tap' || e.type === 'blast')) break;
  }
  return events;
}
const kinds = (events: readonly GameEvent[]) => events.map((e) => e.type).filter((t) => t !== 'serve');

test('Palant: ta sama partia dwa razy daje to samo i przeżywa JSON', () => {
  const run = (json: boolean) => {
    let state = createPalant(6, 21);
    const bots = state.players.map((_, i) => createBot(BOT_SKILLS.normal, i + 1));
    for (let i = 0; i < 5000; i++) {
      if (json && i % 700 === 0) state = JSON.parse(JSON.stringify(state)) as PalantState;
      step(state, bots.map((b, id) => botInput(b, state, id)));
    }
    return JSON.stringify(state);
  };
  assert.equal(run(false), run(true));
});

test('Im bliżej chwili, tym szybciej leci dalej', () => {
  const fly = [0, S.good, S.weak].map((off) => {
    const hit = play(serve(), off).find((e) => e.type === 'hit');
    assert.ok(hit?.type === 'hit');
    return [hit.how, hit.fly] as const;
  });
  assert.deepEqual(fly.map((f) => f[0]), ['perfect', 'good', 'weak']);
  assert.ok(fly[0]![1] < fly[1]![1] && fly[1]![1] < fly[2]![1]);
});

test('Za wczesne machnięcie jest pudłem i kosztuje życie, a zaspanie tak samo', () => {
  const early = serve();
  const events = play(early, -S.weak - 6);
  assert.deepEqual(kinds(events), ['whiff', 'blast']);
  assert.equal(early.players[0]!.lives, RULES.lives - 1);
  const asleep = serve();
  const blast = play(asleep, 500, {}).find((e) => e.type === 'blast');
  assert.ok(blast?.type === 'blast' && blast.early === 0);
});

test('Granat leci tam, gdzie gracz celuje, a nie w niego samego ani w odpadniętego', () => {
  const state = serve();
  play(state, 0);
  assert.equal(state.balls[0]!.to, 2);
  const gone = serve();
  Object.assign(gone.players[2]!, { lives: 0, outAt: 1 });
  play(gone, 0);
  assert.ok([1, 3].includes(gone.balls[0]!.to));
});

test('Podbicie zostawia granat u gracza, a następne odbicie jest szybsze. Dwa razy podbić się nie da', () => {
  const state = serve();
  assert.deepEqual(kinds(play(state, 0, { tap: true })), ['tap']);
  assert.equal(state.balls[0]!.to, 0);
  const again = play(state, 0, { tap: true });
  assert.ok(again.some((e) => e.type === 'hit'), 'drugie podbicie to już odbicie');
  const plain = serve();
  play(plain, 0);
  assert.ok(state.balls[0]!.fly < plain.balls[0]!.fly);
});

test('Długi kij: trafia się nim wcześniej, ale po pudle blokada jest dłuższa', () => {
  const early = -S.weak - RULES.gear.reach;
  assert.ok(play(serve(4, [0]), early).some((e) => e.type === 'hit'));
  assert.ok(play(serve(), early).some((e) => e.type === 'whiff'));
  const [plain, fat] = [[], [0]].map((gear) => {
    const state = serve(4, gear);
    const due = state.balls[0]!.land - 30;
    while (state.tick < due) step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, hit: id === 0 && state.tick + 1 === due })));
    return state.players[0]!.lockUntil - state.tick;
  });
  assert.equal(fat! - plain!, RULES.gear.slow);
});

test('Kto odpadł, dorzuca granaty, a za wysadzenie kogoś wraca tylko raz', () => {
  const state = serve(5);
  state.balls = [];
  Object.assign(state.players[0]!, { lives: 0, outAt: 1, throwAt: 0 });
  const go = () => {
    const seen: GameEvent[] = [];
    for (let i = 0; i < 400; i++) {
      step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, aim: 1, hit: id === 0 && !state.balls.length })));
      seen.push(...state.events);
      if (state.events.some((e) => e.type === 'blast')) break;
    }
    return seen;
  };
  assert.ok(go().some((e) => e.type === 'back' && e.player === 0));
  assert.ok(isIn(state.players[0]!) && state.players[0]!.back);
  Object.assign(state.players[0]!, { lives: 0, outAt: state.tick, throwAt: 0 });
  for (let i = 0; i < RULES.down; i++) step(state, state.players.map(() => IDLE_INPUT));
  state.balls = [];
  assert.ok(!go().some((e) => e.type === 'back'));
  assert.ok(!isIn(state.players[0]!));
});

test('Boty dogrywają partię do końca, a miejsca idą za życiami i kolejnością odpadania', () => {
  for (const players of [3, 8, 16]) {
    const state = createPalant(players, 40 + players);
    assert.equal(state.players[0]!.lives, livesOf(players));
    const bots = state.players.map((_, i) => createBot(BOT_SKILLS.normal, i + 9));
    while (state.phase !== 'over') {
      step(state, bots.map((b, id) => botInput(b, state, id)));
      assert.ok(state.tick < RULES.ready + RULES.time + RULES.end + 5);
    }
    const places = placesOf(state);
    state.players.forEach((p, id) => state.players.forEach((q, other) => {
      if (p.lives > q.lives) assert.ok(places[id]! < places[other]!);
    }));
    assert.equal(nextBall(state, 0), null);
  }
});

test('Widok naprzód nie przesądza o wybuchu, zanim potwierdzi go serwer', () => {
  const sure = serve();
  const ahead = JSON.parse(JSON.stringify(sure)) as PalantState;
  while (!ahead.events.some((e) => e.type === 'blast')) step(ahead, ahead.players.map(() => IDLE_INPUT));
  const shown = PALANT.view!(ahead, sure);
  assert.equal(shown.players[0]!.lives, sure.players[0]!.lives);
});

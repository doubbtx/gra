import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/handcar/data/bots.ts';
import { catchesOf, RULES } from '../src/handcar/data/rules.ts';
import { botInput, createBot } from '../src/handcar/sim/bots.ts';
import { beatOf, beside, canFlip, createHandcar, fromLast, IDLE_INPUT, isDown, placesOf, ridersOf, step, toFork } from '../src/handcar/sim/handcar.ts';
import { bendAhead } from '../src/handcar/sim/track.ts';
import type { Fork, GameEvent, HandcarState, Input } from '../src/handcar/sim/types.ts';

const BRAKE: Input = { ...IDLE_INPUT, brake: true };

/** Jeden tick, w którym coś robią tylko wskazani. */
function tick(state: HandcarState, inputs: Record<number, Input> = {}): GameEvent[] {
  step(state, state.players.map((_, id) => inputs[id] ?? IDLE_INPUT));
  return state.events;
}
/** Partia tuż po starcie na pustej, prostej trasie. Przeszkody dokłada test. */
function started(players = 4, forks: Fork[] = []): HandcarState {
  const state = createHandcar(players, 5);
  while (state.phase === 'ready') tick(state);
  state.track = { bends: [], forks, hills: [] };
  for (const p of state.players) Object.assign(p, { next: 0, turned: forks[0]?.bad ?? false });
  return state;
}
/** Pompuje co `gap` ticków i zwraca wszystkie zdarzenia. */
function pump(state: HandcarState, id: number, count: number, gap: (state: HandcarState) => number): GameEvent[] {
  const all: GameEvent[] = [];
  for (let i = 0; i < count; i++) {
    const p = state.players[id]!;
    for (let n = 1, wait = i ? gap(state) : 1; n < wait; n++) all.push(...tick(state));
    all.push(...tick(state, { [id]: { ...IDLE_INPUT, act: true, gap: p.strokeAt < 0 ? 0 : state.tick + 1 - p.strokeAt } }));
  }
  return all;
}
function until(state: HandcarState, done: (events: GameEvent[]) => boolean, inputs: () => Record<number, Input> = () => ({}), most = 1500): void {
  for (let i = 0; i < most; i++) if (done(tick(state, inputs()))) return;
  assert.fail('nie doczekaliśmy się');
}
function play(players: number, seed: number, json = false): HandcarState {
  let state = createHandcar(players, seed);
  const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id % 2 ? 'hard' : 'easy'], id + 9));
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    if (json && state.tick % 97 === 0) state = JSON.parse(JSON.stringify(state)) as HandcarState;
  }
  return state;
}

test('Drezyna: ta sama partia dwa razy daje to samo i przeżywa JSON', () => {
  assert.deepEqual(play(8, 77), play(8, 77, true));
});

test('Drezyna: od dwóch do szesnastu osób partia się kończy, a punkty się zgadzają', () => {
  for (const players of [2, 3, 5, 16]) {
    const state = play(players, players + 40);
    assert.equal(state.round, RULES.rounds(players) - 1);
    assert.ok(state.tick / 60 < 220, `${players} osób: partia trwa ${state.tick / 60} s`);
    const total = state.players.reduce((sum, p) => sum + p.points, 0);
    const kills = state.players.reduce((sum, p) => sum + p.kills, 0);
    assert.ok(total >= kills * RULES.kill.points + RULES.rounds(players) * (players - 1));
    assert.equal(Math.min(...placesOf(state)), 1);
  }
});

test('Drezyna: trasa nie kończy się przed rundą, a przeszkody nie wchodzą na siebie', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const { track } = createHandcar(8, seed);
    const all = [...track.bends.map((b) => [b.x, b.x + RULES.bend.long]), ...track.forks.map((f) => [f.x, f.x + RULES.fork.long])].sort((a, b) => a[0]! - b[0]!);
    assert.ok(all.at(-1)![1]! > 1500);
    for (let i = 1; i < all.length; i++) assert.ok(all[i]![0]! - all[i - 1]![1]! > 7.9, `ziarno ${seed}: za ciasno przy ${all[i]![0]} m`);
    // Podwójny zakręt może być ciasny, ale przed rozjazdem jest czas na łopatę.
    for (const f of track.forks) assert.ok(!track.bends.some((b) => b.x < f.x && f.x - b.x - RULES.bend.long < 24));
  }
});

test('Drezyna: równy rytm rozpędza dużo bardziej niż wciskanie jak najszybciej', () => {
  const speed = (gap: (state: HandcarState) => number, ticks: number) => {
    const state = started();
    const id = state.order[0]!;
    const from = state.tick;
    while (state.tick - from < ticks) pump(state, id, 2, gap);
    return state.players[id]!.v;
  };
  const even = speed((s) => Math.round(beatOf(s.players[s.order[0]!]!.v)), 500);
  const mad = speed(() => 7, 500);
  const slow = speed((s) => Math.round(beatOf(s.players[s.order[0]!]!.v)) + 6, 500);
  assert.ok(even > slow + 2 && even > mad + 2, `${even} ${slow} ${mad}`);
});

test('Drezyna: odstęp z ekranu gracza liczy się tylko w granicach, których nie da się nadużyć', () => {
  const state = started();
  const id = state.order[0]!;
  pump(state, id, 3, (s) => Math.round(beatOf(s.players[id]!.v)));
  // Wciska natychmiast, ale twierdzi, że odczekał cały takt.
  const events = tick(state, { [id]: { ...IDLE_INPUT, act: true, gap: 40 } });
  const stroke = events.find((e) => e.type === 'stroke');
  assert.ok(stroke?.type === 'stroke' && stroke.how === 0);
});

test('Drezyna: za szybko wjechać w zakręt to wywrotka, a z hamulcem się przejedzie', () => {
  const run = (brake: boolean) => {
    const state = started();
    const id = state.order[0]!;
    state.track.bends = [{ x: 60, limit: RULES.bend.sharp, sharp: true, turn: 0.5 }];
    const p = state.players[id]!;
    Object.assign(p, { x: 30, v: 14 });
    for (let i = 0; i < 400 && p.x < 95 && !p.crashes; i++) {
      const bend = bendAhead(state.track, p.x);
      if (!brake) p.v = 14;
      tick(state, { [id]: brake && bend && p.v > bend.limit - 0.3 ? BRAKE : IDLE_INPUT });
    }
    return p;
  };
  assert.equal(run(false).crashes, 1);
  assert.equal(run(true).crashes, 0);
});

test('Drezyna: łopata w zwrotnicę posyła sąsiada na krowę, a odbita nie', () => {
  const run = (save: boolean) => {
    const state = started(4, [{ x: 120, kind: 'cow', bad: false }]);
    const [me, mate] = [state.order[0]!, state.order[1]!];
    assert.equal(beside(state, me, 1), mate);
    Object.assign(state.players[me]!, { x: 60, v: 8 });
    Object.assign(state.players[mate]!, { x: 70, v: 9 });
    assert.ok(canFlip(state, me, mate));
    tick(state, { [me]: { ...IDLE_INPUT, right: true } });
    assert.ok(!state.players[mate]!.turned, 'łopata jeszcze leci');
    for (let i = 0; i < RULES.shovel.fly; i++) tick(state);
    assert.ok(state.players[mate]!.turned);
    assert.equal(state.players[mate]!.turnBy, me);
    if (save) {
      tick(state, { [mate]: { ...IDLE_INPUT, own: true } });
      for (let i = 0; i < RULES.shovel.own; i++) tick(state);
      assert.ok(!state.players[mate]!.turned);
    }
    let cow = false;
    for (let i = 0; i < 700 && state.players[mate]!.x < 125 + RULES.fork.long && !cow; i++) {
      state.players[mate]!.v = Math.max(state.players[mate]!.v, 8);
      state.train.x = -999;
      state.catchAt = state.tick + 999;
      cow = tick(state).some((e) => e.type === 'cow' && e.player === mate);
    }
    return { cow, flips: state.players[me]!.flips };
  };
  assert.deepEqual(run(false), { cow: true, flips: 1 });
  assert.deepEqual(run(true), { cow: false, flips: 1 });
});

test('Drezyna: łopatą nie da się rzucić za daleko ani w kogoś, kto już wjeżdża na rozjazd', () => {
  const state = started(4, [{ x: 200, kind: 'hay', bad: false }]);
  const [me, mate] = [state.order[0]!, state.order[1]!];
  const p = state.players[mate]!;
  p.x = 200 - RULES.fork.from - 2;
  assert.ok(!canFlip(state, me, mate));
  p.x = 200 - RULES.fork.from + 2;
  assert.ok(canFlip(state, me, mate));
  p.x = 200 - RULES.fork.lock + 1;
  assert.ok(!canFlip(state, me, mate));
  // Własną można odbić prawie do samego końca.
  assert.ok(canFlip(state, mate, mate));
  assert.equal(toFork(state, p), RULES.fork.lock - 1);
});

test('Drezyna: pociąg bierze ostatniego, a punkt dostaje ten, kto go przed chwilą zatrzymał', () => {
  const state = started(5);
  const [me, mate] = [state.order[0]!, state.order[1]!];
  state.order.forEach((id, i) => Object.assign(state.players[id]!, { x: 100 - i * 5, v: 6 }));
  state.players[mate]!.x = 40;
  Object.assign(state.players[mate]!, { hurtBy: me, hurtAt: state.catchAt - RULES.kill.within + 10 });
  until(state, (events) => events.some((e) => e.type === 'caught'));
  assert.ok(state.players[mate]!.out);
  assert.equal(state.players[mate]!.by, me);
  assert.equal(state.players[me]!.kills, 1);
  assert.equal(ridersOf(state).length, 4);
  // Kto oberwał dawno temu, ten jest sam sobie winien.
  const next = fromLast(state)[0]!;
  Object.assign(state.players[next]!, { hurtBy: me, hurtAt: state.tick });
  until(state, (events) => events.some((e) => e.type === 'caught'));
  assert.equal(state.players[next]!.by, -1);
});

test('Drezyna: złapany rzuca węglem z lokomotywy, a kto hamuje, ten się schyla', () => {
  const run = (duck: boolean) => {
    const state = started(5);
    const [me, mate] = [state.order[0]!, state.order[1]!];
    Object.assign(state.players[me]!, { out: true, outAt: state.tick - 200, shovelAt: 0, aim: mate });
    Object.assign(state.players[mate]!, { x: 60, v: 9 });
    tick(state, { [me]: { ...IDLE_INPUT, act: true } });
    for (let i = 0; i <= RULES.coal.fly; i++) tick(state, duck && i > RULES.coal.fly - 12 ? { [mate]: BRAKE } : {});
    return { hit: isDown(state.players[mate]!, state.tick), hits: state.players[me]!.hits, ducks: state.players[mate]!.ducks };
  };
  assert.deepEqual(run(false), { hit: true, hits: 1, ducks: 0 });
  assert.deepEqual(run(true), { hit: false, hits: 0, ducks: 1 });
});

test('Drezyna: w tyle osób, ilu gra, runda ma tyle samo złapań co odpadających', () => {
  for (const players of [3, 8, 16]) {
    const state = createHandcar(players, 11);
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS.normal, id + 3));
    let waves = 0;
    while (state.round === 0 && state.phase !== 'rest') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      if (state.events.some((e) => e.type === 'caught')) waves++;
    }
    assert.equal(waves, catchesOf(players));
    assert.equal(ridersOf(state).length, 1);
  }
});

test('Drezyna: lepszy bot wygrywa częściej, a głupie strategie przegrywają', () => {
  const wins = (first: keyof typeof BOT_SKILLS) => {
    let won = 0;
    for (let game = 0; game < 24; game++) {
      const state = createHandcar(6, game * 13 + 1);
      const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id ? 'normal' : first], game * 7 + id));
      while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id)));
      if (placesOf(state)[0] === 1) won++;
    }
    return won;
  };
  const hard = wins('hard');
  assert.ok(hard >= 8, `hard wygrał ${hard} z 24`);
  for (const way of ['idle', 'masher', 'reckless', 'timid'] as const) assert.ok(wins(way) <= 4, way);
});

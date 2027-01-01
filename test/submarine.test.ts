import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/submarine/data/bots.ts';
import { ITEMS, RULES } from '../src/submarine/data/rules.ts';
import { botInput, createBot } from '../src/submarine/sim/bots.ts';
import { beatOf, beside, createSubmarine, IDLE_INPUT, openHoles, placesOf, step, targetOf, under } from '../src/submarine/sim/submarine.ts';
import type { GameEvent, Input, SubmarineState } from '../src/submarine/sim/types.ts';

const E: Input = { ...IDLE_INPUT, act: true, hold: true };
const HOLD: Input = { ...IDLE_INPUT, hold: true };

/** Jeden tick, w którym coś robią tylko wskazani. */
function tick(state: SubmarineState, inputs: Record<number, Input> = {}): GameEvent[] {
  step(state, state.players.map((_, id) => inputs[id] ?? IDLE_INPUT));
  return state.events;
}
/** Partia tuż po „Pod wodę!”. Losowe dziury i bomby jeszcze się nie zaczęły. */
function flooded(players = 4, seed = 3): SubmarineState {
  const state = createSubmarine(players, seed);
  while (state.phase === 'seats') tick(state);
  return state;
}
/** Wszyscy w kolejności siedzenia: [0] to gracz z testu, [1] to jego sąsiad z prawej. */
const seat = (state: SubmarineState): number[] => state.order;
const put = (state: SubmarineState, id: number, x: number, water = 0.5) => Object.assign(state.players[id]!, { x, vx: 0, water });

/** Ciągnie pompę co `gap` ticków i zwraca wszystkie zdarzenia. */
function strokes(state: SubmarineState, id: number, count: number, gap: (state: SubmarineState) => number): GameEvent[] {
  const all: GameEvent[] = [];
  for (let i = 0; i < count; i++) {
    const p = state.players[id]!;
    const wait = i ? gap(state) : 1;
    for (let n = 1; n < wait; n++) all.push(...tick(state));
    all.push(...tick(state, { [id]: { ...E, gap: p.strokeAt < 0 ? 0 : state.tick + 1 - p.strokeAt } }));
  }
  return all;
}
function play(players: number, seed: number, json = false): SubmarineState {
  let state = createSubmarine(players, seed);
  const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id % 2 ? 'hard' : 'easy'], id + 9));
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    if (json && state.tick % 97 === 0) state = JSON.parse(JSON.stringify(state)) as SubmarineState;
  }
  return state;
}

test('Okręt podwodny: ta sama partia dwa razy daje to samo i przeżywa JSON', () => {
  assert.deepEqual(play(8, 77), play(8, 77, true));
});

test('Okręt podwodny: w dwójkę, trójkę i szesnaście osób partia się kończy, a punkty się zgadzają', () => {
  for (const players of [2, 3, 5, 16]) {
    const state = play(players, players + 40);
    assert.equal(state.round, RULES.rounds - 1);
    assert.ok(state.tick / 60 < 190, `${players} osób: partia trwa ${state.tick / 60} s`);
    const kills = state.players.reduce((sum, p) => sum + p.kills, 0);
    const total = state.players.reduce((sum, p) => sum + p.points, 0);
    assert.equal(total, RULES.rounds * ((players * (players - 1)) / 2) + kills * RULES.kill.points);
    assert.equal(Math.min(...placesOf(state)), 1);
  }
});

test('Okręt podwodny: w drugiej rundzie siedzi się obok kogo innego', () => {
  for (const players of [5, 8, 16]) {
    for (let seed = 1; seed < 40; seed++) {
      const { plan } = createSubmarine(players, seed);
      const pairs = plan.map((list) => list.map((id, i) => [id, list[(i + 1) % players]!].sort((a, b) => a - b).join()));
      assert.deepEqual([...plan[0]!].sort((a, b) => a - b), Array.from({ length: players }, (_, i) => i));
      assert.ok(pairs[1]!.filter((pair) => pairs[0]!.includes(pair)).length <= (players < 6 ? 1 : 0), `${players} osób, ziarno ${seed}`);
    }
  }
});

test('Okręt podwodny: pompa nie wylewa wody, tylko przelewa ją sąsiadowi', () => {
  const state = flooded();
  const [me, right] = seat(state) as [number, number];
  put(state, me, RULES.pumps[1]);
  put(state, right, RULES.valve, 0.2);
  const before = state.players[me]!.water + state.players[right]!.water;
  // Dwa ruchy mieszczą się przed pierwszą dziurą.
  strokes(state, me, 2, (s) => beatOf(s.players[me]!));
  assert.equal(beside(state, me, 1), right);
  assert.ok(state.players[me]!.water < 0.47 && state.players[right]!.water > 0.23);
  assert.ok(Math.abs(state.players[me]!.water + state.players[right]!.water - before) < 1e-9);
  assert.ok(state.players[right]!.wet[me]! > 0.03, 'sąsiad pamięta, czyja to woda');
});

test('Okręt podwodny: równy rytm przelewa dużo więcej niż wciskanie jak najszybciej', () => {
  const moved = (gap: (state: SubmarineState) => number) => {
    const state = flooded();
    const [me] = seat(state) as [number];
    put(state, me, RULES.pumps[0], 1e6);
    // Woda bez dna, żeby mierzyć samą pompę. Nikt nie tonie, bo liczy się tylko to, co poszło dalej.
    state.players[me]!.water = 0.99;
    const start = state.tick;
    while (state.tick - start < 360 && state.phase === 'flood') {
      state.players.forEach((p) => (p.water = Math.min(p.water, 0.5)));
      strokes(state, me, 1, () => 1);
      const wait = gap(state);
      for (let n = 1; n < wait; n++) tick(state);
    }
    return state.players[me]!.moved;
  };
  const beat = moved((s) => beatOf(s.players[seat(s)[0]!]!));
  const mash = moved(() => 6);
  const slow = moved(() => 75);
  assert.ok(beat > mash * 2, `w rytm ${beat.toFixed(2)}, na oślep ${mash.toFixed(2)}`);
  assert.ok(beat > slow * 2, `w rytm ${beat.toFixed(2)}, powoli ${slow.toFixed(2)}`);
});

test('Okręt podwodny: odstęp z ekranu gracza liczy się tylko w granicach, których nie da się nadużyć', () => {
  const state = flooded();
  const [me] = seat(state) as [number];
  put(state, me, RULES.pumps[0]);
  strokes(state, me, 1, () => 1);
  // Dziesięć ticków po ruchu ktoś twierdzi, że minął cały takt.
  for (let n = 1; n < 10; n++) tick(state);
  tick(state, { [me]: { ...E, gap: RULES.pump.beat } });
  assert.equal(state.players[me]!.combo, 0);
});

test('Okręt podwodny: pompa bez odpoczynku się zaciera, a po chwili znów działa', () => {
  const state = flooded();
  const [me] = seat(state) as [number];
  put(state, me, RULES.pumps[0]);
  const jam = strokes(state, me, 9, () => 5).filter((e) => e.type === 'jam');
  assert.equal(jam.length, 1);
  put(state, me, RULES.pumps[0]);
  const { moved } = state.players[me]!;
  assert.deepEqual(tick(state, { [me]: E }).filter((e) => e.type === 'stroke'), []);
  assert.equal(state.players[me]!.moved, moved);
  for (let n = 0; n < RULES.heat.jam; n++) tick(state);
  put(state, me, RULES.pumps[0]);
  assert.equal(tick(state, { [me]: E }).filter((e) => e.type === 'stroke').length, 1);
});

test('Okręt podwodny: zakręcony zawór oddaje wodę temu, kto pompuje, i go ogłusza', () => {
  const state = flooded();
  const [me, right] = seat(state) as [number, number];
  put(state, me, RULES.valve, 0.3);
  put(state, right, RULES.pumps[0], 0.3);
  tick(state, { [me]: E });
  const events = strokes(state, right, 1, () => 1);
  assert.equal(events.filter((e) => e.type === 'return' && e.player === me && e.on === right).length, 1);
  assert.ok(state.players[right]!.water > 0.33 && state.players[me]!.water <= 0.3 + 1e-9);
  assert.ok(state.players[right]!.stun > state.tick);
  assert.equal(state.players[me]!.returned, 1);
  // Przy zakręconym zaworze sam też nie pompuje, a drugi raz zakręci dopiero po chwili.
  put(state, me, RULES.pumps[1], 0.3);
  assert.deepEqual(tick(state, { [me]: E }).filter((e) => e.type === 'stroke'), []);
  for (let n = 0; n < RULES.shut.ticks; n++) tick(state);
  put(state, me, RULES.valve, 0.3);
  assert.deepEqual(tick(state, { [me]: E }).filter((e) => e.type === 'shut'), []);
});

test('Okręt podwodny: dziurę zatyka przytrzymane E, łata w końcu puszcza, a dociśnięta trzyma dłużej', () => {
  const pop = (press: boolean) => {
    const state = flooded();
    const [me] = seat(state) as [number];
    put(state, me, RULES.spots[2], 0);
    state.players[me]!.holes[2] = { state: 1, item: 0, until: 0, by: -1 };
    for (let n = 1; n < RULES.patch.ticks; n++) tick(state, { [me]: HOLD });
    assert.equal(openHoles({ ...state.players[me]!, holes: [state.players[me]!.holes[2]!] }), 1);
    const [patch] = tick(state, { [me]: HOLD }).filter((e) => e.type === 'patch');
    assert.ok(patch?.type === 'patch');
    const start = state.tick;
    const holds = ITEMS[patch.item]!.holds * 60;
    while (state.players[me]!.holes[2]!.state === 2) {
      put(state, me, RULES.spots[2], 0);
      // Inne dziury nie mają odciągać od tej jednej.
      state.players[me]!.holes.forEach((h, i) => i !== 2 && (h.state = 0));
      tick(state, press && state.tick - start > holds - RULES.patch.loose ? { [me]: HOLD } : {});
      if (state.tick - start > holds + RULES.patch.more / 2) break;
    }
    return { state, me, early: state.tick - start - holds };
  };
  const loose = pop(false);
  assert.equal(loose.early, 0);
  assert.equal(openHoles(loose.state.players[loose.me]!), 1);
  assert.ok(pop(true).early > 0, 'dociśnięta trzyma dalej');
});

test('Okręt podwodny: bomba spada na tego, kto ma najsuszej', () => {
  const state = flooded(5);
  const [aim] = seat(state).slice(2) as [number];
  let booms = 0;
  while (!booms) {
    state.players.forEach((p, id) => {
      p.water = id === aim ? 0.1 : 0.4;
      p.holes.forEach((h) => (h.state = 0));
    });
    for (const e of tick(state)) if (e.type === 'boom') booms += e.on === aim ? 1 : 99;
  }
  assert.equal(booms, 1);
  assert.equal(openHoles(state.players[aim]!), RULES.charge.holes);
  assert.equal(Math.round((state.tick - state.phaseAt) / 60), RULES.charge.at[0]);
});

test('Okręt podwodny: kto utonie, oddaje punkt temu, czyja to woda, a okręt się skraca', () => {
  const state = flooded(4);
  const [me, right, after] = seat(state) as [number, number, number];
  put(state, me, RULES.pumps[1], 0.9);
  put(state, right, RULES.valve, 0.8);
  const events: GameEvent[] = [];
  while (!state.players[right]!.out) events.push(...strokes(state, me, 8, (s) => beatOf(s.players[me]!)));
  assert.ok(events.some((e) => e.type === 'drown' && e.on === right && e.by === me));
  assert.equal(state.players[right]!.rank, 4);
  assert.equal(beside(state, me, 1), after);
  assert.equal(state.order.length, 3);
  // Koniec rundy: wszyscy poza graczem z testu toną naraz.
  for (const id of state.order) state.players[id]!.water = id === me ? 0.5 : 1;
  state.players.forEach((p, id) => id !== me && p.wet.fill(0));
  tick(state);
  assert.equal(state.phase, 'sunk');
  assert.equal(state.players[me]!.gain, 3 + RULES.kill.points);
  assert.equal(state.players[right]!.gain, 0);
});

test('Okręt podwodny: po utonięciu pływa się z wiertarką, a uderzenie od spodu strąca nurka', () => {
  const state = flooded(4);
  const [gone, next] = seat(state) as [number, number];
  state.players[gone]!.water = 1;
  tick(state);
  assert.ok(state.players[gone]!.out);
  const diver = state.players[gone]!;
  for (let n = 0; n < 140; n++) tick(state);
  Object.assign(diver, { x: state.order.indexOf(next) * RULES.room + RULES.spots[4], vx: 0 });
  assert.deepEqual(under(state, diver), { on: next, spot: 4 });
  const clean = () => state.players.forEach((p) => !p.out && Object.assign(p, { water: 0.1, holes: p.holes.map((h) => ({ ...h, state: 0 })) }));
  clean();
  // Pierwszy raz strąca go ten, komu wierci.
  for (let n = 0; n < 30; n++) tick(state, { [gone]: HOLD });
  put(state, next, RULES.spots[4], 0.1);
  clean();
  assert.equal(targetOf(state, next)?.kind, 'drill');
  assert.ok(tick(state, { [gone]: HOLD, [next]: E }).some((e) => e.type === 'bonk' && e.on === gone));
  for (let n = 0; n < RULES.diver.stun; n++) tick(state, { [gone]: HOLD });
  // Za drugim razem nikt nie przeszkadza, a dziura należy do nurka.
  put(state, next, RULES.pumps[0], 0.1);
  const all: GameEvent[] = [];
  // Zapas, bo w tym czasie blacha może pęknąć też sama i wiercenie zaczyna się od nowa.
  for (let n = 0; n < RULES.diver.ticks * 2 && !diver.drills; n++) {
    clean();
    all.push(...tick(state, { [gone]: HOLD }));
  }
  assert.equal(all.filter((e) => e.type === 'drill' && e.on === next).length, 1);
  assert.equal(state.players[next]!.holes[4]!.by, gone);
});

test('Okręt podwodny: lepszy bot wygrywa częściej, a głupie strategie przegrywają', () => {
  const wins = (first: keyof typeof BOT_SKILLS) => {
    let won = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const state = createSubmarine(4, seed);
      const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id ? 'normal' : first], seed * 31 + id));
      while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id)));
      if (placesOf(state)[0] === 1) won++;
    }
    return won;
  };
  assert.ok(wins('hard') >= 10);
  for (const way of ['idle', 'patcher', 'pumper', 'masher'] as const) assert.ok(wins(way) <= 3, way);
});

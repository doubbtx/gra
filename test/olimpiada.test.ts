import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/olimpiada/data/bots.ts';
import { DIVE, FENCE, HAMMER, HORSE, LIFT, RULES, SKI, type SportKey, SPORTS, SPRINT, SWIM, VAULT, WALK } from '../src/olimpiada/data/rules.ts';
import { TEXTS } from '../src/olimpiada/data/texts.ts';
import { botInput, createBot } from '../src/olimpiada/sim/bots.ts';
import { clockOf, createOlimpiada, IDLE_INPUT, placesOf, pointsFor, pointsOf, rankOf, sportOf, step } from '../src/olimpiada/sim/olimpiada.ts';
import { judgeIn, judgeLooks, PLAY } from '../src/olimpiada/sim/sports.ts';
import type { GameEvent, Input, OlimpiadaState } from '../src/olimpiada/sim/types.ts';
import { SPORTS as COSTUMES } from '../src/olimpiada/ui/costumes.ts';

const A: Input = { left: true, right: false, holdLeft: true, holdRight: false };
const D: Input = { left: false, right: true, holdLeft: false, holdRight: true };
const side = (s: number): Input => (s < 0 ? A : D);
/** Partia, w której pierwszy jest ten sport, tuż przed strzałem. */
function ready(sport: SportKey, players = 3, seed = 5): OlimpiadaState {
  const state = createOlimpiada(players, seed);
  state.sports[0] = sport;
  state.course = PLAY[sport].lay(state);
  return state;
}
/** Ta sama partia w chwili strzału. */
function started(sport: SportKey, players = 3, seed = 5): OlimpiadaState {
  const state = ready(sport, players, seed);
  while (state.phase !== 'play') step(state, []);
  return state;
}
/** Gra do końca konkurencji. `keys` mówi, co kto naciska w ticku liczonym od strzału. */
function play(state: OlimpiadaState, keys: (id: number, t: number) => Input | null): GameEvent[] {
  const all: GameEvent[] = [];
  while (state.phase === 'play') {
    step(state, state.players.map((_, id) => keys(id, clockOf(state) + 1) ?? IDLE_INPUT));
    all.push(...state.events);
  }
  return all;
}
const slips = (events: readonly GameEvent[], player: number) => events.flatMap((e) => (e.type === 'slip' && e.player === player ? [e.why] : []));
/** Na zmianę, co tyle ticków. */
const pace = (every: number) => (t: number): Input | null => (t % every ? null : side((t / every) % 2 ? -1 : 1));

test('na partię wypadają trzy różne sporty, po jednym z każdej grupy', () => {
  const seen = new Set<SportKey>();
  for (let seed = 1; seed < 80; seed++) {
    const { sports } = createOlimpiada(4, seed);
    assert.equal(sports.length, RULES.rounds);
    for (const group of RULES.groups) assert.equal(sports.filter((s) => group.includes(s)).length, 1);
    for (const s of sports) seen.add(s);
  }
  assert.equal(seen.size, SPORTS.length);
});

test('każdy sport ma strój, opis i oba klawisze', () => {
  assert.deepEqual([...COSTUMES], [...SPORTS]);
  for (const sport of SPORTS) {
    const { name, how, keys } = TEXTS.sport[sport];
    assert.ok(name && how && keys.every(Boolean), sport);
  }
});

test('punkty są za pokonanych i za medale, a remis daje to samo', () => {
  assert.deepEqual([1, 2, 3, 4, 8].map((place) => pointsFor(place, 8)), [11, 8, 6, 4, 0]);
  assert.deepEqual(rankOf([5, 9, 9, 1]), [3, 1, 1, 4]);
});

test('kto tylko stoi, nie dostaje ani punktu', () => {
  for (const sport of ['sprint', 'hammer', 'lift', 'swim', 'dive', 'ribbon', 'fence'] as const) {
    const state = started(sport);
    play(state, () => null);
    assert.deepEqual(pointsOf(state), [0, 0, 0], sport);
    assert.deepEqual(state.players[0]!.medals, [0, 0, 0], sport);
  }
});

test('sprint: szybsze nogi wygrywają, a ten sam klawisz dwa razy to potknięcie', () => {
  const state = started('sprint');
  const events = play(state, (id, t) => (id === 2 ? (t % 8 ? null : A) : pace(id ? 9 : 6)(t)));
  assert.deepEqual(state.players.map((p) => p.places[0]), [1, 2, 3]);
  assert.deepEqual([slips(events, 0), slips(events, 1)], [[], []]);
  assert.ok(slips(events, 2).includes('trip'));
  assert.ok(state.players[0]!.marks[0]!.ok);
});

test('sprint: ruch przed strzałem to falstart, a walenie w oba klawisze nic nie daje', () => {
  const state = ready('sprint');
  while (state.phase !== 'ready') step(state, []);
  while (state.tick < state.phaseAt + 25) step(state, []);
  step(state, [A]);
  assert.ok(state.events.some((e) => e.type === 'slip' && e.player === 0 && e.why === 'early'));
  assert.equal(state.players[0]!.body.lock, SPRINT.falseStart);
  while (state.phase === 'ready') step(state, []);
  play(state, (id, t) => (id === 1 ? pace(7)(t) : id === 2 && t % 3 === 0 ? { left: true, right: true, holdLeft: true, holdRight: true } : null));
  assert.ok(state.players[2]!.body.x < 5);
});

test('chód: biec wolno tylko wtedy, gdy sędzia czyta', () => {
  const state = started('walk');
  const { course } = state;
  const events = play(state, (id, t) => (id === 0 ? pace(7)(t) : id === 1 && judgeIn(course, t) > 30 ? pace(7)(t) : null));
  assert.ok(slips(events, 0).includes('card'));
  assert.ok(!slips(events, 1).includes('card'));
  assert.equal(state.players[1]!.places[0], 1);
  assert.ok(judgeLooks(course, course[0]!) && !judgeLooks(course, course[0]! - 1));
  assert.ok(WALK.warn > 20, 'na reakcję musi zostać czas');
});

test('konie: nad rowem wystarcza tylko długi skok', () => {
  for (const [key, clean] of [[A, false], [D, true]] as const) {
    const state = started('horse');
    state.course = [HORSE.first, 1];
    const hop = HORSE.hops[clean ? 1 : 0]!;
    const middle = HORSE.first + HORSE.wide / 2;
    const events = play(state, (id) => (id === 0 && !state.players[0]!.body.n && state.players[0]!.body.x >= middle - (hop / 2) * HORSE.pace ? key : null));
    assert.equal(slips(events, 0).includes('rail'), !clean);
    assert.ok(slips(events, 1).includes('rail'), 'bez skoku drążek spada');
    assert.equal(state.players[0]!.marks[0]!.ok, true);
  }
});

test('tyczka: wyżej leci ten, kto nacisnął, gdy się prostuje', () => {
  const state = started('vault');
  const at = [VAULT.best, 0.5];
  play(state, (id, t) => {
    const { body } = state.players[id]!;
    if (id > 1) return null;
    if (body.stage === 0) return pace(8)(t);
    return body.stage === 1 && body.a >= at[id]! - 0.01 && body.pressAt < body.since + 5 ? A : null;
  });
  const [first, second, third] = state.players.map((p) => p.marks[0]!.value);
  assert.ok(first! > second! && second! > third!, `${first} ${second} ${third}`);
  assert.equal(state.players[0]!.body.tries.length, VAULT.tries);
});

test('kocioł: puszczony z przodu leci daleko, a z tyłu w siatkę', () => {
  const state = started('hammer');
  let spins = 0;
  const events = play(state, (id) => {
    const { body } = state.players[id]!;
    if (id > 1 || body.stage) return null;
    const part = body.a % 1;
    if (body.a < 5) return part >= HAMMER.tap && body.n !== Math.floor(body.a) + 1 ? (spins++, A) : null;
    return Math.abs(part - (id ? 0.5 : 0.99)) < 0.02 ? D : null;
  });
  assert.ok(spins > 8);
  assert.ok(state.players[0]!.marks[0]!.value > 45);
  assert.equal(state.players[1]!.marks[0]!.value, 0);
  assert.ok(slips(events, 1).includes('cage') && !slips(events, 0).includes('cage'));
});

test('ciężary: kto poprawia przechył, ten trzyma dłużej', () => {
  const state = started('lift');
  const events = play(state, (id, t) => {
    const { body } = state.players[id]!;
    if (body.stage === 0) return pace(7)(t);
    return id === 0 && t % 6 === 0 && Math.abs(body.a + body.b * 12) > 0.12 ? side(-(body.a + body.b * 12)) : null;
  });
  assert.ok(state.players[0]!.marks[0]!.value > state.players[1]!.marks[0]!.value + 20);
  assert.ok(slips(events, 1).includes('drop'));
  assert.ok(state.players[1]!.marks[0]!.value >= LIFT.base);
});

test('narty: bez telemarku jest wywrotka i krótszy skok', () => {
  const state = started('ski');
  const events = play(state, (id) => {
    const { body } = state.players[id]!;
    const since = clockOf(state) + 1 - body.since;
    if (id > 1) return null;
    if (body.stage === 0) return since === SKI.inrun ? A : null;
    if (body.stage !== 1) return null;
    if (SKI.flight - since === SKI.ideal) return id ? null : A;
    const lean = body.a + body.b * 20;
    return { left: false, right: false, holdLeft: lean > 0.06, holdRight: lean < -0.06 };
  });
  const [first, second] = state.players.map((p) => p.body.tries);
  assert.ok(first!.every((x, i) => x > second![i]! * 1.5), `${first} ${second}`);
  assert.ok(slips(events, 1).every((why) => why === 'crash') && !slips(events, 0).length);
});

test('pływanie: liczy się trafianie w rytm, a nie walenie w klawisze', () => {
  const state = started('swim');
  play(state, (id, t) => {
    const i = state.course.indexOf(t);
    if (id === 0) return i < 0 ? null : side(i % 2 ? 1 : -1);
    return id === 1 ? pace(5)(t) : null;
  });
  assert.ok(state.players[0]!.marks[0]!.ok);
  assert.ok(state.players[1]!.body.x < SWIM.length / 3);
});

test('woda: głową w dół daje punkty, a stanie na trampolinie nie', () => {
  const state = started('dive');
  const events = play(state, (id) => {
    const { body } = state.players[id]!;
    if (body.stage !== 1 || id === 2) return null;
    // Gdzie skończy, jeśli teraz puści klawisz.
    const end = body.a + (DIVE.fall - (clockOf(state) - body.since)) * DIVE.open + (body.v - DIVE.open) / DIVE.turn;
    return id || end < 2.5 ? { left: false, right: false, holdLeft: true, holdRight: false } : null;
  });
  const { tries } = state.players[0]!.body;
  assert.equal(tries.length, DIVE.tries);
  assert.ok(tries.every((x) => x > DIVE.base + 1.5 * DIVE.each), String(tries));
  assert.ok(slips(events, 2).length === DIVE.tries && slips(events, 2).every((why) => why === 'flop'));
});

test('wstążka: zła strona plącze i zabiera punkty', () => {
  const state = started('ribbon');
  const at = (t: number) => state.course.findIndex((x, i) => i % 2 === 0 && x === t);
  const events = play(state, (id, t) => {
    const i = at(t);
    return i < 0 || id > 1 ? null : side(state.course[i + 1]! * (id ? -1 : 1));
  });
  assert.equal(state.players[0]!.marks[0]!.value, 10);
  assert.equal(state.players[1]!.marks[0]!.value, 0);
  assert.ok(slips(events, 1).every((why) => why === 'tangle'));
});

test('szermierka: szybszy dostaje premię, a szeregowego z białą flagą się nie tnie', () => {
  const state = started('fence');
  const sent = (t: number, late: number) => state.course.findIndex((x, i) => i % 2 === 0 && x === t - late);
  const events = play(state, (id, t) => {
    const i = sent(t, [14, 20, 20][id]!);
    if (i < 0) return null;
    const way = state.course[i + 1]!;
    return way ? side(way) : id === 2 ? A : null;
  });
  const touches = events.filter((e) => e.type === 'touch');
  assert.equal(touches.length, FENCE.bouts);
  assert.ok(touches.every((e) => e.type === 'touch' && e.player === 0));
  assert.deepEqual(state.players.map((p) => p.places[0]), [1, 2, 3]);
  assert.equal(slips(events, 2).length, FENCE.fakes);
  assert.equal(slips(events, 1).length, 0);
});

test('witaminy skracają karę po potknięciu', () => {
  const locks = [false, true].map((gear) => {
    const state = started('sprint');
    state.players[0]!.gear = gear;
    step(state, [A]);
    for (let i = 0; i < 9; i++) step(state, []);
    step(state, [A]);
    return state.players[0]!.body.lock - clockOf(state);
  });
  assert.ok(locks[1]! < locks[0]!);
});

test('partia trwa około półtorej minuty, a lepszy gracz zwykle wygrywa', () => {
  let [wins, ticks] = [0, 0];
  const games = 24;
  for (let g = 0; g < games; g++) {
    const state = createOlimpiada(6, 100 + g);
    const minds = state.players.map((_, id) => createBot(id ? BOT_SKILLS.normal : BOT_SKILLS.hard, g * 50 + id));
    while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id)));
    wins += Number(placesOf(state)[0] === 1);
    ticks += state.tick;
    assert.equal(state.players[0]!.marks.length, RULES.rounds);
    assert.ok(sportOf(state));
  }
  assert.ok(wins >= games / 2, `wygrane ${wins} z ${games}`);
  assert.ok(ticks / games / 60 > 75 && ticks / games / 60 < 110, `${ticks / games / 60} s`);
});

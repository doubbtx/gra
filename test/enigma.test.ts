import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/enigma/data/bots.ts';
import { KEYS, LONGEST, RULES } from '../src/enigma/data/rules.ts';
import { botInput, createBot } from '../src/enigma/sim/bots.ts';
import { canTry, cipherOf, compare, createEnigma, IDLE_INPUT, isFake, marksOf, MAX_VALUE, packed, placesOf, step, turnOf, unpacked, victimsOf } from '../src/enigma/sim/enigma.ts';
import { ENIGMA } from '../src/enigma/sim/online.ts';
import type { EnigmaState, Input } from '../src/enigma/sim/types.ts';
import { equip } from '../src/net/kits.ts';

const nothing = (state: EnigmaState): Input[] => state.players.map(() => IDLE_INPUT);
const run = (state: EnigmaState, ticks: number): void => {
  for (let i = 0; i < ticks; i++) step(state, nothing(state));
};
const until = (state: EnigmaState, done: () => boolean): void => {
  for (let i = 0; i < 20000 && !done(); i++) step(state, nothing(state));
  assert.ok(done());
};
/** Partia, w której maszyny już działają, z podanym szyfrem. */
function ready(players: number, code: readonly number[], round = 0): EnigmaState {
  const state = createEnigma(players, 5);
  until(state, () => state.phase === 'crack' && state.round === round);
  state.code = [...code];
  return state;
}
const send = (state: EnigmaState, player: number, keys: readonly number[], fake = false): void =>
  step(state, nothing(state).map((idle, id) => (id === player ? { turn: turnOf(state), value: packed(keys, fake), send: true } : idle)));

test('maszyna liczy litery dobre i te na swoim miejscu, a powtórzonych nie liczy dwa razy', () => {
  assert.deepEqual(compare([0, 1, 2, 3], [0, 1, 2, 3]), { good: 4, placed: 4 });
  assert.deepEqual(compare([0, 1, 2, 3], [3, 1, 5, 0]), { good: 3, placed: 1 });
  assert.deepEqual(compare([0, 0, 0, 0], [0, 1, 0, 2]), { good: 2, placed: 2 });
  assert.deepEqual(compare([0, 0, 1, 1], [1, 2, 3, 1]), { good: 2, placed: 1 });
  assert.deepEqual(compare([4, 4, 4, 4], [0, 1, 2, 3]), { good: 0, placed: 0 });
});

test('kolory na literach zgadzają się z kropkami, które widzą inni', () => {
  assert.deepEqual(marksOf([0, 1, 2, 3], [0, 1, 2, 3]), [2, 2, 2, 2]);
  assert.deepEqual(marksOf([0, 1, 2, 3], [3, 1, 5, 0]), [1, 2, 0, 1]);
  // Nadmiar tej samej litery jest szary, a zielone liczą się pierwsze.
  assert.deepEqual(marksOf([0, 0, 0, 1], [1, 2, 0, 3]), [0, 0, 2, 1]);
  assert.deepEqual(marksOf([4, 4, 2, 2, 1], [2, 4, 4, 3, 3]), [1, 2, 1, 0, 0]);
  for (let n = 0; n < 4096; n += 7) for (let m = 3; m < 4096; m += 97) {
    const [keys, code] = [n, m].map((k) => [k % 8, (k >> 3) % 8, (k >> 6) % 8, (k >> 9) % 8]) as [number[], number[]];
    const marks = marksOf(keys, code);
    assert.deepEqual({ good: marks.filter(Boolean).length, placed: marks.filter((mark) => mark === 2).length }, compare(keys, code));
  }
});

test('próba mieści się w jednej liczbie razem z kłamstwem', () => {
  for (const keys of [[0, 0, 0, 0], [7, 7, 7, 7], [1, 0, 6, 3], [7, 7, 7, 7, 7], [0, 3, 1, 0, 2]]) for (const fake of [true, false]) {
    const value = packed(keys, fake);
    assert.ok(value >= 0 && value <= MAX_VALUE);
    assert.deepEqual(unpacked(value, keys.length), { keys, fake });
  }
});

test('szyfry są coraz trudniejsze, a litery powtarzają się dopiero w ostatnim', () => {
  let repeated = 0;
  const seen = new Set<string>();
  for (let seed = 1; seed <= 80; seed++) {
    const state = createEnigma(5, seed);
    for (const [round, { places, keys, repeats }] of RULES.ciphers.entries()) {
      until(state, () => state.round === round && state.phase === 'ready');
      assert.equal(state.code.length, places);
      assert.ok(places <= LONGEST);
      assert.ok(state.code.every((key) => key >= 0 && key < keys && key < KEYS.length));
      const different = new Set(state.code).size === places;
      if (!repeats) assert.ok(different);
      repeated += Number(!different);
      if (!round) seen.add(state.code.join(''));
    }
  }
  assert.ok(repeated > 20 && seen.size > 55, `${repeated} ${seen.size}`);
});

test('kto złamie pierwszy, ten dostaje najwięcej, a reszcie zostaje mało czasu', () => {
  const state = ready(6, [0, 1, 2, 3]);
  send(state, 2, [0, 1, 2, 3]);
  assert.ok(state.phaseEndsAt - state.tick <= RULES.rushTicks);
  send(state, 4, [0, 1, 2, 3]);
  // Trzy litery na swoim miejscu to punkt pocieszenia.
  send(state, 1, [0, 1, 2, 5]);
  send(state, 3, [3, 2, 1, 0]);
  assert.ok(!canTry(state, state.players[2]!));
  until(state, () => state.phase === 'reveal');
  assert.deepEqual(state.players.map((p) => p.gained), [0, 1, 6, 0, 4, 0]);
  assert.deepEqual(state.players.map((p) => p.solved), [0, 0, 1, 0, 1, 0]);
  assert.deepEqual(placesOf(state), [4, 3, 1, 4, 2, 4]);
});

test('ostatni szyfr płaci podwójnie', () => {
  const state = ready(5, [0, 0, 1, 1, 4], 2);
  send(state, 0, [0, 0, 1, 1, 4]);
  until(state, () => state.phase === 'reveal');
  assert.equal(state.players[0]!.gained, 12);
});

test('maszyna nie przyjmuje prób za szybko, za wielu ani z cudzego szyfru', () => {
  const state = ready(5, [0, 1, 2, 3]);
  send(state, 0, [5, 4, 3, 2]);
  send(state, 0, [5, 4, 3, 1]);
  assert.equal(state.players[0]!.tries.length, 1);
  run(state, RULES.spinTicks);
  // W pierwszym szyfrze jest tylko sześć liter.
  send(state, 0, [6, 7, 0, 1]);
  step(state, nothing(state).map((idle, id) => (id ? idle : { turn: 2, value: 0, send: true })));
  assert.equal(state.players[0]!.tries.length, 1);
  for (let i = 0; i < 9; i++) {
    send(state, 0, [5, 4, 3, i % 3]);
    run(state, RULES.spinTicks);
  }
  assert.equal(state.players[0]!.tries.length, RULES.tries);
  assert.equal(state.phase, 'crack');
});

test('fałszywy meldunek pokazuje innym nieprawdę, raz na szyfr i za cenę dłuższego czekania', () => {
  for (let seed = 1; seed < 30; seed++) {
    const state = createEnigma(5, seed);
    until(state, () => state.phase === 'crack');
    send(state, 0, [0, 1, 2, 4], true);
    const [first] = state.players[0]!.tries;
    if (first!.truth.placed === 4) continue;
    assert.deepEqual(first!.truth, compare([0, 1, 2, 4], state.code));
    assert.ok(isFake(first!));
    const { good, placed } = first!.shown;
    assert.ok(placed <= good && good <= 4 && placed < 4 && !(good === 4 && placed === 3));
    run(state, RULES.spinTicks + 1);
    assert.ok(!canTry(state, state.players[0]!));
    run(state, RULES.fakeTicks);
    send(state, 0, [4, 3, 2, 1], true);
    assert.equal(state.players[0]!.tries.length, 2);
    assert.ok(!isFake(state.players[0]!.tries[1]!));
  }
});

test('złamanego szyfru nie da się zmyślić', () => {
  const state = ready(5, [0, 1, 2, 3]);
  send(state, 0, [0, 1, 2, 3], true);
  assert.equal(state.players[0]!.cracked, 1);
  assert.ok(!isFake(state.players[0]!.tries[0]!));
});

test('nabrany jest ten, czyja następna próba pasuje do kłamstwa', () => {
  const state = ready(5, [0, 1, 2, 3]);
  send(state, 0, [4, 5, 0, 1], true);
  // Prawda: dwie dobre, żadna na miejscu. Wmawiamy, że nie ma ani jednej.
  state.players[0]!.tries[0]!.shown = { good: 0, placed: 0 };
  // Kto nadaje od razu, ten jeszcze nie zdążył przeczytać.
  send(state, 1, [2, 2, 3, 3]);
  run(state, RULES.readTicks);
  send(state, 2, [2, 2, 3, 3]);
  send(state, 3, [0, 1, 2, 5]);
  assert.deepEqual(victimsOf(state, 0), [2]);
  until(state, () => state.phase === 'reveal');
  assert.equal(state.players[0]!.gained, RULES.fooled);
  assert.deepEqual(state.players.map((p) => p.duped), [0, 0, 1, 0, 0]);
  assert.deepEqual(state.players.map((p) => p.fooled), [1, 0, 0, 0, 0]);
});

test('kartka z kosza wskazuje literę, której nie ma, i zabiera próbę', () => {
  const rules = equip(ENIGMA, [{ gear: true, soup: 0 }, { gear: false, soup: 0 }, { gear: false, soup: 0 }, { gear: false, soup: 0 }, { gear: false, soup: 0 }]);
  for (let seed = 1; seed < 40; seed++) {
    const state = rules.create(5, seed);
    for (const round of RULES.ciphers.keys()) {
      until(state, () => state.phase === 'crack' && state.round === round);
      const [me, other] = state.players;
      assert.ok(me!.tip >= 0 && me!.tip < cipherOf(state).keys && !state.code.includes(me!.tip));
      assert.equal(me!.left, RULES.tipTries);
      assert.equal(other!.tip, -1);
      assert.equal(other!.left, RULES.tries);
    }
  }
});

test('grochówka w Enigmie zabiera 3 lub 6 sekund tylko przy pierwszym szyfrze', () => {
  const rules = equip(ENIGMA, [0, 1, 2, 0, 0].map((soup) => ({ gear: false, soup })));
  const state = rules.create(5, 3);
  until(state, () => state.phase === 'crack');
  for (let tick = 0; tick <= 360; tick++) {
    for (const id of [0, 1, 2]) {
      assert.equal(canTry(state, state.players[id]!), tick >= id * 180);
      assert.equal(rules.stuck!(state, id), Math.max(0, id * 180 - tick));
    }
    rules.step(state, nothing(state));
  }
  until(state, () => state.round === 1 && state.phase === 'crack');
  assert.ok(state.players.every((player) => canTry(state, player)));
});

test('partia botów kończy się, a to samo ziarno daje to samo', () => {
  const play = (seed: number): EnigmaState => {
    const state = createEnigma(7, seed);
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id % 2 ? 'hard' : 'easy'], seed + id));
    for (let i = 0; i < 60 * 400 && state.phase !== 'over'; i++) step(state, minds.map((mind, id) => botInput(mind, state, id)));
    return state;
  };
  for (const seed of [1, 2, 3]) {
    const state = play(seed);
    assert.equal(state.phase, 'over');
    assert.ok(state.players.some((p) => p.points > 0));
    assert.equal(JSON.stringify(state), JSON.stringify(play(seed)));
  }
});

test('bot nie zagląda do szyfru', () => {
  const state = ready(5, [0, 1, 2, 3]);
  const other = structuredClone(state);
  other.code = [5, 4, 3, 2];
  const [a, b] = [createBot(BOT_SKILLS.hard, 9), createBot(BOT_SKILLS.hard, 9)];
  for (let i = 0; i < 60 * 25; i++) {
    state.tick++;
    other.tick++;
    assert.deepEqual(botInput(a, state, 0), botInput(b, other, 0));
  }
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALPHABET } from '../src/dictation/data/spelling.ts';
import { encode, missing, sumOf } from '../src/dictation/sim/dictation.ts';
import { BOT_SKILLS } from '../src/exam/data/bots.ts';
import { CHOICES } from '../src/exam/data/choices.ts';
import { LIES } from '../src/exam/data/lies.ts';
import { NUMBERS } from '../src/exam/data/numbers.ts';
import { RULES } from '../src/exam/data/rules.ts';
import { botInput, createBot } from '../src/exam/sim/bots.ts';
import { answersOf, bare, canShow, createExam, crossedOf, IDLE_INPUT, isOpen, isTruth, lieOf, MAX_VALUE, numberOf, placesOf, rightOf, step, taskOf, turnOf } from '../src/exam/sim/exam.ts';
import { EXAM } from '../src/exam/sim/online.ts';
import type { ExamState, Input } from '../src/exam/sim/types.ts';
import { equip } from '../src/net/kits.ts';
import { RemoteRound, Referee } from '../src/net/round.ts';

const CHOICE = 0;
const NUMBER = 1;
const LIE = 3;
const LAST = RULES.tasks.length - 1;

/** Wszyscy są na sali, a zmienia się tylko to, co podane. */
const tick = (state: ExamState, change: Record<number, Partial<Input>> = {}): void =>
  step(state, state.players.map((p, id) => ({ ...IDLE_INPUT, turn: turnOf(state), letters: p.chunks[0]!, ...change[id] })));
/** Przewija do pytania numer `round`. Nikt po drodze nie odpowiada. */
function ask(state: ExamState, round: number): void {
  while (state.phase !== 'ask' || state.round < round) tick(state);
}
function pick(state: ExamState, player: number, value: number): void {
  tick(state, { [player]: { send: true, value } });
}
/** Gracz wpisuje całą fałszywkę i ją oddaje. */
function invent(state: ExamState, player: number, text: string): void {
  for (let part = missing(state.players[player]!, text); part; part = missing(state.players[player]!, text)) tick(state, { [player]: part });
  tick(state, { [player]: { send: true, sum: sumOf(encode(text)) } });
}
const finish = (state: ExamState): void => {
  while (isOpen(state)) tick(state);
};

test('każde pytanie ma jedną dobrą odpowiedź, a zmyślenia pani Halinki nie są prawdą', () => {
  for (const [question, ...answers] of CHOICES) {
    assert.equal(answers.length, 4, question);
    assert.equal(new Set(answers.map((a) => a.toLowerCase())).size, 4, question);
  }
  for (const [question, answer, , from, to] of NUMBERS) {
    assert.ok(from < answer && answer < to && from >= 0 && to <= MAX_VALUE, question);
    for (const value of [answer, from, to]) assert.ok(Number.isInteger(value), question);
  }
  LIES.forEach(({ q, truth, also = [], fakes }, id) => {
    assert.equal(q.split('____').length, 2, q);
    assert.equal(fakes.length, 8, q);
    for (const text of [truth, ...also, ...fakes]) {
      assert.ok(text.length <= RULES.letters, text);
      assert.ok([...text].every((letter) => ALPHABET.includes(letter)), text);
    }
    assert.equal(new Set([truth, ...fakes].map(bare)).size, 9, q);
    const state = { round: LIE, asked: [0, 0, 0, id], orders: [] };
    for (const text of fakes) assert.ok(!isTruth(state, text), `${q} ${text}`);
  });
  for (const list of [CHOICES.map((c) => c[0]), NUMBERS.map((n) => n[0]), LIES.map((l) => l.q)]) assert.equal(new Set(list).size, list.length);
});

test('ta sama gra z tego samego ziarna, inna z innego, a pytania się nie powtarzają', () => {
  assert.deepEqual(createExam(8, 5), createExam(8, 5));
  const seen = new Set<string>();
  for (let seed = 1; seed <= 60; seed++) {
    const { asked } = createExam(8, seed);
    seen.add(asked.join());
    for (const kind of ['choice', 'number', 'lie']) {
      const ids = asked.filter((_, i) => RULES.tasks[i]!.kind === kind);
      assert.equal(new Set(ids).size, ids.length);
    }
  }
  assert.equal(seen.size, 60);
});

test('cztery odpowiedzi: szybsi dostają więcej, zła zabiera punkt, ale nie poniżej zera', () => {
  const state = createExam(5, 3);
  ask(state, CHOICE);
  state.players[3]!.points = 5;
  const right = rightOf(state);
  assert.equal(answersOf(state)[right], CHOICES[state.asked[0]!]![1]);
  const wrong = (right + 1) % 4;
  pick(state, 0, right);
  tick(state, { 1: { send: true, value: right }, 2: { send: true, value: wrong }, 3: { send: true, value: wrong } });
  finish(state);
  assert.equal(state.phase, 'reveal');
  assert.deepEqual(state.players.map((p) => p.points), [4, 3, 0, 4, 0]);
  assert.deepEqual(state.players.map((p) => p.good), [true, true, false, false, false]);
  assert.deepEqual(state.players.map((p) => p.misses), [0, 0, 1, 1, 0], 'brak odpowiedzi to nie zła odpowiedź');
});

test('gdy odpowie połowa, reszcie zostaje mało czasu, a gdy wszyscy, pytanie się kończy', () => {
  const state = createExam(4, 3);
  ask(state, CHOICE);
  const end = state.phaseEndsAt;
  pick(state, 0, 0);
  assert.equal(state.phaseEndsAt, end);
  pick(state, 1, 0);
  assert.equal(state.phaseEndsAt, state.tick + RULES.rushTicks.choice);
  pick(state, 2, 0);
  assert.equal(state.phase, 'ask');
  pick(state, 3, 0);
  assert.equal(state.phase, 'reveal');
});

test('kartka: punkt za każdego, kto po niej odpowiedział tak samo, najwyżej dwa', () => {
  const state = createExam(8, 4);
  ask(state, CHOICE);
  const right = rightOf(state);
  const lie = (right + 1) % 4;
  tick(state, { 0: { hold: true, show: lie } });
  assert.equal(state.players[0]!.card, -1, 'kartka jest dopiero po odpowiedzi');
  pick(state, 6, lie);
  pick(state, 0, right);
  assert.ok(canShow(state, 0));
  tick(state, { 0: { hold: true, show: lie } });
  assert.equal(state.players[0]!.card, lie);
  tick(state, { 0: { hold: true, show: right } });
  assert.equal(state.players[0]!.card, lie, 'kartkę podnosi się raz');
  for (const id of [1, 2, 3]) pick(state, id, lie);
  finish(state);
  const [me] = state.players;
  assert.equal(me!.gained, RULES.right + RULES.fast[0] + RULES.cards);
  assert.equal(me!.fooled, 3, 'kto odpowiedział wcześniej, ten się nie nabrał');
});

test('na oko: liczy się odległość, remis dzieli miejsce, a trafienie w punkt daje dodatek', () => {
  const state = createExam(6, 9);
  ask(state, NUMBER);
  const [, truth, , from, to] = numberOf(state);
  assert.ok(truth - 3 >= from && truth + 3 <= to, 'test potrzebuje pytania z zapasem');
  tick(state, { 0: { send: true, value: truth }, 1: { send: true, value: truth + 1 }, 2: { send: true, value: truth - 1 }, 3: { send: true, value: truth + 2 }, 4: { send: true, value: -5 } });
  assert.equal(state.players[4]!.answer, from, 'liczba spoza skali wraca na jej koniec');
  finish(state);
  assert.deepEqual(state.players.map((p) => p.gained), [5, 2, 2, 0, 0, 0]);
  assert.deepEqual(state.players.map((p) => p.good), [true, false, false, false, false, false]);
});

test('fałszywka: prawdy nie wolno wpisać, takie same się łączą, a własnej nie da się wybrać', () => {
  const state = createExam(5, 6);
  ask(state, LIE);
  const { truth } = lieOf(state);
  invent(state, 0, bare(truth));
  assert.equal(state.players[0]!.tooTrue, true);
  assert.equal(state.players[0]!.doneAt, -1);
  assert.ok(state.events.some((e) => e.type === 'truth'));
  invent(state, 0, 'kisiel z żabą');
  assert.equal(state.players[0]!.tooTrue, false);
  invent(state, 1, '  kisiel z  zaba ');
  invent(state, 2, 'teściowa');
  finish2(state);
  const mine = state.options.findIndex((o) => o.by.includes(0));
  assert.deepEqual(state.options[mine]!.by, [0, 1]);
  assert.equal(state.options.length, RULES.options, 'brakujące dokłada pani Halinka');
  assert.equal(state.options.filter((o) => o.truth).length, 1);
  pick(state, 0, mine);
  assert.equal(state.players[0]!.doneAt, -1);
  const right = state.options.findIndex((o) => o.truth);
  tick(state, { 0: { send: true, value: right }, 1: { send: true, value: state.options.findIndex((o) => o.by.includes(2)) }, 2: { send: true, value: mine }, 3: { send: true, value: mine } });
  finish(state);
  assert.deepEqual(state.players.map((p) => p.gained), [RULES.truth + 2 * RULES.fooled, 2 * RULES.fooled, RULES.fooled, 0, 0]);
  assert.deepEqual(state.players.map((p) => p.fooled), [2, 2, 1, 0, 0]);
});
/** Przewija samo pisanie, do głosowania. */
function finish2(state: ExamState): void {
  while (state.phase === 'ask') tick(state);
}

test('kto nie zdążył z Enterem, temu liczy się to, co już wpisał, a ostatnie pytanie płaci podwójnie', () => {
  const state = createExam(5, 6);
  ask(state, LAST);
  assert.equal(taskOf(state).worth, 2);
  const text = 'kot prezesa';
  for (let part = missing(state.players[0]!, text); part; part = missing(state.players[0]!, text)) tick(state, { 0: part });
  finish2(state);
  assert.deepEqual(state.options.find((o) => o.by.includes(0))?.text, text);
  pick(state, 1, state.options.findIndex((o) => o.truth));
  finish(state);
  assert.equal(state.players[1]!.points, 2 * RULES.truth);
});

test('koperta skreśla złą odpowiedź, a zła zabiera z nią dwa punkty', () => {
  const rules = equip(EXAM, [{ gear: true, soup: 0 }]);
  const state = rules.create(5, 8);
  assert.equal(state.players[0]!.gift, true);
  ask(state, CHOICE);
  const crossed = crossedOf(state, 0);
  assert.equal(crossed.length, RULES.crossed);
  assert.ok(!crossed.includes(rightOf(state)));
  assert.deepEqual(crossedOf(state, 1), []);
  state.players[0]!.points = state.players[1]!.points = 5;
  tick(state, { 0: { send: true, value: crossed[0]! }, 1: { send: true, value: crossed[1]! } });
  finish(state);
  assert.deepEqual(state.players.slice(0, 2).map((p) => p.points), [3, 4]);
  ask(state, LIE);
  finish2(state);
  assert.equal(crossedOf(state, 0).length, RULES.crossed);
  assert.ok(crossedOf(state, 0).every((i) => !state.options[i]!.truth));
});

test('złe i spóźnione rozkazy niczego nie psują', () => {
  const state = createExam(5, 2);
  ask(state, CHOICE);
  for (const value of [-1, 4, 99, 0.5]) pick(state, 0, value);
  tick(state, { 0: { send: true, value: 0, turn: turnOf(state) + 2 } });
  assert.equal(state.players[0]!.away, true);
  assert.equal(state.players[0]!.answer, -1);
  ask(state, LIE);
  tick(state, { 0: { slot: 99, letters: 5 }, 1: { slot: -1, letters: 5 }, 2: { slot: 0, letters: -9 } });
  for (const p of state.players) assert.deepEqual(p.chunks, encode(''));
  finish2(state);
  for (const value of [-1, 50]) pick(state, 0, value);
  assert.equal(state.players[0]!.doneAt, -1);
});

test('boty grają do końca, bez zdradzania numeru i zawsze tak samo', () => {
  const run = (seed: number, players: number) => {
    const state = createExam(players, seed);
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id % 2 ? 'normal' : 'easy'], seed + id));
    let ticks = 0;
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      assert.ok(ticks++ < 60 * 200, 'gra się nie kończy');
    }
    return state;
  };
  for (let seed = 1; seed <= 12; seed++) {
    const state = run(seed, 2 + (seed % 7));
    assert.deepEqual(run(seed, 2 + (seed % 7)), state);
    assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
    assert.ok(placesOf(state).includes(1));
    assert.ok(state.players.some((p) => p.points > 0));
    assert.ok(state.players.every((p) => p.points >= 0));
  }
});

for (const lossy of [false, true]) test(`przez ${lossy ? 'szarpane' : 'równe'} łącze dochodzi każda odpowiedź i cała fałszywka`, () => {
  const players = 5;
  const referee = new Referee(EXAM, Array.from({ length: players }, (_, i) => i === 0), 21, 'normal');
  const sent: { at: number; tick: number; order: number[] }[] = [];
  const back: { at: number; first: number; orders: number[][]; margin: number }[] = [];
  let now = 0;
  let dice = 7;
  const random = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
  const guest = new RemoteRound(EXAM, { players, seed: 21, me: 0, lead: 12 }, (at, order) => {
    const luck = lossy ? random() : 1;
    if (luck > 0.05) sent.push({ at: now + 5 + Math.floor(random() * 5) + (luck < 0.1 ? 25 : 0), tick: at, order });
  });
  const text = 'kot na urlopie';
  let lies = 0;
  while (referee.state.phase !== 'over') {
    now++;
    const { state } = guest;
    const me = state.players[0]!;
    const input: Input = { ...IDLE_INPUT, turn: turnOf(state) };
    const gone = state.tick - state.phaseAt;
    if (isOpen(state) && me.doneAt < 0) {
      const { kind } = taskOf(state);
      if (kind === 'lie' && state.phase === 'ask') {
        const typed = text.slice(0, Math.floor(gone / 4));
        Object.assign(input, { letters: me.chunks[0]! }, missing(me, typed), typed === text ? { send: true, sum: sumOf(encode(text)) } : {});
      } else if (gone > 40 && gone % 30 === 0) {
        input.send = true;
        input.value = state.phase === 'vote' ? state.options.findIndex((o) => o.truth) : kind === 'choice' ? rightOf(state) : numberOf(state)[1];
      }
    }
    guest.advance(input);
    for (const message of sent.filter((m) => m.at <= now)) referee.receive(0, message.tick, message.order);
    sent.splice(0, sent.length, ...sent.filter((m) => m.at > now));
    const first = referee.state.tick + 1;
    back.push({ at: now + 6, first, orders: referee.advance(), margin: 3 });
    if (referee.state.events.some((e) => e.type === 'vote')) lies += Number(referee.state.options.some((o) => o.text === text && o.by.includes(0)));
    while (back.length && back[0]!.at <= now) {
      const { first, orders, margin } = back.shift()!;
      guest.receive({ first, orders: [orders], margin });
    }
  }
  assert.equal(lies, 2);
  assert.equal(referee.state.players[0]!.hits, RULES.tasks.length);
});

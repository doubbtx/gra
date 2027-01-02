import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { equip } from '../src/net/kits.ts';
import { RemoteRound, Referee } from '../src/net/round.ts';
import { BOT_SKILLS } from '../src/dictation/data/bots.ts';
import { RULES } from '../src/dictation/data/rules.ts';
import { ALPHABET, cribOf, heard, plainOf, trapsOf } from '../src/dictation/data/spelling.ts';
import { poolOf, RECORDED, WORDS } from '../src/dictation/data/words.ts';
import { botInput, createBot, misspell } from '../src/dictation/sim/bots.ts';
import { answerOf, canBlot, createDictation, PAGES_APART, encode, IDLE_INPUT, MAX_CHUNK, MAX_LENGTH, missing, placesOf, step, sumOf, textOf, wordsOf } from '../src/dictation/sim/dictation.ts';
import { DICTATION } from '../src/dictation/sim/online.ts';
import { EXAM } from '../src/exam/sim/online.ts';
import { freshSeed, type Past } from '../src/net/fresh.ts';
import type { AnyRules } from '../src/net/rules.ts';
import { RALLY } from '../src/rally/sim/online.ts';
import { nextRandom } from '../src/sim/rng.ts';
import { SNIPERS } from '../src/snipers/sim/online.ts';
import type { DictationState, Input } from '../src/dictation/sim/types.ts';

/** Każdy trzyma swoją kartkę: rozkaz, który dopisuje na niej to, czego brakuje do `texts[gracz]`. */
const orders = (state: DictationState, texts: readonly string[], change: Record<number, Partial<Input>> = {}): Input[] =>
  state.players.map((p, id) => ({ ...IDLE_INPUT, sheet: state.round, letters: p.chunks[0]!, ...missing(p, texts[id] ?? ''), ...change[id] }));
const idle = (state: DictationState, ticks = 1) => {
  for (let i = 0; i < ticks; i++) step(state, orders(state, state.players.map(textOf)));
};
/** Tyle ticków, żeby zaczęło się pisanie w zadaniu numer `round`. */
function write(state: DictationState, round = 0): void {
  while (state.phase !== 'write' || state.round < round) step(state, []);
}
/** Gracz pisze cały tekst i od razu go oddaje. */
function hand(state: DictationState, player: number, text: string): void {
  const texts = state.players.map(textOf);
  texts[player] = text;
  while (missing(state.players[player]!, text)) step(state, orders(state, texts));
  step(state, orders(state, texts, { [player]: { send: true, sum: sumOf(encode(text)) } }));
}

test('każde słowo da się napisać i mieści się na kartce, a losują się tylko nagrane', () => {
  assert.equal(WORDS.length, RECORDED);
  assert.equal(new Set(WORDS).size, RECORDED);
  assert.equal(new Set(WORDS.map(heard)).size, RECORDED);
  assert.equal(readdirSync('public/words').length, RECORDED, 'są nowe nagrania: popraw RECORDED');
  WORDS.forEach((word, i) => {
    const plain = plainOf(word);
    assert.ok(plain.length <= MAX_LENGTH, word);
    assert.ok([...plain].every((letter) => ALPHABET.includes(letter)), word);
    assert.equal(textOf({ chunks: encode(plain) }), plain);
    assert.ok(encode(plain).every((chunk) => chunk <= MAX_CHUNK));
    if (i < RECORDED) assert.ok(existsSync(`public/words/${String(i + 1).padStart(3, '0')}.mp3`), word);
  });
  assert.deepEqual([poolOf('medium').length, poolOf('hard').length, poolOf('sentence').length], [80, 160, 44]);
  for (const level of ['medium', 'hard', 'sentence'] as const) for (const word of poolOf(level)) assert.equal(WORDS[word]!.endsWith('.'), level === 'sentence');
});

test('lista słów w grze jest ta sama co w zamówieniu na nagrania', () => {
  const ordered = ['DICTATION', 'DYKTANDO-14'].flatMap((file) => [...readFileSync(`docs/audio/${file}.md`, 'utf8').matchAll(/`dictation_\d+\.wav` \| (.+?) \|/g)].map((m) => m[1]));
  assert.deepEqual([...WORDS], ordered);
});

test('byk bota zawsze jest bykiem, a ściąga pokazuje trudne miejsce', () => {
  const dice = { rng: 5 };
  for (const word of WORDS.map(plainOf)) {
    for (let i = 0; i < 6; i++) assert.notEqual(misspell(word, dice), word);
    const { at, length } = cribOf(word);
    assert.ok(at + length <= word.length && length > 0, word);
    if (trapsOf(word).length) assert.ok(trapsOf(word).some((trap) => trap.at === at), word);
  }
  assert.deepEqual(cribOf('huśtawka'), { ...trapsOf('huśtawka')[0]! });
});

test('zapis dla grających bez dźwięku nie zdradza pisowni', () => {
  assert.equal(heard('rzeżucha'), 'żeżuha');
  for (const word of WORDS) assert.doesNotMatch(heard(word), /rz|ó|ch/);
});

test('słowa się nie powtarzają i są coraz trudniejsze', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const { words } = createDictation(5, seed);
    assert.equal(new Set(words).size, RULES.tasks.length);
    RULES.tasks.forEach(({ level }, i) => assert.ok(poolOf(level).includes(words[i]!)));
  }
});

test('słowa nie wracają, dopóki nie skończą się wszystkie', () => {
  const past: Past = {};
  const luck = { rng: 9 };
  const seen = new Set<number>();
  for (let game = 0; game < PAGES_APART; game++) {
    const seed = freshSeed(DICTATION, 6, past, () => Math.floor(nextRandom(luck) * 2 ** 31));
    for (const word of createDictation(6, seed).words) assert.ok(!seen.has(word), `${WORDS[word]} wraca w partii ${game + 1}`), seen.add(word);
  }
  // Po włożeniu wszystkich nagrań starczy ich na 24 partie.
  const decks = { medium: poolOf('medium', 220), hard: poolOf('hard', 220), sentence: poolOf('sentence', 220) };
  const all = Array.from({ length: 24 }, (_, page) => wordsOf(page, decks)).flat();
  assert.equal(new Set(all).size, all.length);
});

test('pytania w Egzaminie, bronie i trasy też nie wracają od razu', () => {
  for (const rules of [EXAM, SNIPERS, RALLY] as AnyRules[]) {
    const past: Past = {};
    const luck = { rng: 4 };
    let before: number[] = [];
    for (let game = 0; game < 10; game++) {
      const now: number[] = rules.fresh!.topics(rules.create(6, freshSeed(rules, 6, past, () => Math.floor(nextRandom(luck) * 2 ** 31))));
      assert.ok(!now.some((topic) => before.includes(topic)));
      // Broni jest pięć, a na partię wypadają trzy, więc tam nie wraca tylko ostatnia.
      before = now.slice(-rules.fresh!.memory);
    }
  }
});

test('przy „na pewno” trudna jest przerwa, a w całym rozkazie nie', () => {
  assert.deepEqual(cribOf('na pewno'), { at: 2, length: 1 });
  assert.equal(heard('na pewno'), 'napewno');
  assert.ok(!trapsOf('warta śpi proszę').some(({ at }) => at === 5));
});

test('punkty są za dobre słowo, za brak byka i za szybkość', () => {
  const state = createDictation(5, 3);
  write(state);
  const answer = answerOf(state);
  hand(state, 2, answer);
  hand(state, 0, `${answer}x`);
  assert.equal(state.players[0]!.jams, 1);
  hand(state, 1, answer);
  // Zacięta maszyna nie przyjmuje liter ani Entera.
  assert.equal(state.players[0]!.doneAt, -1);
  idle(state, RULES.jamTicks);
  hand(state, 0, answer);
  hand(state, 3, answer);
  const { right, clean, fast } = RULES;
  assert.deepEqual(state.players.map((p) => p.gained), [right, right + clean + fast[1], right + clean + fast[0], right + clean, 0]);
  assert.deepEqual(placesOf(state), [4, 2, 1, 3, 5]);
});

test('kto napisał w tym samym ticku, ten ma tyle samo', () => {
  const state = createDictation(5, 3);
  write(state);
  const answer = answerOf(state);
  const texts = [answer, answer, '', '', ''];
  while (missing(state.players[0]!, answer) || missing(state.players[1]!, answer)) step(state, orders(state, texts));
  const send = { send: true, sum: sumOf(encode(answer)) };
  step(state, orders(state, texts, { 0: send, 1: send }));
  assert.equal(state.players[0]!.gained, state.players[1]!.gained);
  assert.equal(state.players[0]!.ink, 1);
  assert.equal(state.players[1]!.ink, 1);
});

test('gdy ktoś już napisał, reszta ma mniej czasu, a co leży na kartce na koniec, to się liczy', () => {
  const state = createDictation(5, 9);
  write(state);
  const answer = answerOf(state);
  hand(state, 1, answer);
  assert.equal(state.phaseEndsAt, state.tick + RULES.tasks[0]!.rushTicks);
  const texts = [answer, answer, '', '', ''];
  while (state.phase === 'write') step(state, orders(state, texts));
  assert.equal(state.players[0]!.gained, RULES.right + RULES.clean, 'napisał, ale nie zdążył z Enterem');
  assert.equal(state.players[2]!.gained, 0);
  assert.equal(state.players[2]!.jams, 0, 'pusta kartka to nie byk');
});

test('zgubiony kawałek kartki nie zacina maszyny', () => {
  const state = createDictation(5, 9);
  write(state, 4);
  const answer = answerOf(state);
  const chunks = encode(answer);
  // Doszedł tylko pierwszy kawałek i Enter, a drugi zginął.
  step(state, [{ ...IDLE_INPUT, sheet: 4, slot: 0, letters: chunks[0]!, send: true, sum: sumOf(chunks) }]);
  assert.equal(state.players[0]!.jams, 0);
  assert.equal(state.players[0]!.doneAt, -1);
  chunks.forEach((letters, slot) => step(state, [{ ...IDLE_INPUT, sheet: 4, slot, letters }]));
  assert.ok(state.players[0]!.doneAt > 0);
});

test('złe i stare rozkazy niczego nie psują', () => {
  const state = createDictation(5, 9);
  write(state, 1);
  // Po pustym zadaniu wszyscy są ostatni, więc każdy dostał kleks.
  state.players[0]!.ink = 0;
  for (const change of [{ sheet: 0, letters: 5 }, { sheet: 1, slot: 16, letters: 5 }, { sheet: 1, slot: -1, letters: 5 }, { sheet: 1, letters: -5 }, { sheet: 1, send: true, sum: sumOf(encode('')) }, { sheet: 1, letters: 0, toss: true, whom: 1 }, { sheet: 1, letters: 0, toss: true, whom: 16 }]) step(state, [{ ...IDLE_INPUT, ...change }]);
  assert.equal(textOf(state.players[0]!), '');
  assert.equal(state.players[0]!.jams, 0);
  assert.ok(state.players.every((p) => p.chunks.length === encode('').length && !p.blots));
});

test('kleks ma pierwszy i ostatni, trafia tylko piszących i najwyżej dwa razy w jednym zadaniu', () => {
  const state = createDictation(5, 12);
  write(state);
  const answer = answerOf(state);
  hand(state, 2, answer);
  assert.equal(state.players[2]!.ink, 1);
  state.players[2]!.ink = 5;
  const toss = (whom: number) => step(state, orders(state, state.players.map(textOf), { 2: { toss: true, whom } }));
  toss(2);
  assert.equal(state.players[2]!.ink, 5, 'w siebie się nie rzuca');
  toss(0);
  assert.equal(state.players[0]!.blotUntil, state.tick + RULES.blotTicks);
  toss(0);
  assert.equal(state.players[2]!.ink, 4, 'jeden kleks naraz wystarczy');
  state.phaseEndsAt = state.tick + 5000;
  idle(state, RULES.blotTicks + RULES.shieldTicks);
  toss(0);
  idle(state, RULES.blotTicks + RULES.shieldTicks);
  assert.equal(canBlot(state, 0), false);
  hand(state, 1, answer);
  assert.equal(canBlot(state, 1), false, 'kto napisał, tego kleks już nie boli');
  for (const id of [0, 3]) hand(state, id, answer);
  state.phaseEndsAt = state.tick + 1;
  idle(state);
  assert.equal(state.players[4]!.ink, 1, 'ostatni w tabeli też dostaje');
});

test('ściąga wydłuża zacięcie, a po zepsutej grochówce nie da się pisać', () => {
  const kits = Array.from({ length: 5 }, (_, id) => ({ gear: id === 1, soup: id === 0 ? 1 : 0 }));
  const rules = equip(DICTATION, kits);
  const state = rules.create(5, 4);
  assert.equal(state.players[1]!.crib, true);
  while (state.phase !== 'write') rules.step(state, state.players.map(() => IDLE_INPUT));
  const answer = answerOf(state);
  rules.step(state, orders(state, [answer]));
  assert.equal(state.players[0]!.away, true);
  assert.equal(textOf(state.players[0]!), '');
  for (let i = 0; i < 190; i++) rules.step(state, orders(state, [answer]));
  assert.equal(state.players[0]!.away, false);
  assert.equal(textOf(state.players[0]!), answer);
  const wrong = encode('byk');
  rules.step(state, orders(state, [answer, 'byk'], { 1: { slot: 0, letters: wrong[0]!, send: true, sum: sumOf(wrong) } }));
  assert.equal(state.players[1]!.jamUntil, state.tick + RULES.cribJamTicks);
});

for (const lossy of [false, true]) test(`przez ${lossy ? 'szarpane' : 'równe'} łącze dochodzi każda litera i żaden dobry wyraz nie zacina maszyny`, () => {
  const players = 5;
  const referee = new Referee(DICTATION, Array.from({ length: players }, (_, i) => i === 0), 21, 'normal');
  const sent: { at: number; tick: number; order: number[] }[] = [];
  const back: { at: number; first: number; orders: number[][]; margin: number }[] = [];
  let now = 0;
  let dice = 7;
  const random = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
  const guest = new RemoteRound(DICTATION, { players, seed: 21, me: 0, lead: 12 }, (tick, order) => {
    // Co dziesiąty rozkaz ginie albo przychodzi dużo za późno.
    const luck = lossy ? random() : 1;
    if (luck > 0.05) sent.push({ at: now + 5 + Math.floor(random() * 5) + (luck < 0.1 ? 25 : 0), tick, order });
  });
  let started = -1;
  while (referee.state.phase !== 'over') {
    now++;
    const { state } = guest;
    const me = state.players[0]!;
    let input = IDLE_INPUT;
    if (state.phase === 'ready') input = { ...IDLE_INPUT, sheet: state.round };
    if (state.phase === 'write') {
      if (!lossy && started !== state.round) assert.equal(me.away, false, 'pierwsza litera nie może przepaść');
      if (started !== state.round) started = state.round;
      // Jedna litera co cztery ticki, czyli szybciej, niż ktokolwiek pisze.
      const text = answerOf(state).slice(0, Math.floor((state.tick - state.phaseAt) / 4));
      const done = text === answerOf(state) && me.doneAt < 0 && me.sum < 0;
      input = { ...IDLE_INPUT, sheet: state.round, letters: me.chunks[0]!, ...missing(me, text), ...(done ? { send: true, sum: sumOf(encode(text)) } : {}) };
    }
    guest.advance(input);
    for (const message of sent.filter((m) => m.at <= now)) referee.receive(0, message.tick, message.order);
    sent.splice(0, sent.length, ...sent.filter((m) => m.at > now));
    const first = referee.state.tick + 1;
    back.push({ at: now + 6, first, orders: referee.advance(), margin: 3 });
    while (back.length && back[0]!.at <= now) {
      const { first, orders, margin } = back.shift()!;
      guest.receive({ first, orders: [orders], margin });
    }
  }
  assert.equal(referee.state.players[0]!.jams, 0);
  assert.equal(referee.state.players[0]!.hits, RULES.tasks.length);
});

test('ten sam seed i te same rozkazy dają ten sam mecz, a lepszy bot jest wyżej', () => {
  const play = (seed: number) => {
    const state = createDictation(6, seed);
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id ? 'easy' : 'hard'], seed + id));
    while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id)));
    return state;
  };
  assert.deepEqual(play(4), play(4));
  let places = 0;
  for (let seed = 1; seed <= 12; seed++) places += placesOf(play(seed))[0]!;
  assert.ok(places < 24, `${places / 12}`);
});

test('symulacja nie używa funkcji, które mogą dać różne wyniki w różnych przeglądarkach', () => {
  const banned = /\bMath\.(?!abs|ceil|floor|imul|max|min|round|sign|sqrt|trunc)\w+|\bDate\b|\*\*|performance/;
  for (const dir of ['src/dictation/sim', 'src/dictation/data']) {
    for (const file of readdirSync(dir)) {
      const code = readFileSync(`${dir}/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      assert.doesNotMatch(code, banned, `${dir}/${file}`);
    }
  }
});

test('warianty zestawów obejmują całą pulę nagranych zadań', () => {
  const all = new Set(Array.from({ length: 240 }, (_, page) => wordsOf(page)).flat());
  assert.deepEqual(all, new Set([...poolOf('medium'), ...poolOf('hard'), ...poolOf('sentence')]));
});

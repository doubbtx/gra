import assert from 'node:assert/strict';
import test from 'node:test';
import { BOT_SKILLS } from '../src/liar/data/bots.ts';
import { COOK, deckOf, RULES, tablesFor } from '../src/liar/data/rules.ts';
import { botInput, createBot } from '../src/liar/sim/bots.ts';
import { canDoubt, cardsOf, createLiar, fits, IDLE_INPUT, lastLay, seenBy, step } from '../src/liar/sim/liar.ts';
import { LIAR } from '../src/liar/sim/online.ts';
import type { Input, LiarState, Table } from '../src/liar/sim/types.ts';

/** Jeden tick, w którym robi coś tylko jedna osoba. */
const act = (state: LiarState, ...orders: [id: number, order: Partial<Input>][]): void =>
  step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, ...orders.find(([who]) => who === id)?.[1] })));
const wait = (state: LiarState, ticks: number): void => {
  for (let i = 0; i < ticks; i++) act(state);
};

/** Partia przy jednym stole tuż po rozdaniu, w której zaczyna gracz 0, a karty są znane. */
function table(hands: number[][], rank = 0): { state: LiarState; at: Table } {
  const state = createLiar(hands.length, 5);
  const at = state.tables[0]!;
  while (at.phase !== 'turn') act(state);
  hands.forEach((hand, id) => (state.players[id]!.hand = [...hand]));
  Object.assign(at, { rank, turn: 0 });
  return { state, at };
}
const HANDS = [[0, 1, 2, 3, 1], [0, 0, 2, 2, 1], [0, 3, 1, 1, 2], [2, 2, 0, 1, 0]];

test('talia jest zawsze ta sama: każdego stopnia po równo i kilku kucharzy', () => {
  for (let players = 2; players < RULES.apart; players++) {
    const { cooks, each } = deckOf(players);
    assert.equal(cooks + each * 3, players * RULES.hand);
    assert.ok(cooks >= 1 && cooks <= 5, `kucharzy ${cooks}`);
    const state = createLiar(players, players);
    act(state);
    const cards = state.players.flatMap((p) => p.hand);
    for (const rank of [0, 1, 2]) assert.equal(cards.filter((card) => card === rank).length, each);
    assert.equal(state.tables[0]!.good, cooks + each);
  }
});

test('kładzie się po kolei, a zaraz po kimś jest chwila, żeby krzyknąć', () => {
  const { state, at } = table(HANDS);
  act(state, [1, { touch: 1, lay: true }]);
  assert.equal(at.pile.length, 0, 'nie jego kolej');
  act(state, [0, { touch: 0b1001, lay: true }]);
  assert.deepEqual([...lastLay(at)!.cards].sort(), [0, 3]);
  assert.deepEqual(state.players[0]!.hand, [-1, 1, 2, -1, 1]);
  assert.equal(at.turn, 1);
  act(state, [1, { touch: 1, lay: true }]);
  assert.equal(at.pile.length, 1, 'karty jeszcze lecą');
  wait(state, RULES.flyTicks);
  act(state, [1, { touch: 0b11111, lay: true }]);
  assert.equal(lastLay(at)!.cards.length, RULES.most);
});

test('złapany kłamca nic nie dostaje za ten ruch i sam pociąga za spust', () => {
  const { state, at } = table(HANDS);
  Object.assign(state.players[1]!, { bullet: 6 });
  act(state, [0, { touch: 1, lay: true }]);
  wait(state, RULES.flyTicks);
  act(state, [1, { touch: 0b1100, lay: true }]);
  act(state, [2, { call: true }]);
  assert.equal(at.phase, 'check');
  wait(state, RULES.check.ends);
  assert.equal(at.phase, 'deal');
  assert.deepEqual(state.players.map((p) => p.points), [1, 0, RULES.points.caught, 0]);
  assert.deepEqual(state.players.map((p) => p.pulls), [0, 1, 0, 0]);
  assert.equal(at.turn, 2, 'zaczyna osoba po tej, która kładła ostatnia');
});

test('niesłuszne „Sprawdzam!” kończy się przy własnym bębnie', () => {
  const { state } = table(HANDS);
  Object.assign(state.players[1]!, { bullet: 1 });
  act(state, [0, { touch: 0b1001, lay: true }]);
  act(state, [1, { call: true }]);
  wait(state, RULES.check.shot);
  assert.equal(state.players[1]!.out, true);
  wait(state, RULES.check.ends - RULES.check.shot);
  assert.deepEqual(state.players.map((p) => p.points), [2 + RULES.points.innocent, 0, 0, 0]);
  assert.equal(state.players[1]!.hand.length, 0, 'pod stołem nie dostaje się kart');
  assert.equal(state.players.flatMap((p) => p.hand).length, 3 * RULES.hand);
});

test('sprawdza tylko osoba, na którą przyszła kolej, a reszta może najwyżej zgłosić ściemę', () => {
  const { state, at } = table(HANDS);
  Object.assign(state.players[0]!, { bullet: 6 });
  act(state, [0, { touch: 2, lay: true }]);
  act(state, [0, { call: true }], [2, { call: true }], [3, { call: true }]);
  assert.equal(at.phase, 'turn');
  assert.deepEqual(state.players.map((p) => p.doubt), [false, false, true, true]);
  assert.ok(!canDoubt(seenBy(state, 0), 0) && !canDoubt(seenBy(state, 1), 1));
  act(state, [3, { call: true }]);
  assert.equal(state.players[3]!.doubt, false, 'można się rozmyślić');
  act(state, [1, { call: true }]);
  assert.equal(at.check!.by, 1);
  wait(state, RULES.check.verdict);
  assert.deepEqual(state.players.map((p) => p.points), [0, RULES.points.caught, RULES.points.nose, 0]);
  assert.equal(state.players[2]!.nose, 1);
});

test('nietrafiona ściema kosztuje, ale tylko wtedy, gdy ktoś sprawdził', () => {
  const { state } = table(HANDS);
  Object.assign(state.players[2]!, { bullet: 6 });
  act(state, [0, { touch: 1, lay: true }]);
  act(state, [3, { call: true }]);
  wait(state, RULES.flyTicks);
  act(state, [1, { touch: 1, lay: true }]);
  assert.ok(state.players.every((p) => !p.doubt), 'nowe karty, nowe zgłoszenia');
  assert.equal(state.players[3]!.points, 0);
  act(state, [3, { call: true }]);
  act(state, [2, { call: true }]);
  wait(state, RULES.check.verdict);
  assert.equal(state.players[3]!.points, RULES.points.fuss);
});

test('punkty za karty widać dopiero po rozdaniu, bo inaczej zdradzałyby kłamstwo', () => {
  const { state, at } = table(HANDS);
  act(state, [0, { touch: 0b110, lay: true }]);
  wait(state, RULES.flyTicks);
  act(state, [1, { touch: 1, lay: true }]);
  wait(state, RULES.flyTicks);
  act(state, [2, { touch: 1, lay: true }]);
  assert.deepEqual(state.players.map((p) => p.points), [0, 0, 0, 0]);
  Object.assign(state.players[3]!, { bullet: 6 });
  act(state, [3, { call: true }]);
  wait(state, RULES.check.ends);
  assert.deepEqual(at.past!.gains, [2 * RULES.points.lie, 1, 1, 0]);
  assert.equal(state.players[0]!.lies, 2);
  assert.equal(at.past!.pile.length, 3);
});

test('kopniak odkrywa położoną kartę, a jak nic nie leży, to kartę z ręki', () => {
  const { state, at } = table(HANDS);
  act(state, [0, { touch: 0b10, lay: true }]);
  act(state, [2, { kick: true, whom: 0 }]);
  assert.equal(lastLay(at)!.bare, 0);
  act(state, [2, { kick: true, whom: 1 }]);
  assert.equal(state.players[1]!.bare.length, 0, 'jeden kopniak na rozdanie');
  act(state, [1, { touch: 0b100 }]);
  act(state, [1, { touch: 0b100 }], [3, { kick: true, whom: 1 }]);
  assert.deepEqual(state.players[1]!.bare.map((b) => b.slot), [2], 'wypada karta, której dotyka');
  wait(state, Math.max(RULES.flyTicks, RULES.kick.numb));
  act(state, [1, { touch: 1, lay: true }]);
  assert.equal(at.pile.length, 2, 'ból mija i można kłaść dalej');
});

test('kto leży pod stołem, kopie raz na rozdanie i nic więcej nie może', () => {
  const { state, at } = table(HANDS);
  Object.assign(state.players[3]!, { out: true, kicks: 1, hand: [-1, -1, -1, -1, -1] });
  act(state, [0, { touch: 1, lay: true }]);
  act(state, [3, { call: true }]);
  assert.equal(at.phase, 'turn');
  act(state, [3, { kick: true, whom: 1 }]);
  assert.equal(state.players[3]!.points, RULES.points.shin);
  assert.equal(state.players[3]!.kicks, 0);
});

test('odkryta karta leży odkryta także na stole', () => {
  const { state, at } = table(HANDS);
  state.players[0]!.bare = [{ slot: 2, until: 1e9 }];
  act(state, [0, { touch: 0b111, lay: true }]);
  const { cards, bare } = lastLay(at)!;
  assert.equal(cards[bare], 2);
});

test('kto się zagapi, temu gra nic nie kładzie, tylko traci kolejkę i punkty', () => {
  const { state, at } = table(HANDS);
  const before = state.players[0]!.points;
  let naps = 0;
  for (let n = 0; n < RULES.firstTicks + 2 && !naps; n++) {
    act(state, [0, { touch: 0b100 }]);
    naps = state.events.filter((e) => e.type === 'nap' && e.player === 0).length;
  }
  assert.equal(naps, 1);
  assert.equal(at.pile.length, 0, 'nawet zaznaczona karta zostaje w ręce');
  assert.equal(cardsOf(state.players[0]!), RULES.hand);
  assert.equal(state.players[0]!.points, before + RULES.points.nap);
  assert.equal(at.turn, 1);
});

test('as z rękawa to kucharz w każdym rozdaniu, a po grochówce pierwsze przesiaduje się w latrynie', () => {
  for (let seed = 1; seed < 30; seed++) {
    const state = LIAR.create(6, seed);
    const at = state.tables[0]!;
    LIAR.outfit(state, 2);
    LIAR.sicken!(state, 4, 1);
    act(state);
    assert.ok(state.players[2]!.hand.includes(COOK));
    assert.equal(state.players[2]!.kicks, 2);
    assert.equal(state.players[4]!.hand.length, 0);
    assert.equal(state.players.flatMap((p) => p.hand).filter((card) => card === COOK).length, deckOf(5).cooks);
    while (at.deal < 2) {
      step(state, state.players.map((_, id) => (id === 4 ? { ...IDLE_INPUT, call: true, kick: true, whom: 1 } : { ...IDLE_INPUT, touch: 0b10101 >> (at.pile.length % 2), lay: true, call: at.pile.length > 2 })));
      assert.ok(state.tick < 5000, 'rozdanie się kończy');
      assert.ok(at.deal > 1 || (at.turn !== 4 && at.check?.by !== 4), 'z latryny nic nie widać');
    }
    assert.equal(state.players[4]!.hand.length, RULES.hand);
  }
});

test('boty zawsze kończą partię, a bez kart w ręku nikt nie ma ruchu', () => {
  for (const players of [2, 5, 8, 16]) for (let seed = 1; seed <= 8; seed++) {
    const state = createLiar(players, seed);
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id % 2 ? 'hard' : 'easy'], seed * 31 + id));
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      assert.ok(state.tick < RULES.playTicks + RULES.lastTicks + RULES.check.ends + 2, 'partia nie ma końca');
      for (const at of state.tables) {
        if (at.phase === 'turn' && at.turn >= 0) assert.ok(at.seats.includes(at.turn) && cardsOf(state.players[at.turn]!) > 0 && !state.players[at.turn]!.out);
        for (const { cards } of at.pile) assert.ok(cards.length >= 1 && cards.length <= RULES.most);
      }
    }
    assert.ok(state.players.some((p) => !p.out));
    for (const { past } of state.tables) assert.ok(past!.pile.every(({ cards }) => cards.every((card) => fits(past!, card) || card < COOK)));
  }
});

test('do sześciu osób jest jeden stół, a od siedmiu osobne po trzy do pięciu', () => {
  assert.deepEqual([3, 6, 7, 8, 10, 11, 15, 16].map(tablesFor), [1, 1, 2, 2, 2, 3, 3, 4]);
  for (const players of [6, 7, 8, 9, 13, 16]) {
    const { tables } = createLiar(players, 3);
    assert.deepEqual(tables.flatMap((t) => t.seats).sort((a, b) => a - b), Array.from({ length: players }, (_, id) => id));
    if (players > 6) for (const { seats } of tables) assert.ok(seats.length >= 3 && seats.length <= RULES.seats, `${players} osób, stół na ${seats.length}`);
  }
});

test('po dzwonku stoły kończą, co zaczęły, i wszyscy się przesiadają, więc każdy gra prawie z każdym', () => {
  let strangers = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const state = createLiar(8, seed);
    for (const p of state.players) p.bullet = 99;
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS.normal, seed * 31 + id));
    const met = new Set<string>();
    let bells = 0;
    let rang = 0;
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      for (const e of state.events) {
        if (e.type === 'bell') [bells, rang] = [bells + 1, state.tick];
        if (e.type === 'seats') assert.ok(state.tick - rang <= RULES.lastTicks + RULES.check.ends + RULES.showTicks + 2, `czeka się ${state.tick - rang} ticków`);
        if (e.type !== 'deal' || rang === state.tick) continue;
        for (const a of state.tables[e.table]!.seats) for (const b of state.tables[e.table]!.seats) if (a < b) met.add(`${a} ${b}`);
      }
    }
    assert.equal(bells, RULES.playTicks / RULES.shiftTicks - 1);
    strangers += 28 - met.size;
  }
  assert.ok(strangers / 10 < 2.5, `par, które się nie spotkały: ${strangers / 10}`);
});

test('ostatnie karty można sprawdzić także po dzwonku, a kto zostanie przy stole sam, nie czeka na niego', () => {
  const state = createLiar(8, 2);
  const at = state.tables[0]!;
  while (at.phase !== 'turn') act(state);
  const liar = at.turn;
  const next = at.seats[(at.seats.indexOf(liar) + 1) % at.seats.length]!;
  state.players[liar]!.hand = [0, 1, 2, 0, 1].map((n) => (at.rank + 1 + (n % 2)) % 3);
  state.players[liar]!.bullet = 1;
  state.tick = state.bellAt - 1;
  at.phaseEndsAt = state.tick + 500;
  act(state, [liar, { touch: 1, lay: true }]);
  assert.ok(state.closing && at.turn === -1, 'po dzwonku nikt już nie kładzie');
  act(state, [next, { call: true }]);
  assert.ok(at.check?.lie);
  wait(state, RULES.check.ends);
  assert.equal(at.phase, 'done');
  wait(state, RULES.lastTicks + RULES.showTicks);
  assert.equal(state.seated.length, 2);
  // Siedmioro żywych, więc dalej są dwa stoły. Przy jednym zostaje jedna osoba.
  const [lonely] = state.tables as [Table];
  for (const id of lonely.seats.filter((id) => !state.players[id]!.out).slice(1)) state.players[id]!.out = true;
  while (lonely.phase !== 'turn') act(state);
  lonely.turn = -1;
  lonely.phaseEndsAt = state.tick;
  wait(state, RULES.lastTicks + RULES.showTicks + 5);
  assert.equal(state.tables.length, 1, 'zostało za mało osób na dwa stoły');
});

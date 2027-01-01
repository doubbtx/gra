import assert from 'node:assert/strict';
import test from 'node:test';
import { BOT_SKILLS } from '../src/liar/data/bots.ts';
import { COOK, deckOf, RULES } from '../src/liar/data/rules.ts';
import { botInput, createBot } from '../src/liar/sim/bots.ts';
import { canDoubt, cardsOf, createLiar, fits, IDLE_INPUT, lastLay, step } from '../src/liar/sim/liar.ts';
import { LIAR } from '../src/liar/sim/online.ts';
import type { Input, LiarState } from '../src/liar/sim/types.ts';

/** Jeden tick, w którym robi coś tylko jedna osoba. */
const act = (state: LiarState, ...orders: [id: number, order: Partial<Input>][]): void =>
  step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, ...orders.find(([who]) => who === id)?.[1] })));
const wait = (state: LiarState, ticks: number): void => {
  for (let i = 0; i < ticks; i++) act(state);
};

/** Partia tuż po rozdaniu, w której zaczyna gracz 0, a karty są znane. */
function table(hands: number[][], rank = 0): LiarState {
  const state = createLiar(hands.length, 5);
  while (state.phase !== 'turn') act(state);
  hands.forEach((hand, id) => (state.players[id]!.hand = [...hand]));
  Object.assign(state, { rank, turn: 0 });
  return state;
}
const HANDS = [[0, 1, 2, 3, 1], [0, 0, 2, 2, 1], [0, 3, 1, 1, 2], [2, 2, 0, 1, 0]];

test('talia jest zawsze ta sama: każdego stopnia po równo i kilku kucharzy', () => {
  for (let players = 2; players <= 8; players++) {
    const { cooks, each } = deckOf(players);
    assert.equal(cooks + each * 3, players * RULES.hand);
    assert.ok(cooks >= 1 && cooks <= 5, `kucharzy ${cooks}`);
    const state = createLiar(players, players);
    act(state);
    const cards = state.players.flatMap((p) => p.hand);
    for (const rank of [0, 1, 2]) assert.equal(cards.filter((card) => card === rank).length, each);
    assert.equal(state.good, cooks + each);
  }
});

test('kładzie się po kolei, a zaraz po kimś jest chwila, żeby krzyknąć', () => {
  const state = table(HANDS);
  act(state, [1, { touch: 1, lay: true }]);
  assert.equal(state.pile.length, 0, 'nie jego kolej');
  act(state, [0, { touch: 0b1001, lay: true }]);
  assert.deepEqual([...lastLay(state)!.cards].sort(), [0, 3]);
  assert.deepEqual(state.players[0]!.hand, [-1, 1, 2, -1, 1]);
  assert.equal(state.turn, 1);
  act(state, [1, { touch: 1, lay: true }]);
  assert.equal(state.pile.length, 1, 'karty jeszcze lecą');
  wait(state, RULES.flyTicks);
  act(state, [1, { touch: 0b11111, lay: true }]);
  assert.equal(lastLay(state)!.cards.length, RULES.most);
});

test('złapany kłamca nic nie dostaje za ten ruch i sam pociąga za spust', () => {
  const state = table(HANDS);
  Object.assign(state.players[1]!, { bullet: 6 });
  act(state, [0, { touch: 1, lay: true }]);
  wait(state, RULES.flyTicks);
  act(state, [1, { touch: 0b1100, lay: true }]);
  act(state, [2, { call: true }]);
  assert.equal(state.phase, 'check');
  wait(state, RULES.check.ends);
  assert.equal(state.phase, 'deal');
  assert.deepEqual(state.players.map((p) => p.points), [1, 0, RULES.points.caught, 0]);
  assert.deepEqual(state.players.map((p) => p.pulls), [0, 1, 0, 0]);
  assert.equal(state.turn, 2, 'zaczyna osoba po tej, która kładła ostatnia');
});

test('niesłuszne „Sprawdzam!” kończy się przy własnym bębnie', () => {
  const state = table(HANDS);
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
  const state = table(HANDS);
  Object.assign(state.players[0]!, { bullet: 6 });
  act(state, [0, { touch: 2, lay: true }]);
  act(state, [0, { call: true }], [2, { call: true }], [3, { call: true }]);
  assert.equal(state.phase, 'turn');
  assert.deepEqual(state.players.map((p) => p.doubt), [false, false, true, true]);
  assert.ok(!canDoubt(state, 0) && !canDoubt(state, 1));
  act(state, [3, { call: true }]);
  assert.equal(state.players[3]!.doubt, false, 'można się rozmyślić');
  act(state, [1, { call: true }]);
  assert.equal(state.check!.by, 1);
  wait(state, RULES.check.verdict);
  assert.deepEqual(state.players.map((p) => p.points), [0, RULES.points.caught, RULES.points.nose, 0]);
  assert.equal(state.players[2]!.nose, 1);
});

test('nietrafiona ściema kosztuje, ale tylko wtedy, gdy ktoś sprawdził', () => {
  const state = table(HANDS);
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
  const state = table(HANDS);
  act(state, [0, { touch: 0b110, lay: true }]);
  wait(state, RULES.flyTicks);
  act(state, [1, { touch: 1, lay: true }]);
  wait(state, RULES.flyTicks);
  act(state, [2, { touch: 1, lay: true }]);
  assert.deepEqual(state.players.map((p) => p.points), [0, 0, 0, 0]);
  Object.assign(state.players[3]!, { bullet: 6 });
  act(state, [3, { call: true }]);
  wait(state, RULES.check.ends);
  assert.deepEqual(state.past!.gains, [2 * RULES.points.lie, 1, 1, 0]);
  assert.equal(state.players[0]!.lies, 2);
  assert.equal(state.past!.pile.length, 3);
});

test('kopniak odkrywa położoną kartę, a jak nic nie leży, to kartę z ręki', () => {
  const state = table(HANDS);
  act(state, [0, { touch: 0b10, lay: true }]);
  act(state, [2, { kick: true, whom: 0 }]);
  assert.equal(lastLay(state)!.bare, 0);
  act(state, [2, { kick: true, whom: 1 }]);
  assert.equal(state.players[1]!.bare.length, 0, 'jeden kopniak na rozdanie');
  act(state, [1, { touch: 0b100 }]);
  act(state, [1, { touch: 0b100 }], [3, { kick: true, whom: 1 }]);
  assert.deepEqual(state.players[1]!.bare.map((b) => b.slot), [2], 'wypada karta, której dotyka');
  wait(state, Math.max(RULES.flyTicks, RULES.kick.numb));
  act(state, [1, { touch: 1, lay: true }]);
  assert.equal(state.pile.length, 2, 'ból mija i można kłaść dalej');
});

test('kto leży pod stołem, kopie raz na rozdanie i nic więcej nie może', () => {
  const state = table(HANDS);
  Object.assign(state.players[3]!, { out: true, kicks: 1, hand: [-1, -1, -1, -1, -1] });
  act(state, [0, { touch: 1, lay: true }]);
  act(state, [3, { call: true }]);
  assert.equal(state.phase, 'turn');
  act(state, [3, { kick: true, whom: 1 }]);
  assert.equal(state.players[3]!.points, RULES.points.shin);
  assert.equal(state.players[3]!.kicks, 0);
});

test('odkryta karta leży odkryta także na stole', () => {
  const state = table(HANDS);
  state.players[0]!.bare = [{ slot: 2, until: 1e9 }];
  act(state, [0, { touch: 0b111, lay: true }]);
  const { cards, bare } = lastLay(state)!;
  assert.equal(cards[bare], 2);
});

test('kto się zagapi, temu gra nic nie kładzie, tylko traci kolejkę i punkty', () => {
  const state = table(HANDS);
  const before = state.players[0]!.points;
  let naps = 0;
  for (let n = 0; n < RULES.firstTicks + 2 && !naps; n++) {
    act(state, [0, { touch: 0b100 }]);
    naps = state.events.filter((e) => e.type === 'nap' && e.player === 0).length;
  }
  assert.equal(naps, 1);
  assert.equal(state.pile.length, 0, 'nawet zaznaczona karta zostaje w ręce');
  assert.equal(cardsOf(state.players[0]!), RULES.hand);
  assert.equal(state.players[0]!.points, before + RULES.points.nap);
  assert.equal(state.turn, 1);
});

test('as z rękawa to kucharz w każdym rozdaniu, a po grochówce pierwsze przesiaduje się w latrynie', () => {
  for (let seed = 1; seed < 30; seed++) {
    const state = LIAR.create(6, seed);
    LIAR.outfit(state, 2);
    LIAR.sicken!(state, 4, 1);
    act(state);
    assert.ok(state.players[2]!.hand.includes(COOK));
    assert.equal(state.players[2]!.kicks, 2);
    assert.equal(state.players[4]!.hand.length, 0);
    assert.equal(state.players.flatMap((p) => p.hand).filter((card) => card === COOK).length, deckOf(5).cooks);
    while (state.deal < 2) {
      step(state, state.players.map((_, id) => (id === 4 ? { ...IDLE_INPUT, call: true, kick: true, whom: 1 } : { ...IDLE_INPUT, touch: 0b10101 >> (state.pile.length % 2), lay: true, call: state.pile.length > 2 })));
      assert.ok(state.tick < 5000, 'rozdanie się kończy');
      assert.ok(state.deal > 1 || (state.turn !== 4 && state.check?.by !== 4), 'z latryny nic nie widać');
    }
    assert.equal(state.players[4]!.hand.length, RULES.hand);
  }
});

test('boty zawsze kończą partię, a bez kart w ręku nikt nie ma ruchu', () => {
  for (const players of [2, 5, 8]) for (let seed = 1; seed <= 12; seed++) {
    const state = createLiar(players, seed);
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id % 2 ? 'hard' : 'easy'], seed * 31 + id));
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      assert.ok(state.tick < RULES.playTicks + RULES.check.ends + 2, 'partia nie ma końca');
      if (state.phase === 'turn' && state.turn >= 0) assert.ok(cardsOf(state.players[state.turn]!) > 0 && !state.players[state.turn]!.out);
      for (const { cards } of state.pile) assert.ok(cards.length >= 1 && cards.length <= RULES.most);
    }
    assert.ok(state.players.some((p) => !p.out));
    assert.ok(state.past!.pile.every(({ cards }) => cards.every((card) => fits(state.past!, card) || card < COOK)));
  }
});

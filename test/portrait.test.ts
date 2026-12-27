import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { equip } from '../src/net/kits.ts';
import { HATS } from '../src/wardrobe/data/options.ts';
import { BOT_SKILLS } from '../src/portrait/data/bots.ts';
import { PARTS, RULES, THINGS } from '../src/portrait/data/rules.ts';
import { PART_NAMES, THING_NAMES } from '../src/portrait/data/texts.ts';
import { botInput, createBot } from '../src/portrait/sim/bots.ts';
import { PORTRAIT } from '../src/portrait/sim/online.ts';
import { answerOf, canHand, checkedOf, createPortrait, givePhoto, IDLE_INPUT, openSlots, placesOf, step } from '../src/portrait/sim/portrait.ts';
import type { Input, PortraitState } from '../src/portrait/sim/types.ts';

const order = (change: Partial<Input>): Input => ({ ...IDLE_INPUT, ...change });
const idle = (state: PortraitState, ticks = 1) => {
  for (let i = 0; i < ticks; i++) step(state, []);
};
/** Tyle ticków, żeby zaczęło się składanie rundy numer `round`. */
function build(state: PortraitState, round = 0): void {
  while (state.phase !== 'build' || state.round < round) step(state, []);
}
/** Rozkaz jednego gracza, reszta nic nie robi. */
const act = (state: PortraitState, player: number, change: Partial<Input>) => step(state, state.players.map((_, id) => (id === player ? order(change) : IDLE_INPUT)));
/** Układa portret: tyle pierwszych rzeczy dobrze, a resztę źle. */
function fill(state: PortraitState, player: number, right = 99): void {
  state.parts.forEach((_, slot) => {
    const answer = answerOf(state, slot);
    act(state, player, { set: true, slot, pick: slot < right ? answer : (answer + 1) % state.drawers[slot]!.length });
  });
}

test('w szufladach zawsze jest dobra rzecz, nic się nie powtarza, a dwaj szpiedzy różnią się wszystkim', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const state = createPortrait(5, seed);
    RULES.rounds.forEach((round, i) => {
      build(state, i);
      assert.equal(state.parts.length, round.always.length + round.more);
      assert.equal(new Set(state.parts).size, state.parts.length);
      assert.equal(state.spies.length, round.spies);
      state.parts.forEach((part, slot) => {
        const drawer = state.drawers[slot]!;
        assert.equal(drawer.length, Math.min(round.options, THINGS[PARTS[part]!].length));
        assert.equal(new Set(drawer).size, drawer.length);
        for (const spy of state.spies) assert.ok(drawer.includes(spy[part]!));
        assert.ok(answerOf(state, slot) >= 0);
        assert.equal(new Set(state.spies.map((spy) => spy[part])).size, state.spies.length);
      });
    });
  }
});

test('każda rzecz ma nazwę z przebieralni', () => {
  for (const part of PARTS) {
    assert.ok(PART_NAMES[part]);
    for (const thing of THINGS[part]) assert.ok(THING_NAMES[part][thing], `${part}: ${thing}`);
  }
  assert.deepEqual([...THINGS.hat].sort(), Object.keys(HATS).sort());
});

test('portret da się oddać dopiero cały, a oddanego nie da się już zmienić', () => {
  const state = createPortrait(5, 3);
  build(state);
  act(state, 0, { set: true, slot: 0, pick: 1 });
  act(state, 0, { done: true });
  assert.equal(state.players[0]!.doneAt, -1);
  fill(state, 0);
  assert.ok(canHand(state, state.players[0]!));
  act(state, 0, { done: true });
  assert.equal(state.players[0]!.doneAt, state.tick);
  const picks = [...state.players[0]!.picks];
  act(state, 0, { set: true, slot: 0, pick: (picks[0]! + 1) % 4 });
  assert.deepEqual(state.players[0]!.picks, picks);
});

test('złe numery z sieci niczego nie psują', () => {
  const state = createPortrait(5, 3);
  build(state);
  for (const change of [{ set: true, slot: 16, pick: 0 }, { set: true, slot: -1, pick: 0 }, { set: true, slot: 0, pick: 9 }, { set: true, slot: 0, pick: -1 }, { swap: true, whom: 1 }, { swap: true, whom: 16 }]) act(state, 0, change);
  assert.ok(state.players.every((p) => p.picks.every((pick) => pick === -1)));
  fill(state, 0);
  act(state, 0, { done: true });
  for (const whom of [-1, 0, 1, 16]) act(state, 0, { swap: true, whom });
  assert.equal(state.players[0]!.swap, true, 'nie było komu podmienić, więc podmiana zostaje');
});

test('punkt jest za każdą zgodną rzecz, a premia za komplet według kolejności oddania', () => {
  const state = createPortrait(6, 8);
  build(state);
  const all = state.parts.length;
  // Zły portret oddany najszybciej nie zabiera nikomu premii.
  for (const [player, right] of [[5, 0], [2, all], [0, all], [1, all - 1], [3, all]] as const) {
    fill(state, player, right);
    act(state, player, { done: true });
  }
  fill(state, 4);
  while (state.phase === 'build') idle(state);
  assert.deepEqual(state.players.map((p) => p.right), [all, all - 1, all, all, all, 0]);
  assert.deepEqual(state.players.map((p) => p.bonus), [2, 0, 3, 1, 0, 0], 'gracz 4 ma komplet, ale nie zdążył oddać');
  assert.ok(state.players.every((p) => p.points === 0), 'punkty dochodzą dopiero pod koniec okazania');
  while (state.phase === 'reveal') idle(state);
  assert.deepEqual(state.players.map((p) => p.points), [all + 2, all - 1, all + 3, all + 1, all, 0]);
  assert.deepEqual(placesOf(state), [2, 5, 1, 3, 4, 6]);
});

test('ostatnia runda liczy się podwójnie', () => {
  const state = createPortrait(5, 5);
  build(state, RULES.rounds.length - 1);
  fill(state, 2);
  act(state, 2, { done: true });
  while (state.phase !== 'over') idle(state);
  assert.equal(state.players[2]!.points, (state.parts.length + RULES.bonus[0]) * 2);
});

test('podmiana zmienia dokładnie jedną rzecz, raz na oddany portret, i nie więcej niż dwa razy jednej osobie', () => {
  const state = createPortrait(6, 11);
  build(state, 1);
  for (const player of [0, 1, 2]) {
    fill(state, player);
    act(state, player, { done: true });
  }
  assert.deepEqual(openSlots(state, 4), [], 'pustego portretu nie da się zepsuć');
  fill(state, 4);
  const hit = (by: number) => {
    const before = [...state.players[4]!.picks];
    act(state, by, { swap: true, whom: 4 });
    return state.players[4]!.picks.filter((pick, slot) => pick !== before[slot]).length;
  };
  assert.equal(hit(0), 1);
  assert.equal(hit(0), 0, 'drugi raz już nie wolno');
  assert.equal(hit(1), 0, 'zaraz po podmianie jest chwila spokoju');
  idle(state, RULES.shieldTicks);
  assert.equal(hit(1), 1);
  idle(state, RULES.shieldTicks);
  assert.equal(hit(2), 0, 'dwa razy w rundzie wystarczy');
  assert.equal(state.players[4]!.swapped, 2);
  // Podmienioną rzecz można poprawić.
  fill(state, 4);
  assert.equal(state.players[4]!.picks.every((pick, slot) => pick === answerOf(state, slot)), true);
});

test('runda kończy się, gdy wszyscy oddali, a najpóźniej z końcem czasu', () => {
  const state = createPortrait(5, 2);
  build(state);
  for (const p of state.players.keys()) {
    fill(state, p);
    act(state, p, { done: true });
  }
  assert.ok(state.events.some((e) => e.type === 'reveal'));
  build(state, 1);
  const start = state.tick;
  while (state.phase === 'build') idle(state);
  assert.equal(state.tick - start, RULES.rounds[1]!.buildTicks);
});

test('okazanie pokazuje rzeczy po kolei, a punkty dolicza po ostatniej', () => {
  const state = createPortrait(5, 2);
  build(state);
  const all = state.parts.length;
  fill(state, 0);
  while (state.phase === 'build') idle(state);
  const seen: number[] = [];
  while (state.phase === 'reveal') {
    idle(state);
    for (const e of state.events) {
      if (e.type === 'check') {
        seen.push(e.slot);
        assert.equal(checkedOf(state), e.slot + 1);
      }
      if (e.type === 'scored') assert.deepEqual(seen, state.parts.map((_, slot) => slot));
    }
  }
  assert.equal(state.players[0]!.points, all);
});

test('niewyraźne zdjęcie daje jedną dobrą rzecz, której nikt nie ruszy, ale portret oddaje się później', () => {
  const state = createPortrait(5, 21);
  givePhoto(state, 0);
  for (const round of [0, 1, 3]) {
    build(state, round);
    const me = state.players[0]!;
    assert.equal(me.picks[me.given], answerOf(state, me.given));
    assert.deepEqual(openSlots(state, 0), []);
    act(state, 0, { set: true, slot: me.given, pick: (me.picks[me.given]! + 1) % 4 });
    assert.equal(me.picks[me.given], answerOf(state, me.given));
    fill(state, 0);
    act(state, 0, { done: true });
    assert.equal(me.doneAt, -1);
    idle(state, RULES.photoTicks);
    act(state, 0, { done: true });
    assert.equal(me.doneAt, state.tick);
  }
});

test('po zepsutej grochówce stoi się wtedy, gdy inni już składają', () => {
  const rules = equip(PORTRAIT, [{ gear: false, soup: 1 }, ...Array.from({ length: 4 }, () => ({ gear: false, soup: 0 }))]);
  const state = rules.create(5, 4);
  const picks = () => rules.step(state, state.players.map(() => order({ set: true, slot: 0, pick: 1 })));
  while (state.phase !== 'build') picks();
  picks();
  assert.equal(state.players[0]!.picks[0], -1);
  assert.equal(state.players[1]!.picks[0], 1);
  for (let i = 0; i < 180; i++) picks();
  assert.equal(state.players[0]!.picks[0], 1);
});

test('ten sam seed i te same rozkazy dają ten sam mecz, a lepszy bot jest wyżej', () => {
  const play = (seed: number) => {
    const state = createPortrait(6, seed);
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
  for (const dir of ['src/portrait/sim', 'src/portrait/data']) {
    for (const file of readdirSync(dir)) {
      const code = readFileSync(`${dir}/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      assert.doesNotMatch(code, banned, `${dir}/${file}`);
    }
  }
});

test('na przełomie rund nie widać następnego szpiega przed czasem', () => {
  const sure = createPortrait(5, 3);
  while (sure.phase !== 'reveal') step(sure, []);
  const ahead = structuredClone(sure);
  while (ahead.phase === 'reveal') step(ahead, []);
  assert.equal(ahead.round, sure.round + 1);
  assert.equal(PORTRAIT.view(ahead, sure), sure);
  const next = structuredClone(ahead);
  step(next, []);
  assert.equal(PORTRAIT.view(next, ahead).tick, next.tick);
});

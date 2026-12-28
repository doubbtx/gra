import assert from 'node:assert/strict';
import test from 'node:test';
import { BOT_SKILLS } from '../src/bomb/data/bots.ts';
import { JOKES, KINDS, MODELS, RULES, SIDES } from '../src/bomb/data/rules.ts';
import { bombAt, canPrank, createBombs, IDLE_INPUT, partsOf, secondsOf, step } from '../src/bomb/sim/bomb.ts';
import { botInput, createBot } from '../src/bomb/sim/bots.ts';
import { answerTo, bombOf, holds, manualOf, pageNumber } from '../src/bomb/sim/make.ts';
import { BOMB } from '../src/bomb/sim/online.ts';
import type { BombState, Input } from '../src/bomb/sim/types.ts';

const act = (state: BombState, id: number, order: Partial<Input>): void =>
  step(state, state.players.map((p, who) => ({ ...IDLE_INPUT, bomb: p.bomb, ...(who === id ? order : {}) })));
const wait = (state: BombState, ticks: number): void => {
  for (let i = 0; i < ticks; i++) act(state, -1, {});
};
/** Rozbraja klapkę na tym boku. */
function solve(state: BombState, id: number, side: number): void {
  const bomb = bombAt(state, id);
  const part = bomb.sides[side]!;
  const answer = answerTo(state.seed, bomb.box, part);
  if (part.kind === 'button') while (secondsOf(state.players[id]!.fuse) % 10 !== answer) wait(state, 1);
  for (const value of Array.isArray(answer) ? answer : [answer]) act(state, id, { act: true, part: side, value });
}
const sidesWith = (state: BombState, id: number): number[] => bombAt(state, id).sides.flatMap((part, side) => (part ? [side] : []));

test('instrukcja ma stronę na każdą klapkę w każdym wzorze, a co partię jest inna', () => {
  for (let seed = 1; seed < 60; seed++) {
    const manual = manualOf(seed);
    assert.equal(manual.length, 1 + KINDS.length * MODELS + JOKES);
    assert.equal(manual[0]!.kind, 'contents');
    for (const kind of KINDS) for (let model = 0; model < MODELS; model++) assert.ok(pageNumber(seed, kind, model) > 0);
  }
  assert.notDeepEqual(manualOf(1), manualOf(2));
  assert.deepEqual(manualOf(7), manualOf(7));
});

test('każda klapka ma jedną dobrą odpowiedź, którą da się wykonać', () => {
  const used = new Map<string, number>();
  for (let seed = 1; seed <= 1000; seed++) for (let n = 0; n < 5; n++) {
    const { box, sides, strips } = bombOf(seed, n);
    assert.equal(new Set(strips).size, SIDES);
    const parts = sides.filter((part) => part !== null);
    assert.equal(parts.length, RULES.parts[Math.min(n, 1)]);
    assert.equal(new Set(parts.map((part) => part.kind)).size, parts.length, 'każda klapka jest inna');
    for (const part of parts) {
      const answer = answerTo(seed, box, part);
      if (part.kind === 'signs') {
        assert.deepEqual([...(answer as number[])].sort(), [0, 1, 2, 3]);
        const page = manualOf(seed)[pageNumber(seed, 'signs', box.model)]!;
        assert.ok(page.kind === 'signs' && page.columns.filter((signs) => part.signs.every((sign) => signs.includes(sign))).length === 1, 'pasuje tylko jedna kolumna');
        continue;
      }
      const value = answer as number;
      const [low, high] = part.kind === 'wires' ? [0, part.wires.length - 1] : part.kind === 'levers' ? [1, 14] : part.kind === 'crank' ? [-7, 7] : [0, 9];
      assert.ok(Number.isInteger(value) && value >= low && value <= high && (part.kind !== 'crank' || value !== 0), `${part.kind} ${value}`);
      used.set(`${part.kind} ${value}`, (used.get(`${part.kind} ${value}`) ?? 0) + 1);
    }
  }
  // Żadna odpowiedź nie trafia się tak często, żeby opłacało się zgadywać.
  for (const kind of ['dial', 'button', 'levers', 'crank']) {
    const counts = [...used].filter(([key]) => key.startsWith(kind)).map(([, n]) => n);
    assert.ok(Math.max(...counts) / counts.reduce((a, b) => a + b) < 0.25, kind);
  }
});

test('każda zasada o kablach kiedyś się przydaje', () => {
  const seen = [0, 0, 0, 0];
  for (let seed = 1; seed <= 1500; seed++) {
    const { box, sides } = bombOf(seed, 1);
    const part = sides.find((one) => one?.kind === 'wires');
    if (part?.kind !== 'wires') continue;
    const page = manualOf(seed)[pageNumber(seed, 'wires', box.model)]!;
    if (page.kind !== 'wires') throw new Error('to nie ta strona');
    const count = (color: number) => part.wires.filter((one) => one === color).length;
    const which = page.rules.findIndex(({ when }) => {
      if (!('color' in when)) return holds(box, when);
      if (when.is === 'none') return !count(when.color);
      return when.is === 'two' ? count(when.color) === 2 : (when.is === 'first' ? part.wires[0] : part.wires.at(-1)) === when.color;
    });
    seen[which < 0 ? 3 : which]!++;
  }
  const all = seen.reduce((a, b) => a + b);
  for (const n of seen) assert.ok(n / all > 0.1, seen.join(', '));
});

test('za klapkę są punkty i psikus, a po całej bombie przychodzi następna, trudniejsza', () => {
  const state = createBombs(3, 11);
  const sides = sidesWith(state, 0);
  assert.equal(sides.length, 3);
  solve(state, 0, sides[0]!);
  const p = state.players[0]!;
  assert.deepEqual([p.points, p.hits, p.charges], [RULES.points.part, 1, 1]);
  solve(state, 0, sides[1]!);
  solve(state, 0, sides[2]!);
  assert.deepEqual([p.points, p.bombs, p.bomb], [3 * RULES.points.part + RULES.points.bomb, 1, 0]);
  const { fuse } = p;
  wait(state, RULES.next - 1);
  assert.equal(p.fuse, fuse, 'zegar rozbrojonej bomby stoi');
  wait(state, 2);
  assert.deepEqual([p.bomb, p.solved, partsOf(bombAt(state, 0))], [1, 0, 4]);
});

test('pomyłka zabiera czas i na chwilę blokuje bombę, a zły kabel zostaje przecięty', () => {
  let seed = 1;
  while (!bombOf(seed, 0).sides.some((part) => part?.kind === 'wires')) seed++;
  const state = createBombs(2, seed);
  const bomb = bombAt(state, 0);
  const side = bomb.sides.findIndex((part) => part?.kind === 'wires');
  const good = answerTo(seed, bomb.box, bomb.sides[side]!) as number;
  const bad = good ? 0 : 1;
  const p = state.players[0]!;
  act(state, 0, { act: true, part: side, value: bad });
  assert.equal(p.fuse, RULES.fuse[0] - RULES.wrong.cost - 1);
  assert.equal(p.cut, 1 << bad);
  act(state, 0, { act: true, part: side, value: good });
  assert.equal(p.solved, 0, 'jeszcze iskrzy');
  wait(state, RULES.wrong.lock);
  act(state, 0, { act: true, part: side, value: bad });
  assert.equal(p.fuse, RULES.fuse[0] - RULES.wrong.cost - 3 - RULES.wrong.lock, 'drugi raz tego samego się nie przetnie');
  act(state, 0, { act: true, part: side, value: good });
  assert.equal(p.solved, 1 << side);
});

test('wybuch zabiera chwilę, ale nie punkty, i nikt nie odpada', () => {
  const state = createBombs(2, 4);
  solve(state, 0, sidesWith(state, 0)[0]!);
  state.players[0]!.fuse = 2;
  wait(state, 2);
  const p = state.players[0]!;
  assert.deepEqual([p.falls, p.sooty, p.points], [1, true, RULES.points.part]);
  wait(state, RULES.boom);
  assert.deepEqual([p.bomb, p.sooty, p.wait], [1, false, 0]);
  assert.ok(p.fuse > RULES.fuse[1] - 3);
});

test('psikusy: czas, strona i lampa, a potem chwila spokoju', () => {
  const state = createBombs(3, 9);
  const [p, q] = [state.players[0]!, state.players[1]!];
  assert.ok(!canPrank(state, 0, 1), 'bez klapki nie ma psikusa');
  p.charges = 3;
  q.fuse = 4000;
  act(state, 0, { prank: true, what: 0, whom: 1 });
  assert.equal(q.fuse, 4000 - RULES.pranks.time - 1);
  act(state, 0, { prank: true, what: 2, whom: 1 });
  assert.equal(p.charges, 2, 'dopiero co dostał, więc psikus nie przepada');
  assert.ok(!canPrank(state, 0, 0), 'nie sobie');
  wait(state, RULES.pranks.safe);
  step(state, [{ ...IDLE_INPUT, prank: true, what: 1, whom: 1 }, { ...IDLE_INPUT, page: 5 }, IDLE_INPUT]);
  assert.ok(q.torn === 5 && q.tornUntil > state.tick);
  wait(state, RULES.pranks.page);
  assert.equal(q.torn, -1, 'strona wraca');
  wait(state, RULES.pranks.safe);
  act(state, 0, { prank: true, what: 2, whom: 1 });
  assert.ok(q.darkUntil > state.tick);
  assert.deepEqual(state.players.map((one) => one.charges), [0, 0, 0]);
});

test('próba spóźniona na nową bombę się nie liczy', () => {
  const state = createBombs(2, 4);
  state.players[0]!.bomb = 1;
  const { fuse } = state.players[0]!;
  act(state, 0, { act: true, part: sidesWith(state, 0)[0]!, value: 0, bomb: 0 });
  assert.equal(state.players[0]!.fuse, fuse - 1);
});

test('bezpiecznik ratuje przy każdej bombie raz, a po grochówce siada się później do tej samej bomby', () => {
  const state = BOMB.create(3, 21);
  BOMB.outfit(state, 0);
  BOMB.sicken!(state, 1, 1);
  const side = bombAt(state, 0).sides.findIndex((part) => part && part.kind !== 'wires' && part.kind !== 'signs');
  act(state, 0, { act: true, part: side, value: 20 });
  const whole = RULES.fuse[0] + RULES.gear;
  assert.equal(state.players[0]!.fuse, whole - 1);
  wait(state, RULES.wrong.lock);
  act(state, 0, { act: true, part: side, value: 20 });
  assert.ok(state.players[0]!.fuse < whole - RULES.wrong.cost);
  assert.ok(state.players[1]!.wait > 0);
  while (state.players[1]!.wait) wait(state, 1);
  assert.deepEqual([state.tick, state.players[1]!.bomb, state.players[1]!.fuse], [RULES.sick, 0, RULES.fuse[0] - RULES.sick]);
});

test('partia botów kończy się o czasie, a stan przeżywa JSON', () => {
  for (const players of [2, 5, 8]) {
    const state = createBombs(players, players);
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id % 2 ? 'rush' : 'hard'], id));
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      if (state.tick % 900 === 0) assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
    }
    assert.equal(state.tick, RULES.playTicks);
    assert.ok(state.players.every((p) => Number.isInteger(p.points) && p.fuse >= 0));
  }
});

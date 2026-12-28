import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/junk/data/bots.ts';
import { BITS } from '../src/junk/data/look.ts';
import { RULES } from '../src/junk/data/rules.ts';
import { KINDS } from '../src/junk/data/things.ts';
import { botInput, createBot } from '../src/junk/sim/bots.ts';
import { bodyOf, createJunk, hitOf, IDLE_INPUT, isHidden, likeAt, placesOf, seekerOf, step } from '../src/junk/sim/junk.ts';
import { JUNK } from '../src/junk/sim/online.ts';
import { cellOf, dist, DOOR, routeTo, stashOf } from '../src/junk/sim/stash.ts';
import type { GameEvent, Input, JunkState } from '../src/junk/sim/types.ts';
import { equip } from '../src/net/kits.ts';

const tick = (state: JunkState, inputs: Record<number, Partial<Input>> = {}): GameEvent[] => {
  step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, ...inputs[id] })));
  return state.events;
};
const wait = (state: JunkState, ticks: number, inputs: Record<number, Partial<Input>> = {}): GameEvent[] => Array.from({ length: ticks }, () => tick(state, inputs)).flat();
/** Szukanie właśnie się zaczęło, nikt sam nie hałasuje, a schowani stoją daleko. Oddaje też kwatermistrza i pierwszych dwóch schowanych. */
function hunt(players = 5, seed = 3): { state: JunkState; boss: number; a: number; b: number } {
  const state = createJunk(players, seed);
  while (state.phase === 'hide') tick(state);
  state.players.forEach((p) => (p.nextNoise = 1e9));
  const boss = seekerOf(state);
  const [a, b] = state.players.map((_, id) => id).filter((id) => id !== boss) as [number, number];
  return { state, boss, a, b };
}
/** Puste miejsce o danej szerokości na polu przy drzwiach. */
const put = (state: JunkState, id: number, x: number, y: number, more: object = {}) => Object.assign(state.players[id]!, { x, y, vx: 0, vy: 0, ...more });
/** Kierunek z jednego miejsca w drugie i nachylenie na środek grata. */
const aim = (from: { x: number; y: number }, to: { x: number; y: number }, h = 0.8): Partial<Input> => {
  const far = dist(from.x, from.y, to.x, to.y);
  return { lookX: (to.x - from.x) / far, lookY: (to.y - from.y) / far, tilt: (h / 2 - RULES.seeker.eye) / far };
};

test('każdy szuka dokładnie raz, a partia nie trwa za długo', () => {
  for (const players of [5, 6, 7, 8]) {
    const state = createJunk(players, players * 11);
    const seekers: number[] = [];
    while (state.phase !== 'over') {
      if (state.phase === 'hide' && seekers.length === state.round) seekers.push(seekerOf(state));
      tick(state);
    }
    assert.deepEqual([...seekers].sort(), state.players.map((_, id) => id));
    assert.ok(state.tick / 60 > 120 && state.tick / 60 < 460, `${players} graczy: ${state.tick / 60} s`);
  }
});

test('w każdym magazynie graty nie wchodzą na siebie, a do wszystkich da się dojść', () => {
  for (let seed = 1; seed <= 250; seed++) {
    const stash = stashOf(seed * 7);
    stash.things.forEach((t, i) => {
      assert.ok(Math.abs(t.x) <= RULES.hall.w && Math.abs(t.y) <= RULES.hall.h);
      assert.ok(Math.abs(t.y) > RULES.lobby.y || t.x > -RULES.hall.w + RULES.lobby.x, 'przy drzwiach nic nie stoi');
      for (const o of stash.things.slice(i + 1)) assert.ok(dist(t.x, t.y, o.x, o.y) >= KINDS[t.kind]!.r + KINDS[o.kind]!.r - 0.1);
    });
    KINDS.forEach((k, kind) => {
      const count = stash.things.filter((t) => t.kind === kind).length;
      assert.ok(count >= 1 && count <= k.count[1], `${k.key}: ${count}`);
    });
    assert.ok(routeTo(stash, DOOR, stash.things.at(-1)!).length > 0);
  }
  assert.equal(BITS.length, KINDS.length);
});

test('na początku rundy wszyscy stoją przy drzwiach w pustym miejscu i już są gratami', () => {
  for (let seed = 1; seed <= 80; seed++) {
    const state = createJunk(8, seed);
    const { open } = stashOf(state.stash);
    state.players.forEach((p, id) => {
      if (id === seekerOf(state)) return assert.equal(p.kind, -1);
      assert.ok(p.kind >= 0 && open[cellOf(p.x, p.y)]);
      assert.ok(dist(p.x, p.y, DOOR.x, DOOR.y) <= RULES.start.far);
      state.players.forEach((o, other) => assert.ok(other === id || other === seekerOf(state) || dist(o.x, o.y, p.x, p.y) > 0.5));
    });
  }
});

test('schowany zmienia się w grat, na który patrzy, ale tylko z bliska', () => {
  const state = createJunk(5, 9);
  const id = state.order[1]!;
  const p = state.players[id]!;
  const { things } = stashOf(state.stash);
  const like = things.find((t) => t.kind !== p.kind && dist(t.x, t.y, -8, 0) > 5)!;
  const input = aim(p, like);
  Object.assign(p, { lookX: input.lookX, lookY: input.lookY });
  if (dist(p.x, p.y, like.x, like.y) > RULES.hider.reach) assert.notEqual(likeAt(state, id), like.kind + 100);
  put(state, id, like.x - 1.2, like.y);
  p.kind = like.kind === 0 ? 1 : 0;
  const events = tick(state, { [id]: { lookX: 1, lookY: 0, act: true } });
  assert.ok(events.some((e) => e.type === 'change' && e.player === id));
  assert.equal(p.kind, like.kind);
});

test('kto się rusza w gracie, ledwo drepcze, a przed szukaniem biega', () => {
  const pace = (state: JunkState, id: number): number => {
    put(state, id, -11, 0);
    wait(state, 30, { [id]: { moveX: 1 } });
    return Math.hypot(state.players[id]!.vx, state.players[id]!.vy);
  };
  const early = createJunk(5, 3);
  const { state, a } = hunt();
  assert.ok(pace(early, early.order[1]!) > 1.8 * pace(state, a));
});

test('trafiony schowany wpada, a kwatermistrz ma punkty', () => {
  const { state, boss, a } = hunt();
  put(state, boss, -11, 0);
  put(state, a, -9.4, 0, { kind: 0 });
  const events = tick(state, { [boss]: { ...aim(state.players[boss]!, state.players[a]!, 1), act: true } });
  assert.ok(events.some((e) => e.type === 'found' && e.whom === a && e.tip === -1));
  assert.ok(!isHidden(state, a));
  assert.equal(state.players[boss]!.points, RULES.points.found);
  assert.equal(state.players[a]!.points, 0, 'wpadł od razu, więc nic nie przetrwał');
  assert.equal(state.players[a]!.kind, -1);
});

test('strzał w prawdziwy grat zabiera czas i rozwala grat', () => {
  const { state, boss } = hunt();
  const { things, racks } = stashOf(state.stash);
  // Grat, przed którym jest wolne miejsce.
  const t = things.find((t) => {
    const x = t.x - 0.95;
    return x > -7 && things.every((o) => o === t || dist(o.x, o.y, x, t.y) > 1.5) && racks.every((r) => Math.abs(x - r.x) > r.w + 0.6 || Math.abs(t.y - r.y) > r.h + 0.6) && state.players.every((p) => dist(p.x, p.y, x, t.y) > 1.5);
  })!;
  put(state, boss, t.x - 0.95, t.y);
  const before = state.phaseEndsAt;
  const events = tick(state, { [boss]: { ...aim({ x: t.x - 0.95, y: t.y }, t, KINDS[t.kind]!.h), act: true } });
  const wrong = events.find((e) => e.type === 'wrong');
  assert.ok(wrong);
  assert.equal(state.phaseEndsAt, before, 'pudło nie skraca rundy');
  assert.equal(state.players[boss]!.readyAt - state.tick, RULES.seeker.fine, 'ale broń się zacina');
  assert.deepEqual(state.gone, [wrong.thing]);
  wait(state, RULES.seeker.fine);
  assert.ok(!wait(state, 1, { [boss]: { ...aim(state.players[boss]!, t, KINDS[t.kind]!.h), act: true } }).some((e) => e.type === 'wrong' && e.thing === wrong.thing), 'rozbitego nie da się trafić drugi raz');
});

test('przez regał nie da się trafić', () => {
  const { state, boss, a } = hunt();
  const rack = stashOf(state.stash).racks[0]!;
  put(state, boss, rack.x - rack.w - 0.8, rack.y, { lookX: 1, lookY: 0, tilt: -0.2 });
  put(state, a, rack.x + rack.w + 0.8, rack.y, { kind: 1 });
  assert.equal(hitOf(state).whom, -1);
  assert.ok(hitOf(state).far < 1);
});

test('z góry śrut wpada do grata, a ponad nim przelatuje', () => {
  const { state, boss, a } = hunt();
  put(state, boss, -11, 0, { lookX: 1, lookY: 0 });
  put(state, a, -9.8, 0, { kind: 6 });
  const p = state.players[boss]!;
  p.tilt = -0.9;
  assert.equal(hitOf(state).whom, a);
  p.tilt = -0.2;
  assert.notEqual(hitOf(state).whom, a);
});

test('gwizd z bliska daje punkt i zaczyna odliczanie od nowa, a z daleka nic nie daje', () => {
  const { state, boss, a, b } = hunt();
  put(state, boss, -11, 0);
  put(state, a, -9, 0, { nextNoise: state.tick + 30 });
  put(state, b, 8, 6);
  const events = tick(state, { [a]: { sing: true }, [b]: { sing: true } });
  assert.deepEqual(events.filter((e) => e.type === 'noise').map((e) => [e.player, e.own, e.paid]), [a, b].sort().map((id) => [id, true, id === a]));
  assert.equal(state.players[a]!.points, RULES.points.cheek);
  assert.equal(state.players[b]!.points, 0);
  assert.ok(state.players[a]!.nextNoise > state.tick + 200);
  assert.ok(!wait(state, 60, { [a]: { sing: true } }).some((e) => e.type === 'noise' && e.player === a), 'nie da się gwizdać bez przerwy');
});

test('kto siedzi cicho, tego i tak zdradzi czkawka, a z klamerką rzadziej', () => {
  const count = (peg: boolean): number => {
    const state = createJunk(5, 21);
    for (const p of state.players) p.peg = peg;
    let noises = 0;
    while (state.phase !== 'show') noises += tick(state).filter((e) => e.type === 'noise').length;
    return noises;
  };
  assert.ok(count(false) >= 12, String(count(false)));
  assert.ok(count(true) < count(false));
});

test('za kopnięty grat, w który strzeli kwatermistrz, jest punkt, także gdy siedzi w nim kolega', () => {
  const { state, boss, a, b } = hunt();
  put(state, boss, -11, 1.4);
  put(state, a, -9.4, 0, { kind: -1, foundAt: state.tick - 200 });
  put(state, b, -8.4, 0, { kind: 0 });
  const kicked = tick(state, { [a]: { lookX: 1, act: true } });
  assert.ok(kicked.some((e) => e.type === 'kick' && e.whom === b));
  put(state, a, -9.4, -1.6);
  const events = tick(state, { [boss]: { ...aim(state.players[boss]!, state.players[b]!, 1), act: true } });
  assert.ok(events.some((e) => e.type === 'found' && e.whom === b && e.tip === a));
  assert.equal(state.players[a]!.points, RULES.points.tip);
  assert.equal(state.players[a]!.tips, 1);
});

test('kopniak po chwili przestaje się liczyć', () => {
  const { state, boss, a, b } = hunt();
  put(state, boss, -11, 1.4);
  put(state, a, -9.4, 0, { kind: -1, foundAt: state.tick - 200 });
  put(state, b, -8.4, 0, { kind: 0 });
  tick(state, { [a]: { lookX: 1, act: true } });
  put(state, a, -9.4, -1.6);
  wait(state, RULES.found.blame + 1);
  const events = tick(state, { [boss]: { ...aim(state.players[boss]!, state.players[b]!, 1), act: true } });
  assert.ok(events.some((e) => e.type === 'found' && e.tip === -1));
  assert.equal(state.players[a]!.points, 0);
});

test('schowany dostaje punkt za każdą przetrwaną jedną trzecią, a kwatermistrz premię za komplet', () => {
  const { state, boss, a } = hunt();
  const whole = state.phaseEndsAt - state.huntAt;
  put(state, boss, -11, 0);
  put(state, a, -9.4, 0, { kind: 0 });
  wait(state, Math.ceil(whole / 3) + 2);
  tick(state, { [boss]: { ...aim(state.players[boss]!, state.players[a]!, 1), act: true } });
  assert.equal(state.players[a]!.points, RULES.points.third);
  while (state.phase === 'hunt') tick(state);
  state.players.forEach((p, id) => id !== a && id !== boss && assert.equal(p.points, 3 * RULES.points.third));

  const all = hunt(5, 8);
  all.state.players.forEach((p, id) => id !== all.boss && id !== all.a && Object.assign(p, { foundAt: all.state.tick - 5, kind: -1, x: 6 }));
  put(all.state, all.boss, -11, 0);
  put(all.state, all.a, -9.4, 0, { kind: 0 });
  const events = tick(all.state, { [all.boss]: { ...aim(all.state.players[all.boss]!, all.state.players[all.a]!, 1), act: true } });
  assert.ok(events.some((e) => e.type === 'show' && e.all));
  assert.equal(all.state.players[all.boss]!.points, RULES.points.found + RULES.points.all);
});

test('kwatermistrz nie wchodzi, dopóki inni się chowają, a zepsuta grochówka zatrzymuje go na progu', () => {
  const state = createJunk(5, 4);
  const boss = seekerOf(state);
  wait(state, 100, { [boss]: { moveX: 1, act: true } });
  assert.equal(state.players[boss]!.x, DOOR.x);

  const kits = state.players.map(() => ({ gear: false, soup: 1 }));
  const sick = equip(JUNK, kits);
  const other = sick.create(5, 4);
  const [slow] = other.order.slice(1) as [number];
  const { x } = other.players[slow]!;
  const orders = () => other.players.map(() => ({ ...IDLE_INPUT, moveX: 1 }));
  for (let i = 0; i < 170; i++) sick.step(other, orders());
  assert.equal(other.players[slow]!.x, x, 'schowany traci trzy sekundy chowania');
  while (other.phase === 'hide') sick.step(other, orders());
  for (let i = 0; i < 170; i++) sick.step(other, orders());
  assert.equal(other.players[boss]!.x, DOOR.x);
  for (let i = 0; i < 40; i++) sick.step(other, orders());
  assert.ok(other.players[boss]!.x > DOOR.x + 0.5);
});

test('partia botów kończy się, nikt nie wypada z magazynu ani nie stoi w regale', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const state = createJunk(5 + (seed % 4), seed * 37);
    const minds = state.players.map((_, i) => createBot(BOT_SKILLS.normal, seed + i * 9));
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      const { racks } = stashOf(state.stash);
      for (const p of state.players) {
        assert.ok(Math.abs(p.x) <= RULES.hall.w && Math.abs(p.y) <= RULES.hall.h);
        assert.ok(racks.every((b) => Math.abs(p.x - b.x) > b.w + bodyOf(p) - 0.2 || Math.abs(p.y - b.y) > b.h + bodyOf(p) - 0.2));
      }
    }
    assert.ok(state.players.some((p) => p.finds > 0));
    assert.equal(Math.min(...placesOf(state)), 1);
  }
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/junk/data/bots.ts';
import { BITS } from '../src/junk/data/look.ts';
import { RULES } from '../src/junk/data/rules.ts';
import { DARK, KINDS, LOOT, PLACES } from '../src/junk/data/things.ts';
import { botInput, createBot } from '../src/junk/sim/bots.ts';
import { bodyOf, createJunk, hitOf, IDLE_INPUT, isHidden, isOut, likeAt, placesOf, roundsOf, seekersOf, seeks, step } from '../src/junk/sim/junk.ts';
import { JUNK } from '../src/junk/sim/online.ts';
import { cellOf, countsOf, dist, roomOfStash, routeTo, stashFor, stashOf } from '../src/junk/sim/stash.ts';
import type { GameEvent, Input, JunkState } from '../src/junk/sim/types.ts';
import { equip } from '../src/net/kits.ts';

const tick = (state: JunkState, inputs: Record<number, Partial<Input>> = {}): GameEvent[] => {
  step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, ...inputs[id] })));
  return state.events;
};
const wait = (state: JunkState, ticks: number, inputs: Record<number, Partial<Input>> = {}): GameEvent[] => Array.from({ length: ticks }, () => tick(state, inputs)).flat();
/** Szukanie właśnie się zaczęło, nikt sam nie hałasuje, a schowani stoją daleko. Oddaje też jednego kwatermistrza i pierwszych dwóch schowanych. */
function hunt(players = 5, seed = 3): { state: JunkState; boss: number; a: number; b: number } {
  const state = createJunk(players, seed);
  while (state.phase === 'hide') tick(state);
  state.loot = [];
  state.players.forEach((p) => (p.nextNoise = 1e9));
  const [boss, mate] = seekersOf(state) as [number, number];
  put(state, mate, 11, -7.4);
  const hidden = state.players.map((_, id) => id).filter((id) => !seeks(state, id));
  hidden.forEach((id, i) => put(state, id, 8 + (i % 2), 5 - i));
  return { state, boss, a: hidden[0]!, b: hidden[1]! };
}
/** Puste miejsce o danej szerokości na polu przy drzwiach. */
const put = (state: JunkState, id: number, x: number, y: number, more: object = {}) => Object.assign(state.players[id]!, { x, y, vx: 0, vy: 0, ...more });
/** Kierunek z jednego miejsca w drugie i nachylenie na środek grata. */
const aim = (from: { x: number; y: number }, to: { x: number; y: number }, h = 0.8): Partial<Input> => {
  const far = dist(from.x, from.y, to.x, to.y);
  return { lookX: (to.x - from.x) / far, lookY: (to.y - from.y) / far, tilt: (h / 2 - RULES.seeker.eye) / far };
};

test('każdy szuka dokładnie raz, a partia nie trwa za długo', () => {
  for (const players of [5, 6, 7, 8, 12, 16]) {
    const state = createJunk(players, players * 11);
    const seekers: number[] = [];
    while (state.phase !== 'over') {
      if (state.phase === 'hide' && seekers.length === state.round * RULES.seekers(players)) seekers.push(...seekersOf(state));
      tick(state);
    }
    assert.deepEqual([...seekers].sort((a, b) => a - b), state.players.map((_, id) => id));
    assert.ok(state.tick / 60 > 120 && state.tick / 60 < 300, `${players} graczy: ${state.tick / 60} s`);
  }
});

test('w każdym magazynie graty nie wchodzą na siebie, a do wszystkich da się dojść', () => {
  for (let seed = 1; seed <= 480; seed++) {
    // Co druga sala jest duża, taka jak dla szesnastu osób.
    const number = stashFor(seed % 2 ? 8 : 16, seed / 481, seed % PLACES.length);
    const stash = stashOf(number);
    const { w, h, exits, door } = stash.room;
    stash.things.forEach((t, i) => {
      assert.ok(Math.abs(t.x) <= w && Math.abs(t.y) <= h);
      assert.ok(Math.abs(t.y) > RULES.lobby.y || t.x > -w + RULES.lobby.x, 'przy drzwiach nic nie stoi');
      for (const o of stash.things.slice(i + 1)) assert.ok(dist(t.x, t.y, o.x, o.y) >= KINDS[t.kind]!.r + KINDS[o.kind]!.r - 0.1);
    });
    KINDS.forEach((k, kind) => {
      const count = stash.things.filter((t) => t.kind === kind).length;
      const [from, to] = countsOf(number)[kind]!;
      assert.ok(count >= Math.min(1, from) && count <= to, `${k.key}: ${count}`);
    });
    for (const e of exits) assert.ok(stash.things.every((t) => dist(t.x, t.y, e.x, e.y) > 0.9), 'okno nie jest zastawione');
    assert.ok(routeTo(stash, door, stash.things.at(-1)!).length > 0);
    for (const e of exits) assert.ok(routeTo(stash, door, e).length > 0, 'do okna da się dojść');
    // Między regałami i przy ścianach da się przejść.
    stash.racks.forEach((a, i) => {
      assert.ok(w - Math.abs(a.x) - a.w > 1 && h - Math.abs(a.y) - a.h > 1 && a.x - a.w > -w + RULES.lobby.x, `regał ${a.x},${a.y} przy ścianie albo przy drzwiach`);
      for (const b of stash.racks.slice(i + 1)) assert.ok(Math.max(Math.abs(a.x - b.x) - a.w - b.w, Math.abs(a.y - b.y) - a.h - b.h) > 0.9, `regały ${a.x},${a.y} i ${b.x},${b.y}`);
    });
  }
  assert.equal(BITS.length, KINDS.length);
});

test('powyżej ośmiu osób sala jest większa i stoi w niej więcej gratów', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const [few, many] = [8, 9].map((players) => stashOf(createJunk(players, seed).stash));
    assert.ok(few!.room.w === 12 && many!.room.w > 15);
    assert.ok(many!.room.exits.length > few!.room.exits.length);
    assert.ok(many!.things.length > few!.things.length);
  }
});

test('na początku rundy wszyscy stoją przy drzwiach w pustym miejscu i już są gratami', () => {
  for (let seed = 1; seed <= 80; seed++) {
    const state = createJunk(seed % 2 ? 8 : 16, seed);
    const { open, room } = stashOf(state.stash);
    state.players.forEach((p, id) => {
      if (seeks(state, id)) return assert.equal(p.kind, -1);
      assert.ok(p.kind >= 0 && open[cellOf(room, p.x, p.y)]);
      assert.ok(dist(p.x, p.y, room.door.x, room.door.y) <= RULES.start.far);
      state.players.forEach((o, other) => assert.ok(other === id || seeks(state, other) || dist(o.x, o.y, p.x, p.y) > 0.5));
    });
  }
});

test('schowany zmienia się w grat, na który patrzy, ale tylko z bliska', () => {
  const state = createJunk(5, 9);
  const id = state.order[2]!;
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
  assert.ok(pace(early, early.order[2]!) > 1.8 * pace(state, a));
});

test('trafiony schowany wpada razem z łupem, a po chwili wraca oknem jako grat', () => {
  const { state, boss, a } = hunt();
  put(state, boss, -11, 0);
  put(state, a, -9.4, 0, { kind: 0, loot: [2, 0] });
  const events = tick(state, { [boss]: { ...aim(state.players[boss]!, state.players[a]!, 1), act: true } });
  const points = RULES.points.found + LOOT[2]!.worth + LOOT[0]!.worth;
  assert.ok(events.some((e) => e.type === 'found' && e.whom === a && e.points === points));
  assert.ok(!isHidden(state, a));
  assert.equal(state.players[boss]!.points, points);
  assert.equal(state.players[a]!.points, 0);
  assert.equal(state.players[a]!.loot.length, 0);
  assert.equal(state.loot.length, 2, 'tyle samo rzeczy wraca na podłogę');
  const before = { x: state.players[a]!.x, y: state.players[a]!.y };
  const away = wait(state, RULES.found.back - 1, { [a]: { moveX: 1 } });
  assert.ok(isOut(state, a) && !away.some((e) => e.type === 'back'));
  assert.ok(dist(before.x, before.y, state.players[a]!.x, state.players[a]!.y) > 3, 'czeka pod oknem daleko od kwatermistrza');
  assert.ok(tick(state).some((e) => e.type === 'back' && e.player === a));
  assert.ok(isHidden(state, a) && state.players[a]!.kind >= 0);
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
  assert.equal(hitOf(state, boss).whom, -1);
  assert.ok(hitOf(state, boss).far < 1);
});

test('z góry śrut wpada do grata, a ponad nim przelatuje', () => {
  const { state, boss, a } = hunt();
  put(state, boss, -11, 0, { lookX: 1, lookY: 0 });
  put(state, a, -9.8, 0, { kind: 6 });
  const p = state.players[boss]!;
  p.tilt = -0.9;
  assert.equal(hitOf(state, boss).whom, a);
  p.tilt = -0.2;
  assert.notEqual(hitOf(state, boss).whom, a);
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

/** Drepcze tam i z powrotem przy drzwiach, gdzie nic nie stoi. */
const pace = (state: JunkState, id: number, ticks: number): GameEvent[] => Array.from({ length: ticks }, (_, n) => tick(state, { [id]: { moveY: Math.floor(n / 30) % 2 ? 1 : -1 } })).flat();

test('kto się nie rusza, tego po chwili słychać, a ruszanie się odsuwa hałas', () => {
  const { state, a, b } = hunt();
  for (const id of [a, b]) put(state, id, id === a ? 8 : 4, 2, { restX: id === a ? 8 : 4, restY: 2, nextNoise: state.tick + RULES.noise.still });
  const way = (n: number) => ({ [b]: { moveY: Math.floor(n / 90) % 2 ? 1 : -1 } });
  const heard: number[] = [];
  for (let n = 0; n < RULES.noise.still + 5; n++) for (const e of tick(state, way(n))) if (e.type === 'noise') heard.push(e.player);
  assert.deepEqual(heard, [a]);
});

test('łup podnosi się samym wejściem na niego, brzęczy i spowalnia, a punkty daje dopiero okno', () => {
  const { state, a } = hunt();
  state.loot = [0, 1, 2, 0].map((kind) => ({ x: -10, y: 0, kind, at: 0 }));
  put(state, a, -10, 0, { kind: 5 });
  const picks = wait(state, 10).filter((e) => e.type === 'pick');
  assert.equal(picks.length, RULES.loot.most, 'czwarta rzecz się nie mieści');
  assert.equal(state.players[a]!.points, 0);
  assert.ok(pace(state, a, 90).some((e) => e.type === 'clink' && e.player === a && e.count === 3));
  put(state, a, 10, -4.6);
  const events = wait(state, 60, { [a]: { moveX: 1 } });
  const out = events.find((e) => e.type === 'out')!;
  assert.ok(out && out.type === 'out' && out.exit === 0 && out.count === 3);
  assert.equal(out.points, LOOT[0]!.worth + LOOT[1]!.worth + LOOT[2]!.worth);
  assert.equal(state.players[a]!.points, out.points);
  assert.equal(state.players[a]!.stole, 3);
  assert.ok(state.loot.length >= 4, 'na miejsce wyniesionych rzeczy pojawiają się nowe');
});

test('w skarpetach mieszczą się dwie rzeczy, ale brzęczą rzadziej', () => {
  const walk = (socks: boolean) => {
    const { state, a } = hunt();
    state.loot = [0, 0, 0].map((kind) => ({ x: -10, y: 0, kind, at: 0 }));
    put(state, a, -10, 0, { kind: 5, socks });
    const events = pace(state, a, 600);
    return { held: state.players[a]!.loot.length, clinks: events.filter((e) => e.type === 'clink').length };
  };
  const [bare, soft] = [walk(false), walk(true)];
  assert.deepEqual([bare.held, soft.held], [3, 2]);
  assert.ok(soft.clinks > 0 && soft.clinks < bare.clinks, `${soft.clinks} i ${bare.clinks}`);
});

test('kopnięty kolega gubi jedną rzecz pod nogi tego, kto kopnął', () => {
  const { state, a, b } = hunt();
  put(state, a, -9.4, 0, { kind: 5 });
  put(state, b, -8.4, 0, { kind: 5, loot: [1, 2] });
  const events = tick(state, { [a]: { lookX: 1, act: true } });
  assert.ok(events.some((e) => e.type === 'kick' && e.player === a && e.whom === b && e.lost === 2));
  assert.deepEqual(state.players[b]!.loot, [1]);
  assert.equal(state.loot.length, 1);
  assert.equal(wait(state, RULES.kick.again - 2, { [a]: { lookX: 1, act: true } }).filter((e) => e.type === 'kick').length, 0, 'nie da się kopać bez przerwy');
});

test('śrut w drugiego kwatermistrza tylko go ogłusza', () => {
  const { state, boss } = hunt(8);
  const mate = seekersOf(state)[1]!;
  put(state, boss, -11, 0);
  put(state, mate, -9, 0);
  const events = tick(state, { [boss]: { ...aim(state.players[boss]!, state.players[mate]!, 1.6), act: true } });
  assert.ok(events.some((e) => e.type === 'pellet' && e.whom === mate));
  wait(state, 20, { [mate]: { moveX: 1 } });
  assert.equal(state.players[mate]!.x, -9);
  assert.equal(state.players[boss]!.points + state.players[mate]!.points, 0);
});

test('kwatermistrz nie wchodzi, dopóki inni się chowają, a zepsuta grochówka zatrzymuje go na progu', () => {
  const state = createJunk(5, 4);
  const [boss] = seekersOf(state) as [number];
  wait(state, 100, { [boss]: { moveX: 1, act: true } });
  assert.equal(state.players[boss]!.x, roomOfStash(state.stash).door.x);

  const kits = state.players.map(() => ({ gear: false, soup: 1 }));
  const sick = equip(JUNK, kits);
  const other = sick.create(5, 4);
  const slow = other.order[2]!;
  const { x } = other.players[slow]!;
  const orders = () => other.players.map(() => ({ ...IDLE_INPUT, moveX: 1 }));
  for (let i = 0; i < 170; i++) sick.step(other, orders());
  assert.equal(other.players[slow]!.x, x, 'schowany traci trzy sekundy chowania');
  while (other.phase === 'hide') sick.step(other, orders());
  for (let i = 0; i < 170; i++) sick.step(other, orders());
  assert.equal(other.players[boss]!.x, roomOfStash(other.stash).door.x);
  for (let i = 0; i < 40; i++) sick.step(other, orders());
  assert.ok(other.players[boss]!.x > roomOfStash(other.stash).door.x + 0.5);
});

test('co rundę jest inne miejsce, a prąd nigdy nie wysiada na początku', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const players = 5 + (seed % 4);
    const { route } = createJunk(players, seed);
    assert.equal(route.length, roundsOf(players));
    assert.equal(new Set(route).size, route.length);
    assert.notEqual(route[0], DARK);
  }
});

test('partia botów kończy się, nikt nie wypada z magazynu ani nie stoi w regale, a łup znika oknem', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const state = createJunk(4 + seed, seed * 37);
    const minds = state.players.map((_, i) => createBot(BOT_SKILLS.normal, seed + i * 9));
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      const { racks, room } = stashOf(state.stash);
      for (const p of state.players) {
        assert.ok(Math.abs(p.x) <= room.w && Math.abs(p.y) <= room.h);
        assert.ok(p.loot.length <= RULES.loot.most);
        assert.ok(racks.every((b) => Math.abs(p.x - b.x) > b.w + bodyOf(p) - 0.2 || Math.abs(p.y - b.y) > b.h + bodyOf(p) - 0.2));
      }
    }
    assert.ok(state.players.some((p) => p.finds > 0) && state.players.some((p) => p.stole > 0));
    assert.equal(Math.min(...placesOf(state)), 1);
  }
});

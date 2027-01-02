import assert from 'node:assert/strict';
import { test } from 'node:test';
import { equip } from '../src/net/kits.ts';
import { BOT_SKILLS } from '../src/vip/data/bots.ts';
import { LOOKS, traitsOf } from '../src/vip/data/look.ts';
import { CROWD, RULES, TICKS_PER_SECOND } from '../src/vip/data/rules.ts';
import { ROUTE_COUNT, SQUARE, STREETS, streetOf, windowSpot } from '../src/vip/data/square.ts';
import { botInput, createBot } from '../src/vip/sim/bots.ts';
import { along, dist, falseRouteOf, isDown, isFree, ministerAt, peopleAt, personAt, planned, roundTick, routeOf } from '../src/vip/sim/crowd.ts';
import { VIP } from '../src/vip/sim/online.ts';
import { eyeOf, isExposed, isJailed, isSwapped, spreadOf, trace } from '../src/vip/sim/shots.ts';
import type { GameEvent, Input, Player, Role, VipState } from '../src/vip/sim/types.ts';
import { canStart, checkTicks, createVip, guardsIn, IDLE_INPUT, isHunted, livesOf, lungeReach, placesOf, raiseTicks, rangeOf, step } from '../src/vip/sim/vip.ts';

/** Jeden tick, w którym coś robi tylko `player`. Oddaje zdarzenia. */
const tick = (state: VipState, player = 0, input: Partial<Input> = {}): GameEvent[] => {
  step(state, state.players.map((_, id) => (id === player ? { ...IDLE_INPUT, ...input } : IDLE_INPUT)));
  return state.events;
};
const wait = (state: VipState, ticks: number, player = 0, input: Partial<Input> = {}): GameEvent[] => Array.from({ length: ticks }, () => tick(state, player, input)).flat();
const until = (state: VipState, done: () => boolean): void => {
  for (let i = 0; i < 40000 && !done(); i++) tick(state);
  assert.ok(done());
};
function playing(players = 6, seed = 4, round = 0): VipState {
  const state = createVip(players, seed);
  until(state, () => state.phase === 'play' && state.round === round);
  return state;
}
const guardOf = (state: VipState) => state.players.findIndex((p) => p.guard);
const foeOf = (state: VipState) => state.players.findIndex((p) => !p.guard);
/** Zabiera wszystkich w róg ulicy, żeby nikt nie przeszkadzał. */
/** Testy w ośmioro i mniej grają na zwykłej ulicy. */
const [{ w: WIDE, houses: HOUSES, windows: WINDOWS }] = STREETS;
const clear = (state: VipState): void => state.players.forEach((p, i) => Object.assign(p, { x: WIDE - 1, y: SQUARE.h - 1 - i * 0.8, vx: 0, vy: 0 }));
const give = (p: Player, role: Role, more: Partial<Player> = {}): Player => Object.assign(p, { role, window: -1, roof: false, box: false, readyAt: 0, vx: 0, vy: 0 }, more);
const put = (p: Player, window: number): Player => give(p, 'window', { window, house: WINDOWS[window]!.house, x: windowSpot(STREETS[0], window).x, y: windowSpot(STREETS[0], window).y });
/** Minister stoi, a gracz `player` siedzi w oknie, z którego go widać. Tłum czasem zasłania, więc szukamy partii, w której nie. */
function aimed(seed = 1): { state: VipState; foe: number; at: { x: number; y: number; z: number } } {
  for (; seed < 60; seed++) {
    const state = playing(6, seed);
    clear(state);
    state.minister.waitUntil = state.tick + 9000;
    const foe = foeOf(state);
    wait(state, 200);
    const m = ministerAt(state);
    const at = { x: m.x, y: m.y, z: 1.5 };
    for (let w = 0; w < WINDOWS.length; w++) {
      const p = put(state.players[foe]!, w);
      if (trace(state, foe, eyeOf(state, p), at, RULES.rifle.far, peopleAt(state)).target === 'minister') return { state, foe, at };
    }
  }
  throw new Error('znikąd nie widać ministra');
}

test('każdy broni dwa razy i dwa razy atakuje, a co drugą rundę strony się zamieniają', () => {
  for (const players of [2, 3, 5, 6, 7, 8, 13, 16]) for (const seed of [1, 77, 1234]) {
    const rounds = [0, 1, 2, 3].map((round) => guardsIn(players, seed, round));
    for (let i = 0; i < players; i++) assert.equal(rounds.filter((r) => r[i]).length, 2, `${players} graczy, gracz ${i}`);
    for (const r of rounds) assert.ok(Math.abs(r.filter(Boolean).length * 2 - players) <= 1);
    assert.deepEqual(rounds[1], rounds[0]!.map((g) => !g));
    assert.deepEqual(rounds[3], rounds[2]!.map((g) => !g));
  }
});

test('żadna trasa ministra nie wchodzi na pomnik ani w budkę, a wszystkie są podobnie długie', () => {
  const lengths = STREETS.map(({ w, posts }, which) => Array.from({ length: ROUTE_COUNT }, (_, n) => {
    const i = n + which * ROUTE_COUNT;
    const route = routeOf({ routes: [i], round: 0 });
    for (let d = 0; d <= route.length; d += 0.25) {
      const { x, y } = along(route, d);
      assert.ok(Math.abs(x) < w && Math.abs(y) < SQUARE.h);
      for (const p of posts) assert.ok(dist(x, y, p.x, p.y) > p.r + RULES.minister.body, `trasa ${i}, metr ${d}`);
    }
    return route.length;
  }));
  for (const some of lengths) assert.ok(Math.max(...some) - Math.min(...some) < 10, `długości ${some.map(Math.round)}`);
  for (const players of [5, 16]) assert.equal(new Set(createVip(players, 9).routes).size, RULES.rounds);
});

test('powyżej ośmiu osób ulica jest dłuższa, ma więcej okien i przechodniów', () => {
  const [small, big] = [createVip(8, 3), createVip(9, 3)];
  assert.deepEqual([streetOf(small), streetOf(big)], STREETS);
  assert.ok(streetOf(big).w > WIDE * 1.2 && streetOf(big).windows.length === 20 && WINDOWS.length === 16);
  assert.deepEqual([small, big].map((state) => peopleAt(state).length), [60, 80]);
  // W każdym oknie i przy każdej bramie jest miejsce, a z okna widać ulicę.
  for (const street of STREETS) {
    for (const { x, side } of street.houses) assert.ok(isFree(street, x, side * (SQUARE.h - 0.6)) && Math.abs(x) < street.w);
    for (const a of street.posts) for (const b of street.posts) assert.ok(a === b || dist(a.x, a.y, b.x, b.y) > a.r + b.r + 2 * RULES.body);
  }
});

test('tłum jest wszędzie ten sam, nie skacze i nie wchodzi w ściany', () => {
  const [a, b] = [playing(5, 8), playing(5, 8)];
  assert.deepEqual(peopleAt(a), peopleAt(b));
  let before = peopleAt(a);
  for (let i = 0; i < 900; i++) {
    tick(a);
    const now = peopleAt(a);
    const m = ministerAt(a);
    // Kogo minister właśnie rozpycha, ten może odskoczyć. Nikt inny.
    now.forEach((o, who) => assert.ok(dist(o.x, o.y, before[who]!.x, before[who]!.y) < 0.2 || dist(o.x, o.y, m.x, m.y) < 1.5, `osoba ${who} skoczyła`));
    before = now;
  }
  const m = ministerAt(a);
  for (const o of before) {
    assert.ok(dist(o.x, o.y, m.x, m.y) > 1.1, 'ktoś wszedł w ministra');
    for (const p of STREETS[0].posts) assert.ok(dist(o.x, o.y, p.x, p.y) > p.r - 1.3);
  }
});

test('powalony leży, a potem rusza dalej z tego samego miejsca', () => {
  const state = playing(6, 3);
  clear(state);
  const guard = guardOf(state);
  const p = state.players[guard]!;
  const who = peopleAt(state).findIndex((o) => o.x < 0 && dist(o.x, o.y, ministerAt(state).x, ministerAt(state).y) > 6);
  const target = peopleAt(state)[who]!;
  Object.assign(p, { x: target.x + 2, y: target.y });
  const events = [...tick(state, guard, { act: true, x: target.x, y: target.y }), ...wait(state, 30, guard)];
  const wrong = events.find((e) => e.type === 'wrong');
  assert.ok(wrong && wrong.player === guard && wrong.who === who, JSON.stringify(events));
  assert.equal(p.points, RULES.points.wrong);
  assert.ok(p.sorryUntil > state.tick, 'obrońca powinien się tłumaczyć');
  const at = peopleAt(state)[who]!;
  wait(state, 60, guard, { moveX: 1, run: true });
  const still = peopleAt(state)[who]!;
  assert.ok(dist(at.x, at.y, still.x, still.y) < 0.01 && isDown(state.bystanders[0]!, state.tick));
  let before = still;
  for (let i = 0; i < RULES.lunge.lieTicks + 200; i++) {
    tick(state);
    const now = personAt(state, who, roundTick(state), null);
    assert.ok(dist(now.x, now.y, before.x, before.y) < 0.2 || i === 0);
    before = now;
  }
});

test('przed rundą okno, dach i ulica dają różne role, a zajętego okna ani pełnego dachu nie da się wziąć', () => {
  const state = createVip(8, 5);
  until(state, () => state.phase === 'plan');
  const foes = state.players.flatMap((p, i) => (p.guard ? [] : [i]));
  const guards = state.players.flatMap((p, i) => (p.guard ? [i] : []));
  const click = (player: number, input: Partial<Input>) => {
    tick(state, player, input);
    tick(state);
    return state.players[player]!;
  };
  const spot = windowSpot(STREETS[0], 3);
  assert.equal(click(foes[0]!, { act: true, ...spot }).window, 3);
  assert.equal(click(foes[1]!, { act: true, ...spot }).window, -1, 'okno jest zajęte');
  const far = { x: falseRouteOf(state).points.at(-1)!.x, y: 6 };
  assert.equal(click(foes[1]!, { trick: true, ...far }).role, 'bomb');
  assert.ok(state.boxes.some((b) => b.by === foes[1]));
  assert.equal(click(foes[1]!, { act: true, ...far }).role, 'gun');
  assert.ok(!state.boxes.some((b) => b.by === foes[1]), 'karton znika razem ze zmianą roli');
  for (const g of guards) click(g, { act: true, x: 3, y: -15, z: 10 });
  assert.equal(guards.filter((g) => state.players[g]!.roof).length, RULES.roofs(8));
  assert.equal(click(guards[0]!, { trick: true, x: 3, y: 9 }).role, 'plain');
  assert.equal(click(guards[0]!, { act: true, x: 3, y: 9 }).role, 'suit');
});

test('strzał z okna zdejmuje sobowtóra dopiero po wymierzeniu, a następny wychodzi ze studzienki i przez chwilę jest nietykalny', () => {
  const { state, foe, at } = aimed();
  const p = state.players[foe]!;
  assert.ok(spreadOf(p, 0) > 20 * spreadOf(p, 1), 'bez mierzenia kula leci byle gdzie');
  wait(state, RULES.rifle.steadyTicks.window + 2, foe, { trick: true, ...at });
  assert.ok(isExposed(state, p));
  const events = tick(state, foe, { trick: true, act: true, ...at });
  assert.ok(events.some((e) => e.type === 'hit' && e.player === foe && e.left === livesOf(state) - 1), JSON.stringify(events));
  for (const [i, o] of state.players.entries()) assert.equal(o.points, o.guard ? 0 : i === foe ? RULES.points.hit : RULES.points.team);
  assert.ok(isSwapped(state));
  const again = wait(state, RULES.minister.swapTicks, foe, { trick: true, ...at });
  assert.ok(!again.some((e) => e.type === 'hit'));
  assert.equal(state.minister.hits, 1);
  wait(state, 40);
  assert.ok(!isExposed(state, p), 'po odłożeniu lunety siedzi pod parapetem');
});

test('garnitur przy ministrze bierze kulę na siebie', () => {
  const { state, foe, at } = aimed();
  const guard = guardOf(state);
  const g = give(state.players[guard]!, 'suit');
  const eye = eyeOf(state, state.players[foe]!);
  const far = dist(eye.x, eye.y, at.x, at.y);
  Object.assign(g, { x: at.x + ((eye.x - at.x) / far) * 1, y: at.y + ((eye.y - at.y) / far) * 1 });
  wait(state, RULES.rifle.steadyTicks.window + 2, foe, { trick: true, ...at });
  const events = tick(state, foe, { trick: true, act: true, ...at, z: 1.2 });
  assert.ok(events.some((e) => e.type === 'saved' && e.by === guard), JSON.stringify(events));
  assert.equal(g.points, RULES.points.saved);
  assert.equal(state.minister.hits, 0);
});

test('minister położony na ziemi przepuszcza kulę nad sobą', () => {
  const { state, foe, at } = aimed();
  const guard = guardOf(state);
  give(state.players[guard]!, 'suit', { x: at.x + 1.2, y: at.y });
  wait(state, RULES.rifle.steadyTicks.window + 2, foe, { trick: true, ...at });
  assert.ok(tick(state, guard, { trick: true }).some((e) => e.type === 'push'));
  const events = [...tick(state, foe, { trick: true, ...at }), ...tick(state, foe, { trick: true, act: true, ...at })];
  assert.ok(!events.some((e) => e.type === 'hit'));
});

test('snajper z dachu zdejmuje strzelca tylko wtedy, gdy ten wystaje, a kula obok chowa go pod parapet', () => {
  const { state, foe, at } = aimed();
  const guard = guardOf(state);
  const o = state.players[foe]!;
  const side = o.y < 0 ? 1 : -1;
  const g = give(state.players[guard]!, 'roof', { roof: true, x: o.x, y: side * (SQUARE.h + 1) });
  const body = { x: o.x, y: o.y, z: WINDOWS[o.window]!.z + 1.3 };
  const people = peopleAt(state);
  assert.notEqual(trace(state, guard, eyeOf(state, g), body, RULES.rifle.far, people).who, CROWD + foe, 'schowanego nie widać');
  // Obaj mierzą naraz.
  const both = (foeAct: Partial<Input>, guardAct: Partial<Input>) => {
    step(state, state.players.map((_, i) => ({ ...IDLE_INPUT, ...(i === foe ? { trick: true, ...at, ...foeAct } : i === guard ? { trick: true, ...body, ...guardAct } : {}) })));
    return state.events;
  };
  for (let i = 0; i < RULES.rifle.steadyTicks.roof + 2; i++) both({}, {});
  both({}, { act: true, x: body.x + 0.9 });
  assert.equal(o.scopeAt, -1, 'kula obok głowy przerywa mierzenie');
  while (state.tick < g.readyAt + RULES.rifle.steadyTicks.roof || o.scopeAt < 0) both({}, {});
  const events = both({}, { act: true });
  assert.ok(events.some((e) => e.type === 'killed' && e.whom === foe && e.player === guard), JSON.stringify(events));
  assert.equal(g.points, RULES.points.shot);
  assert.ok(isJailed(state, o) && o.shot);
  const house = o.house;
  until(state, () => !isJailed(state, o));
  assert.ok(o.window >= 0 && WINDOWS[o.window]!.house !== house, 'następny siada w innej kamienicy');
});

test('pistolet podnosi się przez chwilę i sięga tylko z bliska', () => {
  const state = playing(6, 3);
  clear(state);
  state.minister.waitUntil = state.tick + 9000;
  const foe = foeOf(state);
  const p = give(state.players[foe]!, 'gun');
  const m = ministerAt(state);
  let hit = false;
  for (let i = 0; i < 24 && !hit; i++) {
    const a = (i / 24) * Math.PI * 2;
    Object.assign(p, { x: m.x + Math.sin(a) * 1.6, y: m.y + Math.cos(a) * 1.6, vx: 0, vy: 0, readyAt: 0 });
    hit = trace(state, foe, eyeOf(state, p), { x: m.x, y: m.y, z: 1.35 }, rangeOf(p), peopleAt(state)).target === 'minister';
  }
  assert.ok(hit);
  tick(state, foe, { act: true, x: m.x, y: m.y });
  assert.ok(wait(state, 20, foe, { act: true, x: m.x, y: m.y }).concat(tick(state, foe, { x: m.x, y: m.y })).some((e) => e.type === 'hide'), 'za wcześnie puszczony wraca pod gazetę');
  wait(state, raiseTicks(p) + 2, foe, { act: true, x: m.x, y: m.y });
  assert.ok(tick(state, foe, { x: m.x, y: m.y }).some((e) => e.type === 'hit' && !e.bomb));
  assert.ok(rangeOf(p) < 4);
});

test('bomba w torcie wybucha po chwili, kładzie ludzi dookoła i zdejmuje ministra, a wyniesiona daje punkt obstawie', () => {
  const state = playing(6, 3);
  clear(state);
  state.minister.waitUntil = state.tick + 9000;
  const [foe, guard] = [foeOf(state), guardOf(state)];
  const m = ministerAt(state);
  const inwards = m.x > 0 ? -9 : 9;
  const p = give(state.players[foe]!, 'bomb', { x: m.x + inwards, y: m.y, boxAt: state.tick + 9000 });
  const near = peopleAt(state).filter((o) => dist(o.x, o.y, m.x, m.y) < 5).sort((a, b) => dist(a.x, a.y, m.x, m.y) - dist(b.x, b.y, m.x, m.y))[0]!;
  state.boxes = [{ id: 900, by: foe, x: (m.x + near.x) / 2, y: (m.y + near.y) / 2, firedAt: -1 }];
  assert.ok(tick(state, foe, { act: true }).some((e) => e.type === 'fire'));
  const events = wait(state, RULES.bomb.fuseTicks + 2, foe);
  assert.ok(events.some((e) => e.type === 'blast') && events.some((e) => e.type === 'hit' && e.bomb));
  assert.ok(state.bystanders.length > 0 && state.boxes.length === 0);
  const before = p.points;

  const spot = { x: m.x + inwards, y: m.y };
  state.boxes = [{ id: 901, by: foe, ...spot, firedAt: -1 }, { id: 902, by: -1, x: spot.x - 3, y: spot.y, firedAt: -1 }];
  Object.assign(p, { x: 0, y: 8 });
  const g = give(state.players[guard]!, 'suit', { x: spot.x + 0.8, y: spot.y, stuckUntil: 0, downAt: -1 });
  const points = g.points;
  const done = wait(state, RULES.bomb.carryTicks + 2, guard, { use: true });
  assert.ok(done.some((e) => e.type === 'carried' && e.by === foe), JSON.stringify(done));
  assert.deepEqual([g.points - points, g.bombs, p.points], [RULES.points.bomb, 1, before]);
  assert.deepEqual(state.boxes.map((b) => b.id), [902]);
});

test('obstawa wbiega do kamienicy i łapie strzelca, a ten może wcześniej uciec schodami', () => {
  for (const runs of [false, true]) {
    const state = playing(6, 3);
    clear(state);
    const [foe, guard] = [foeOf(state), guardOf(state)];
    const house = 2;
    const o = put(state.players[foe]!, WINDOWS.findIndex((w) => w.house === house));
    const { x, side } = HOUSES[house]!;
    const g = give(state.players[guard]!, 'suit', { x, y: side * (SQUARE.h - 0.8) });
    assert.ok(tick(state, guard, { use: true }).some((e) => e.type === 'stairs' && e.house === house));
    if (runs) tick(state, foe, { use: true });
    const events = wait(state, RULES.gate.upTicks + 2);
    assert.equal(events.some((e) => e.type === 'caught' && e.whom === foe), !runs);
    assert.equal(o.window, -1);
    assert.ok(g.stairsAt < 0 && Math.abs(g.y) < SQUARE.h, 'po kontroli stoi znowu przed bramą');
  }
});

test('kontrola dokumentów łapie zamachowca, niewinnego puszcza, a kto odejdzie, ten ucieka', () => {
  const state = playing(6, 3);
  clear(state);
  const [foe, guard] = [foeOf(state), guardOf(state)];
  const p = give(state.players[guard]!, 'plain', { x: 24, y: -3 });
  const o = give(state.players[foe]!, 'gun', { x: 25.4, y: -3 });
  const at = () => ({ x: o.x, y: o.y });
  tick(state, guard, { act: true, ...at() });
  assert.equal(p.checkWho, CROWD + foe);
  for (let i = 0; i < 65; i++) step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, ...(id === guard ? { act: true, ...at() } : id === foe ? { moveY: 1, run: true } : {}) })));
  assert.equal(p.checkAt, -1, 'uciekł');
  assert.ok(!isJailed(state, o));
  tick(state);
  Object.assign(p, { readyAt: 0, x: o.x - 1.2, y: o.y });
  const events = wait(state, checkTicks(p) + 3, guard, { act: true, ...at() });
  assert.ok(events.some((e) => e.type === 'caught' && e.whom === foe), JSON.stringify(events));
  const who = peopleAt(state).findIndex((a) => Math.abs(a.x) < 20 && Math.abs(a.y) < 11 && dist(a.x, a.y, ministerAt(state).x, ministerAt(state).y) > 6);
  const a = peopleAt(state)[who]!;
  Object.assign(p, { readyAt: 0, x: a.x + 1, y: a.y, held: false });
  const points = p.points;
  const calm = wait(state, checkTicks(p) + 3, guard, { act: true, x: a.x, y: a.y });
  assert.ok(calm.some((e) => e.type === 'papers'), JSON.stringify(calm));
  assert.equal(p.points, points, 'pomyłka z dokumentami nic nie kosztuje');
});

test('sztab dopisuje cechy tylko temu, kogo ktoś szuka i kto chodzi po ulicy', () => {
  const state = playing(6, 3);
  clear(state);
  const hunted = state.players.findIndex((p, i) => !p.guard && isHunted(state, i));
  assert.ok(hunted >= 0);
  for (const g of state.players) if (g.guard) assert.ok(g.hunt < 0 || !state.players[g.hunt]!.guard);
  const p = state.players[hunted]!;
  assert.ok(p.look < LOOKS && traitsOf(p.look).length === 3);
  const events = wait(state, RULES.clue.firstTicks + RULES.clue.everyTicks + 5);
  assert.equal(events.filter((e) => e.type === 'clue' && e.player === hunted).length, 2);
  assert.equal(p.known, 2);
});

test('minister bez szwanku przy wstędze daje punkty całej obstawie, a gdy skończą się sobowtórzy, runda też się kończy', () => {
  const state = playing(6, 2);
  clear(state);
  until(state, () => state.phase === 'tally');
  for (const p of state.players) assert.equal(p.gained, p.guard ? RULES.points.reach + RULES.points.clean : 0);
  const over = playing(6, 2);
  clear(over);
  over.minister.hits = livesOf(over);
  assert.ok(tick(over).some((e) => e.type === 'enough'));
  assert.equal(over.phase, 'tally');
  assert.ok(over.players.every((p) => p.gained === 0));
});

test('spacer mieści się w czasie, nawet gdy po drodze zmieni się kilku sobowtórów', () => {
  for (let i = 0; i < ROUTE_COUNT * 2; i++) {
    const [players, street] = i < ROUTE_COUNT ? [8, STREETS[0]] : [16, STREETS[1]];
    const route = routeOf({ routes: [i], round: 0 });
    let ticks = 0;
    while (planned(route, ticks) < route.length) ticks += 10;
    assert.ok(ticks + (RULES.lives(players) - 1) * RULES.minister.swapTicks < street.playTicks, `trasa ${i}: ${ticks / TICKS_PER_SECOND} s`);
    const twin = falseRouteOf({ routes: [i], round: 0 });
    for (const end of [0, -1]) assert.equal(dist(twin.points.at(end)!.x, twin.points.at(end)!.y, route.points.at(end)!.x, route.points.at(end)!.y), 0, 'z początku i z końca nie widać, która trasa jest prawdziwa');
  }
});

test('atak nie może zacząć przy limuzynie, a obrona może', () => {
  const state = createVip(6, 5);
  until(state, () => state.phase === 'plan');
  const start = along(routeOf(state), 3);
  const [foe, guard] = [state.players[foeOf(state)]!, state.players[guardOf(state)]!];
  assert.ok(!canStart(state, foe, start.x, start.y) && canStart(state, guard, start.x, start.y));
  const before = { x: foe.x, y: foe.y };
  tick(state, foeOf(state), { act: true, x: start.x, y: start.y });
  assert.deepEqual({ x: foe.x, y: foe.y }, before);
  tick(state, guardOf(state), { act: true, x: start.x, y: start.y });
  assert.ok(guard.placed && guard.x === start.x);
});

test('energetyk przyspiesza ręce, ale skraca zasięg, a grochówka zabiera początek każdej rundy', () => {
  const rules = equip(VIP, [{ gear: true, soup: 0 }, { gear: false, soup: 1 }, { gear: false, soup: 0 }, { gear: false, soup: 0 }, { gear: false, soup: 0 }]);
  const state = rules.create(5, 3);
  const [fizzy, , plain] = state.players as [Player, Player, Player];
  assert.ok(raiseTicks(fizzy) < raiseTicks(plain) && checkTicks(fizzy) < checkTicks(plain));
  assert.ok(rangeOf(fizzy) < rangeOf(plain) && lungeReach(fizzy) < lungeReach(plain) && spreadOf(fizzy, 1) > spreadOf(plain, 1));
  for (const round of [0, 1]) {
    while (!(state.phase === 'play' && state.round === round)) rules.step(state, state.players.map(() => IDLE_INPUT));
    const from = { ...state.players[1]! };
    for (let i = 0; i < RULES.soupTicks - 10; i++) rules.step(state, state.players.map(() => ({ ...IDLE_INPUT, moveX: from.x > 0 ? -1 : 1 })));
    assert.ok(dist(from.x, from.y, state.players[1]!.x, state.players[1]!.y) < 1.4, 'po grochówce się stoi');
    for (let i = 0; i < 240; i++) rules.step(state, state.players.map(() => ({ ...IDLE_INPUT, moveX: from.x > 0 ? -1 : 1 })));
    assert.ok(dist(from.x, from.y, state.players[1]!.x, state.players[1]!.y) > 1.5, 'potem się chodzi');
  }
});

test('partia botów kończy się, jest powtarzalna i przeżywa JSON', () => {
  const game = (players: number, reload: boolean): VipState => {
    let state = createVip(players, 21);
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS.normal, id * 7 + 1));
    while (state.phase !== 'over') {
      if (reload && state.tick % 500 === 0) state = JSON.parse(JSON.stringify(state)) as VipState;
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      assert.ok(state.tick < 9 * 60 * TICKS_PER_SECOND);
      for (const p of state.players) assert.ok(Math.abs(p.x) <= streetOf(state).w && Math.abs(p.y) <= SQUARE.h + 4);
    }
    return state;
  };
  const [a, b] = [game(7, false), game(7, true)];
  assert.deepEqual(a, b);
  const places = placesOf(a);
  assert.ok(places.includes(1) && places.every((place) => place >= 1 && place <= 7));
  assert.ok(a.bystanders.every((o) => o.who >= 0 && o.who < CROWD));
  assert.equal(placesOf(game(16, false)).length, 16);
});

test('widok z sieci pokazuje własny ruch od razu, a punkty i areszty dopiero z serwera', () => {
  const [ahead, sure] = [playing(5, 4), playing(5, 4)];
  Object.assign(ahead.players[0]!, { x: 3, points: 9, jailUntil: 99999 });
  const view = VIP.view(ahead, sure);
  assert.equal(view.players[0]!.x, 3);
  assert.equal(view.players[0]!.points, sure.players[0]!.points);
  assert.equal(view.players[0]!.jailUntil, sure.players[0]!.jailUntil);
  assert.ok(VIP.movers(view).every((spot, i) => spot !== ahead.players[i] && spot !== sure.players[i]));
});

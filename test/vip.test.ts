import assert from 'node:assert/strict';
import { test } from 'node:test';
import { equip } from '../src/net/kits.ts';
import { BOT_SKILLS } from '../src/vip/data/bots.ts';
import { COATS, fits, inClothesOf, LOOKS, traitsOf } from '../src/vip/data/look.ts';
import { CROWD, RULES, TICKS_PER_SECOND } from '../src/vip/data/rules.ts';
import { POSTS, SQUARE } from '../src/vip/data/square.ts';
import { botInput, createBot } from '../src/vip/sim/bots.ts';
import { along, dist, hasCake, isDown, lookOf, ministerAt, peopleAt, personAt, planned, roundTick, ROUTE_COUNT, routeOf } from '../src/vip/sim/crowd.ts';
import { VIP } from '../src/vip/sim/online.ts';
import type { GameEvent, Input, VipState } from '../src/vip/sim/types.ts';
import { bakeryAt, canStart, createVip, dressTarget, guardsIn, IDLE_INPUT, isChanged, isHunted, isJailed, isRaised, landing, placesOf, raiseTicks, step } from '../src/vip/sim/vip.ts';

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
/** Zabiera wszystkich w róg placu, żeby nikt nie przeszkadzał. */
const clear = (state: VipState): void => state.players.forEach((p, i) => Object.assign(p, { x: SQUARE.w - 1, y: SQUARE.h - 1 - i, vx: 0, vy: 0 }));
/** Stawia kogoś w takim miejscu koło ministra, żeby tłum nie zasłaniał rzutu. */
function open(state: VipState, player: number, far: number): void {
  const m = ministerAt(state);
  const people = peopleAt(state);
  let best = -1;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const [x, y] = [m.x + Math.sin(a) * far, m.y + Math.cos(a) * far];
    const room = Math.min(...people.map((o) => {
      const t = Math.max(0, Math.min(1, ((o.x - x) * (m.x - x) + (o.y - y) * (m.y - y)) / (far * far)));
      return dist(o.x, o.y, x + (m.x - x) * t, y + (m.y - y) * t);
    }));
    if (Math.abs(x) > SQUARE.w - 1 || Math.abs(y) > SQUARE.h - 1 || POSTS.some((p) => dist(x, y, p.x, p.y) < p.r + 1) || room <= best) continue;
    best = room;
    Object.assign(state.players[player]!, { x, y, vx: 0, vy: 0 });
  }
  assert.ok(best > RULES.cake.crowd, `za ciasno: ${best}`);
}
/** Szuka partii, w której koło ministra jest dość miejsca na czysty rzut. */
function clean(far: number): VipState {
  for (let seed = 1; seed < 60; seed++) {
    const state = playing(6, seed);
    clear(state);
    wait(state, 240);
    try {
      open(state, foeOf(state), far);
      return state;
    } catch {
      // Tłok. Następna partia.
    }
  }
  throw new Error('nigdzie nie ma miejsca');
}
/** Wyjmuje tort i rzuca w ministra, stojąc w miejscu. */
function throwAt(state: VipState, player: number): GameEvent[] {
  state.minister.waitUntil = state.tick + 400;
  const m = ministerAt(state);
  const events = wait(state, raiseTicks(state.players[player]!) + 2, player, { act: true, x: m.x, y: m.y });
  return [...events, ...wait(state, 90, player, { x: m.x, y: m.y })];
}

test('każdy broni dwa razy i dwa razy atakuje, a co drugą rundę strony się zamieniają', () => {
  for (const players of [2, 3, 5, 6, 7, 8]) for (const seed of [1, 77, 1234]) {
    const rounds = [0, 1, 2, 3].map((round) => guardsIn(players, seed, round));
    for (let i = 0; i < players; i++) assert.equal(rounds.filter((r) => r[i]).length, 2, `${players} graczy, gracz ${i}`);
    for (const r of rounds) assert.ok(Math.abs(r.filter(Boolean).length * 2 - players) <= 1);
    assert.deepEqual(rounds[1], rounds[0]!.map((g) => !g));
    assert.deepEqual(rounds[3], rounds[2]!.map((g) => !g));
  }
});

test('żadna trasa ministra nie wchodzi na pomnik ani w budkę, a wszystkie są podobnie długie', () => {
  const lengths = Array.from({ length: ROUTE_COUNT }, (_, i) => {
    const route = routeOf({ routes: [i], round: 0 });
    for (let d = 0; d <= route.length; d += 0.25) {
      const { x, y } = along(route, d);
      assert.ok(Math.abs(x) < SQUARE.w && Math.abs(y) < SQUARE.h);
      for (const p of POSTS) assert.ok(dist(x, y, p.x, p.y) > p.r + RULES.minister.body, `trasa ${i}, metr ${d}`);
    }
    return route.length;
  });
  assert.ok(Math.max(...lengths) - Math.min(...lengths) < 9, `długości ${lengths.map(Math.round)}`);
  assert.equal(new Set(createVip(5, 9).routes).size, RULES.rounds);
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
    for (const p of POSTS) assert.ok(dist(o.x, o.y, p.x, p.y) > p.r - 1.3);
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

test('tort wyjmuje się przez chwilę, a za wcześnie puszczony wraca pod płaszcz', () => {
  const state = playing();
  const foe = foeOf(state);
  const p = state.players[foe]!;
  wait(state, 10, foe, { act: true });
  assert.ok(p.outAt >= 0 && !isRaised(state, p));
  assert.deepEqual(tick(state, foe).map((e) => e.type), ['hide']);
  assert.equal(p.cakes, RULES.cake.count);
});

test('celny tort daje cztery punkty rzucającemu i jeden reszcie ataku', () => {
  const state = clean(4);
  const foe = foeOf(state);
  const events = throwAt(state, foe);
  assert.ok(events.some((e) => e.type === 'splat' && e.player === foe), JSON.stringify(events));
  state.players.forEach((p, i) => assert.equal(p.points, p.guard ? 0 : i === foe ? RULES.points.splat : RULES.points.team));
  assert.equal(state.minister.splats, 1);
  assert.ok(state.minister.waitUntil > state.tick, 'minister powinien się wycierać');
});

test('obrońca na drodze tortu bierze go na garnitur', () => {
  const state = clean(6);
  const [foe, guard] = [foeOf(state), guardOf(state)];
  const [m, p] = [ministerAt(state), state.players[foe]!];
  Object.assign(state.players[guard]!, { x: p.x + (m.x - p.x) * 0.5, y: p.y + (m.y - p.y) * 0.5 });
  const events = throwAt(state, foe);
  assert.ok(events.some((e) => e.type === 'saved' && e.by === guard), JSON.stringify(events));
  assert.equal(state.minister.splats, 0);
  assert.equal(state.players[guard]!.points, RULES.points.saved);
  assert.ok(state.players[guard]!.dirtyAt >= 0);
});

test('złapany zamachowiec siedzi, a potem wraca w innym przebraniu z jednym tortem', () => {
  const state = playing(6, 5);
  clear(state);
  const [foe, guard] = [foeOf(state), guardOf(state)];
  const p = state.players[foe]!;
  const { look } = p;
  Object.assign(p, { x: SQUARE.w - 5, y: SQUARE.h - 3 });
  Object.assign(state.players[guard]!, { x: SQUARE.w - 7.5, y: SQUARE.h - 3 });
  const events = [...tick(state, guard, { act: true, x: p.x, y: p.y }), ...wait(state, 30, guard)];
  assert.ok(events.some((e) => e.type === 'caught' && e.whom === foe), JSON.stringify(events));
  assert.equal(state.players[guard]!.points, RULES.points.caught);
  assert.ok(isJailed(state, p));
  const back = wait(state, RULES.jailTicks + 2, foe, { moveX: 1 });
  assert.ok(back.some((e) => e.type === 'back' && e.player === foe));
  assert.ok(!isJailed(state, p) && p.look !== look && p.cakes === 1);
});

test('wygląd to trzy cechy, a zamiana ubrań zostawia twarz', () => {
  for (const look of [0, 5, 77, 1234, LOOKS - 1]) {
    for (const other of [3, 40, 2001]) {
      const [now, mine, his] = [traitsOf(inClothesOf(look, other)), traitsOf(look), traitsOf(other)];
      assert.deepEqual(now, [his[0], his[1], mine[2]]);
      assert.ok(inClothesOf(look, other) < LOOKS);
    }
    assert.ok(fits(look, look, 3) && fits(look, look + 1, 0) && !fits(look, (look + 1) % COATS.length, 1));
  }
});

test('sztab dopisuje po jednej cesze temu, kogo ktoś szuka', () => {
  const state = playing(6, 5);
  clear(state);
  const foe = state.players[guardOf(state)]!.hunt;
  const p = state.players[foe]!;
  assert.ok(isHunted(state, foe) && !p.guard && p.known === 0);
  const clues = wait(state, RULES.clue.firstTicks + 5 * RULES.clue.everyTicks).filter((e) => e.type === 'clue' && e.player === foe);
  assert.deepEqual(clues.map((e) => e.type === 'clue' && [e.known, e.fresh]), [[1, false], [2, false], [3, false]]);
  assert.equal(p.seen, p.look);
});

test('zamiana ubrań trwa dwie sekundy, psuje list, a sztab orientuje się dopiero przy następnym meldunku', () => {
  let state!: VipState;
  let foe = -1;
  let who = -1;
  for (let seed = 1; who < 0 && seed < 40; seed++) {
    state = playing(6, seed);
    clear(state);
    foe = state.players[guardOf(state)]!.hunt;
    wait(state, RULES.clue.firstTicks + RULES.clue.everyTicks + 5);
    const near = peopleAt(state).find((o) => !o.walking && dist(o.x, o.y, 0, 0) > 4)!;
    if (near) Object.assign(state.players[foe]!, { x: near.x + 0.7, y: near.y });
    who = dressTarget(state, state.players[foe]!, peopleAt(state));
  }
  const p = state.players[foe]!;
  const [mine, his] = [p.look, lookOf(state, who)];
  assert.equal(p.known, 2);
  // Puszczony klawisz zostawia każdego w swoim.
  assert.ok(wait(state, 30, foe, { dress: true }).some((e) => e.type === 'dress' && e.who === who));
  tick(state, foe);
  assert.ok(p.dressAt < 0 && p.look === mine && lookOf(state, who) === his);
  const at = p.x;
  const events = wait(state, RULES.dress.ticks + 2, foe, { dress: true, moveX: 1 });
  const swapped = events.find((e) => e.type === 'dressed');
  assert.ok(swapped && swapped.type === 'dressed');
  assert.ok(Math.abs(p.x - at) < 1.2, 'nie da się iść, gdy zdejmuje się płaszcz');
  assert.ok(isChanged(p) && fits(lookOf(state, swapped.who), p.seen, 2), 'ktoś z tłumu ma teraz to, czego szuka obstawa');
  assert.ok(tick(state, foe, {}) && tick(state, foe, { dress: true }).some((e) => e.type === 'alone'), 'od razu drugi raz nie wolno');
  const clue = wait(state, RULES.clue.everyTicks).find((e) => e.type === 'clue' && e.player === foe);
  assert.ok(clue && clue.type === 'clue' && clue.fresh && clue.known === 1 && !isChanged(p));
});

test('złapanie tego z własnego listu płaci więcej, a list przechodzi na kogoś, kogo nikt nie szuka', () => {
  for (const own of [true, false]) {
    const state = playing(6, 9);
    clear(state);
    const guard = guardOf(state);
    const p = state.players[guard]!;
    const whom = own ? p.hunt : state.players.findIndex((o, i) => !o.guard && i !== p.hunt);
    const foe = state.players[whom]!;
    Object.assign(p, { x: SQUARE.w - 6, y: SQUARE.h - 2 });
    Object.assign(foe, { x: SQUARE.w - 4, y: SQUARE.h - 2 });
    const events = [...tick(state, guard, { act: true, x: foe.x, y: foe.y }), ...wait(state, 30, guard)];
    if (!events.some((e) => e.type === 'caught')) continue;
    assert.ok(events.some((e) => e.type === 'caught' && e.whom === whom && e.wanted === own));
    assert.equal(p.gained, own ? RULES.points.wanted : RULES.points.caught);
    assert.ok(state.players.every((o) => !o.guard || (o.hunt >= 0 && !state.players[o.hunt]!.guard)));
  }
});

test('skok pod lecący tort nikogo nie powala', () => {
  const state = playing(6, 3);
  clear(state);
  const guard = guardOf(state);
  const who = peopleAt(state).findIndex((o) => o.x < 0 && dist(o.x, o.y, ministerAt(state).x, ministerAt(state).y) > 6);
  const target = peopleAt(state)[who]!;
  Object.assign(state.players[guard]!, { x: target.x + 2, y: target.y });
  state.cakes.push({ by: foeOf(state), x: 20, y: 10, toX: 20, toY: 12, at: state.tick, lands: state.tick + 60 });
  const events = [...tick(state, guard, { act: true, x: target.x, y: target.y }), ...wait(state, 40, guard)];
  assert.ok(events.some((e) => e.type === 'lunge') && !events.some((e) => e.type === 'wrong'));
});

test('kto nabierze obstawę na podrzucony tort, dostaje punkt', () => {
  const state = playing(6, 6);
  clear(state);
  const [foe, guard] = [foeOf(state), guardOf(state)];
  const who = peopleAt(state).findIndex((o) => Math.abs(o.x) < SQUARE.w - 4 && dist(o.x, o.y, ministerAt(state).x, ministerAt(state).y) > 6 && !POSTS.some((p) => dist(o.x, o.y, p.x, p.y) < p.r + 4));
  const target = peopleAt(state)[who]!;
  Object.assign(state.players[foe]!, { x: target.x - 0.7, y: target.y, dirX: 1, dirY: 0 });
  const plant = tick(state, foe, { trick: true }).find((e) => e.type === 'plant');
  assert.ok(plant);
  assert.equal(state.players[foe]!.cakes, RULES.cake.count - 1);
  assert.ok(hasCake(state.bystanders[0]!, state.tick));
  const at = peopleAt(state)[plant.who]!;
  Object.assign(state.players[guard]!, { x: at.x + 2, y: at.y });
  Object.assign(state.players[foe]!, { x: SQUARE.w - 1, y: 0 });
  const events = [...tick(state, guard, { act: true, x: at.x, y: at.y }), ...wait(state, 30, guard)];
  assert.ok(events.some((e) => e.type === 'wrong' && e.by === foe), JSON.stringify(events));
  assert.equal(state.players[foe]!.points, RULES.points.fooled);
});

test('przy cukierni dobiera się tort', () => {
  const state = playing(6, 7);
  const foe = foeOf(state);
  Object.assign(state.players[foe]!, { x: -9.5, y: -12.3, cakes: 0 });
  assert.ok(bakeryAt(state.players[foe]!));
  wait(state, RULES.cake.refillTicks + 2, foe);
  assert.equal(state.players[foe]!.cakes, 1);
});

test('czysty minister przy wstędze to punkty dla całej obstawy, a trzy torty odsyłają go do domu', () => {
  const state = playing(6, 2);
  clear(state);
  until(state, () => state.phase === 'tally');
  for (const p of state.players) assert.equal(p.gained, p.guard ? RULES.points.clean : 0);
  const dirty = playing(6, 2);
  clear(dirty);
  dirty.minister.splats = RULES.minister.most;
  assert.ok(tick(dirty).some((e) => e.type === 'enough'));
  assert.equal(dirty.phase, 'tally');
  assert.ok(dirty.players.every((p) => p.gained === 0));
});

test('spacer mieści się w czasie nawet z dwoma przystankami na wycieranie', () => {
  for (let i = 0; i < ROUTE_COUNT; i++) {
    const route = routeOf({ routes: [i], round: 0 });
    let ticks = 0;
    while (planned(route, ticks) < route.length) ticks += 10;
    assert.ok(ticks + 2 * RULES.minister.wipeTicks < RULES.playTicks, `trasa ${i}: ${ticks / TICKS_PER_SECOND} s`);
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

test('energetyk przyspiesza ręce, ale skraca rzut, a grochówka zabiera początek każdej rundy', () => {
  const rules = equip(VIP, [{ gear: true, soup: 0 }, { gear: false, soup: 1 }, { gear: false, soup: 0 }, { gear: false, soup: 0 }, { gear: false, soup: 0 }]);
  const state = rules.create(5, 3);
  const [fizzy, , plain] = state.players;
  assert.ok(raiseTicks(fizzy!) < raiseTicks(plain!));
  const throwFar = (p: typeof fizzy) => dist(p!.x, p!.y, landing(p!, p!.x + 30, p!.y).x, p!.y);
  assert.ok(throwFar(fizzy) < throwFar(plain));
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
  const game = (reload: boolean): VipState => {
    let state = createVip(7, 21);
    const minds = state.players.map((_, id) => createBot(BOT_SKILLS.normal, id * 7 + 1));
    while (state.phase !== 'over') {
      if (reload && state.tick % 500 === 0) state = JSON.parse(JSON.stringify(state)) as VipState;
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      assert.ok(state.tick < 5 * 60 * TICKS_PER_SECOND);
      for (const p of state.players) assert.ok(Math.abs(p.x) <= SQUARE.w && Math.abs(p.y) <= SQUARE.h);
    }
    return state;
  };
  const [a, b] = [game(false), game(true)];
  assert.deepEqual(a, b);
  const places = placesOf(a);
  assert.ok(places.includes(1) && places.every((place) => place >= 1 && place <= 7));
  assert.ok(a.bystanders.every((o) => o.who >= 0 && o.who < CROWD));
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

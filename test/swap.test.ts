import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BOT_SKILLS, BRUTE } from '../src/swap/data/bots.ts';
import { BALLROOM } from '../src/swap/data/hall.ts';
import { BLOWS, ITEMS, RULES } from '../src/swap/data/rules.ts';
import { botInput, createBot } from '../src/swap/sim/bots.ts';
import { createBrawl, flies, hearts, IDLE_INPUT, isDown, isOut, results, step } from '../src/swap/sim/brawl.ts';
import type { GameEvent, Hall, Input, ItemKind, SwapState } from '../src/swap/sim/types.ts';

/** Pusta sala bez okien. Kto potrzebuje okna albo stołu, dokłada je sam. */
const EMPTY: Hall = { ...BALLROOM, pillars: [], tables: [], exits: [] };
const HIT: Input = { ...IDLE_INPUT, lookX: 1, hit: true };
const GRAB: Input = { ...IDLE_INPUT, lookX: 1, grab: true };
const LOOK: Input = { ...IDLE_INPUT, lookX: 1 };

function playBots(state: SwapState, until: (s: SwapState) => boolean, seed = 5): GameEvent[] {
  const minds = state.players.map((p) => createBot(BOT_SKILLS.normal, seed + p.id));
  const seen: GameEvent[] = [];
  while (!until(state)) {
    step(state, minds.map((mind, id) => botInput(mind, state, id, BALLROOM)), BALLROOM);
    seen.push(...state.events);
  }
  return seen;
}

/** Tura już trwa. Ciało 0 patrzy w prawo na ciało 1, reszta stoi w kącie i nie przeszkadza. Gracz 0 zaraz będzie ciałem 4. */
function duel({ apart = 60, hall = EMPTY, players = 5 } = {}): SwapState {
  const state = createBrawl(hall, players, 3);
  while (state.phase === 'countdown') step(state, [], hall);
  for (const b of state.bodies) Object.assign(b, { x: 60 + b.id * 60, y: 540, vx: 0, vy: 0 });
  Object.assign(state.bodies[0]!, { x: 400, y: 200, aimX: 1, aimY: 0 });
  Object.assign(state.bodies[1]!, { x: 400 + apart, y: 200, aimX: -1, aimY: 0 });
  for (const item of state.items) item.goneUntil = 1e9;
  const circle = [4, 0, 1, 2, 3, 5, 6, 7];
  for (const p of state.players) p.next = circle[p.id]!;
  return state;
}

function run(state: SwapState, ticks: number, inputs: readonly (Input | undefined)[], hall: Hall = EMPTY): GameEvent[] {
  const seen: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    step(state, inputs, hall);
    seen.push(...state.events);
  }
  return seen;
}

/** Ciało 0 niesie już ciało 1 nad głową i puściło przycisk. */
function carrying(hall: Hall = EMPTY): SwapState {
  const state = duel({ hall });
  run(state, RULES.grabWindup + 1, [GRAB], hall);
  run(state, 10, [LOOK], hall);
  assert.equal(state.bodies[0]!.holds, 1, 'chwyt się udał');
  return state;
}

/** Daje ciału 0 rzecz do ręki. */
function arm(state: SwapState, kind: ItemKind): void {
  Object.assign(state.items[0]!, { kind, goneUntil: 0, holder: 0 });
}

const of = <T extends GameEvent['type']>(events: readonly GameEvent[], type: T) => events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

test('to samo ziarno i te same rozkazy dają ten sam przebieg, także po zapisie do JSON', () => {
  const a = createBrawl(BALLROOM, 8, 42);
  playBots(a, (s) => s.turn === 2 && s.phase === 'play');
  const b = JSON.parse(JSON.stringify(a)) as SwapState;
  assert.deepEqual(b, a);
  playBots(a, (s) => s.phase === 'over', 9);
  playBots(b, (s) => s.phase === 'over', 9);
  assert.deepEqual(b, a);
});

test('każda tura kończy się zamianą, a w każdym ciele jest zawsze dokładnie jeden gracz', () => {
  for (const players of [5, 6, 7, 8]) {
    const state = createBrawl(BALLROOM, players, players);
    const all = state.players.map((p) => p.id);
    let swaps = 0;
    const events = playBots(state, (s) => {
      assert.deepEqual(s.players.map((p) => p.body).sort((a, b) => a - b), all);
      if (s.phase === 'play') {
        assert.deepEqual(s.players.map((p) => p.next).sort((a, b) => a - b), all);
        assert.ok(s.players.every((p) => p.next !== p.body), 'nikt nie zostaje w swoim ciele');
      }
      return s.phase === 'over';
    });
    for (const e of events) if (e.type === 'swap') swaps++;
    assert.equal(swaps, RULES.turns);
    assert.equal(state.tick, RULES.countdownTicks + RULES.turns * (RULES.turnTicks + RULES.swapTicks));
  }
});

test('zamiana daje tyle punktów, ile serc ma nowe ciało, a rany i miejsce zostają', () => {
  const state = duel();
  const next = state.players[0]!.next;
  // Dziewięć kawałków to dwa serca i ćwierć trzeciego. Nadgryzione też się liczy.
  Object.assign(state.bodies[next]!, { health: 9, healAt: 1e9 });
  const { x, y } = state.bodies[next]!;
  state.phaseEndsAt = state.tick + 1;
  step(state, [], EMPTY);
  assert.equal(state.phase, 'swap');
  assert.equal(state.players[0]!.body, next);
  assert.equal(state.players[0]!.points, 3);
  assert.deepEqual([state.bodies[next]!.x, state.bodies[next]!.y, state.bodies[next]!.health], [x, y, 9]);
});

test('w czasie zamiany nic się nie rusza, a po niej każdy rusza już nowym ciałem', () => {
  const state = duel();
  state.phaseEndsAt = state.tick + 1;
  step(state, [], EMPTY);
  const before = state.bodies.map((b) => [b.x, b.y]);
  const right: Input = { ...IDLE_INPUT, moveY: -1 };
  run(state, RULES.swapTicks - 1, [right]);
  assert.deepEqual(state.bodies.map((b) => [b.x, b.y]), before);
  run(state, 20, [right]);
  const { body } = state.players[0]!;
  for (const b of state.bodies) assert.equal(b.y < before[b.id]![1]! - 20, b.id === body, `ciało ${b.id}`);
});

test('zamiana w trakcie niesienia: kto przejmie ciało z rywalem nad głową, ten może nim rzucić', () => {
  const state = carrying();
  // Gracz 1 siedzi w ciele niesionym i zaraz wejdzie w ciało, które go niesie.
  state.phaseEndsAt = state.tick + 1;
  const left = state.bodies[1]!.holdUntil - state.tick;
  step(state, [], EMPTY);
  run(state, RULES.swapTicks, []);
  assert.equal(state.players[1]!.body, 0);
  assert.equal(state.bodies[0]!.holds, 1);
  assert.ok(Math.abs(state.bodies[1]!.holdUntil - state.tick - left) <= 2, 'w czasie przelotu czapek chwyt nie słabnie');
  const events = run(state, 1, [undefined, HIT]);
  assert.equal(of(events, 'hurl').length, 1);
  assert.equal(state.bodies[1]!.flungBy, 1);
});

test('cios trafia tylko przed siebie i tylko z bliska', () => {
  for (const [apart, look, expected] of [[60, 1, 1], [60, -1, 0], [200, 1, 0]] as const) {
    const state = duel({ apart });
    const events = run(state, RULES.punchWindup + 2, [{ ...HIT, lookX: look }]);
    assert.equal(of(events, 'hit').length, expected, `odległość ${apart}, kierunek ${look}`);
    assert.equal(state.bodies[1]!.health, RULES.health - expected * BLOWS.jab.damage);
  }
});

/** Czy cios trafia kogoś, kto stoi tyle jednostek przed bijącym i tyle obok. */
function hitsAt(ahead: number, aside: number): boolean {
  const state = duel();
  Object.assign(state.bodies[1]!, { x: 400 + ahead, y: 200 + aside });
  // Bez doskoku i bez rozpychania, żeby liczyło się samo miejsce.
  Object.assign(state.bodies[0]!, { punchAt: state.tick + 1 });
  return run(state, 1, []).some((e) => e.type === 'hit');
}

test('cios trafia tam, gdzie na ekranie sięgają pięści', () => {
  // Pięści kończą się 1,6 m przed środkiem ciała, a brzuch z łokciami ma do metra. Metr to 44 jednostki.
  assert.ok(hitsAt(100, 0), 'pięść w brzuchu');
  assert.ok(!hitsAt(118, 0), 'przed brzuchem');
  assert.ok(hitsAt(70, 48), 'pięść w łokciu');
  assert.ok(!hitsAt(70, 62), 'obok łokcia');
  assert.ok(!hitsAt(0, 58), 'z boku');
  assert.ok(!hitsAt(-57, 0), 'za plecami');
});

test('przytrzymany przycisk robi serię: dwa szybkie ciosy i mocne uderzenie, po którym rywal leci', () => {
  const state = duel();
  const events = run(state, 60, [HIT]);
  assert.deepEqual(of(events, 'hit').slice(0, 3).map((e) => e.how), ['jab', 'jab', 'strong']);
  const strong = state.bodies[1]!;
  assert.ok(strong.x - state.bodies[0]!.x > 180, 'odleciał daleko');
  // Cała seria mieści się w sekundzie, a dawniej w tym czasie dochodził jeden cios.
  assert.equal(strong.health, RULES.health - 2 * BLOWS.jab.damage - BLOWS.strong.damage);
});

test('pudło kończy serię, więc mocne uderzenie trzeba sobie wybić', () => {
  const state = duel({ apart: 300 });
  const events = run(state, 90, [HIT]);
  assert.ok(of(events, 'swing').length >= 5);
  assert.ok(of(events, 'swing').every((e) => !e.strong));
});

test('po trafieniu obaj stają na chwilę, a dopiero potem rusza odrzut', () => {
  const state = duel();
  Object.assign(state.bodies[0]!, { strong: true, combo: 2, punchAt: state.tick + 1 });
  run(state, 1, []);
  const [me, other] = [state.bodies[0]!, state.bodies[1]!];
  const at = other.x;
  run(state, BLOWS.strong.stop - 1, []);
  assert.equal(other.x, at, 'w zatrzymaniu nikt się nie rusza');
  assert.ok(me.stopUntil >= state.tick);
  run(state, 6, []);
  assert.ok(other.x - at > 40, 'potem leci');
});

test('unikiem można wyrwać się ze środka cudzej serii', () => {
  const state = duel();
  run(state, RULES.punchWindup + 1, [HIT]);
  assert.ok(state.bodies[1]!.stunnedUntil > state.tick);
  const events = run(state, 40, [HIT, { ...IDLE_INPUT, moveY: 1, dash: true }]);
  assert.equal(of(events, 'dash').length, 1);
  assert.equal(of(events, 'hit').length, 0);
});

test('chwyt podnosi rywala, a kliknięcie rzuca nim i przewraca tego, na kogo wpadnie', () => {
  const state = carrying();
  Object.assign(state.bodies[2]!, { x: 560, y: 200 });
  const events = run(state, 40, [HIT]);
  assert.equal(of(events, 'hurl').length, 1);
  const hits = of(events, 'hit');
  assert.deepEqual([hits[0]?.how, hits[0]?.body, hits[0]?.player], ['body', 2, 0], 'pierwszy obrywa ten, kto stał na drodze');
  assert.ok(state.bodies[2]!.x > 620, 'i odlatuje');
});

test('niesionego nikt nie uderzy, a on sam wyrywa się wciskaniem klawiszy', () => {
  const calm = carrying();
  const still = of(run(calm, RULES.holdTicks, [LOOK]), 'escape').length;
  assert.equal(still, 1, 'chwyt puszcza sam, gdy nikt nie rzuci');

  const state = carrying();
  Object.assign(state.bodies[2]!, { x: 400, y: 260, aimX: 0, aimY: -1 });
  const punched = run(state, 20, [LOOK, undefined, { ...HIT, lookX: 0, lookY: -1 }]);
  assert.ok(!of(punched, 'hit').some((e) => e.body === 1));

  const wild = carrying();
  let ticks = 0;
  while (wild.bodies[0]!.holds >= 0) step(wild, [LOOK, ticks++ % 8 < 4 ? HIT : IDLE_INPUT], EMPTY);
  assert.ok(ticks < 60, `wyrwanie zajęło ${ticks} ticków`);
  assert.ok(wild.bodies[0]!.stunnedUntil > wild.tick, 'kto nie utrzymał, stoi oszołomiony');
  assert.ok(wild.bodies[1]!.safeUntil > wild.tick);
});

test('uderzony upuszcza tego, kogo niósł, i to, co trzymał', () => {
  const state = carrying();
  Object.assign(state.bodies[2]!, { x: 330, y: 200, aimX: 1, aimY: 0, punchAt: state.tick + 1 });
  run(state, 1, []);
  assert.equal(state.bodies[0]!.holds, -1);
  assert.equal(state.bodies[1]!.heldBy, -1);

  const armed = duel();
  arm(armed, 'chair');
  Object.assign(armed.bodies[1]!, { punchAt: armed.tick + 1 });
  run(armed, 1, []);
  assert.equal(armed.items[0]!.holder, -1);
});

test('rzucony w ścianę obrywa, a rzucony w stół rozbija go na resztę tury', () => {
  const wall = carrying();
  Object.assign(wall.bodies[0]!, { x: 780 });
  Object.assign(wall.bodies[1]!, { x: 780 });
  assert.deepEqual(of(run(wall, 40, [HIT]), 'hit').map((e) => e.how), ['wall']);

  const hall: Hall = { ...EMPTY, tables: [{ x: 600, y: 200, r: 40 }] };
  const state = carrying(hall);
  const events = run(state, 40, [HIT], hall);
  assert.deepEqual(of(events, 'hit').map((e) => e.how), ['table']);
  assert.deepEqual(state.tables, [false]);
  state.phaseEndsAt = state.tick + 1;
  run(state, RULES.swapTicks + 1, [], hall);
  assert.deepEqual(state.tables, [true], 'po zamianie stół znowu stoi');
});

const WINDOW: Hall = { ...EMPTY, exits: [{ side: 'right', from: 120, to: 280 }] };

test('rzut przez okno daje punkty, zabiera dwa serca, a wyrzucony wraca tą samą drogą', () => {
  const state = carrying(WINDOW);
  for (const id of [0, 1]) state.bodies[id]!.x = 780;
  const events = run(state, 40, [HIT], WINDOW);
  const [out] = of(events, 'out');
  assert.deepEqual([out?.player, out?.victim, out?.exit], [0, 1, 0]);
  assert.equal(state.players[0]!.points, RULES.knockoutPoints);
  assert.ok(isOut(state, state.bodies[1]!));
  assert.equal(state.bodies[1]!.health, RULES.health - RULES.outDamage);
  const later = run(state, RULES.outTicks, [], WINDOW);
  assert.equal(of(later, 'back').length, 1);
  const { x, y } = state.bodies[1]!;
  assert.ok(x > WINDOW.width - 80 && x < WINDOW.width && y > 120 && y < 280, `wrócił w ${x}, ${y}`);
});

test('unik prosto w okno to skok na własne życzenie i nikt nie dostaje za niego punktów', () => {
  const state = duel({ hall: WINDOW });
  Object.assign(state.bodies[0]!, { x: 890 });
  const events = run(state, 20, [{ ...IDLE_INPUT, moveX: 1, dash: true }], WINDOW);
  assert.deepEqual(of(events, 'out').map((e) => [e.player, e.victim]), [[-1, 0]]);
  assert.ok(state.players.every((p) => p.points === 0));
  // Samym chodzeniem z sali się nie wypada.
  const walker = duel({ hall: WINDOW });
  Object.assign(walker.bodies[0]!, { x: 890 });
  assert.equal(of(run(walker, 60, [{ ...IDLE_INPUT, moveX: 1 }], WINDOW), 'out').length, 0);
});

test('każda rzecz robi co innego', () => {
  const thrown = (kind: ItemKind) => {
    const state = duel({ apart: 160 });
    arm(state, kind);
    const events = run(state, 30, [HIT]);
    assert.deepEqual(of(events, 'hit').map((e) => e.how), [kind], kind);
    return state;
  };
  const chair = thrown('chair');
  assert.equal(chair.bodies[1]!.health, RULES.health - BLOWS.chair.damage);
  assert.ok(chair.bodies[1]!.x > 640, 'krzesło przewraca');
  const cake = thrown('cake');
  assert.ok(cake.bodies[1]!.creamUntil > cake.tick, 'tort zasłania oczy');
  assert.equal(cake.puddles.length, 0);
  const bowl = thrown('bowl');
  assert.equal(bowl.puddles.length, 1, 'poncz się rozlewa');

  // Beczka toczy się dalej i przewraca następnych.
  const barrel = duel({ apart: 120 });
  arm(barrel, 'barrel');
  Object.assign(barrel.bodies[2]!, { x: 700, y: 200 });
  const events = run(barrel, 90, [HIT]);
  assert.deepEqual([...new Set(of(events, 'hit').filter((e) => e.how === 'barrel').map((e) => e.body))], [1, 2]);
});

test('rzecz podnosi się chwytem, a rozbita wraca na swoje miejsce jako nowa', () => {
  const state = duel({ apart: 250 });
  Object.assign(state.items[0]!, { kind: 'chair', x: 440, y: 200, goneUntil: 0 });
  run(state, 30, [LOOK]);
  assert.equal(state.items[0]!.holder, -1, 'samo podejście nie wystarczy');
  run(state, RULES.grabWindup + 1, [GRAB]);
  assert.equal(state.items[0]!.holder, 0);
  run(state, 2, [LOOK]);
  const events = run(state, 40, [HIT]);
  assert.equal(of(events, 'crash').length, 1);
  const { x, y, goneUntil } = state.items[0]!;
  assert.deepEqual({ x, y }, EMPTY.spots[0]);
  assert.ok(goneUntil > state.tick);
  assert.ok(ITEMS[state.items[0]!.kind]);
});

test('kto wbiegnie w poncz, ten się przewraca, a kto wejdzie powoli, ten nie', () => {
  for (const [speed, slips] of [[1, 1], [0.3, 0]] as const) {
    const state = duel({ apart: 400 });
    state.puddles.push({ x: 520, y: 200, until: state.tick + 400, by: 2 });
    const events = run(state, 90, [{ ...IDLE_INPUT, moveX: speed }]);
    assert.equal(of(events, 'slip').length, slips, `prędkość ${speed}`);
  }
});

test('kto bije ciało, w które zaraz wejdzie, traci za każde serce punkt, a za nokaut nie dostaje nic', () => {
  const state = duel();
  state.players[0]!.next = 1;
  state.players[1]!.next = 4;
  state.players[0]!.points = 5;
  state.bodies[1]!.health = 9;
  Object.assign(state.bodies[0]!, { strong: true, combo: 2, punchAt: state.tick + 1 });
  const events = run(state, 1, []);
  assert.deepEqual(of(events, 'self').map((e) => [e.player, e.lost]), [[0, 1]]);
  assert.equal(state.players[0]!.points, 4);
  Object.assign(state.bodies[1]!, { health: 1, flightUntil: 0, stopUntil: 0, safeUntil: 0, x: 460, y: 200 });
  Object.assign(state.bodies[0]!, { strong: false, stopUntil: 0, punchAt: state.tick + 1 });
  assert.equal(of(run(state, 1, []), 'knockout').length, 1);
  assert.equal(state.players[0]!.points, 3);
});

test('kto podłoży komuś leżące ciało, dostaje punkty przy zamianie', () => {
  const state = duel();
  // Gracz 2 zaraz wejdzie w ciało 1.
  assert.equal(state.players[2]!.next, 1);
  Object.assign(state.bodies[1]!, { health: 1, healAt: 1e9 });
  run(state, RULES.punchWindup + 1, [HIT]);
  assert.ok(isDown(state, state.bodies[1]!));
  const before = state.players[0]!.points;
  state.phaseEndsAt = state.tick + 1;
  const [swap] = of(run(state, 1, []), 'swap');
  assert.equal(swap!.framed[2], 0);
  assert.equal(swap!.points[2], 0);
  assert.equal(state.players[0]!.points, before + swap!.points[0]! + RULES.frameUpPoints);
});

test('cios i rzecz odbijają się od nietykalnego, zamiast przez niego przelecieć', () => {
  const state = duel();
  state.bodies[1]!.safeUntil = state.tick + 60;
  const punched = run(state, RULES.punchWindup + 2, [HIT]);
  assert.ok(of(punched, 'block').some((e) => e.body === 1));
  assert.equal(of(punched, 'hit').length, 0);

  const thrown = duel({ apart: 200 });
  thrown.bodies[1]!.safeUntil = thrown.tick + 60;
  arm(thrown, 'chair');
  const flight = run(thrown, 30, [HIT]);
  assert.equal(of(flight, 'block').length, 1);
  assert.equal(of(flight, 'crash').length, 1);
  assert.equal(thrown.bodies[1]!.health, RULES.health);
});

test('generałowie nie wchodzą w siebie brzuchami i nie przeskakują przy rozpychaniu', () => {
  const state = duel({ apart: 100 });
  const walk = (moveX: number): Input => ({ ...IDLE_INPUT, moveX });
  run(state, 60, [walk(1), walk(-1)]);
  assert.ok(state.bodies[1]!.x - state.bodies[0]!.x > 2 * RULES.bodyRadius - 6);

  // Ktoś wstaje dokładnie tam, gdzie stoi inny.
  const stacked = duel({ apart: 1 });
  const before = stacked.bodies.map((b) => b.x);
  run(stacked, 1, []);
  stacked.bodies.forEach((b, i) => assert.ok(Math.abs(b.x - before[i]!) <= RULES.pushSpeed + 0.01));
  run(stacked, 30, []);
  assert.ok(stacked.bodies[1]!.x - stacked.bodies[0]!.x > 2 * RULES.bodyRadius - 1);
});

test('boty obracają się płynnie i nie drepczą w miejscu', () => {
  for (const level of ['easy', 'normal', 'hard'] as const) {
    let jerks = 0;
    let walked = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const state = createBrawl(BALLROOM, 8, seed);
      const minds = state.players.map((p) => createBot(BOT_SKILLS[level], seed * 50 + p.id));
      const last = state.players.map(() => ({ x: 0, y: 0, turnedAt: -99 }));
      while (state.turn < 3) {
        const inputs = minds.map((mind, id) => botInput(mind, state, id, BALLROOM));
        inputs.forEach((input, id) => {
          if (state.phase !== 'play' || input.dash) return;
          const body = state.bodies[state.players[id]!.body]!;
          const look = Math.sqrt(input.lookX * input.lookX + input.lookY * input.lookY);
          if (look) assert.ok((input.lookX * body.aimX + input.lookY * body.aimY) / look > 0.985, `${level}: obrót o więcej niż 10 stopni na tick`);
          if (!input.moveX && !input.moveY) return;
          walked++;
          const go = last[id]!;
          const same = input.moveX * go.x + input.moveY * go.y;
          if (same < 0) {
            // Zawrócenie raz na jakiś czas to odskok po ciosie. Dwa w ćwierć sekundy to szarpanie.
            if (state.tick - go.turnedAt < 15) jerks++;
            go.turnedAt = state.tick;
          }
          if (same <= 0) [go.x, go.y] = [input.moveX, input.moveY];
        });
        step(state, inputs, BALLROOM);
      }
    }
    const perSecond = jerks / (walked / 60);
    assert.ok(perSecond < 0.45, `${level}: ${perSecond.toFixed(2)} szarpnięć na sekundę`);
  }
});

test('nokaut daje punkty, leży się chwilę i wstaje osłabionym', () => {
  const state = duel();
  Object.assign(state.bodies[1]!, { health: 1, healAt: 1e9 });
  const events = run(state, RULES.punchWindup + 2, [HIT]);
  assert.equal(of(events, 'knockout').length, 1);
  assert.equal(state.players[0]!.points, RULES.knockoutPoints);
  assert.ok(isDown(state, state.bodies[1]!));
  const hit = of(run(state, RULES.downTicks, [HIT]), 'hit');
  run(state, 4, []);
  assert.equal(hit.length, 0, 'leżącego się nie bije');
  assert.ok(!isDown(state, state.bodies[1]!));
  assert.equal(state.bodies[1]!.health, RULES.wakeHealth);
});

test('kogo nikt nie bije, ten odzyskuje serca, ale nie ponad pełne', () => {
  const state = duel();
  run(state, RULES.punchWindup + 1, [HIT]);
  const hurt = RULES.health - BLOWS.jab.damage;
  assert.equal(state.bodies[1]!.health, hurt);
  run(state, RULES.healAfter - 4, []);
  assert.equal(state.bodies[1]!.health, hurt);
  run(state, 3 * RULES.healEvery, []);
  assert.equal(state.bodies[1]!.health, RULES.health);
  assert.equal(hearts(state.bodies[1]!), RULES.health / RULES.heart);
});

test('nikt nie staje w ścianie ani w filarze, a poza salą jest tylko ten, kto wypadł, i zawsze wraca', () => {
  for (const seed of [11, 12, 13]) {
    const state = createBrawl(BALLROOM, 8, seed);
    const r = RULES.bodyRadius;
    const away = state.bodies.map(() => 0);
    playBots(state, (s) => {
      for (const b of s.bodies) {
        const loose = flies(s, b) || b.dashUntil > s.tick || b.heldBy >= 0;
        const outside = b.x < r - 1 || b.y < r - 1 || b.x > BALLROOM.width - r + 1 || b.y > BALLROOM.height - r + 1;
        // Kto zatrzymał się w oknie albo wraca, ma na to chwilę.
        away[b.id] = outside && !isOut(s, b) && !loose ? away[b.id]! + 1 : 0;
        assert.ok(away[b.id]! < 12, `ziarno ${seed}, ciało ${b.id} stoi w ścianie w ${b.x}, ${b.y}`);
        assert.ok(b.x > -40 && b.y > -40 && b.x < BALLROOM.width + 40 && b.y < BALLROOM.height + 40);
        if (loose || isOut(s, b)) continue;
        for (const p of BALLROOM.pillars) assert.ok((b.x - p.x) * (b.x - p.x) + (b.y - p.y) * (b.y - p.y) > (p.r + r - 14) * (p.r + r - 14));
      }
      return s.phase === 'over';
    });
  }
});

test('przy równych punktach lepszy jest ten, kto rzadziej leżał, a pełny remis daje to samo miejsce', () => {
  const state = createBrawl(BALLROOM, 5, 1);
  const set = [[9, 3], [20, 1], [9, 2], [9, 3], [1, 0]];
  state.players.forEach((p, i) => Object.assign(p, { points: set[i]![0], downs: set[i]![1] }));
  assert.deepEqual(results(state), { places: [3, 1, 2, 3, 5] });
});

function winRate(skillOf: (id: number) => Parameters<typeof createBot>[0], games: number, players: number): number {
  let wins = 0;
  for (let g = 0; g < games; g++) {
    const state = createBrawl(BALLROOM, players, 1 + g * 7919);
    const minds = state.players.map((p) => createBot(skillOf(p.id), g * 104729 + p.id * 31));
    while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id, BALLROOM)), BALLROOM);
    const { places } = results(state);
    if (places[0] === 1) wins += 1 / places.filter((p) => p === 1).length;
  }
  return wins / games;
}

test('kto myśli o zamianie, wygrywa częściej niż przypadkiem', () => {
  // To sedno tej gry. Pierwsze wersje zasad tego nie spełniały: opłacało się bić, kogo popadnie.
  const rate = winRate((id) => ({ ...BOT_SKILLS.normal, foresight: id === 0 ? 1 : 0 }), 120, 5);
  assert.ok(rate > 0.26, `wygrywa ${rate.toFixed(2)}, z przypadku byłoby 0.20`);
});

test('kto bije najbliższego i nie patrzy na zamianę, wyraźnie przegrywa', () => {
  const rate = winRate((id) => (id === 0 ? BRUTE : BOT_SKILLS.normal), 120, 5);
  assert.ok(rate < 0.16, `wygrywa ${rate.toFixed(2)}, z przypadku byłoby 0.20`);
});

test('symulacja nie używa funkcji, które mogą dać różne wyniki w różnych przeglądarkach', () => {
  const banned = /Math\.(random|sin|cos|tan|atan2?|asin|acos|pow|exp|log\w*|hypot|cbrt)\b|\*\*|\bDate\b|\bperformance\b/;
  for (const dir of ['src/swap/sim', 'src/swap/data']) {
    for (const file of readdirSync(dir)) {
      const code = readFileSync(`${dir}/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      assert.doesNotMatch(code, banned, `${dir}/${file}`);
    }
  }
});

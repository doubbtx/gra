import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/swap/data/bots.ts';
import { BALLROOM } from '../src/swap/data/hall.ts';
import { RULES } from '../src/swap/data/rules.ts';
import { botInput, createBot } from '../src/swap/sim/bots.ts';
import { createBrawl, IDLE_INPUT, isDown, results, step } from '../src/swap/sim/brawl.ts';
import type { GameEvent, Hall, Input, SwapState } from '../src/swap/sim/types.ts';

const EMPTY: Hall = { ...BALLROOM, pillars: [] };
const HIT: Input = { ...IDLE_INPUT, lookX: 1, hit: true };

function playBots(state: SwapState, until: (s: SwapState) => boolean, seed = 5): GameEvent[] {
  const minds = state.players.map((p) => createBot(BOT_SKILLS.normal, seed + p.id));
  const seen: GameEvent[] = [];
  while (!until(state)) {
    step(state, minds.map((mind, id) => botInput(mind, state, id, BALLROOM)), BALLROOM);
    seen.push(...state.events);
  }
  return seen;
}

/** Tura już trwa. Ciało 0 patrzy w prawo na ciało 1, reszta stoi w kącie i nie przeszkadza. */
function duel(players = 5, distance = 60): SwapState {
  const state = createBrawl(EMPTY, players, 3);
  while (state.phase === 'countdown') step(state, [], EMPTY);
  for (const b of state.bodies) Object.assign(b, { x: 60 + b.id * 60, y: 540, vx: 0, vy: 0 });
  Object.assign(state.bodies[0]!, { x: 400, y: 200, aimX: 1, aimY: 0 });
  Object.assign(state.bodies[1]!, { x: 400 + distance, y: 200 });
  for (const c of state.chairs) c.goneUntil = 1e9;
  return state;
}

function run(state: SwapState, ticks: number, ...inputs: Input[]): GameEvent[] {
  const seen: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    step(state, inputs, EMPTY);
    seen.push(...state.events);
  }
  return seen;
}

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

test('zamiana daje tyle punktów, ile zdrowia ma nowe ciało, a rany i miejsce zostają', () => {
  const state = duel();
  const next = state.players[0]!.next;
  Object.assign(state.bodies[next]!, { health: 2, healAt: 1e9 });
  const { x, y } = state.bodies[next]!;
  state.tick = state.phaseEndsAt - 1;
  step(state, [], EMPTY);
  assert.equal(state.phase, 'swap');
  assert.equal(state.players[0]!.body, next);
  assert.equal(state.players[0]!.points, 2);
  assert.deepEqual([state.bodies[next]!.x, state.bodies[next]!.y, state.bodies[next]!.health], [x, y, 2]);
});

test('w czasie zamiany nic się nie rusza, a po niej każdy rusza już nowym ciałem', () => {
  const state = duel();
  state.tick = state.phaseEndsAt - 1;
  step(state, [], EMPTY);
  const before = state.bodies.map((b) => [b.x, b.y]);
  const right: Input = { ...IDLE_INPUT, moveY: -1 };
  run(state, RULES.swapTicks - 1, right);
  assert.deepEqual(state.bodies.map((b) => [b.x, b.y]), before);
  run(state, 20, right);
  const { body } = state.players[0]!;
  for (const b of state.bodies) assert.equal(b.y < before[b.id]![1]! - 20, b.id === body, `ciało ${b.id}`);
});

test('cios trafia tylko przed siebie i tylko z bliska', () => {
  for (const [distance, look, expected] of [[60, 1, 1], [60, -1, 0], [200, 1, 0]] as const) {
    const state = duel(5, distance);
    const events = run(state, RULES.punchWindup + 2, { ...HIT, lookX: look });
    assert.equal(events.filter((e) => e.type === 'hit').length, expected, `odległość ${distance}, kierunek ${look}`);
    assert.equal(state.bodies[1]!.health, RULES.health - expected);
  }
});

/** Czy cios trafia kogoś, kto stoi tyle jednostek przed bijącym i tyle obok. */
function hitsAt(ahead: number, aside: number): boolean {
  const state = duel();
  Object.assign(state.bodies[1]!, { x: 400 + ahead, y: 200 + aside });
  // Bez doskoku i bez rozpychania, żeby liczyło się samo miejsce.
  Object.assign(state.bodies[0]!, { punchAt: state.tick + 1 });
  return run(state, 1).some((e) => e.type === 'hit');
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

test('cios i krzesło odbijają się od nietykalnego, zamiast przez niego przelecieć', () => {
  const state = duel();
  state.bodies[1]!.safeUntil = state.tick + 60;
  const punched = run(state, RULES.punchWindup + 2, HIT);
  assert.ok(punched.some((e) => e.type === 'block' && e.body === 1));
  assert.ok(!punched.some((e) => e.type === 'hit'));

  const thrown = duel(5, 200);
  thrown.bodies[1]!.safeUntil = thrown.tick + 60;
  Object.assign(thrown.chairs[0]!, { goneUntil: 0, holder: 0 });
  const flight = run(thrown, 20, HIT);
  assert.deepEqual(flight.filter((e) => ['block', 'crash', 'hit'].includes(e.type)).map((e) => e.type), ['crash', 'block']);
  assert.equal(thrown.bodies[1]!.health, RULES.health);
});

test('generałowie nie wchodzą w siebie brzuchami i nie przeskakują przy rozpychaniu', () => {
  const state = duel(5, 100);
  const walk = (moveX: number): Input => ({ ...IDLE_INPUT, moveX });
  run(state, 60, walk(1), walk(-1));
  assert.ok(state.bodies[1]!.x - state.bodies[0]!.x > 2 * RULES.bodyRadius - 6);

  // Ktoś wstaje dokładnie tam, gdzie stoi inny.
  const stacked = duel(5, 1);
  const before = stacked.bodies.map((b) => b.x);
  run(stacked, 1);
  stacked.bodies.forEach((b, i) => assert.ok(Math.abs(b.x - before[i]!) <= RULES.pushSpeed + 0.01));
  run(stacked, 30);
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

test('trzech na jednego nie zabiera trzech serc naraz', () => {
  const state = duel();
  Object.assign(state.bodies[2]!, { x: 460, y: 255 });
  Object.assign(state.bodies[3]!, { x: 460, y: 145 });
  const up = { ...HIT, lookX: 0 };
  run(state, RULES.punchWindup + 2, HIT, IDLE_INPUT, { ...up, lookY: -1 }, { ...up, lookY: 1 });
  assert.equal(state.bodies[1]!.health, RULES.health - 1);
});

test('nokaut daje punkty, leży się chwilę i wstaje osłabionym', () => {
  const state = duel();
  Object.assign(state.bodies[1]!, { health: 1, healAt: 1e9 });
  const events = run(state, RULES.punchWindup + 2, HIT);
  assert.equal(events.filter((e) => e.type === 'knockout').length, 1);
  assert.equal(state.players[0]!.points, RULES.knockoutPoints);
  assert.ok(isDown(state, state.bodies[1]!));
  run(state, RULES.downTicks);
  assert.ok(!isDown(state, state.bodies[1]!));
  assert.equal(state.bodies[1]!.health, RULES.wakeHealth);
});

test('kogo nikt nie bije, ten odzyskuje zdrowie, ale nie ponad pełne', () => {
  const state = duel();
  run(state, RULES.punchWindup + 1, HIT);
  assert.equal(state.bodies[1]!.health, RULES.health - 1);
  run(state, RULES.healTicks - 2);
  assert.equal(state.bodies[1]!.health, RULES.health - 1);
  run(state, 3 * RULES.healTicks);
  assert.equal(state.bodies[1]!.health, RULES.health);
});

test('unik ratuje przed ciosem', () => {
  const state = duel();
  run(state, RULES.punchWindup - 3, HIT);
  const events = run(state, 8, IDLE_INPUT, { ...IDLE_INPUT, moveY: 1, dash: true });
  assert.ok(events.some((e) => e.type === 'dash'));
  assert.ok(!events.some((e) => e.type === 'hit'));
});

test('krzesło podnosi się samo, rzucone trafia, łamie się i wraca na swoje miejsce', () => {
  const state = duel(5, 250);
  Object.assign(state.chairs[0]!, { x: 410, y: 200, goneUntil: 0 });
  run(state, 1);
  assert.equal(state.chairs[0]!.holder, 0);
  const events = run(state, 30, HIT);
  assert.equal(state.bodies[1]!.health, RULES.health - RULES.chairDamage);
  assert.ok(events.some((e) => e.type === 'crash'));
  const { x, y, goneUntil } = state.chairs[0]!;
  assert.deepEqual({ x, y }, EMPTY.chairs[0]);
  assert.ok(goneUntil > state.tick);
});

test('własne krzesło, które doleci po zamianie, nie daje punktów za nokaut', () => {
  const state = duel(5, 250);
  Object.assign(state.chairs[0]!, { x: 440, y: 200, vx: RULES.chairSpeed, vy: 0, thrower: 1, from: 0, goneUntil: 0 });
  state.bodies[1]!.health = 1;
  const events = run(state, 30);
  assert.ok(events.some((e) => e.type === 'knockout' && e.player === e.victim));
  assert.equal(state.players[1]!.points, 0);
});

test('nikt nie wychodzi poza salę ani nie staje w filarze', () => {
  const state = createBrawl(BALLROOM, 8, 11);
  const r = RULES.bodyRadius;
  playBots(state, (s) => {
    for (const b of s.bodies) {
      assert.ok(b.x >= r && b.y >= r && b.x <= BALLROOM.width - r && b.y <= BALLROOM.height - r);
      for (const p of BALLROOM.pillars) assert.ok((b.x - p.x) * (b.x - p.x) + (b.y - p.y) * (b.y - p.y) > (p.r + r - 8) * (p.r + r - 8));
    }
    return s.phase === 'over';
  });
});

test('przy równych punktach lepszy jest ten, kto rzadziej leżał, a pełny remis daje to samo miejsce', () => {
  const state = createBrawl(BALLROOM, 5, 1);
  const set = [[9, 3], [20, 1], [9, 2], [9, 3], [1, 0]];
  state.players.forEach((p, i) => Object.assign(p, { points: set[i]![0], downs: set[i]![1] }));
  assert.deepEqual(results(state), { places: [3, 1, 2, 3, 5] });
});

test('kto myśli o zamianie, wygrywa częściej niż przypadkiem', () => {
  // To sedno tej gry. Pierwsze wersje zasad tego nie spełniały: opłacało się bić, kogo popadnie.
  const games = 120;
  let wins = 0;
  for (let g = 0; g < games; g++) {
    const state = createBrawl(BALLROOM, 5, 1 + g * 7919);
    const minds = state.players.map((p) => createBot({ ...BOT_SKILLS.hard, foresight: p.id === 0 ? 1 : 0 }, g * 104729 + p.id * 31));
    while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id, BALLROOM)), BALLROOM);
    if (results(state).places[0] === 1) wins++;
  }
  assert.ok(wins / games > 0.24, `wygrał ${wins} z ${games}, z przypadku byłoby ${games / 5}`);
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

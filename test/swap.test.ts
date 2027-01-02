import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BOT_SKILLS, STAYER } from '../src/swap/data/bots.ts';
import { BALLROOM, HALLS, ROOF } from '../src/swap/data/hall.ts';
import { RULES } from '../src/swap/data/rules.ts';
import { WEAPONS, type WeaponKey } from '../src/swap/data/weapons.ts';
import { botInput, createBot } from '../src/swap/sim/bots.ts';
import { createBrawl, flies, hallOf, IDLE_INPUT, isDown, isOut, results, step } from '../src/swap/sim/brawl.ts';
import { freshSeed } from '../src/net/fresh.ts';
import { SWAP } from '../src/swap/sim/online.ts';
import type { GameEvent, Hall, Input, SwapState } from '../src/swap/sim/types.ts';

/** Pusta sala bez okien. Kto potrzebuje okna albo stołu, dokłada je sam. */
const EMPTY: Hall = { ...BALLROOM, pillars: [], tables: [], exits: [] };
const LOOK: Input = { ...IDLE_INPUT, lookX: 1 };
const HIT: Input = { ...LOOK, hit: true };
const HAT: Input = { ...LOOK, hat: true };
const weapon = (key: WeaponKey) => WEAPONS.findIndex((w) => w.key === key);
const of = <T extends GameEvent['type']>(events: readonly GameEvent[], type: T) => events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

function playBots(state: SwapState, until: (s: SwapState) => boolean, seed = 5): GameEvent[] {
  const minds = state.players.map((p) => createBot(BOT_SKILLS.normal, seed + p.id));
  const seen: GameEvent[] = [];
  while (!until(state)) {
    const hall = HALLS[state.hall]!;
    step(state, minds.map((mind, id) => botInput(mind, state, id, hall)), hall);
    seen.push(...state.events);
  }
  return seen;
}

/** Walka już trwa. Ciało 0 patrzy w prawo na ciało 1, a reszta stoi w kącie i nie przeszkadza. */
function duel({ apart = 60, hall = EMPTY, mine = 'pan', other = 'pan' }: { apart?: number; hall?: Hall; mine?: WeaponKey; other?: WeaponKey } = {}): SwapState {
  const state = createBrawl(hall, 5, 3);
  while (state.phase !== 'play') step(state, [], hall);
  for (const b of state.bodies) Object.assign(b, { x: 60 + b.id * 60, y: 540, vx: 0, vy: 0, weapon: weapon('pan') });
  Object.assign(state.bodies[0]!, { x: 400, y: 200, aimX: 1, aimY: 0, weapon: weapon(mine) });
  Object.assign(state.bodies[1]!, { x: 400 + apart, y: 200, aimX: -1, aimY: 0, weapon: weapon(other) });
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

/** Jedno uderzenie, od kliknięcia do końca. */
const strike = (state: SwapState, hall: Hall = EMPTY): GameEvent[] => [...run(state, 1, [HIT], hall), ...run(state, 70, [LOOK], hall)];

test('to samo ziarno i te same rozkazy dają ten sam przebieg, także po zapisie do JSON', () => {
  const a = createBrawl(BALLROOM, 8, 42);
  playBots(a, (s) => s.phase === 'play' && s.tick - s.startedAt > 1500);
  const b = JSON.parse(JSON.stringify(a)) as SwapState;
  assert.deepEqual(b, a);
  playBots(a, (s) => s.phase === 'over', 9);
  playBots(b, (s) => s.phase === 'over', 9);
  assert.deepEqual(b, a);
});

test('tę samą broń biorą najwyżej dwie osoby, a kto nie wybrał, dostaje jakąś wolną', () => {
  const state = createBrawl(BALLROOM, 5, 1);
  const pick = (weapon: number): Input => ({ ...IDLE_INPUT, pick: weapon });
  run(state, 1, [pick(3), pick(3), pick(3)]);
  assert.deepEqual(state.players.map((p) => p.pick), [3, 3, -1, -1, -1]);
  // Można się rozmyślić, a zwolnioną bierze następny.
  run(state, 2, [pick(1), pick(3), pick(3)]);
  assert.deepEqual(state.players.map((p) => p.pick), [1, 3, 3, -1, -1]);
  run(state, RULES.chooseTicks, [pick(1), pick(3), pick(3)]);
  assert.equal(state.phase, 'countdown');
  for (const p of state.players) assert.equal(state.bodies[p.body]!.weapon, p.pick);
  for (let w = 0; w < WEAPONS.length; w++) assert.ok(state.players.filter((p) => p.pick === w).length <= RULES.sameWeapon(5));
  assert.ok(state.players.every((p) => p.pick >= 0));
});

test('gdy wszyscy mają broń, nikt nie czeka do końca wybierania', () => {
  const state = createBrawl(BALLROOM, 5, 1);
  run(state, RULES.chosenTicks + 2, [0, 1, 2, 3, 4].map((pick) => ({ ...IDLE_INPUT, pick })));
  assert.equal(state.phase, 'countdown');
});

test('trafienie czapką zamienia graczy, a broń, serca i miejsce zostają przy ciałach', () => {
  const state = duel({ apart: 250, mine: 'champagne', other: 'hammer' });
  state.bodies[0]!.health = 1;
  const [swap] = of(run(state, 60, [HAT]), 'swap');
  assert.deepEqual([swap!.player, swap!.victim, swap!.health], [0, 1, [1, 3]]);
  assert.deepEqual([state.players[0]!.body, state.players[1]!.body], [1, 0]);
  assert.deepEqual(state.bodies.slice(0, 2).map((b) => [b.health, b.weapon, b.x]), [[1, weapon('champagne'), 400], [3, weapon('hammer'), 650]]);
  assert.deepEqual([state.players[0]!.swaps, state.players[0]!.points], [1, 0], 'za samą zamianę nie ma punktów');
});

test('po rzucie czapka wraca po czasie, a zamieniony nie może od razu oddać', () => {
  const state = duel({ apart: 250 });
  const [toss] = of(run(state, 60, [HAT]), 'toss');
  assert.ok(toss);
  const { readyAt } = state.hats[0]!;
  assert.ok(readyAt > state.tick + RULES.hat.ready - 70);
  assert.equal(of(run(state, readyAt - state.tick - 2, [HAT]), 'toss').length, 0, 'za wcześnie');
  const other = duel({ apart: 250 });
  const swapped = run(other, 60, [HAT]).findIndex((e) => e.type === 'swap');
  assert.ok(swapped >= 0);
  assert.equal(of(run(other, 90, [undefined, HAT]), 'toss').length, 0, 'zamieniony czeka');
  assert.equal(of(run(other, RULES.hat.locked, [undefined, HAT]), 'toss').length, 1, 'a potem już może');
});

test('chybiona czapka leży na podłodze i wraca na głowę, gdy znów można rzucać', () => {
  const state = duel({ apart: 60 });
  Object.assign(state.bodies[1]!, { x: 100, y: 100 });
  const events = run(state, 80, [HAT]);
  assert.equal(of(events, 'miss').length, 1);
  assert.equal(state.hats[0]!.mode, 'floor');
  run(state, state.hats[0]!.readyAt - state.tick, [LOOK]);
  assert.equal(state.hats[0]!.mode, 'on');
});

test('rzucający budzi się pierwszy i może od razu dobić swoje stare ciało', () => {
  const state = duel({ apart: 80, mine: 'lid', other: 'pan' });
  state.bodies[0]!.health = 1;
  run(state, 12, [HAT]);
  assert.equal(state.players[0]!.body, 1);
  // Gracz 0 jest teraz po prawej, więc bije w lewo.
  const events = run(state, 70, [{ ...IDLE_INPUT, lookX: -1, hit: true }, { ...LOOK, hit: true }]);
  assert.deepEqual(of(events, 'knockout').map((e) => [e.player, e.victim]), [[0, 1]]);
  assert.equal(state.players[0]!.points, 1);
});

test('unik mija czapkę i cios', () => {
  const state = duel({ apart: 90 });
  const away: Input = { ...IDLE_INPUT, moveY: 1, dash: true };
  assert.equal(of(run(state, RULES.hat.windup + 1, [HAT]), 'toss').length, 1);
  assert.equal(of(run(state, 40, [LOOK, away]), 'swap').length, 0);
  const other = duel({ apart: 90 });
  run(other, WEAPONS[weapon('pan')]!.windup, [HIT]);
  assert.equal(of(run(other, 12, [LOOK, away]), 'hit').length, 0);
});

test('każda broń robi co innego', () => {
  const lost = (state: SwapState) => 3 - state.bodies[1]!.health;
  const pan = duel({ apart: 90, mine: 'pan' });
  strike(pan);
  const sabre = duel({ apart: 85, mine: 'sabre' });
  strike(sabre);
  assert.deepEqual([lost(pan), lost(sabre)], [1, 2], 'szabla tnie dwa razy z jednego kliknięcia');
  assert.ok(pan.bodies[1]!.x - 490 > 3 * (sabre.bodies[1]!.x - 485), 'patelnia odrzuca o wiele dalej');
  assert.equal(of(strike(duel({ apart: 150, mine: 'pan' })), 'hit').length, 0, 'patelnia jest krótka');

  const halberd = (apart: number) => of(strike(duel({ apart, mine: 'halberd' })), 'hit').length;
  assert.deepEqual([halberd(62), halberd(150)], [0, 1], 'halabarda trafia z daleka, a z bliska nie');

  const hammer = duel({ apart: 90, mine: 'hammer' });
  Object.assign(hammer.bodies[2]!, { x: 440, y: 270 });
  assert.equal(of(strike(hammer), 'hit').length, 2, 'młot przewraca wszystkich obok');
  assert.equal(lost(hammer), 2);

  const champagne = duel({ apart: 480, mine: 'champagne' });
  assert.equal(of(run(champagne, 30, [HIT]), 'strike').length, 0, 'najpierw trzeba wstrząsnąć');
  run(champagne, 50, [LOOK]);
  assert.equal(lost(champagne), 1);
});

test('pokrywa odbija ciosy, korek i czapkę od przodu, ale nie od tyłu i nie młot', () => {
  const shield: Input = { ...IDLE_INPUT, lookX: -1 };
  const against = (mine: WeaponKey, look: number, input: Input = HIT, apart = 90) => {
    const state = duel({ apart, mine, other: 'lid' });
    state.bodies[1]!.aimX = look;
    const events = [...run(state, 1, [input, { ...shield, lookX: look }]), ...run(state, 70, [LOOK, { ...shield, lookX: look }])];
    return [of(events, 'parry').length > 0, of(events, 'hit').length + of(events, 'swap').length > 0];
  };
  assert.deepEqual(against('pan', -1), [true, false]);
  assert.deepEqual(against('champagne', -1, HIT, 300), [true, false]);
  assert.deepEqual(against('pan', -1, HAT, 200), [true, false]);
  assert.deepEqual(against('pan', 1), [false, true]);
  assert.deepEqual(against('hammer', -1), [false, true]);
});

test('trafienie przerywa cudzy zamach', () => {
  const state = duel({ apart: 80, mine: 'hammer', other: 'sabre' });
  const events = run(state, 60, [HIT, { ...IDLE_INPUT, lookX: -1, hit: true }]);
  assert.equal(of(events, 'strike').filter((e) => e.body === 0).length, 0);
});

test('nokaut daje punkt, leży się chwilę, a wstaje z pełnym zdrowiem i nietykalnym', () => {
  const state = duel({ apart: 90 });
  state.bodies[1]!.health = 1;
  assert.equal(of(strike(state), 'knockout').length, 1);
  assert.deepEqual([state.players[0]!.points, state.players[1]!.downs], [1, 1]);
  assert.ok(isDown(state, state.bodies[1]!));
  run(state, state.bodies[1]!.downUntil - state.tick, []);
  assert.equal(state.bodies[1]!.health, RULES.health);
  Object.assign(state.bodies[0]!, { x: state.bodies[1]!.x - 90, y: state.bodies[1]!.y });
  assert.equal(of(run(state, 20, [HIT]), 'hit').length, 0);
});

test('serca nie wracają same z siebie', () => {
  const state = duel({ apart: 300 });
  state.bodies[0]!.health = 1;
  run(state, 1200, []);
  assert.equal(state.bodies[0]!.health, 1);
});

test('odrzucony na stół traci serce i go rozbija, a stół po czasie wraca', () => {
  const hall: Hall = { ...EMPTY, tables: [{ x: 640, y: 200, r: 40 }] };
  const state = duel({ apart: 90, hall });
  const events = strike(state, hall);
  assert.deepEqual(of(events, 'bump').map((e) => e.how), ['table']);
  assert.equal(state.bodies[1]!.health, 1);
  assert.ok(state.tables[0]);
  Object.assign(state.bodies[1]!, { x: 100, y: 100 });
  run(state, RULES.table.back, [], hall);
  assert.equal(state.tables[0], 0);
});

test('wyrzucony przez okno daje punkt i wraca z pełnym zdrowiem, a kto wyskoczył sam, z tym, co miał', () => {
  const hall: Hall = { ...EMPTY, exits: [{ side: 'right', from: 120, to: 300 }] };
  const state = duel({ hall });
  Object.assign(state.bodies[0]!, { x: 780 });
  Object.assign(state.bodies[1]!, { x: 870 });
  assert.equal(of(strike(state, hall), 'out').length, 1);
  assert.equal(state.players[0]!.points, 1);
  run(state, RULES.outTicks, [], hall);
  assert.equal(state.bodies[1]!.health, 3);
  assert.ok(state.bodies[1]!.x < hall.width);

  const alone = duel({ hall });
  Object.assign(alone.bodies[1]!, { x: 890, health: 1 });
  const [out] = of(run(alone, 20, [undefined, { ...IDLE_INPUT, moveX: 1, dash: true }], hall), 'out');
  assert.equal(out!.player, -1);
  run(alone, RULES.outTicks + 10, [], hall);
  assert.equal(alone.bodies[1]!.health, 1);
  assert.ok(alone.players.every((p) => !p.points));
});

test('sala zależy od ziarna, a dwa razy z rzędu nie trafia się ta sama', () => {
  // Przy większej grupie te same sale są szersze.
  for (const [players, halls] of [[5, [0, 1]], [8, [0, 1]], [9, [2, 3]], [12, [2, 3]], [13, [4, 5]], [16, [4, 5]]] as const) {
    const seen = HALLS.map(() => 0);
    for (let seed = 0; seed < 400; seed++) seen[hallOf(seed, players)]!++;
    seen.forEach((count, hall) => assert.ok((halls as readonly number[]).includes(hall) ? count > 140 : count === 0, `${players} osób: ${seen}`));
  }
  assert.equal(SWAP.create(5, 77).hall, hallOf(77, 5));
  const past = {};
  let roll = 1;
  const halls = Array.from({ length: 8 }, () => SWAP.create(5, freshSeed(SWAP, 5, past, () => (roll += 13))).hall);
  for (let i = 1; i < halls.length; i++) assert.notEqual(halls[i], halls[i - 1]);
});

test('z dachu spada się z każdej strony i wraca z pełnym zdrowiem', () => {
  for (const [x, y, aimX, aimY] of [[60, 260, -1, 0], [780, 260, 1, 0], [420, 60, 0, -1], [420, 460, 0, 1]] as const) {
    const state = duel({ hall: ROOF });
    for (const b of state.bodies.slice(2)) Object.assign(b, { x: 250 + b.id * 60, y: 330 });
    Object.assign(state.bodies[0]!, { x: x - aimX * 60, y: y - aimY * 60, aimX, aimY });
    Object.assign(state.bodies[1]!, { x, y });
    const [out] = of(run(state, 50, [{ ...IDLE_INPUT, lookX: aimX, lookY: aimY, hit: true }], ROOF), 'out');
    assert.ok(out && out.player === 0 && out.victim === 1, `nie spadł w stronę ${aimX}, ${aimY}`);
    assert.equal(state.players[0]!.points, 1);
    run(state, RULES.outTicks + 1, [], ROOF);
    const b = state.bodies[1]!;
    assert.ok(!isOut(state, b) && b.health === RULES.health);
    assert.ok(b.x > 30 && b.y > 30 && b.x < ROOF.width - 30 && b.y < ROOF.height - 30, `wrócił w ${b.x}, ${b.y}`);
  }
});

test('na dachu im mniej serc, tym dalej się leci, a w sali balowej każdy leci tak samo', () => {
  const distance = (hall: Hall, health: number) => {
    const state = duel({ hall, mine: 'halberd', apart: 120 });
    for (const b of state.bodies.slice(2)) Object.assign(b, { x: 100 + b.id * 60, y: 480 });
    Object.assign(state.bodies[0]!, { x: 80, y: 90 });
    Object.assign(state.bodies[1]!, { x: 200, y: 90, health });
    run(state, 60, [HIT], hall);
    return state.bodies[1]!.x;
  };
  assert.ok(distance(ROOF, 2) > distance(ROOF, 3) + 30);
  assert.equal(distance(EMPTY, 2), distance(EMPTY, 3));
});

test('z dachu zjeżdża też ten, kogo pokrywa tylko odepchnęła, a znokautowany w locie nie liczy się drugi raz', () => {
  const state = duel({ hall: ROOF, mine: 'lid' });
  for (const b of state.bodies.slice(2)) Object.assign(b, { x: 100 + b.id * 60, y: 480 });
  Object.assign(state.bodies[0]!, { x: 740, y: 100 });
  Object.assign(state.bodies[1]!, { x: 796, y: 100, health: 2 });
  const [slid] = of(run(state, 60, [HIT], ROOF), 'out');
  assert.equal(slid!.player, 0);

  const dead = duel({ hall: ROOF });
  for (const b of dead.bodies.slice(2)) Object.assign(b, { x: 100 + b.id * 60, y: 480 });
  Object.assign(dead.bodies[0]!, { x: 700, y: 100 });
  Object.assign(dead.bodies[1]!, { x: 760, y: 100, health: 1 });
  const events = run(dead, 60, [HIT], ROOF);
  assert.deepEqual([of(events, 'knockout').length, of(events, 'out').length, dead.players[0]!.points, dead.players[1]!.downs], [1, 1, 1, 1]);
  assert.equal(of(events, 'out')[0]!.counted, true);
  run(dead, RULES.outTicks + 1, [], ROOF);
  assert.equal(dead.bodies[1]!.health, RULES.health);
});

test('druga czapka ze sklepu wraca szybciej, ale leci krócej', () => {
  const thrown = (twin: boolean, apart: number) => {
    const state = duel({ apart });
    if (twin) SWAP.outfit(state, 0);
    const hit = of(run(state, 70, [HAT]), 'swap').length;
    return [hit, state.hats[0]!.readyAt - state.tick] as const;
  };
  assert.deepEqual([thrown(false, 460)[0], thrown(true, 460)[0], thrown(true, 200)[0]], [1, 0, 1]);
  assert.ok(thrown(true, 200)[1] < thrown(false, 200)[1] - 100);
});

test('w każdym ciele jest zawsze dokładnie jeden gracz', () => {
  const state = createBrawl(BALLROOM, 8, 7);
  const events = playBots(state, (s) => {
    assert.deepEqual(s.players.map((p) => p.body).sort(), [0, 1, 2, 3, 4, 5, 6, 7]);
    return s.phase === 'over';
  });
  assert.ok(of(events, 'swap').length > 10);
  assert.equal(state.players.reduce((sum, p) => sum + p.points, 0), of(events, 'knockout').concat(of(events, 'out') as never).filter((e) => e.player >= 0 && e.player !== e.victim).length);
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
      while (state.phase !== 'play' || state.tick - state.startedAt < 45 * 60) {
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

test('nikt nie staje w ścianie ani w filarze, a poza salą jest tylko ten, kto wypadł, i zawsze wraca', () => {
  for (const [hall, seed] of [[BALLROOM, 11], [BALLROOM, 12], [BALLROOM, 13], [ROOF, 11], [ROOF, 12], [ROOF, 13]] as const) {
    const state = createBrawl(hall, 8, seed);
    const r = RULES.bodyRadius;
    const away = state.bodies.map(() => 0);
    playBots(state, (s) => {
      for (const b of s.bodies) {
        const loose = flies(s, b) || b.dashUntil > s.tick || (hall === ROOF && b.stunnedUntil > s.tick);
        const outside = b.x < r - 1 || b.y < r - 1 || b.x > hall.width - r + 1 || b.y > hall.height - r + 1;
        // Kto zatrzymał się w oknie albo wraca, ma na to chwilę.
        away[b.id] = outside && !isOut(s, b) && !loose ? away[b.id]! + 1 : 0;
        assert.ok(away[b.id]! < 12, `ziarno ${seed}, ciało ${b.id} stoi w ścianie w ${b.x}, ${b.y}`);
        assert.ok(b.x > -40 && b.y > -40 && b.x < hall.width + 40 && b.y < hall.height + 40);
        if (loose || isOut(s, b)) continue;
        for (const p of hall.pillars) assert.ok((b.x - p.x) * (b.x - p.x) + (b.y - p.y) * (b.y - p.y) > (p.r + r - 14) * (p.r + r - 14));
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

test('kto nigdy nie rzuca czapką, wyraźnie przegrywa', () => {
  // To sedno tej gry. W poprzedniej wersji zamiana prawie nic nie zmieniała.
  const rate = winRate((id) => (id === 0 ? STAYER : BOT_SKILLS.normal), 160, 5);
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

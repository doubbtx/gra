import assert from 'node:assert/strict';
import { test } from 'node:test';
import { equip } from '../src/net/kits.ts';
import { BOT_SKILLS } from '../src/planes/data/bots.ts';
import { CABIN, ENGINE, LEFT, RIGHT, RULES, skyFor, TAIL } from '../src/planes/data/rules.ts';
import { botInput, createBot } from '../src/planes/sim/bots.ts';
import { PLANES } from '../src/planes/sim/online.ts';
import { axesOf, createPlanes, gap, hurt, IDLE_INPUT, isHidden, leadOf, localOf, placesOf, step } from '../src/planes/sim/planes.ts';
import type { GameEvent, Input, PlanesState } from '../src/planes/sim/types.ts';

type Inputs = Record<number, Partial<Input>>;
const tick = (state: PlanesState, inputs: Inputs = {}): GameEvent[] => {
  step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, ...inputs[id] })));
  return state.events;
};
const wait = (state: PlanesState, ticks: number, inputs: Inputs = {}): GameEvent[] => Array.from({ length: ticks }, () => tick(state, inputs)).flat();

/** Wszyscy lecą na północ, daleko od siebie, od balonów i od brzegu, a ochrona po starcie już minęła. */
function flying(players = 3, seed = 3): PlanesState {
  const state = createPlanes(players, seed);
  while (state.phase !== 'play') tick(state);
  state.players.forEach((p, id) => Object.assign(p, { x: -100 + id * 90, y: -300, z: 270, fx: 0, fy: 1, fz: 0, tx: 0, ty: 0, tz: 0, bank: 0, safe: 0 }));
  return state;
}

/** Niebo małej grupy. */
const { balloons: BALLOONS, clouds: CLOUDS, kitchens } = skyFor(2);
const KITCHEN = kitchens[0]!;

test('partia botów kończy się po czasie i jest powtarzalna', () => {
  const play = () => {
    const state = createPlanes(8, 11);
    const minds = state.players.map((_, i) => createBot(BOT_SKILLS.normal, 50 + i));
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      for (const p of state.players) {
        for (const n of [p.x, p.y, p.z, p.fx, p.fy, p.fz, p.v, p.bank, p.heat]) assert.ok(Number.isFinite(n), 'zepsuta liczba w stanie');
        assert.ok(Math.abs(p.fx ** 2 + p.fy ** 2 + p.fz ** 2 - 1) < 1e-4, 'przód samolotu ma długość jeden');
        assert.ok(Math.hypot(p.x, p.y) < skyFor(state.players.length).hard + 40, 'nikt nie odlatuje za brzeg');
      }
      assert.ok(state.tick <= RULES.readyTicks + RULES.playTicks);
    }
    return state;
  };
  const [a, b] = [play(), play()];
  assert.deepEqual(a, b);
  assert.ok(a.players.some((p) => p.downs > 0));
});

test('na starcie nikt nie ma nikogo blisko i nikt nie strzela', () => {
  for (let seed = 0; seed < 40; seed++) {
    const state = createPlanes(seed % 2 ? 8 : 16, seed);
    for (const [i, p] of state.players.entries()) for (const q of state.players.slice(i + 1)) assert.ok(gap(p, q) > (seed % 2 ? 200 : 150));
    assert.ok(!wait(state, RULES.readyTicks - 1, { 0: { fire: true } }).some((e) => e.type === 'shot'));
    // Kto przez cały rozlot nie dotknie myszy, nadal leci cały i nie wpada w wiatr.
    for (const p of state.players) assert.ok(p.how === 'fly' && p.plane === 1 && p.hp.every((hp, i) => hp === RULES.hp[i]) && Math.hypot(p.x, p.y) < skyFor(state.players.length).radius);
  }
});

test('samolot dolatuje tam, gdzie pokazuje mysz, i w tył też', () => {
  for (const way of [{ x: 1, y: 0, z: 0 }, { x: -0.6, y: 0.6, z: 0.4 }, { x: 0, y: -1, z: 0 }, { x: 0.02, y: -1, z: -0.3 }]) {
    const state = flying(1);
    Object.assign(state.players[0]!, { x: 0, y: 0, z: 170 });
    wait(state, 190, { 0: way });
    const p = state.players[0]!;
    const size = Math.hypot(way.x, way.y, way.z);
    assert.ok((p.fx * way.x + p.fy * way.y + p.fz * way.z) / size > 0.99, `nie skręcił w ${JSON.stringify(way)}`);
  }
});

test('zakręt w tył nie prowadzi przez ziemię', () => {
  const state = flying(1);
  Object.assign(state.players[0]!, { x: 0, y: 0, z: 90, fy: 0.9, fz: -0.4359 });
  assert.ok(!wait(state, 200, { 0: { x: 0, y: -1, z: -0.4 } }).some((e) => e.type === 'down'));
});

test('wolniej skręca się ciaśniej, a nurkowanie rozpędza', () => {
  const turn = (gas: number) => {
    const state = flying(1);
    Object.assign(state.players[0]!, { x: 0, y: -100 });
    wait(state, 120, { 0: { x: 0, y: 1, gas } });
    const from = state.players[0]!.y;
    wait(state, 200, { 0: { x: 0, y: -1, z: 0, gas } });
    return Math.abs(state.players[0]!.x) + from * 0;
  };
  assert.ok(turn(-1) < turn(1));
  const state = flying(1);
  const { v } = state.players[0]!;
  wait(state, 110, { 0: { x: 0, y: 1, z: -0.8 } });
  assert.ok(state.players[0]!.v > v + 0.2);
});

test('odpada ta część, w którą się trafia', () => {
  for (const [part, side] of [[LEFT, -11], [RIGHT, 11], [TAIL, 0]] as const) {
    const state = flying(2);
    const [p, q] = state.players as [PlanesState['players'][0], PlanesState['players'][0]];
    Object.assign(q, { x: 0, y: 0, z: 270 });
    let lost = -1;
    // Trzymamy strzelca prosto za celem, a pociski puszczamy w wybrane miejsce.
    for (let i = 0; i < 400 && lost < 0; i++) {
      Object.assign(p, { x: q.x + side, y: q.y - 90, z: q.z + (part === TAIL ? 1.5 : 2), fx: 0, fy: 1, fz: 0, tx: 0, ty: 0, tz: 0, v: q.v, heat: 0 });
      for (const e of tick(state, { 0: { fire: true } })) if (e.type === 'off') lost = e.part;
    }
    assert.equal(lost, part);
    assert.equal(p.points, RULES.points.part);
  }
});

test('bez jednego skrzydła się leci, bez dwóch spada, a wrak zabiera kogoś ze sobą', () => {
  const state = flying(3);
  const [a, b, c] = state.players as [PlanesState['players'][0], PlanesState['players'][0], PlanesState['players'][0]];
  Object.assign(a, { by: 1, byAt: state.tick });
  hurt(state, a, 0, LEFT, 99, 1);
  assert.equal(a.how, 'fly');
  hurt(state, a, 0, RIGHT, 99, 1);
  assert.equal(a.how, 'wreck');
  assert.equal(b.points, 2 * RULES.points.part + RULES.points.down);
  Object.assign(c, { x: a.x, y: a.y + 12, z: a.z });
  const events = tick(state);
  assert.ok(events.some((e) => e.type === 'ram' && e.player === 0 && e.whom === 2));
  assert.equal(a.points, RULES.points.ram);
  assert.equal(c.how, 'gone');
  assert.ok(wait(state, RULES.goneTicks + 1).some((e) => e.type === 'spawn' && e.player === 2));
  assert.deepEqual(c.hp, [...RULES.hp]);
});

test('beczka mija pociski, a kto właśnie wystartował, tego nikt nie trafi', () => {
  for (const shield of ['roll', 'safe'] as const) {
    const state = flying(2);
    const [p, q] = state.players as [PlanesState['players'][0], PlanesState['players'][0]];
    if (shield === 'safe') q.safe = state.tick + 60;
    for (let i = 0; i < RULES.roll.ticks - 2; i++) {
      Object.assign(p, { x: q.x, y: q.y - 60, z: q.z + 1, v: q.v });
      assert.ok(!tick(state, { 0: { fire: true }, 1: { roll: shield === 'roll' } }).some((e) => e.type === 'hurt'));
    }
  }
});

test('lina balonu tnie skrzydło po swojej stronie i nikomu nie daje punktów za darmo', () => {
  const state = flying(2);
  const p = state.players[0]!;
  const balloon = BALLOONS[0]!;
  Object.assign(p, { x: balloon.x + 12, y: balloon.y - 30, z: 90 });
  const off = wait(state, 40).find((e) => e.type === 'off');
  assert.ok(off?.type === 'off' && off.part === LEFT);
  assert.equal(state.players[1]!.points, 0);
});

test('mąka z balonu zalepia szybę temu, kto goni', () => {
  const state = flying(2);
  const [p, q] = state.players as [PlanesState['players'][0], PlanesState['players'][0]];
  Object.assign(p, { ...KITCHEN, y: KITCHEN.y - 20 });
  assert.ok(tick(state).some((e) => e.type === 'bag' && e.player === 0));
  Object.assign(q, { x: p.x, y: p.y - 60, z: p.z });
  const events = [...tick(state, { 0: { drop: true } }), ...wait(state, 60)];
  assert.ok(events.some((e) => e.type === 'blind' && e.player === 1 && e.by === 0));
  assert.ok(!events.some((e) => e.type === 'blind' && e.player === 0));
});

test('niski przelot nad pasem oddaje urwaną część, ale nie dwa razy z rzędu', () => {
  const state = flying(1);
  const p = state.players[0]!;
  Object.assign(p, { x: 0, y: -60, z: 22 });
  p.hp[LEFT] = 0;
  p.hp[TAIL] = 1;
  assert.deepEqual(tick(state).filter((e) => e.type === 'fix').map((e) => 'part' in e && e.part), [LEFT]);
  assert.ok(!wait(state, 30).some((e) => e.type === 'fix'));
});

test('bez silnika samolot tylko opada, a lufa się zacina, gdy strzela się bez przerwy', () => {
  const state = flying(1);
  const p = state.players[0]!;
  p.hp[ENGINE] = 0;
  const { z } = p;
  wait(state, 180, { 0: { x: 0, y: 1, z: 0.8 } });
  assert.ok(p.z < z);
  assert.ok(wait(state, 400, { 0: { fire: true } }).some((e) => e.type === 'jam'));
});

test('osie samolotu są prostopadłe, a przechył w prawo kładzie prawe skrzydło w dół', () => {
  const p = { ...flying(1).players[0]!, x: 0, y: 0, z: 0, fx: 0.6, fy: 0.64, fz: 0.48, bank: 0.8 };
  const { right, up } = axesOf(p);
  assert.ok(Math.abs(right.x * up.x + right.y * up.y + right.z * up.z) < 1e-9);
  assert.ok(Math.abs(right.x * p.fx + right.y * p.fy + right.z * p.fz) < 1e-9);
  assert.ok(right.z < 0);
  const [x, y, back] = localOf(p, { x: p.fx * -5, y: p.fy * -5, z: p.fz * -5 });
  assert.ok(Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9 && Math.abs(back - 5) < 1e-9);
});

test('kółko wyprzedzenia leży przed celem, a w chmurze nikogo nie widać', () => {
  const state = flying(2);
  const [p, q] = state.players as [PlanesState['players'][0], PlanesState['players'][0]];
  Object.assign(q, { x: p.x + 40, y: p.y + 200, fx: 1, fy: 0 });
  assert.ok(leadOf(p, q).x > q.x + 10);
  assert.ok(isHidden(skyFor(2), CLOUDS[0]!) && !isHidden(skyFor(2), { x: 0, y: 0, z: 30 }));
  assert.ok(gap(KITCHEN, CLOUDS[0]!) > RULES.cloud);
});

test('grochówka trzyma na starcie, a chłodnica studzi szybciej', () => {
  const rules = equip(PLANES, [{ gear: false, soup: 1 }, { gear: true, soup: 0 }]);
  const state = rules.create(2, 5);
  while (state.phase !== 'play') rules.step(state, [IDLE_INPUT, IDLE_INPUT]);
  const inputs = [0, 1].map(() => ({ ...IDLE_INPUT, fire: true }));
  let [sick, well] = [0, 0];
  for (let i = 0; i < 120; i++) {
    rules.step(state, inputs);
    for (const e of state.events) if (e.type === 'shot') e.player ? well++ : sick++;
  }
  assert.equal(sick, 0);
  assert.ok(well > 10);
  assert.ok(state.players[1]!.cooler);
  assert.equal(CABIN, 4);
  assert.equal(placesOf(state).length, 2);
});

test('powyżej ośmiu osób niebo jest większe, a balony i chmury na siebie nie wchodzą', () => {
  const [few, many] = [skyFor(8), skyFor(9)];
  assert.ok(many.radius > few.radius && many.clouds.length > few.clouds.length && many.kitchens.length > few.kitchens.length);
  for (const sky of [few, many]) {
    const spots = [...sky.clouds.map((at) => ({ ...at, r: RULES.cloud })), ...sky.balloons.map((at) => ({ ...at, r: RULES.balloon.radius })), ...sky.kitchens.map((at) => ({ ...at, r: RULES.flour.reach }))];
    spots.forEach((a, i) => {
      // Kto na starcie leci prosto, mija środek w odległości 0,866 promienia startu i na nic nie trafia.
      if (sky === many) assert.ok(Math.hypot(a.x, a.y) + a.r < sky.start * 0.866, `${a.x},${a.y} stoi na drodze ze startu`);
      for (const b of spots.slice(i + 1)) assert.ok(gap(a, b) > a.r + b.r, `${a.x},${a.y} i ${b.x},${b.y}`);
    });
  }
});

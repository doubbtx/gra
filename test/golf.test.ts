import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elevation, GATE, MILL, obstacle, TRACK, trainX } from '../src/golf/sim/course.ts';
import { farthest, reachOf } from '../src/golf/sim/flight.ts';
import { canBrake, createGolf, distance, dropping, type Golf, IDLE, type Input, landing, missOf, placesOf, step } from '../src/golf/sim/golf.ts';
import { botInput, createBot } from '../src/golf/sim/bots.ts';
import { RULES } from '../src/golf/data/rules.ts';

function start(players = 5, pole?: number): Golf {
  for (let seed = 42; ; seed++) {
    const s = createGolf(players, seed);
    if (pole !== undefined && s.plan[0] !== pole) continue;
    while (s.phase === 'ready') step(s, []);
    return s;
  }
}
/** Strzał w stronę flagi z przesunięciem w bok, tak daleko, jak trzeba. */
function shoot(s: Golf, reach: number, aside = 0, slope = 1): Input {
  const p = s.players[0]!;
  return { ...IDLE, x: s.cup.x - p.x + aside, y: s.cup.y - p.y, slope, reach, fire: true };
}

test('Golf: cztery różne dołki, po limicie czasu zamyka się nawet pusty', () => {
  const s = start();
  assert.deepEqual([...s.plan].sort(), [0, 1, 2, 3]);
  while (s.phase !== 'over') step(s, []);
  assert.equal(s.tick, RULES.holes * (RULES.ready + 60 * RULES.seconds));
});

test('Golf: trzymanie przesuwa lądowanie równo, dochodzi do końca zasięgu i wraca', () => {
  const end = farthest(1);
  assert.ok(end > 95 && end < 105);
  assert.equal(reachOf(0, 1), RULES.shortest);
  assert.ok(Math.abs(reachOf(41, 1) - reachOf(40, 1) - RULES.sweep) < 1e-9);
  const turn = Math.round((end - RULES.shortest) / RULES.sweep);
  assert.ok(reachOf(turn, 1) > end - 1);
  assert.ok(Math.abs(reachOf(turn + 40, 1) - (end - 40 * RULES.sweep)) < 1);
});

test('Golf: bez wiatru spada się dokładnie tam, gdzie była obręcz', () => {
  for (const pole of [0, 1, 2]) {
    const s = start(1, pole);
    s.wind = 0;
    const p = s.players[0]!;
    const order = shoot(s, 38, pole === 2 ? 0 : 30, 1.4);
    // Ruchome przeszkody zostają z boku.
    step(s, [{ ...order, fire: false }]);
    const where = landing(s, p, 38);
    assert.ok(where.ok);
    step(s, [order]);
    for (let t = 0; t < 600 && p.flying; t++) step(s, []);
    assert.ok(distance(p, where) < 1 || p.sliding || pole === 2, `pole ${pole}: ${distance(p, where)}`);
  }
});

test('Golf: wiatr znosi w swoją stronę, a kartka mówi o ile', () => {
  const s = start(1, 0);
  s.wind = 1;
  const p = s.players[0]!;
  step(s, [{ ...IDLE, x: -0.9, y: 1, slope: 1.2, reach: 20, fire: true }]);
  while (p.flying) step(s, []);
  const miss = missOf(s, p, p);
  assert.ok(miss.along < 0 && miss.wind > 0.5);
  assert.ok(Math.abs(miss.total - distance(p, s.cup)) < 1e-9);
});

test('Golf: po pudle następna armata stoi tam, gdzie się spadło, a wypadnięcie wraca do poprzedniej', () => {
  const s = start(1, 0);
  const p = s.players[0]!;
  const home = { x: p.x, y: p.y };
  step(s, [{ ...IDLE, x: 0.02, y: 1, slope: 1, reach: 12, fire: true }]);
  while (p.flying) step(s, []);
  assert.ok(distance(p, home) > 9);
  const second = { x: p.x, y: p.y };
  for (let t = 0; t < 100; t++) step(s, []);
  step(s, [{ ...IDLE, x: 1, y: 0, slope: 1, reach: 90, fire: true }]);
  let out = false;
  while (p.flying) {
    step(s, []);
    out ||= s.events.some((e) => e.type === 'out' && e.x! > 33);
  }
  assert.ok(out);
  assert.deepEqual({ x: p.x, y: p.y }, second);
  assert.equal(p.falls, 1);
});

test('Golf: parasol hamuje raz na lot i zrzuca w zapowiedziane miejsce', () => {
  const s = start(1, 2);
  const p = s.players[0]!;
  step(s, [shoot(s, 80, 20)]);
  step(s, [{ ...IDLE, fire: true }]);
  assert.equal(p.braked, false, 'zaraz po wystrzale jeszcze nie');
  for (let t = 0; t < 70; t++) step(s, []);
  assert.ok(canBrake(s, p));
  const where = dropping(s, p);
  step(s, [{ ...IDLE, fire: true }]);
  assert.ok(p.braked && s.events.some((e) => e.type === 'umbrella'));
  assert.ok(!canBrake(s, p));
  while (p.flying) step(s, []);
  assert.ok(distance(p, where) < 0.5);
});

test('Golf: dwa asy naraz są równorzędne, ostatni dołek liczy się podwójnie', () => {
  for (const last of [false, true]) {
    const s = start();
    // Ten sam dołek, tylko na końcu partii.
    if (last) s.plan[(s.hole = RULES.holes - 1)] = s.plan[0]!;
    for (const p of s.players.slice(0, 2)) Object.assign(p, s.cup, { z: elevation(s.plan[s.hole]!, s.cup.x, s.cup.y), flying: true, shots: 1 });
    step(s, []);
    const gain = (RULES.awards[0]! + RULES.ace) * (last ? RULES.last : 1);
    assert.deepEqual(s.players.map((p) => p.points), [gain, gain, 0, 0, 0]);
    assert.deepEqual(placesOf(s), [1, 1, 3, 3, 3]);
  }
});

test('Golf: flagę wolno przesunąć raz i idzie ona powoli', () => {
  const s = start(5, 2);
  const cup = { ...s.cup };
  s.players[0]!.place = 1;
  for (let i = 0; i < 2; i++) step(s, [{ ...IDLE, x: 0, y: -1, fire: true }]);
  assert.ok(distance(s.cup, cup) < 0.2);
  for (let i = 0; i < 90; i++) step(s, [{ ...IDLE, x: 0, y: -1, fire: true }]);
  assert.ok(Math.abs(distance(s.cup, cup) - RULES.shift) < 1e-6);
});

test('Golf: spadnięcie na armatę odwraca ją i przerywa ładowanie, a punkt jest tylko za pierwszą', () => {
  const s = start();
  const [a, b] = s.players;
  for (let k = 0; k < 2; k++) {
    Object.assign(a!, { x: b!.x, y: b!.y, z: 0.01, flying: true, shots: 1 });
    Object.assign(b!, { charge: 32, ready: 0 });
    step(s, []);
    assert.equal(a!.points, RULES.flip);
    assert.equal(b!.charge, 0);
    assert.ok(b!.dy < 0);
  }
  assert.equal(a!.flips, 2);
});

test('Golf: mur odbija, na płaskim dachu się staje, a ze stodoły zjeżdża', () => {
  const wall = start(1, 0);
  const p = wall.players[0]!;
  Object.assign(p, { flying: true, shots: 1, x: -18, y: 21.4, z: 3, vx: 0, vy: 20, vz: 0 });
  step(wall, []);
  assert.equal(wall.events[0]!.type, 'wall');
  assert.ok(p.flying && p.vy < 0 && p.y < 21.5);
  Object.assign(p, { flying: true, x: -18, y: 24, z: 6.05, vx: 0, vy: 1, vz: -6 });
  step(wall, []);
  assert.equal(wall.events[0]!.type, 'land');
  assert.equal(p.z, 6);
  const village = start(1, 1);
  const q = village.players[0]!;
  Object.assign(q, { flying: true, shots: 1, x: -13, y: 28, z: 7.1, vx: 0, vy: 3, vz: -6 });
  step(village, []);
  assert.equal(village.events[0]!.type, 'roof');
  assert.ok(q.flying && q.vx > 0);
});

test('Golf: po lodzie suniesz, mina wyrzuca, przepaść wraca', () => {
  const lake = start(1, 2);
  const p = lake.players[0]!;
  Object.assign(p, { flying: true, shots: 1, x: 0, y: 30, z: 0.01, vx: 0, vy: 12, vz: -1 });
  step(lake, []);
  assert.equal(lake.events[0]!.type, 'ice');
  assert.ok(p.flying && p.vy > 0 && p.vy < 12);
  const mines = start(1, 3);
  const q = mines.players[0]!;
  Object.assign(q, { flying: true, shots: 1, x: -11, y: 36, z: 6.01, vx: 0, vy: 3, vz: -1 });
  step(mines, []);
  assert.equal(mines.events[0]!.type, 'mine');
  assert.ok(q.vz > 0);
  Object.assign(q, { x: 0, y: 22, z: -9, vz: -3, fromX: 2, fromY: 1 });
  step(mines, []);
  assert.equal(mines.events[0]!.type, 'out');
  assert.deepEqual([q.x, q.y, q.z], [2, 1, 0]);
});

test('Golf: brama, pociąg i łopaty zatrzymują ten sam strzał tylko czasami', () => {
  assert.equal(obstacle(0, 0, 0, GATE, 6), 'gate');
  assert.equal(obstacle(0, 180, 0, GATE, 6), null);
  assert.equal(obstacle(2, 70, trainX(70), TRACK, 4), 'train');
  assert.equal(obstacle(2, 180, trainX(70), TRACK, 4), null);
  assert.equal(obstacle(1, 0, MILL.x + 7, MILL.y, MILL.z), 'sail');
  assert.equal(obstacle(1, 68, MILL.x + 7, MILL.y, MILL.z), null);
});

test('Golf: kto stoi na torach, tego zabiera pociąg, ale nie dwa razy z rzędu', () => {
  const s = start(1, 2);
  const p = s.players[0]!;
  Object.assign(p, { x: 24, y: TRACK, z: 0 });
  let hits = 0;
  for (let t = 0; t < 360; t++) {
    step(s, []);
    hits += s.events.filter((e) => e.type === 'train').length;
  }
  assert.equal(hits, 1);
  assert.ok(Math.abs(p.y - TRACK) > 2);
});

test('Golf: ostrzał dolatuje po chwili, trzeba celować przed lecącego, a parasol pozwala uciec', () => {
  for (const escape of [false, true]) {
    const s = start(5, 2);
    s.wind = 0;
    const [a, b] = s.players;
    a!.place = 1;
    Object.assign(b!, { flying: true, shots: 1, shotAt: s.tick - 60, x: 0, y: 14, z: 22, vx: 0, vy: 24, vz: 3 });
    const delay = RULES.flak.delay;
    step(s, [{ ...IDLE, ax: 0, ay: 14 + (24 * delay) / 60, blast: true }]);
    assert.equal(a!.hits, 0);
    assert.equal(s.events[0]!.type, 'shell');
    for (let t = 0; t < delay; t++) step(s, [IDLE, { ...IDLE, fire: escape && t === 2 }]);
    assert.equal(a!.hits, escape ? 0 : 1);
    assert.equal(b!.downedAt > 0, !escape);
    assert.equal(a!.points, 0);
  }
});

test('Golf: w ostatnich sekundach nikt już nie strzela z dołka', () => {
  const s = start();
  s.players[0]!.place = 1;
  s.phaseEndsAt = s.tick + RULES.flak.safe;
  step(s, [{ ...IDLE, blast: true, ay: 20 }]);
  assert.equal(s.shells.length, 0);
});

test('Golf: gdy połowa trafi, czas się skraca i gra o tym mówi', () => {
  const s = start();
  for (const p of s.players.slice(0, 3)) p.place = 1;
  step(s, []);
  assert.equal(s.phaseEndsAt - s.tick, RULES.closing * 60);
  assert.ok(s.events.some((e) => e.type === 'hurry'));
  step(s, []);
  assert.ok(!s.events.some((e) => e.type === 'hurry'));
});

test('Golf: po przesłaniu stanu przez JSON boty kończą identycznie', () => {
  function play(copy: boolean) {
    let s = start();
    const bots = s.players.map((_, i) => createBot('normal', i));
    while (s.phase !== 'over') {
      if (copy && s.tick % 53 === 0) s = JSON.parse(JSON.stringify(s));
      step(s, bots.map((b, i) => botInput(b, s, i)));
    }
    return s;
  }
  assert.deepEqual(play(true), play(false));
});

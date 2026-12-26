import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { COMMON_LINES, OWN_LINES } from '../src/data/voices.ts';
import { Referee } from '../src/net/round.ts';
import { pack } from '../src/net/rules.ts';
import { BOT_SKILLS } from '../src/rally/data/bots.ts';
import { RULES } from '../src/rally/data/rules.ts';
import { COURSE } from '../src/rally/data/track.ts';
import { VEHICLES, type VehicleKey } from '../src/rally/data/vehicles.ts';
import { COMMON_FIT, OWN_FIT } from '../src/rally/data/voices.ts';
import { botInput, createBot } from '../src/rally/sim/bots.ts';
import { createRally, IDLE_INPUT, placesOf, speedOf, step } from '../src/rally/sim/race.ts';
import { RALLY } from '../src/rally/sim/online.ts';
import { buildTrack, pointAt } from '../src/rally/sim/track.ts';
import type { GameEvent, Input, RallyState } from '../src/rally/sim/types.ts';
import { vehicleModel } from '../src/rally/ui/vehicles.ts';

const TRACK = buildTrack(COURSE);
const kind = (key: VehicleKey) => VEHICLES.findIndex((v) => v.key === key);

function playBots(seed: number, players: number, through: (state: RallyState) => RallyState = (s) => s): RallyState {
  let state = createRally(TRACK, players, seed);
  const minds = state.racers.map((r) => createBot(BOT_SKILLS.normal, seed + r.id * 31));
  while (state.phase !== 'over') {
    if (state.tick % 500 === 0) state = through(state);
    step(state, minds.map((mind, id) => botInput(mind, state, id, TRACK)), TRACK);
  }
  return state;
}

/** Wyścig od razu po starcie: wskazane pojazdy stoją w równych odstępach na prostej, pierwszy z tyłu. */
function onStraight(keys: readonly VehicleKey[], gap = 12, speed = 0): RallyState {
  const state = createRally(TRACK, keys.length, 1);
  step(state, keys.map((key) => ({ ...IDLE_INPUT, pick: kind(key), use: true })), TRACK);
  while (state.phase !== 'race') step(state, [], TRACK);
  state.racers.forEach((r, i) => {
    r.travel = 6 + i * gap;
    Object.assign(r, pointAt(TRACK, r.travel, 0));
    r.at = Math.round(r.travel / TRACK.step);
    const m = TRACK.marks[r.at]!;
    Object.assign(r, { hx: m.tx, hy: m.ty, vx: m.tx * speed, vy: m.ty * speed, charge: 1 });
  });
  return state;
}

function run(state: RallyState, ticks: number, inputs: (tick: number) => Partial<Input>[]): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    step(state, inputs(i).map((input) => ({ ...IDLE_INPUT, ...input })), TRACK);
    events.push(...state.events);
  }
  return events;
}

test('ten sam wyścig daje ten sam wynik, także po skopiowaniu stanu w środku', () => {
  const plain = playBots(4, 6);
  assert.deepEqual(playBots(4, 6, (s) => structuredClone(s)), plain);
  assert.deepEqual(playBots(4, 6, (s) => JSON.parse(JSON.stringify(s)) as RallyState), plain);
  assert.notDeepEqual(playBots(5, 6).racers, plain.racers);
  assert.deepEqual([...placesOf(plain)].sort(), [1, 2, 3, 4, 5, 6]);
});

test('trasa się zamyka, nigdzie się ze sobą nie styka i da się nią przejechać', () => {
  const { marks, half, verge, step: gap } = TRACK;
  marks.forEach((a, i) => {
    const next = marks[(i + 1) % marks.length]!;
    assert.ok(Math.abs(Math.sqrt((a.x - next.x) ** 2 + (a.y - next.y) ** 2) - gap) < 0.2);
    marks.forEach((b, j) => {
      const along = Math.min(Math.abs(i - j), marks.length - Math.abs(i - j)) * gap;
      if (along < 60) return;
      assert.ok(Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2) > 2 * (half + verge) + 1, `odcinki ${i} i ${j} są za blisko`);
    });
  });
});

test('każdy dostaje pojazd, który wybrał, a kto nie zdążył, jedzie oglądanym', () => {
  const state = createRally(TRACK, 5, 1);
  step(state, [{ ...IDLE_INPUT, pick: 3, use: true }, { ...IDLE_INPUT, pick: 5 }], TRACK);
  step(state, [{ ...IDLE_INPUT, pick: 99, use: true }], TRACK);
  assert.equal(state.phase, 'garage');
  while (state.phase === 'garage') step(state, [], TRACK);
  assert.equal(state.tick, RULES.garageTicks);
  assert.deepEqual(state.racers.slice(0, 2).map((r) => r.vehicle), [3, 5]);
});

test('gdy „biorę” dojdzie na serwer za późno, gracz i tak dostaje swój pojazd', () => {
  const referee = new Referee<RallyState, Input>(RALLY, [true, false, false, false, false], 1, 'normal');
  const order = (use: boolean) => pack(RALLY.fields, { ...IDLE_INPUT, pick: kind('kitchen'), use });
  for (let i = 0; i < 60; i++) referee.advance();
  // Cały ten rozkaz jest spóźniony: naciśnięcie serwer dolicza później, a numer pojazdu przepada.
  referee.receive(0, 40, order(true));
  referee.advance();
  assert.ok(referee.state.racers[0]!.ready);
  for (let i = 0; i < 20; i++) {
    referee.receive(0, referee.state.tick + 1, order(false));
    referee.advance();
  }
  assert.equal(referee.state.racers[0]!.vehicle, kind('kitchen'));
});

test('gdy wszyscy wybrali, nikt nie czeka', () => {
  const state = createRally(TRACK, 5, 1);
  while (state.phase === 'garage') step(state, state.racers.map(() => ({ ...IDLE_INPUT, use: true })), TRACK);
  assert.ok(state.tick < 60);
});

test('cofanie przez linię startu nie dodaje okrążenia', () => {
  const state = onStraight(['jeep', 'tank'], 30);
  const events = run(state, 60 * 12, (i) => [{ gas: i < 240 ? -1 : 1 }]);
  assert.ok(state.racers[0]!.travel < TRACK.length);
  assert.deepEqual(events.filter((e) => e.type === 'lap'), []);
});

test('nikt nie wyjeżdża za wał, nawet z gazem do dechy i kierownicą w bok', () => {
  for (const steer of [-1, 0, 1]) {
    const state = onStraight(['bike', 'tank', 'jeep']);
    for (let i = 0; i < 900; i++) {
      step(state, state.racers.map(() => ({ ...IDLE_INPUT, gas: 1, steer })), TRACK);
      for (const r of state.racers) assert.ok(Math.abs(r.side) <= TRACK.half + TRACK.verge, `${r.side}`);
    }
  }
});

test('pojazdy różnią się tak, jak mówi garaż', () => {
  const top = (key: VehicleKey) => VEHICLES[kind(key)]!;
  for (const v of VEHICLES) {
    if (v.key !== 'bike') assert.ok(top('bike').top > v.top, 'motocykl ma być najszybszy');
    if (v.key !== 'bike') assert.ok(top('bike').mass < v.mass, 'i najlżejszy');
    if (v.key !== 'tank') assert.ok(top('tank').top < v.top && top('tank').mud > v.mud && top('tank').mass > v.mass, 'czołg jest wolny, ciężki i nie boi się błota');
  }
});

test('karabinek zwalnia i w końcu przebija gumę, a od czołgu kule się odbijają', () => {
  const soft = onStraight(['jeep', 'kitchen'], 12, 15);
  const events = run(soft, 90, (i) => [{ gas: 1, use: i === 0 }, { gas: 1 }]);
  assert.equal(events.filter((e) => e.type === 'shot').length, RULES.gun.shots);
  assert.ok(events.some((e) => e.type === 'spin' && e.player === 1 && e.by === 0 && e.cause === 'gun'));
  assert.equal(soft.racers[0]!.hits, 1);
  const hard = onStraight(['jeep', 'tank'], 12, 15);
  const bounced = run(hard, 90, (i) => [{ gas: 1, use: i === 0 }, { gas: 1 }]);
  assert.ok(bounced.every((e) => e.type !== 'spin'));
  assert.ok(bounced.some((e) => e.type === 'shot' && e.armour));
});

test('wyciąg dociąga do rywala, a jego hamuje', () => {
  const plain = onStraight(['tow', 'jeep'], 18, 18);
  const pulled = onStraight(['tow', 'jeep'], 18, 18);
  run(plain, 80, () => [{ gas: 1 }, { gas: 1 }]);
  const events = run(pulled, 80, (i) => [{ gas: 1, use: i === 0 }, { gas: 1 }]);
  assert.ok(events.some((e) => e.type === 'hooked' && e.victim === 1));
  assert.ok(pulled.racers[0]!.travel > plain.racers[0]!.travel + 3);
  assert.ok(pulled.racers[1]!.travel < plain.racers[1]!.travel - 3);
});

test('rakieta skręca za celem i wyrzuca go w powietrze, a strzelca nie rusza', () => {
  const state = onStraight(['launcher', 'jeep'], 25, 15);
  Object.assign(state.racers[1]!, pointAt(TRACK, state.racers[1]!.travel, 3));
  const events = run(state, 150, (i) => [{ gas: 1, use: i === 0 }, { gas: 1 }]);
  assert.ok(events.some((e) => e.type === 'spin' && e.player === 1 && e.cause === 'rocket'));
  assert.ok(events.some((e) => e.type === 'land' && e.player === 1));
  assert.ok(!events.some((e) => e.type === 'spin' && e.player === 0));
});

test('grochówka zostaje za kuchnią i ślizga się na niej następny, ale nie dwa razy z rzędu', () => {
  const state = onStraight(['jeep', 'kitchen'], 14, 16);
  const events = run(state, 120, (i) => [{ gas: 1 }, { gas: 1, use: i === 0 }]);
  assert.equal(events.filter((e) => e.type === 'spin' && e.player === 0 && e.cause === 'soup').length, 1);
});

test('taran wykręca bączka temu, w kogo wjedzie, a zwykłe zderzenie nie', () => {
  for (const use of [true, false]) {
    const state = onStraight(['tank', 'jeep'], 8, 5);
    const events = run(state, 100, () => [{ gas: 1, use }, {}]);
    assert.equal(events.some((e) => e.type === 'spin' && e.player === 1 && e.cause === 'ram'), use);
    assert.ok(events.some((e) => e.type === 'bump'));
  }
});

test('w błocie zwalniają wszyscy poza czołgiem', () => {
  const speeds = (['jeep', 'tank'] as const).map((key) => {
    const state = onStraight([key, 'bike'], 40, 18);
    state.racers[1]!.travel = 300;
    const mud = { ...TRACK, mud: [{ ...pointAt(TRACK, 20, 0), r: 15 }] };
    for (let i = 0; i < 45; i++) step(state, [{ ...IDLE_INPUT, gas: 1 }], mud);
    return speedOf(state.racers[0]!);
  });
  assert.ok(speeds[0]! < speeds[1]! - 3, speeds.join(' '));
});

test('wyścig kończy się dla wszystkich najpóźniej po czasie na dojazd', () => {
  const state = playBots(9, 8);
  const first = Math.min(...state.racers.filter((r) => r.finishedAt >= 0).map((r) => r.finishedAt));
  assert.ok(state.tick <= first + RULES.finishTicks);
  const winner = state.racers[placesOf(state).indexOf(1)]!;
  assert.equal(winner.finishedAt, first);
});

test('pojazd zajmuje na ekranie tyle miejsca, ile w zasadach', () => {
  for (const { key, radius } of VEHICLES) {
    const model = vehicleModel(key, '#445566', '#ffbf3a');
    const size = new THREE.Box3().setFromObject(model.body).getSize(new THREE.Vector3());
    for (const { mesh, z } of model.axles) {
      const axle = new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3());
      size.x = Math.max(size.x, axle.x);
      size.z = Math.max(size.z, 2 * Math.abs(z) + axle.z);
    }
    // Koło z zasad jest czymś pomiędzy połową szerokości a połową długości.
    assert.ok(radius >= size.x / 2 - 0.1 && radius <= size.z / 2 + 0.1, `${key}: promień ${radius}, bryła ${size.x.toFixed(2)} na ${size.z.toFixed(2)} m`);
  }
});

test('w Rajdzie padają tylko zatwierdzone kwestie, a własne tylko od ich właściciela', () => {
  const common = Object.values(COMMON_LINES).flat();
  for (const line of Object.values(COMMON_FIT).flat()) assert.ok(common.includes(line), `Nie ma już w src/data/voices.ts, usuń też z rally: ${line}`);
  for (const [name, fits] of Object.entries(OWN_FIT)) {
    const own = Object.values(OWN_LINES[name] ?? {}).flat();
    for (const line of Object.values(fits).flat()) assert.ok(own.includes(line), `${name} nie ma już takiej kwestii, usuń też z rally: ${line}`);
  }
});

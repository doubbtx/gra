import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { COMMON_LINES, OWN_LINES } from '../src/data/voices.ts';
import { Referee } from '../src/net/round.ts';
import { pack } from '../src/net/rules.ts';
import { BOT_SKILLS } from '../src/rally/data/bots.ts';
import { RULES } from '../src/rally/data/rules.ts';
import { ALL, COURSES } from '../src/rally/data/track.ts';
import { VEHICLES, type VehicleKey } from '../src/rally/data/vehicles.ts';
import { COMMON_FIT, OWN_FIT } from '../src/rally/data/voices.ts';
import { botInput, createBot } from '../src/rally/sim/bots.ts';
import { atStake, createRally, flightOf, IDLE_INPUT, inRace, isDown, isLame, partAt, placesOf, prizeOf, roadOf, speedOf, stageOf, step, totalsOf, WEAPON } from '../src/rally/sim/race.ts';
import { RALLY } from '../src/rally/sim/online.ts';
import { slipOf, steerTo } from '../src/rally/sim/drive.ts';
import { buildTrack, edgeAt, gapAt, highAt, isOpen, pointAt, slopeAt, trackOf } from '../src/rally/sim/track.ts';
import type { GameEvent, Input, Racer, RallyState, Track } from '../src/rally/sim/types.ts';
import { vehicleModel } from '../src/rally/ui/vehicles.ts';

const TRACK = trackOf(0);
/** Ta sama trasa z wałem dookoła. */
const WALLED = buildTrack({ ...COURSES[0]!, cliffs: [] });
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

function run(state: RallyState, ticks: number, inputs: (tick: number) => Partial<Input>[], track: Track = TRACK): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    step(state, inputs(i).map((input) => ({ ...IDLE_INPUT, ...input })), track);
    events.push(...state.events);
  }
  return events;
}

/** Celownik dokładnie tam, gdzie rywal będzie za tyle sekund. */
const at = (state: RallyState, from: number, to: number, wait = 0): Partial<Input> => {
  const [a, b] = [state.racers[from]!, state.racers[to]!];
  return { aimX: b.x + b.vx * wait - a.x, aimY: b.y + b.vy * wait - a.y };
};

/** Pusty plac bez wału, błota i hopek, na którym można kręcić się bez końca. */
const YARD = { ...TRACK, half: 400, mud: [], ramps: [], pits: [] };

/** Rozpędzony pojazd na placu wchodzi na ręcznym w poślizg w prawo, a `keys` prowadzi go dalej. */
function drift(key: VehicleKey, ticks: number, keys: (r: Racer, tick: number) => Partial<Input>): { state: RallyState; events: GameEvent[] } {
  const state = onStraight([key, 'jeep'], 200, 18);
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    const own = i < 24 ? { steer: 1, gas: 1, hand: true } : keys(state.racers[0]!, i);
    step(state, [{ ...IDLE_INPUT, ...own }], YARD);
    events.push(...state.events.filter((e) => 'player' in e && e.player === 0));
  }
  return { state, events };
}

/** Trzyma podany kąt poślizgu, tak jak człowiek: klawiszem w lewo albo w prawo. */
const keep = (sin: number) => (r: Racer): Partial<Input> => ({ gas: 1, steer: slipOf(r).sin < sin ? 1 : -1 });

test('ten sam wyścig daje ten sam wynik, także po skopiowaniu stanu w środku', () => {
  const plain = playBots(4, 6);
  assert.deepEqual(playBots(4, 6, (s) => structuredClone(s)), plain);
  assert.deepEqual(playBots(4, 6, (s) => JSON.parse(JSON.stringify(s)) as RallyState), plain);
  assert.notDeepEqual(playBots(5, 6).racers, plain.racers);
  assert.deepEqual([...placesOf(plain)].sort(), [1, 2, 3, 4, 5, 6]);
});

test('każda trasa się zamyka i nigdzie się ze sobą nie styka', () => ALL.forEach((_, course) => {
  const { marks, half, verge, end, step: gap } = trackOf(course);
  marks.forEach((a, i) => {
    // Trasa bez okrążeń kończy się tam, gdzie lista punktów wraca do początku drogi.
    const next = marks[(i + 1) % marks.length]!;
    if (!end || Math.round(end / gap) !== i + 1) assert.ok(Math.abs(Math.sqrt((a.x - next.x) ** 2 + (a.y - next.y) ** 2) - gap) < 0.2);
    marks.forEach((b, j) => {
      const along = Math.min(Math.abs(i - j), marks.length - Math.abs(i - j)) * gap;
      if (along < 60) return;
      assert.ok(Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2) > 2 * (half + verge) + 1, `trasa ${course}: odcinki ${i} i ${j} są za blisko`);
    });
  });
}));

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

test('na pętli jedzie się dokładnie trzy okrążenia, a za metą każdy zaraz staje', () => {
  const track = trackOf(0);
  const state = createRally(track, 8, 13, 0);
  const minds = state.racers.map((r) => createBot(BOT_SKILLS.normal, 40 + r.id));
  const laps = state.racers.map(() => 0);
  const metres = state.racers.map(() => 0);
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id, track)), track);
    for (const e of state.events) {
      if (e.type === 'lap') laps[e.player]!++;
      if (e.type === 'finish') metres[e.player] = state.racers[e.player]!.travel;
    }
  }
  const home = state.racers.filter((r) => r.finishedAt >= 0);
  assert.ok(home.length >= 2);
  for (const r of home) {
    assert.equal(laps[r.id], 2, 'linię między okrążeniami mija się dwa razy');
    assert.ok(Math.abs(metres[r.id]! - 3 * track.length) < 1);
    assert.ok(r.travel - 3 * track.length < 80, `${r.id} przejechał za metą ${Math.round(r.travel - 3 * track.length)} m`);
  }
for (const r of home) if (state.tick - r.finishedAt > 5 * 60) assert.ok(speedOf(r) < 1, `${r.id} dalej jedzie`);
});

test('czołg rozpędza się i jedzie wolniej niż każdy inny pojazd', () => {
  const far = (key: VehicleKey, seconds: number) => {
    const state = onStraight([key, 'jeep'], 300);
    const { x, y } = state.racers[0]!;
    run(state, seconds * 60, () => [{ gas: 1 }, {}], YARD);
    return Math.hypot(state.racers[0]!.x - x, state.racers[0]!.y - y);
  };
  for (const { key } of VEHICLES) if (key !== 'tank') for (const seconds of [2, 5]) assert.ok(far('tank', seconds) < far(key, seconds) * 0.93, `${key}: ${far(key, seconds)}, czołg: ${far('tank', seconds)}`);
});

test('nikt nie wyjeżdża za wał, nawet z gazem do dechy i kierownicą w bok', () => {
  for (const steer of [-1, 0, 1]) {
    const state = onStraight(['bike', 'tank', 'jeep']);
    for (let i = 0; i < 900; i++) {
      step(state, state.racers.map(() => ({ ...IDLE_INPUT, gas: 1, steer })), WALLED);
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

test('ręczny ze skrętem zrywa tył, a bez skrętu albo za wolno nie', () => {
  for (const { key } of VEHICLES) assert.equal(drift(key, 36, keep(0.5)).state.racers[0]!.drift, 1, key);
  const slow = onStraight(['jeep', 'tank'], 30, 5);
  run(slow, 15, () => [{ steer: 1, hand: true }]);
  assert.equal(slow.racers[0]!.drift, 0);
  const straight = onStraight(['jeep', 'tank'], 30, 18);
  run(straight, 15, () => [{ gas: 1, hand: true }]);
  assert.equal(straight.racers[0]!.drift, 0);
});

test('tył zarzuca też bez ręcznego, gdy w zakręcie puści się gaz', () => {
  const lifted = (gas: (tick: number) => number) => {
    const state = onStraight(['jeep', 'tank'], 200, 20);
    let deepest = 0;
    for (let i = 0; i < 70; i++) {
      step(state, [{ ...IDLE_INPUT, steer: 1, gas: gas(i) }], YARD);
      deepest = Math.max(deepest, slipOf(state.racers[0]!).sin);
    }
    return deepest;
  };
  const [held, off] = [lifted(() => 1), lifted((i) => (i < 25 ? 1 : i < 45 ? 0 : 1))];
  assert.ok(off > RULES.points.start && off > held + 0.05, `z gazem ${held.toFixed(2)}, po puszczeniu ${off.toFixed(2)}`);
});

test('na gazie poślizg trzyma się bez kontrowania, a puszczony gaz i kontra go prostują', () => {
  for (const { key } of VEHICLES) {
    const { state, events } = drift(key, 150, () => ({ gas: 1 }));
    const { sin } = slipOf(state.racers[0]!);
    assert.ok(sin > 0.25 && sin < 0.75, `${key}: ${sin.toFixed(2)}`);
    assert.ok(!events.some((e) => e.type === 'spin'), key);
    const off = drift(key, 130, (_, i) => ({ gas: i < 60 ? 1 : 0 })).state.racers[0]!;
    assert.ok(slipOf(off).sin < 0.2, `${key} bez gazu: ${slipOf(off).sin.toFixed(2)}`);
    const counter = drift(key, 120, (_, i) => (i < 60 ? { gas: 1 } : { gas: 1, steer: -1 })).state.racers[0]!;
    assert.ok(slipOf(counter).sin < 0.2, `${key} z kontrą: ${slipOf(counter).sin.toFixed(2)}`);
  }
});

test('im głębiej i dłużej bokiem, tym więcej punktów, a prosto nie ma ich wcale', () => {
  const pot = (ticks: number, sin: number) => atStake(drift('jeep', ticks, keep(sin)).state.racers[0]!);
  assert.ok(pot(65, 0.5) > pot(40, 0.5) + 20, `${pot(65, 0.5)} ${pot(40, 0.5)}`);
  assert.ok(pot(70, 0.6) > pot(70, 0.3), `${pot(70, 0.6)} ${pot(70, 0.3)}`);
  const straight = onStraight(['jeep', 'tank'], 200, 18);
  run(straight, 100, () => [{ gas: 1 }]);
  assert.equal(atStake(straight.racers[0]!) + straight.racers[0]!.score, 0);
});

/** Rozpędza pojazd na środku długiego łuku w prawo i utrzymuje go bokiem w podaną stronę. */
function throughBend(way: number, metres: number): { r: Racer; events: GameEvent[] } {
  const state = onStraight(['jeep', 'tank'], 200, 0);
  const r = state.racers[0]!;
  const events: GameEvent[] = [];
  for (let done = 0; done < metres; done += 0.3) {
    const at = pointAt(TRACK, 55 + done, 0);
    const m = TRACK.marks[Math.round((55 + done) / TRACK.step)]!;
    // Sam przejazd nas tu nie obchodzi, tylko to, jak liczą się punkty, więc pojazd idzie jak po sznurku.
    Object.assign(r, { ...at, travel: 55 + done, at: Math.round((55 + done) / TRACK.step), vx: m.tx * 18, vy: m.ty * 18, hx: m.tx * 0.86 - m.ty * 0.5 * way, hy: m.ty * 0.86 + m.tx * 0.5 * way, yaw: 0, z: 0, vz: 0 });
    step(state, [IDLE_INPUT], TRACK);
    events.push(...state.events.filter((e) => 'player' in e && e.player === 0));
  }
  return { r, events };
}

test('mnożnik rośnie za długi drift przez zakręt, a nie za machanie na boki', () => {
  const { r, events } = throughBend(1, 60);
  assert.equal(r.mult, 1 + Math.floor(r.run / RULES.points.link));
  assert.ok(r.mult >= 3 && r.mult <= RULES.points.most, `×${r.mult}`);
  assert.equal(events.filter((e) => e.type === 'mult').length, r.mult - 1);
  // Bokiem w złą stronę mnożnik stoi, a punktów prawie nie ma.
  const wrong = throughBend(-1, 60);
  assert.equal(wrong.r.mult, 1);
  assert.ok(wrong.r.score + atStake(wrong.r) < atStake(r) / 8);

  // Wężyk na prostej: na zmianę w lewo i w prawo.
  const state = onStraight(['jeep', 'tank'], 12, 18);
  const snake = state.racers[0]!;
  let slides = 0;
  let most = 1;
  for (let i = 0; i < 260; i++) {
    // Cofamy go na początek prostej, a co pół sekundy rzuca bokiem w drugą stronę.
    const way = Math.floor(i / 30) % 2 ? -1 : 1;
    const m = TRACK.marks[6]!;
    if (i % 30 === 0) Object.assign(snake, { ...pointAt(TRACK, 12, 0), travel: 12, at: 6, vx: m.tx * 18, vy: m.ty * 18, hx: m.tx * 0.86 - m.ty * 0.5 * way, hy: m.ty * 0.86 + m.tx * 0.5 * way, yaw: 0, z: 0, vz: 0 });
    step(state, [{ ...IDLE_INPUT, gas: 1 }], TRACK);
    slides += state.events.filter((e) => e.type === 'drift' && e.player === 0).length;
    most = Math.max(most, snake.mult);
  }
  assert.ok(slides >= 6, `${slides} poślizgów`);
  assert.equal(most, 1);
});

test('chwila po zakręcie punkty się zapisują, a mnożnik wraca do jedynki', () => {
  const state = onStraight(['jeep', 'tank'], 200, 18);
  const r = state.racers[0]!;
  Object.assign(r, { pot: 1000, mult: 3, run: 50, linkUntil: state.tick + RULES.points.grace });
  const events = run(state, RULES.points.grace + 5, () => [{ gas: 1 }]);
  assert.ok(events.some((e) => e.type === 'bank' && e.points === 3000));
  assert.deepEqual([r.pot, r.mult, r.run, r.score], [0, 1, 0, 3000]);
});

test('kto jedzie bokiem powoli, nie dostaje nic', () => {
  for (const { key, top } of VEHICLES) {
    const state = onStraight([key, 'jeep'], 200, top * RULES.points.from - 1);
    const r = state.racers[0]!;
    const cos = Math.sqrt(1 - 0.36);
    Object.assign(r, { hx: r.hx * cos - r.hy * 0.6, hy: r.hx * 0.6 + r.hy * cos });
    step(state, [IDLE_INPUT], YARD);
    assert.equal(r.drift, 0, key);
    assert.equal(atStake(r), 0, key);
  }
});

test('kto trzyma ręczny i skręt za długo, ten się obraca i traci niezapisane punkty', () => {
  for (const { key } of VEHICLES) {
    // Czołg skręca gąsienicami, więc prędzej się zatrzyma, niż się obróci.
    if (key === 'tank') continue;
    const { state, events } = drift(key, 170, (r) => {
      // Na placu nie ma zakrętów, więc bez tego punkty zapisałyby się w połowie.
      r.linkUntil = 1e9;
      return { gas: 1, steer: 1, hand: true };
    });
    assert.ok(events.some((e) => e.type === 'spin'), key);
    assert.ok(events.some((e) => e.type === 'lost' && e.by === 0 && e.taken === 0), key);
    assert.equal(state.racers[0]!.score, 0, key);
    assert.equal(state.racers[0]!.hits, 0);
  }
});

test('uderzenie w wał kasuje niezapisane punkty', () => {
  const state = onStraight(['jeep', 'tank'], 30, 20);
  const r = state.racers[0]!;
  const events = run(state, 120, (i) => [i < 16 ? { gas: 1, steer: 1, hand: true } : keep(0.5)(r)]).filter((e) => 'player' in e && e.player === 0);
  const crash = events.findIndex((e) => e.type === 'crash');
  assert.ok(crash >= 0);
  assert.equal(events[crash + 1]?.type, 'lost');
  assert.equal(r.score, 0);
});

test('miejsca daje suma punktów za drift i premii za kolejność na drodze', () => {
  const state = onStraight(['jeep', 'tank', 'bike'], 12, 0);
  assert.deepEqual(roadOf(state), [3, 2, 1]);
  assert.deepEqual(placesOf(state), [3, 2, 1]);
  state.racers.forEach((r) => (r.finishedAt = state.tick - r.id));
  state.racers[0]!.score = 5000;
  assert.deepEqual(totalsOf(state), [5000 + RULES.points.finish[2]!, RULES.points.finish[1], RULES.points.finish[0]]);
  assert.deepEqual(placesOf(state), [1, 3, 2]);
});

test('kto jedzie bez wyczucia, i tak przejeżdża trasę i się na niej nie klinuje', () => {
  // Udawany początkujący: klawisze do końca, spóźnione o 8 ticków, i gaz puszczony tuż przed zakrętem.
  const state = createRally(TRACK, 1, 3);
  const r = state.racers[0]!;
  const late: Partial<Input>[] = [];
  const count = TRACK.marks.length;
  const bend = (i: number) => {
    const [a, b] = [TRACK.marks[(i + count - 3) % count]!, TRACK.marks[(i + 3) % count]!];
    return Math.abs(a.tx * b.ty - a.ty * b.tx) / 12;
  };
  while (state.phase !== 'over' && r.finishedAt < 0) {
    const speed = speedOf(r);
    const want = steerTo(r, pointAt(TRACK, r.travel + 7 + speed * 0.45, 0));
    const sharp = bend((r.at + Math.round((speed * 0.6) / TRACK.step)) % count) > 0.03;
    late.push({ steer: Math.abs(want) > 0.2 ? Math.sign(want) : 0, gas: sharp && speed > 16 ? 0 : 1 });
    step(state, [{ ...IDLE_INPUT, ...late[Math.max(0, late.length - 8)], use: state.phase === 'garage' }], TRACK);
  }
  assert.ok(r.finishedAt >= 0);
  assert.ok(r.health > 0.3, `sam wał zostawia ${r.health.toFixed(2)} stanu pojazdu`);
  assert.ok((r.finishedAt - state.startedAt) / 60 / RULES.laps < 56, `${((r.finishedAt - state.startedAt) / 180).toFixed(1)} s na okrążenie`);
});

test('trafia tylko ten, kto wycelował', () => {
  const wait = { jeep: 0, tow: 0.25, launcher: 0.35, bike: 0.3, kitchen: 0.4, tank: 0.2 };
  for (const { key } of VEHICLES) {
    const shoot = (aim: (state: RallyState) => Partial<Input>) => {
      const state = onStraight([key, 'kitchen'], 15, 0);
      // Rywal stoi z boku, więc strzał przed maskę go mija.
      Object.assign(state.racers[1]!, pointAt(TRACK, state.racers[1]!.travel, 5));
      const events = run(state, 90, () => [{ ...aim(state), use: state.racers[0]!.charge >= 1 }]);
      return events.some((e) => (e.type === 'hooked' && e.victim === 1) || ((e.type === 'knock' || e.type === 'choke') && e.player === 1 && e.by === 0));
    };
    if (key !== 'kitchen') assert.ok(shoot((state) => at(state, 0, 1, wait[key])), `${key} celuje i trafia`);
    assert.ok(!shoot(() => ({})), `${key} strzela przed siebie i pudłuje`);
  }
});

test('celownik działa na wszystkie strony i nie rusza pojazdem', () => {
  const moved = [{}, { aimX: -20, aimY: 5 }].map((aim) => {
    const state = onStraight(['jeep', 'tank'], 30, 15);
    run(state, 60, () => [{ gas: 1, ...aim }]);
    return [state.racers[0]!.x, state.racers[0]!.y];
  });
  assert.deepEqual(moved[0], moved[1]);
  // Rywal jedzie z tyłu, a kule i tak go dosięgają.
  const state = onStraight(['kitchen', 'jeep'], 12, 15);
  const events = run(state, 90, () => [{ gas: 1 }, { gas: 1, ...at(state, 1, 0), use: true }]);
  assert.ok(events.some((e) => e.type === 'shot' && e.player === 1 && e.victim === 0));
});

test('karabinek zwalnia i w końcu przebija gumę, a od czołgu kule się odbijają', () => {
  const soft = onStraight(['jeep', 'kitchen'], 12, 15);
  const events = run(soft, 90, (i) => [{ gas: 1, use: i === 0, ...at(soft, 0, 1) }, { gas: 1 }]);
  assert.equal(events.filter((e) => e.type === 'shot').length, RULES.gun.shots);
  assert.ok(events.some((e) => e.type === 'knock' && e.player === 1 && e.by === 0 && e.cause === 'gun'));
  assert.equal(soft.racers[0]!.hits, 1);
  const hard = onStraight(['jeep', 'tank'], 12, 15);
  const bounced = run(hard, 90, (i) => [{ gas: 1, use: i === 0, ...at(hard, 0, 1) }, { gas: 1 }]);
  assert.ok(bounced.every((e) => e.type !== 'knock'));
  assert.ok(bounced.some((e) => e.type === 'shot' && e.armour));
});

test('celny strzał zabiera rywalowi niezapisane punkty i połowę daje strzelcowi', () => {
  for (const hit of [true, false]) {
    const state = onStraight(['tank', 'jeep'], 15);
    Object.assign(state.racers[1]!, { pot: 1000, mult: 2, linkUntil: 1e9 });
    const events = run(state, 30, (i) => [{ use: i === 0, ...(hit ? at(state, 0, 1) : { aimX: -20 }) }]);
    assert.equal(events.some((e) => e.type === 'knock' && e.cause === 'cannon'), hit);
    assert.equal(events.some((e) => e.type === 'lost' && e.player === 1 && e.by === 0 && e.points === 2000 && e.taken === 1000), hit);
    assert.deepEqual([state.racers[0]!.score, atStake(state.racers[1]!)], hit ? [1000, 0] : [0, 2000]);
  }
});

test('wyciąg dociąga do rywala, a jego hamuje', () => {
  const plain = onStraight(['tow', 'jeep'], 18, 18);
  const pulled = onStraight(['tow', 'jeep'], 18, 18);
  run(plain, 80, () => [{ gas: 1 }, { gas: 1 }]);
  const events = run(pulled, 80, (i) => [{ gas: 1, use: i === 0, ...at(pulled, 0, 1, 0.3) }, { gas: 1 }]);
  assert.ok(events.some((e) => e.type === 'hooked' && e.victim === 1));
  assert.ok(pulled.racers[0]!.travel > plain.racers[0]!.travel + 3);
  assert.ok(pulled.racers[1]!.travel < plain.racers[1]!.travel - 3);
});

test('rakieta wybucha w wycelowanym punkcie, wyrzuca rywala w powietrze, a strzelca nie rusza', () => {
  const state = onStraight(['launcher', 'jeep'], 25);
  const goal = { x: state.racers[1]!.x + 1, y: state.racers[1]!.y + 1 };
  const events = run(state, 150, (i) => [{ use: i === 0, aimX: goal.x - state.racers[0]!.x, aimY: goal.y - state.racers[0]!.y }]);
  assert.ok(events.some((e) => e.type === 'knock' && e.player === 1 && e.cause === 'rocket'));
  assert.ok(events.some((e) => e.type === 'land' && e.player === 1));
  assert.ok(!events.some((e) => e.type === 'knock' && e.player === 0));
});

test('trafiony nie kręci bączka, trochę zwalnia i cały czas kieruje', () => {
  for (const [key, gap] of [['tank', 15], ['launcher', 25], ['jeep', 12]] as const) {
    const turned = [-1, 1].map((steer) => {
      const state = onStraight([key, 'kitchen'], gap, 16);
      const prey = state.racers[1]!;
      let speed = 0;
      let after = -1;
      let most = 0;
      for (let i = 0; i < 200 && (after < 0 || i <= after + 60); i++) {
        const events = run(state, 1, () => [{ gas: 1, use: i === 0, ...at(state, 0, 1, key === 'launcher' ? 0.9 : 0.2) }, { gas: 1, steer: after < 0 ? 0 : steer }]);
        assert.ok(!events.some((e) => e.type === 'spin'), key);
        if (after < 0 && events.some((e) => e.type === 'knock' && e.player === 1)) {
          after = i;
          assert.ok(speedOf(prey) > speed * 0.6 && speedOf(prey) < speed, `${key}: ${speed} -> ${speedOf(prey)}`);
        } else if (after < 0) speed = speedOf(prey);
        if (after >= 0 && i === after + 60) most = prey.hx * TRACK.marks[prey.at]!.ty - prey.hy * TRACK.marks[prey.at]!.tx;
      }
      assert.ok(after >= 0, `${key} nie trafił`);
      return most;
    });
    assert.ok(Math.abs(turned[0]! - turned[1]!) > 0.1, `${key}: kierownica nie działa, ${turned}`);
  }
});

test('rakieta za rywalem nie skręca', () => {
  const state = onStraight(['launcher', 'jeep'], 25);
  const aim = at(state, 0, 1);
  Object.assign(state.racers[1]!, { vx: state.racers[1]!.hx * 15, vy: state.racers[1]!.hy * 15 });
  const events = run(state, 100, (i) => [{ use: i === 0, ...aim }, { gas: 1 }]);
  assert.ok(events.some((e) => e.type === 'rocket'));
  assert.ok(!events.some((e) => e.type === 'knock'));
});

test('grochówka zostaje tam, gdzie spadła, i ślizga się na niej następny, ale nie kucharz', () => {
  const state = onStraight(['jeep', 'kitchen'], 26);
  const events = run(state, 200, (i) => [{ gas: i > 40 ? 1 : 0 }, { use: i === 0, ...at(state, 1, 0), aimX: (state.racers[0]!.x - state.racers[1]!.x) / 2, gas: i > 60 ? -1 : 0 }]);
  assert.equal(events.filter((e) => e.type === 'splash').length, RULES.soup.throws);
  assert.equal(events.filter((e) => e.type === 'knock' && e.player === 0 && e.cause === 'soup').length, 1);
  assert.ok(!events.some((e) => e.type === 'knock' && e.player === 1));
});

test('kartofel w rurze gasi silnik na chwilę, a czołgowi nic nie robi', () => {
  const race = (key: VehicleKey, use: boolean) => {
    const state = onStraight(['bike', key], 12, 15);
    const events = run(state, 70, (i) => [{ gas: 1, use: use && i === 0, ...at(state, 0, 1, 0.25) }, { gas: 1 }]);
    return { events, speed: speedOf(state.racers[1]!) };
  };
  assert.ok(race('jeep', true).events.some((e) => e.type === 'choke' && !e.armour));
  assert.ok(race('jeep', true).speed < race('jeep', false).speed - 4);
  assert.ok(race('tank', true).events.some((e) => e.type === 'choke' && e.armour));
  assert.ok(race('tank', true).speed > race('tank', false).speed - 0.5);
});

test('odrzut armaty pcha czołg w przeciwną stronę, niż strzelił', () => {
  const speed = (aimed: number) => {
    const state = onStraight(['tank', 'jeep'], 40, 10);
    const r = state.racers[0]!;
    run(state, 2, (i) => [{ use: i === 0, aimX: r.hx * aimed, aimY: r.hy * aimed }]);
    return r.vx * r.hx + r.vy * r.hy;
  };
  assert.ok(speed(-30) > speed(30) + RULES.cannon.kick);
});

test('czołg taranuje z rozpędu, a powoli tylko przepycha', () => {
  for (const speed of [15, 4]) {
    const state = onStraight(['tank', 'jeep'], 8, 0);
    const [tank] = state.racers;
    Object.assign(tank!, { vx: tank!.hx * speed, vy: tank!.hy * speed });
    const events = run(state, 100, () => [{ gas: speed > 5 ? 1 : speedOf(tank!) < 4 ? 0.3 : 0 }, {}]);
    assert.equal(events.some((e) => e.type === 'knock' && e.player === 1 && e.cause === 'ram'), speed > 5, `${speed}`);
    assert.ok(events.some((e) => e.type === 'bump'));
  }
});

test('cięższy i szybszy przepycha lżejszego i zabiera mu część niezapisanych punktów', () => {
  const state = onStraight(['tow', 'bike'], 3.5, 16);
  const [tow, bike] = state.racers;
  Object.assign(tow!, { vx: tow!.hx * 21, vy: tow!.hy * 21 });
  Object.assign(bike!, { pot: 1000, mult: 2, linkUntil: 1e9 });
  const events = run(state, 40, () => [{ gas: 1 }, {}], YARD);
  const lost = events.filter((e) => e.type === 'lost');
  assert.equal(lost.length, 1, 'jedno zderzenie, jedna kradzież');
  assert.ok(lost[0]!.type === 'lost' && lost[0]!.player === 1 && lost[0]!.by === 0 && lost[0]!.taken === Math.round(2000 * RULES.shove.steal));
  assert.equal(tow!.score, Math.round(2000 * RULES.shove.steal));
  assert.ok(events.some((e) => e.type === 'bump' && e.player === 0 && e.other === 1));
  assert.ok(bike!.health < tow!.health && tow!.health < 1, `${bike!.health} ${tow!.health}`);
});

test('rozbity pojazd jedzie wolniej, a po drodze odpada z niego blacha', () => {
  const speed = (health: number) => {
    const state = onStraight(['jeep', 'bike'], 200, 10);
    state.racers[0]!.health = health;
    run(state, 400, () => [{ gas: 1 }], YARD);
    return speedOf(state.racers[0]!);
  };
  assert.ok(speed(1) > speed(0.5) + 0.4 && speed(0.5) > speed(0.1) + 0.4, `${speed(1)} ${speed(0.5)} ${speed(0.1)}`);
  assert.deepEqual([1, 0.6, 0.2, 0].map((health) => stageOf({ health } as Racer)), [0, 1, 2, 3]);
});

/** Rozbija pojazd pierwszego gracza o wał. */
function wrecked(others: VehicleKey[] = ['jeep', 'jeep']): { state: RallyState; events: GameEvent[] } {
  const state = onStraight(['jeep', ...others], 60, 20);
  const r = state.racers[0]!;
  Object.assign(r, pointAt(TRACK, r.travel, 8.6), { health: 0.001, score: 1234, pot: 500, linkUntil: 1e9, vx: r.vx - r.hy * 12, vy: r.vy + r.hx * 12 });
  const events = run(state, 20, () => []);
  return { state, events };
}

test('z wraka zostają zapisane punkty, ale nie ma premii za metę', () => {
  const { state, events } = wrecked();
  const r = state.racers[0]!;
  assert.equal(events.filter((e) => e.type === 'wreck').length, 1);
  assert.ok(r.wreckedAt > 0 && !inRace(r));
  assert.equal(totalsOf(state)[0], 1234);
  assert.equal(roadOf(state)[0], 3, 'wrak jest na drodze ostatni');
  // Leży za wałem, więc nikomu nie blokuje drogi.
  const far = Math.min(...TRACK.marks.map((m) => Math.hypot(m.x - r.wreckX, m.y - r.wreckY)));
  assert.ok(far > TRACK.half + TRACK.verge, `${far}`);
  const [x, y] = [r.x, r.y];
  run(state, 30, () => [{ gas: 1, steer: 1 }]);
  assert.deepEqual([r.x, r.y], [x, y]);
});

test('kto nie dojechał do mety, dostaje tylko taką część premii, jaką część drogi przejechał', () => {
  const state = onStraight(['jeep', 'tank', 'bike'], 0, 0);
  const all = RULES.laps * TRACK.length;
  Object.assign(state.racers[0]!, { travel: all, finishedAt: state.tick });
  state.racers[1]!.travel = all / 2;
  state.racers[2]!.travel = 0;
  assert.deepEqual(totalsOf(state), [RULES.points.finish[0], Math.round(RULES.points.finish[1]! / 2), 0]);
});

test('gdy wszyscy dojechali albo się rozbili, wyścig się kończy', () => {
  const state = onStraight(['jeep', 'jeep'], 20, 10);
  state.racers[0]!.finishedAt = state.tick;
  Object.assign(state.racers[1]!, { health: 0 });
  run(state, 2, () => []);
  assert.equal(state.phase, 'over');
});

test('stanowiska dział stoją za wałem, a z któregoś sięga się do każdego miejsca trasy', () => ALL.forEach((_, course) => {
  const { posts, reach, marks, half, verge, goal, end, step: gap } = trackOf(course);
  for (const p of posts) assert.ok(marks.every((m) => Math.hypot(m.x - p.x, m.y - p.y) > half + verge + 4), `trasa ${course}: ${p.x},${p.y}`);
  // Za metą nikt już do nikogo nie strzela.
  const used = marks.filter((_, i) => !end || i * gap <= goal || i * gap >= end);
  for (const m of used) assert.ok(posts.some((p) => Math.hypot(m.x - p.x, m.y - p.y) < reach - 5), `trasa ${course}: ${m.x},${m.y}`);
}));

test('na każdej trasie jest skąd spaść, a naprawa, start i wyrwy są tam, gdzie mają sens', () => ALL.forEach((course, i) => {
  const track = trackOf(i);
  const at = (meters: number) => Math.round((((meters % track.length) + track.length) % track.length) / track.step) % track.marks.length;
  assert.ok(track.marks.some((m) => m.left || m.right), `trasa ${i} ma wszędzie wał`);
  for (let meters = -24; meters < 12; meters += 2) for (const side of [-1, 1]) assert.ok(!isOpen(track, at(meters), side), `trasa ${i}: przepaść na starcie`);
  for (const p of track.pits) for (const by of [-4, 0, 4]) assert.ok(!isOpen(track, at(p.meters + by), p.side), `trasa ${i}: naprawa nad przepaścią`);
  for (const [meters, side, r] of course.mud) if (Math.abs(side) > track.half) assert.ok(!isOpen(track, at(meters), side), `trasa ${i}: błoto ${meters} m wisi nad przepaścią, promień ${r}`);
  for (const g of track.gaps) {
    for (let meters = g.from - 14; meters < g.to + 14; meters += 2) for (const side of [-1, 1]) assert.ok(isOpen(track, at(meters), side), `trasa ${i}: obok wyrwy jest wał`);
    // Za progiem skoczni na mecie hopki nie ma, bo wyrzuca sam próg.
    if (g.from !== track.goal) assert.ok(track.ramps.some((ramp) => ramp < g.from && g.from - ramp < 1), `trasa ${i}: wyrwa bez hopki`);
  }
}));

/** Jeden pojazd jedzie w tym miejscu trasy z taką prędkością, a drugi stoi daleko. */
function placed(course: number, meters: number, side: number, speed: number, key: VehicleKey = 'jeep'): { state: RallyState; track: Track; me: Racer } {
  const track = trackOf(course);
  const state = createRally(track, 2, 1, course);
  step(state, [key, 'jeep' as const].map((k) => ({ ...IDLE_INPUT, pick: kind(k), use: true })), track);
  while (state.phase !== 'race') step(state, [], track);
  state.racers.forEach((r, i) => {
    r.travel = i ? 5 : meters;
    r.at = Math.round(r.travel / track.step) % track.marks.length;
    const m = track.marks[r.at]!;
    Object.assign(r, pointAt(track, r.travel, i ? 0 : side), { side: i ? 0 : side, hx: m.tx, hy: m.ty, vx: i ? 0 : m.tx * speed, vy: i ? 0 : m.ty * speed });
  });
  return { state, track, me: state.racers[0]! };
}

test('kto wyjedzie za krawędź urwiska, ten spada, traci niezapisane punkty i czas, a potem wraca na środek drogi', () => {
  const { state, track, me } = placed(1, 270, -7, 14);
  Object.assign(me, { pot: 900, mult: 2, linkUntil: state.tick + 500, vx: me.vx + track.marks[me.at]!.ty * 12, vy: me.vy - track.marks[me.at]!.tx * 12 });
  const events = run(state, 60, () => [{}, {}], track);
  assert.ok(events.some((e) => e.type === 'fall' && e.player === 0 && e.by === 0));
  assert.ok(events.some((e) => e.type === 'lost' && e.points >= 1800 && e.taken === 0));
  assert.ok(isDown(me) && me.health < 1 && me.pot === 0);
  const { travel } = me;
  const back = run(state, RULES.fall.ticks, () => [{}, {}], track);
  assert.ok(back.some((e) => e.type === 'back' && e.player === 0));
  assert.ok(!isDown(me) && inRace(me));
  assert.ok(Math.abs(me.side) < 2 && me.travel < travel + 12, `${me.side} ${me.travel - travel}`);
});

test('po drugiej stronie tego samego miejsca wał dalej trzyma', () => {
  const { state, track, me } = placed(1, 270, 8.8, 14);
  Object.assign(me, { vx: me.vx - track.marks[me.at]!.ty * 12, vy: me.vy + track.marks[me.at]!.tx * 12 });
  const events = run(state, 40, () => [{}, {}], track);
  assert.ok(events.some((e) => e.type === 'crash') && !events.some((e) => e.type === 'fall'));
  assert.ok(me.side <= edgeAt(track, me.at, 1));
});

test('wyrwę przeskakuje się z rozpędu, a kto jedzie za wolno, ten wpada i wraca już za nią', () => {
  for (const course of [2, 3, 7, 8]) {
    const [gap] = trackOf(course).gaps;
    for (const key of ['jeep', 'tank', 'bike'] as const) {
      const fast = placed(course, gap!.from - 6, 0, 18, key);
      assert.ok(!run(fast.state, 90, () => [{ gas: 1 }, {}], fast.track).some((e) => e.type === 'fall' && e.player === 0), `${course} ${key}`);
      assert.ok(fast.me.travel > gap!.to);
    }
    const slow = placed(course, gap!.from - 6, 0, 8);
    const events = run(slow.state, RULES.fall.ticks + 80, () => [{}, {}], slow.track);
    assert.ok(events.some((e) => e.type === 'fall' && e.player === 0));
    assert.ok(slow.me.travel > gap!.to && !gapAt(slow.track, slow.me.travel) && inRace(slow.me));
  }
});

const DESCENT = COURSES.findIndex((c) => c.leap);
const isOver = (state: RallyState): boolean => state.phase === 'over';

test('góry są tylko tam, gdzie mają być, a droga nigdzie nie staje dęba', () => ALL.forEach((course, i) => {
  const { marks, end, step: gap, goal } = trackOf(i);
  if (!course.hills) return assert.ok(marks.every((m) => m.high === 0 && m.slope === 0), `trasa ${i} miała być płaska`);
  // Za progiem skoczni jest już stromy zeskok.
  const road = marks.map((m, k) => ({ ...m, meters: k * gap })).filter((m) => !end || m.meters < goal - gap);
  for (const m of road) assert.ok(Math.abs(m.slope) < 0.45, `trasa ${i}, ${m.meters} m: ${m.slope}`);
  if (!end) assert.ok(Math.abs(marks[0]!.high - marks.at(-1)!.high) < 0.2, `trasa ${i} nie schodzi się wysokością`);
}));

test('z góry pojazd rozpędza się szybciej, a pod górę wolniej niż po płaskim', () => {
  const after = (course: number, meters: number) => {
    const { state, track, me } = placed(course, meters, 0, 12);
    const slope = slopeAt(track, meters);
    run(state, 40, () => [{ gas: 1 }, {}], track);
    return { slope, speed: speedOf(me) };
  };
  const hairpins = COURSES.findIndex((c) => c.hills && !c.leap);
  const steepest = Math.max(...trackOf(DESCENT).marks.map((m, k) => (k * trackOf(DESCENT).step < 1300 && !m.left && !m.right ? -m.slope : 0)));
  const at = trackOf(DESCENT).marks.findIndex((m) => !m.left && !m.right && -m.slope === steepest) * trackOf(DESCENT).step;
  const [flat, down, up] = [after(0, 30), after(DESCENT, at), after(hairpins, 110)];
  assert.ok(down.slope < -0.05 && up.slope > 0.02 && flat.slope === 0);
  assert.ok(down.speed > flat.speed + 0.3 && up.speed < flat.speed - 0.1, `z góry ${down.speed}, płasko ${flat.speed}, pod górę ${up.speed}`);
});

test('szybki wylatuje na szczycie w powietrze, a wolny go przejeżdża', () => {
  const tops = COURSES.flatMap((c, i) => (c.hills ? [i] : [])).map((i) => {
    const track = trackOf(i);
    let [best, drop] = [0, 0];
    for (let m = 40; m < track.goal - 60 && m < track.length - 40; m += track.step) {
      const by = slopeAt(track, m) - slopeAt(track, m + 8);
      if (by > drop) [best, drop] = [m, by];
    }
    return [i, best] as const;
  });
  for (const [course, top] of tops) {
    const jumps = (speed: number) => {
      const { state, track } = placed(course, top - 8, 0, speed);
      return run(state, 90, () => [{ gas: speed > 15 ? 1 : 0 }, {}], track).some((e) => e.type === 'jump' && e.player === 0);
    };
    assert.ok(jumps(24), `trasa ${course}, szczyt na ${top} m: szybki nie wyleciał`);
    assert.ok(!jumps(7), `trasa ${course}, szczyt na ${top} m: wolny wyleciał`);
  }
});

test('meta Zjazdu to skocznia: próg kończy wyścig, a za długi skok są punkty', () => {
  const track = trackOf(DESCENT);
  const leapOf = (speed: number) => {
    const { state, me } = placed(DESCENT, track.goal - 20, 0, speed);
    const { score } = me;
    const events = run(state, 400, () => [{ gas: 1 }, {}], track);
    const flown = events.find((e) => e.type === 'flown' && e.player === 0);
    assert.ok(flown?.type === 'flown', `przy ${speed} m/s nie wylądował`);
    assert.ok(events.some((e) => e.type === 'finish' && e.player === 0) && me.finishedAt >= 0);
    assert.ok(!events.some((e) => e.type === 'fall' && e.player === 0) && me.z === 0);
    assert.ok(me.flown === flown.meters && me.score - score >= flown.points);
    return flown;
  };
  const [short, long] = [leapOf(12), leapOf(26)];
  assert.ok(long.meters > short.meters + 8 && long.points > short.points, `${short.meters} ${long.meters}`);
  assert.ok(highAt(track, track.goal) > highAt(track, track.goal + 60) + 5);
});

test('kto jeszcze leci ze skoczni, na tego wyścig czeka', () => {
  const track = trackOf(DESCENT);
  const { state, me } = placed(DESCENT, track.goal - 3, 0, 24);
  run(state, 20, () => [{ gas: 1 }, {}], track);
  assert.ok(me.flown === 0 && me.z > 0);
  state.phaseEndsAt = state.tick;
  run(state, 1, () => [{ gas: 1 }, {}], track);
  assert.ok(!isOver(state));
  run(state, 400, () => [{ gas: 1 }, {}], track);
  assert.ok(isOver(state) && me.flown > 0);
});

test('dobry bot widzi przepaść po wewnętrznej, więc nie spada częściej od zwykłego', () => {
  const falls = [0, 0];
  for (let seed = 1; seed <= 6; seed++) {
    const track = trackOf(1);
    const state = createRally(track, 4, seed * 7919, 1);
    const minds = state.racers.map((r) => createBot(BOT_SKILLS[r.id < 2 ? 'hard' : 'normal'], seed + r.id * 31));
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id, track)), track);
      for (const e of state.events) if (e.type === 'fall') falls[e.player < 2 ? 0 : 1]!++;
    }
  }
  assert.ok(falls[0]! <= falls[1]! + 3, `${falls}`);
});

test('kto zepchnie rywala w przepaść, dostaje punkty, a spadającego nic już nie trafia', () => {
  const { state, track, me } = placed(1, 270, -6.6, 12);
  const rival = state.racers[1]!;
  Object.assign(rival, pointAt(track, 270, -3.4), { vehicle: kind('tank'), travel: 270, at: me.at, side: -3.4, hx: me.hx, hy: me.hy, vx: me.vx + track.marks[me.at]!.ty * 9, vy: me.vy - track.marks[me.at]!.tx * 9 });
  const events = run(state, 40, () => [{}, {}], track);
  const fall = events.find((e) => e.type === 'fall' && e.player === 0);
  assert.ok(fall && fall.type === 'fall' && fall.by === 1);
  assert.ok(rival.score >= RULES.fall.prize && rival.hits >= 1 && me.struck >= 1);
  const { x, y } = me;
  Object.assign(rival, { x, y, z: 0, vx: 0, vy: 0 });
  assert.ok(!run(state, 3, () => [{}, {}], track).some((e) => (e.type === 'bump' || e.type === 'knock') && 'player' in e));
});

test('boty dojeżdżają na każdej trasie i na każdej czasem z niej wypadają', () => {
  COURSES.forEach((_, course) => {
    const track = trackOf(course);
    let [done, falls] = [0, 0];
    for (const seed of [3, 11, 27]) {
      const state = createRally(track, 6, seed, course);
      const minds = state.racers.map((r) => createBot(BOT_SKILLS.normal, seed + r.id * 31));
      while (state.phase !== 'over') {
        step(state, minds.map((mind, id) => botInput(mind, state, id, track)), track);
        falls += state.events.filter((e) => e.type === 'fall').length;
      }
      done += state.racers.filter((r) => r.finishedAt >= 0).length;
      for (const r of state.racers) assert.ok(Number.isFinite(r.x + r.y + r.travel));
    }
    assert.ok(done >= 3, `trasa ${course}: dojechało ${done} z 18`);
    if (course) assert.ok(falls > 0, `trasa ${course}: nikt nie spadł`);
  });
});

test('trasa zależy od ziarna i z czasem trafia się każda', () => {
  const seen = (players: number) => [...new Set(Array.from({ length: 60 }, (_, seed) => RALLY.create(players, seed).course))].sort();
  assert.deepEqual(seen(4), COURSES.map((_, i) => i));
  // Powyżej ośmiu osób są te same trasy, tylko większe, i nikt na starcie nie stoi na nikim.
  assert.deepEqual(seen(9), COURSES.map((_, i) => i + COURSES.length));
  for (let seed = 0; seed < 12; seed++) {
    const { racers, course } = RALLY.create(16, seed);
    racers.forEach((r, i) => assert.ok(Math.abs(r.side) < trackOf(course).half - 1 && racers.slice(i + 1).every((o) => Math.hypot(o.x - r.x, o.y - r.y) > 3.5), `ziarno ${seed}`));
  }
  assert.equal(RALLY.create(4, 7).course, RALLY.create(4, 7).course);
});

test('kto odpadł, siada do działa: lufa jedzie powoli, pocisk leci długo, a trafienie płaci', () => {
  const { state } = wrecked();
  const [r, prey] = [state.racers[0]!, state.racers[1]!];
  run(state, RULES.wreck.ticks + RULES.mortar.move + 2, () => []);
  assert.ok(r.post >= 0);
  assert.deepEqual({ x: r.x, y: r.y }, TRACK.posts[r.post]);
  assert.equal(r.charge < 1, true, 'pierwszy strzał też trzeba załadować');
  // Rywal stoi w miejscu, a działo musi do niego najpierw dojechać.
  const target = TRACK.marks.findIndex((m) => Math.hypot(m.x - r.x - r.aimX, m.y - r.y - r.aimY) > 30 && Math.hypot(m.x - r.x, m.y - r.y) < 60 && Math.hypot(m.x - r.x, m.y - r.y) > 20);
  const m = TRACK.marks[target]!;
  Object.assign(prey, { x: m.x, y: m.y, at: target, travel: target * TRACK.step, vx: 0, vy: 0 });
  const aim = { aimX: m.x - r.x, aimY: m.y - r.y };
  const off = () => Math.hypot(aim.aimX - r.aimX, aim.aimY - r.aimY);
  const start = off();
  run(state, 30, () => [aim]);
  assert.ok(Math.abs(start - off() - RULES.mortar.turn / 2) < 0.5, `${start} ${off()}`);
  run(state, 400, () => [aim]);
  assert.ok(off() < 0.01 && r.charge === 1);
  const score = r.score;
  const health = prey.health;
  const shot = run(state, 1, () => [{ ...aim, use: true }]);
  assert.ok(shot.some((e) => e.type === 'mortar'));
  const flight = flightOf(Math.hypot(aim.aimX, aim.aimY));
  assert.ok(flight > 80, `${flight} ticków lotu`);
  assert.equal(run(state, flight - 1, () => [aim]).some((e) => e.type === 'boom'), false);
  const hit = run(state, 3, () => [aim]);
  assert.ok(hit.some((e) => e.type === 'knock' && e.player === 1 && e.by === 0 && e.cause === 'mortar'));
  assert.equal(r.score, score + RULES.mortar.prize);
  assert.ok(prey.health < health);
});

test('przy dziale klawisz skrętu zmienia stanowisko, po jednym na wciśnięcie', () => {
  const { state } = wrecked();
  const r = state.racers[0]!;
  run(state, RULES.wreck.ticks + RULES.mortar.move + 2, () => []);
  const from = r.post;
  const n = TRACK.posts.length;
  run(state, 200, () => [{ steer: 1 }]);
  assert.equal(r.post, (from + 1) % n);
  run(state, 2, () => []);
  run(state, 2, () => [{ steer: -1 }]);
  assert.equal(r.post, from);
});

/** Miejsce na pojeździe: tyle metrów do przodu od środka i tyle w prawo. */
const on = (r: Racer, ahead: number, right: number) => ({ x: r.x + r.hx * ahead - r.hy * right, y: r.y + r.hy * ahead + r.hx * right });
/** Celownik na wskazanym miejscu pojazdu rywala. */
const aimOn = (state: RallyState, from: number, to: number, ahead: number, right: number): Partial<Input> => {
  const [a, p] = [state.racers[from]!, on(state.racers[to]!, ahead, right)];
  return { aimX: p.x - a.x, aimY: p.y - a.y };
};

test('pojazd to cztery duże rogi z kołami i broń na środku, bez żadnych przerw', () => {
  const [jeep, tank] = onStraight(['jeep', 'tank']).racers as [Racer, Racer];
  const part = (r: Racer, ahead: number, right: number) => {
    const p = on(r, ahead, right);
    return partAt(r, p.x, p.y);
  };
  assert.deepEqual([part(jeep, 1, -0.8), part(jeep, 1, 0.8), part(jeep, -1, -0.8), part(jeep, -1, 0.8), part(jeep, 0, 0)], [0, 1, 2, 3, WEAPON]);
  assert.deepEqual([part(jeep, 0.1, -0.7), part(jeep, -0.1, 0.7)], [0, 3], 'róg zaczyna się zaraz za środkiem');
  assert.deepEqual([part(tank, 1, -0.8), part(tank, -1, -0.8), part(tank, 1, 0.8), part(tank, -1, 0.8)], [0, 0, 1, 1], 'czołg ma tylko dwie gąsienice');
});

test('kilka kul w ten sam róg urywa koło, w środek psuje broń, a rozrzucone po całym pojeździe nic nie urywają', () => {
  for (const [ahead, right, want] of [[-0.9, 0.9, 3], [-0.9, -0.9, 2], [0, 0, WEAPON]] as const) {
    const state = onStraight(['jeep', 'tow']);
    const events = run(state, 5 * RULES.gun.chips + 2, () => [{ ...aimOn(state, 0, 1, ahead, right), use: true }]);
    assert.deepEqual(events.filter((e) => e.type === 'part'), [{ type: 'part', player: 1, by: 0, part: want }]);
    assert.equal(state.racers[1]!.part, want);
  }
  const state = onStraight(['jeep', 'tow']);
  run(state, 34, (t) => [{ ...aimOn(state, 0, 1, -0.9, t % 10 < 5 ? 0.9 : -0.9), use: true }]);
  assert.equal(state.racers[1]!.part, -1);
});

test('rakieta i armata od razu urywają najbliższe koło, a armata w sam środek psuje broń', () => {
  for (const [key, right, want] of [['launcher', 1, 3], ['launcher', -1, 2], ['tank', 1, 3], ['tank', -1, 2], ['tank', 0, WEAPON]] as const) {
    const state = onStraight([key, 'jeep']);
    const events = run(state, 40, (t) => [t ? {} : { ...aimOn(state, 0, 1, -0.8, right), use: true }]);
    assert.equal(events.find((e) => e.type === 'part')?.part, want, `${key} ${right}`);
  }
  // Kartofel i grochówka niczego nie urywają.
  for (const key of ['bike', 'kitchen'] as const) {
    const state = onStraight([key, 'jeep']);
    assert.ok(!run(state, 90, () => [{ ...at(state, 0, 1), use: true }]).some((e) => e.type === 'part'), key);
  }
});

test('bez koła pojazd zwalnia i sam ściąga w stronę brakującego, a kontra go prostuje', () => {
  const ride = (part: number, steer = 0, key: VehicleKey = 'jeep') => {
    const state = onStraight([key, 'jeep'], 200, 15);
    state.racers[0]!.part = part;
    run(state, 50, () => [{ gas: 1, steer }], YARD);
    const [me] = state.racers as [Racer];
    const m = TRACK.marks[0]!;
    return { turned: m.tx * me.hy - m.ty * me.hx, speed: speedOf(me) };
  };
  const whole = ride(-1);
  assert.ok(Math.abs(whole.turned) < 0.02);
  for (const key of ['jeep', 'bike', 'tank'] as const) {
    assert.ok(ride(0, 0, key).turned < -0.08, `${key} ściąga w lewo`);
    assert.ok(ride(1, 0, key).turned > 0.08, `${key} ściąga w prawo`);
  }
  assert.ok(ride(2).speed < whole.speed - 0.5);
  assert.ok(Math.abs(ride(3, -RULES.parts.pull).turned) < 0.03);
  assert.deepEqual(ride(WEAPON), whole, 'popsuta broń nie szkodzi jeździe');
});

test('popsuta broń ładuje się dwa razy dłużej i strzela krzywo', () => {
  const load = (part: number) => {
    const state = onStraight(['launcher', 'jeep'], 60);
    Object.assign(state.racers[0]!, { part, charge: 0 });
    run(state, 120, () => []);
    return state.racers[0]!.charge;
  };
  assert.ok(Math.abs(load(-1) / load(WEAPON) - RULES.parts.reload) < 1e-6);
  const spread = (part: number) => {
    const state = onStraight(['jeep', 'tow'], 30);
    state.racers[0]!.part = part;
    const shots = run(state, 60, () => [{ ...at(state, 0, 1), use: true }]).flatMap((e) => (e.type === 'shot' ? [e] : []));
    return shots.filter((e) => e.victim === 1).length / shots.length;
  };
  assert.equal(spread(-1), 1);
  assert.ok(spread(WEAPON) > 0.1 && spread(WEAPON) < 0.9, `trafia ${spread(WEAPON)}`);
});

test('naraz psuje się jedna rzecz, a naprawia ją przejazd przez punkt przy drodze', () => {
  const state = onStraight(['launcher', 'jeep']);
  const [, prey] = state.racers as [Racer, Racer];
  prey.part = 0;
  assert.ok(!run(state, 40, (t) => [t ? {} : { ...aimOn(state, 0, 1, -0.8, 1), use: true }]).some((e) => e.type === 'part'));
  assert.equal(prey.part, 0);
  assert.equal(TRACK.pits.length, 2);
  for (const pit of TRACK.pits) {
    const fresh = onStraight(['jeep', 'jeep'], 100);
    const [me] = fresh.racers as [Racer];
    Object.assign(me, { part: 3, travel: pit.meters, side: 0, at: Math.round(pit.meters / TRACK.step) % TRACK.marks.length, ...pointAt(TRACK, pit.meters, 0) });
    assert.ok(!run(fresh, 3, () => []).some((e) => e.type === 'fixed'), 'środkiem drogi się nie naprawi');
    assert.ok(isLame(me));
    Object.assign(me, pointAt(TRACK, pit.meters, pit.side - 2));
    assert.deepEqual(run(fresh, 3, () => []).filter((e) => e.type === 'fixed'), [{ type: 'fixed', player: 0 }]);
    assert.equal(me.part, -1);
  }
});

test('bot bez koła zjeżdża do naprawy', () => {
  const state = onStraight(['jeep', 'jeep'], 300);
  state.racers[0]!.part = 1;
  const mind = createBot(BOT_SKILLS.normal, 5);
  for (let t = 0; t < 40 * 60 && state.racers[0]!.part >= 0; t++) step(state, [botInput(mind, state, 0, TRACK)], TRACK);
  assert.equal(state.racers[0]!.part, -1);
  assert.ok(state.racers[0]!.travel < TRACK.pits[0]!.meters + 10, 'już przy pierwszym punkcie');
});

test('w tunelu za kimś jedzie się szybciej', () => {
  const speed = (gap: number) => {
    const state = onStraight(['jeep', 'bike'], gap, 22);
    for (let i = 0; i < 60; i++) step(state, [{ ...IDLE_INPUT, gas: 1 }, { ...IDLE_INPUT, gas: 1 }], YARD);
    return speedOf(state.racers[0]!);
  };
  assert.ok(speed(8) > speed(60) + 0.8, `${speed(8)} ${speed(60)}`);
});

test('kto nie driftuje, ten przegrywa z tym, kto driftuje', () => {
  for (let seed = 1; seed <= 3; seed++) {
    const state = createRally(TRACK, 2, seed);
    const minds = [createBot(BOT_SKILLS.normal, seed), createBot({ ...BOT_SKILLS.normal, slide: 0 }, seed + 40)];
    minds.forEach((m) => (m.pick = kind('jeep')));
    while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id, TRACK)), TRACK);
    const [slide, grip] = totalsOf(state);
    assert.ok(slide! > grip!, `bokiem ${slide}, przyczepnie ${grip}`);
  }
});

test('spóźniony strzał leci tam, gdzie gracz celował, gdy klikał', () => {
  const referee = new Referee<RallyState, Input>(RALLY, [true, false, false, false, false], 1, 'normal');
  const order = (input: Partial<Input>) => pack(RALLY.fields, { ...IDLE_INPUT, pick: kind('launcher'), ...input });
  let n = 0;
  const send = (late: number, input: Partial<Input>) => {
    referee.receive(0, referee.state.tick + 1 - late, order(input));
    referee.advance();
    n++;
  };
  while (referee.state.phase !== 'race' && n < 3000) send(0, { use: n % 20 === 0 });
  while (referee.state.racers[0]!.charge < 1 && n < 9000) send(0, { gas: -0.2 });
  send(6, { use: true, aimX: 0, aimY: -20 });
  let shell;
  for (let i = 0; i < 12 && !shell; i++) {
    shell = referee.state.shells.find((s) => s.by === 0);
    if (!shell) send(0, { aimX: 25, aimY: 0 });
  }
  assert.ok(shell, 'rakieta poleciała');
  assert.ok(shell.hy < -0.95, `kierunek ${shell.hx} ${shell.hy}`);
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

test('premia za miejsce na mecie: do ośmiu osób z tabeli, a przy większej grupie rozciągnięta na wszystkich', () => {
  const { finish } = RULES.points;
  for (const players of [5, 8]) for (let place = 1; place <= players; place++) assert.equal(prizeOf(place, players), finish[place - 1]);
  for (const players of [9, 12, 16]) {
    const prizes = Array.from({ length: players }, (_, i) => prizeOf(i + 1, players));
    assert.deepEqual([prizes[0], prizes[players - 1]], [finish[0], 0]);
    for (let i = 1; i < players; i++) assert.ok(prizes[i]! < prizes[i - 1]!, String(prizes));
  }
});

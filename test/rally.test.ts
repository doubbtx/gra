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
import { createRally, IDLE_INPUT, isBoosted, levelOf, placesOf, speedOf, step } from '../src/rally/sim/race.ts';
import { RALLY } from '../src/rally/sim/online.ts';
import { slipOf } from '../src/rally/sim/drive.ts';
import { buildTrack, pointAt } from '../src/rally/sim/track.ts';
import type { GameEvent, Input, Racer, RallyState } from '../src/rally/sim/types.ts';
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

/** Celownik dokładnie tam, gdzie rywal będzie za tyle sekund. */
const at = (state: RallyState, from: number, to: number, wait = 0): Partial<Input> => {
  const [a, b] = [state.racers[from]!, state.racers[to]!];
  return { aimX: b.x + b.vx * wait - a.x, aimY: b.y + b.vy * wait - a.y };
};

/** Pusty plac bez wału, błota i hopek, na którym można kręcić się bez końca. */
const YARD = { ...TRACK, half: 400, mud: [], ramps: [] };

/** Rozpędzony pojazd na placu wchodzi w poślizg w prawo, a `keys` prowadzi go dalej. */
function drift(key: VehicleKey, ticks: number, keys: (r: Racer, tick: number) => Partial<Input>): { state: RallyState; events: GameEvent[] } {
  const state = onStraight([key, 'jeep'], 200, 18);
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    const own = i < 12 ? { steer: 1, gas: 1, drift: true } : keys(state.racers[0]!, i);
    step(state, [{ ...IDLE_INPUT, ...own }], YARD);
    events.push(...state.events.filter((e) => 'player' in e && e.player === 0));
  }
  return { state, events };
}

/** Trzyma podany kąt poślizgu, tak jak człowiek: klawiszem w lewo albo w prawo. */
const keep = (sin: number) => (r: Racer): Partial<Input> => ({ gas: 1, drift: true, steer: slipOf(r).sin < sin ? 1 : -1 });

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

test('spacja ze skrętem zrywa tył, a bez skrętu albo za wolno nie', () => {
  assert.equal(drift('jeep', 20, keep(0.5)).state.racers[0]!.drift, 1);
  const slow = onStraight(['jeep', 'tank'], 30, 5);
  run(slow, 10, () => [{ steer: 1, drift: true }]);
  assert.equal(slow.racers[0]!.drift, 0);
  const straight = onStraight(['jeep', 'tank'], 30, 18);
  run(straight, 10, () => [{ gas: 1, drift: true }]);
  assert.equal(straight.racers[0]!.drift, 0);
});

test('bokiem skręca się ciaśniej niż bez poślizgu', () => {
  for (const { key } of VEHICLES) {
    const heading = (input: (r: Racer) => Partial<Input>) => {
      const state = onStraight([key, 'jeep'], 200, 18);
      let turned = 0;
      for (let i = 0; i < 90; i++) {
        const r = state.racers[0]!;
        const [x, y, v] = [r.vx, r.vy, speedOf(r)];
        step(state, [{ ...IDLE_INPUT, ...input(r) }], YARD);
        turned += (x * r.vy - y * r.vx) / (v * speedOf(r));
      }
      return turned;
    };
    const [plain, sideways] = [heading(() => ({ gas: 1, steer: 1 })), heading((r) => (r.drift ? keep(0.55)(r) : { gas: 1, steer: 1, drift: true }))];
    assert.ok(sideways > plain * 1.2, `${key}: bokiem ${sideways.toFixed(2)}, zwykle ${plain.toFixed(2)}`);
  }
});

test('im dłuższy i czystszy poślizg, tym większe dopalenie', () => {
  const boost = (ticks: number, sin: number) => {
    const { state, events } = drift('jeep', ticks + 30, (r, i) => (i < ticks ? keep(sin)(r) : { gas: 1, steer: -1, drift: slipOf(r).sin > 0.35 }));
    return { level: events.flatMap((e) => (e.type === 'boost' ? [e.level] : [])).at(-1), left: state.racers[0]!.boostUntil - state.tick };
  };
  const levels = [15, 40, 75, 130].map((ticks) => boost(ticks, 0.5).level);
  assert.deepEqual(levels, [0, 1, 2, 3]);
  assert.ok(boost(130, 0.5).left > boost(40, 0.5).left);
  assert.ok(levelOf(drift('jeep', 75, keep(0.12)).state.racers[0]!) < levelOf(drift('jeep', 75, keep(0.5)).state.racers[0]!), 'prawie prosto nic się nie zbiera');
});

test('kto trzyma skręt za długo, ten się obraca i traci dopalenie, a spokojnej wyrzutni to nie grozi', () => {
  for (const { key } of VEHICLES) {
    const { state, events } = drift(key, 150, () => ({ gas: 1, steer: 1, drift: true }));
    const spun = events.some((e) => e.type === 'spin' && e.cause === 'slide');
    assert.equal(spun, key !== 'launcher' && key !== 'tank', key);
    if (spun) assert.ok(!events.some((e) => e.type === 'boost' && e.level > 0), key);
    assert.equal(state.racers[0]!.hits, 0);
  }
});

test('z puszczoną kierownicą poślizg sam trzyma kąt, więc nie trzeba bez przerwy kontrować', () => {
  for (const { key, slide } of VEHICLES) {
    const { state, events } = drift(key, 170, () => ({ gas: 1, drift: true }));
    const r = state.racers[0]!;
    assert.equal(r.drift, 1, key);
    assert.ok(Math.abs(slipOf(r).sin - slide.rest) < 0.12, `${key}: ${slipOf(r).sin.toFixed(2)} zamiast ${slide.rest}`);
    assert.ok(!events.some((e) => e.type === 'spin'), key);
  }
});

test('puszczenie spacji w głębokim poślizgu nie daje pełnej nagrody', () => {
  const left = (sin: number) => {
    const state = onStraight(['jeep', 'tank'], 200, 18);
    const r = state.racers[0]!;
    // Kąt między maską a kierunkiem jazdy ustawiony z ręki.
    const cos = Math.sqrt(1 - sin * sin);
    Object.assign(r, { drift: 1, turbo: 3, hx: r.hx * cos - r.hy * sin, hy: r.hx * sin + r.hy * cos });
    step(state, [{ ...IDLE_INPUT, gas: 1 }], YARD);
    return r.boostUntil - state.tick;
  };
  assert.ok(left(0.2) > 100 && left(0.6) < left(0.2) && left(0.6) > 0 && left(0.8) <= 0, [0.2, 0.6, 0.8].map(left).join(' '));
});

test('kontra przerzuca tył na drugą stronę i zachowuje ładunek', () => {
  const { state, events } = drift('jeep', 110, (r, i) => (i < 60 ? keep(0.5)(r) : { gas: 1, steer: -1, drift: true }));
  assert.ok(events.some((e) => e.type === 'level'));
  assert.equal(state.racers[0]!.drift, -1);
  assert.ok(levelOf(state.racers[0]!) > 0);
});

test('uderzenie w wał kończy poślizg bez nagrody', () => {
  const state = onStraight(['jeep', 'tank'], 30, 20);
  const events = run(state, 90, () => [state.racers[0]!.drift ? keep(0.5)(state.racers[0]!) : { gas: 1, steer: 1, drift: true }]).filter((e) => 'player' in e && e.player === 0);
  const crash = events.findIndex((e) => e.type === 'crash');
  assert.ok(crash >= 0);
  assert.ok(!events.slice(crash).some((e) => e.type === 'boost' && e.level > 0));
});

test('trafia tylko ten, kto wycelował', () => {
  const wait = { jeep: 0, tow: 0.25, launcher: 0.35, bike: 0.3, kitchen: 0.4, tank: 0.2 };
  for (const { key } of VEHICLES) {
    const shoot = (aim: (state: RallyState) => Partial<Input>) => {
      const state = onStraight([key, 'kitchen'], 15, 0);
      // Rywal stoi z boku, więc strzał przed maskę go mija.
      Object.assign(state.racers[1]!, pointAt(TRACK, state.racers[1]!.travel, 5));
      const events = run(state, 90, () => [{ ...aim(state), use: state.racers[0]!.charge >= 1 }]);
      return events.some((e) => (e.type === 'hooked' && e.victim === 1) || ((e.type === 'spin' || e.type === 'choke') && e.player === 1 && e.by === 0));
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
  assert.ok(events.some((e) => e.type === 'spin' && e.player === 1 && e.by === 0 && e.cause === 'gun'));
  assert.equal(soft.racers[0]!.hits, 1);
  const hard = onStraight(['jeep', 'tank'], 12, 15);
  const bounced = run(hard, 90, (i) => [{ gas: 1, use: i === 0, ...at(hard, 0, 1) }, { gas: 1 }]);
  assert.ok(bounced.every((e) => e.type !== 'spin'));
  assert.ok(bounced.some((e) => e.type === 'shot' && e.armour));
});

test('celny strzał daje strzelcowi dopalenie, a pudło nie', () => {
  for (const hit of [true, false]) {
    const state = onStraight(['tank', 'jeep'], 15);
    const events = run(state, 30, (i) => [{ use: i === 0, ...(hit ? at(state, 0, 1) : { aimX: -20 }) }]);
    assert.equal(events.some((e) => e.type === 'spin' && e.cause === 'cannon'), hit);
    assert.equal(isBoosted(state, state.racers[0]!), hit);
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
  assert.ok(events.some((e) => e.type === 'spin' && e.player === 1 && e.cause === 'rocket'));
  assert.ok(events.some((e) => e.type === 'land' && e.player === 1));
  assert.ok(!events.some((e) => e.type === 'spin' && e.player === 0));
});

test('rakieta za rywalem nie skręca', () => {
  const state = onStraight(['launcher', 'jeep'], 25);
  const aim = at(state, 0, 1);
  Object.assign(state.racers[1]!, { vx: state.racers[1]!.hx * 15, vy: state.racers[1]!.hy * 15 });
  const events = run(state, 100, (i) => [{ use: i === 0, ...aim }, { gas: 1 }]);
  assert.ok(events.some((e) => e.type === 'rocket'));
  assert.ok(!events.some((e) => e.type === 'spin'));
});

test('grochówka zostaje tam, gdzie spadła, i ślizga się na niej następny, ale nie kucharz', () => {
  const state = onStraight(['jeep', 'kitchen'], 26);
  const events = run(state, 200, (i) => [{ gas: i > 40 ? 1 : 0 }, { use: i === 0, ...at(state, 1, 0), aimX: (state.racers[0]!.x - state.racers[1]!.x) / 2, gas: i > 60 ? -1 : 0 }]);
  assert.equal(events.filter((e) => e.type === 'splash').length, RULES.soup.throws);
  assert.equal(events.filter((e) => e.type === 'spin' && e.player === 0 && e.cause === 'soup').length, 1);
  assert.ok(!events.some((e) => e.type === 'spin' && e.player === 1));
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

test('czołg na dopaleniu taranuje, a bez niego tylko przepycha', () => {
  for (const boosted of [true, false]) {
    const state = onStraight(['tank', 'jeep'], 8, 5);
    if (boosted) state.racers[0]!.boostUntil = state.tick + 200;
    const events = run(state, 100, () => [{ gas: 1 }, {}]);
    assert.equal(events.some((e) => e.type === 'spin' && e.player === 1 && e.cause === 'ram'), boosted);
    assert.ok(events.some((e) => e.type === 'bump'));
  }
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
  let [slide, grip] = [0, 0];
  for (let seed = 1; seed <= 3; seed++) {
    const state = createRally(TRACK, 2, seed);
    const minds = [createBot(BOT_SKILLS.normal, seed), createBot({ ...BOT_SKILLS.normal, slide: 0 }, seed + 40)];
    minds.forEach((m) => (m.pick = kind('jeep')));
    while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id, TRACK)), TRACK);
    slide += state.racers[0]!.travel;
    grip += state.racers[1]!.travel;
    assert.equal(placesOf(state)[0], 1);
  }
  assert.ok(slide > grip);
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

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/heroes/data/bots.ts';
import { END, ENDS } from '../src/heroes/data/ends.ts';
import { ARMS, BALL, BLINK, CLAP, FIST, GHOST, GIANT, KINDS, LASER, MAGNET, POWERS, REGROW, REWIND, SPEED, THIEF, TOSS, TWINS } from '../src/heroes/data/powers.ts';
import { RULES } from '../src/heroes/data/rules.ts';
import { CHUNK, edgeOf, fullMask, LOT, townOf } from '../src/heroes/data/town.ts';
import { botInput, createBot } from '../src/heroes/sim/bots.ts';
import { createHeroes, gap, hurt, IDLE_INPUT, isGhost, isSafe, pickTarget, powerOf, recover, step, twinAt } from '../src/heroes/sim/heroes.ts';
import { HEROES } from '../src/heroes/sim/online.ts';
import { chunkAt } from '../src/heroes/sim/town.ts';
import type { GameEvent, HeroesState, Input } from '../src/heroes/sim/types.ts';

type Inputs = Record<number, Partial<Input>>;
const NORTH = { x: 0, y: 1, z: 0 };
const tick = (state: HeroesState, inputs: Inputs = {}): GameEvent[] => {
  step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, ...inputs[id] })));
  return state.events;
};
const wait = (state: HeroesState, ticks: number, inputs: Inputs = {}): GameEvent[] => Array.from({ length: ticks }, () => tick(state, inputs)).flat();

/** Walka wysoko nad dachami: gracz 0 patrzy na północ, a gracz 1 wisi przed nim w tej odległości. */
function fight(far: number, power = SPEED, players = 3): HeroesState {
  const state = createHeroes(players, 5);
  while (state.phase !== 'play') tick(state, { 0: { ...NORTH, pick: 1 } });
  wait(state, RULES.safeTicks + 1);
  state.players.forEach((p, id) => Object.assign(p, { how: 'fly', x: id < 2 ? 0 : -60, y: id === 1 ? far - 30 : -30, z: 45, vx: 0, vy: 0, vz: 0, ax: 0, ay: 1, az: 0, power, ready: 0 }));
  return state;
}

test('powyżej ośmiu osób miasto rośnie, a każdy zaczyna na własnej ulicy', () => {
  const [small, big] = [createHeroes(8, 4), createHeroes(16, 4)];
  const room = ({ town, players }: HeroesState) => edgeOf(town).radius ** 2 / players.length;
  assert.equal(townOf(small.town).buildings.length + townOf(small.town).yards.length, 25);
  assert.equal(townOf(big.town).buildings.length + townOf(big.town).yards.length, 49);
  assert.ok(room(big) > room(small) * 0.8, 'na osobę jest prawie tyle samo miejsca');
  assert.equal(big.masks.length, townOf(big.town).buildings.length);
  for (const state of [small, big]) state.players.forEach((p, i) => state.players.slice(i + 1).forEach((q) => assert.ok(gap(p, q) >= LOT - 1, 'nikt nie zaczyna na kimś')));
});

test('partia botów kończy się po czasie, jest powtarzalna i przeżywa JSON', () => {
  const play = (copy: boolean) => {
    let state = createHeroes(8, 11);
    const minds = state.players.map((_, i) => createBot(BOT_SKILLS.normal, 50 + i));
    while (state.phase !== 'over') {
      if (copy && state.tick % 700 === 0) state = JSON.parse(JSON.stringify(state)) as HeroesState;
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
      for (const p of state.players) {
        for (const n of [p.x, p.y, p.z, p.vx, p.vy, p.vz, p.ax, p.ay, p.az, p.hp, p.charge, p.energy]) assert.ok(Number.isFinite(n), 'zepsuta liczba w stanie');
        assert.ok(p.how === 'gone' || Math.hypot(p.x, p.y) < edgeOf(state.town).hard + 25, 'nikt nie odlatuje za płot');
        assert.ok(p.how === 'gone' || p.z >= RULES.field.ground - 1e-6, 'nikt nie wchodzi pod ziemię');
      }
    }
    // JSON nie zna minus zera, więc porównujemy to, co po nim zostaje.
    return JSON.parse(JSON.stringify(state)) as HeroesState;
  };
  const once = play(false);
  assert.deepEqual(play(true), once);
  assert.equal(once.half, RULES.halves - 1);
  assert.ok(once.players.some((p) => p.kos > 0) && once.players.some((p) => p.walls > 0));
});

test('każdy dostaje po jednej mocy z każdej grupy, a w drugiej połowie trzy inne', () => {
  const state = createHeroes(8, 3);
  const first = state.players.map((p) => [...p.offer]);
  for (const offer of first) assert.deepEqual(offer.map((power) => POWERS[power]!.group), KINDS.map((_, i) => i));
  tick(state, { 2: { pick: 3 } });
  assert.equal(state.players[2]!.power, first[2]![2]);
  tick(state, { 2: { pick: 1 } });
  assert.equal(state.players[2]!.power, first[2]![2], 'raz wybranej mocy się nie zmienia');
  while (!state.half) tick(state);
  state.players.forEach((p, id) => p.offer.forEach((power) => assert.ok(!first[id]!.includes(power), 'ta sama moc drugi raz')));
});

test('gdy wszyscy wybrali, nie trzeba czekać', () => {
  const state = createHeroes(3, 3);
  tick(state, { 0: { pick: 1 }, 1: { pick: 2 }, 2: { pick: 3 } });
  wait(state, RULES.pickedTicks + 1);
  assert.equal(state.phase, 'ready');
});

test('zwykły cios sam doskakuje do rywala, a trzeci z serii odrzuca', () => {
  const state = fight(8);
  const events = wait(state, 90, { 0: { ...NORTH, hit: true } });
  const hits = events.filter((e) => e.type === 'hit' && e.player === 1);
  assert.ok(hits.length >= 3);
  assert.ok(state.players[1]!.hp < RULES.hp - 2 * RULES.jab.damage);
  assert.ok(state.players[1]!.y > state.players[0]!.y + 3);
});

test('im dłużej ładowany cios, tym dalej się leci', () => {
  const flight = (charge: number) => {
    const state = fight(9);
    wait(state, charge, { 0: { ...NORTH, heavy: true } });
    wait(state, 100, { 0: NORTH });
    return state.players[1]!.y;
  };
  const [weak, strong] = [flight(RULES.heavy.least + 2), flight(RULES.heavy.most)];
  assert.ok(weak > -10 && strong > weak + 12, `${weak} i ${strong}`);
});

test('dwa mocne ciosy naraz odrzucają obu', () => {
  const state = fight(9);
  const south = { x: 0, y: -1, z: 0 };
  Object.assign(state.players[1]!, { ay: -1 });
  wait(state, RULES.heavy.most, { 0: { ...NORTH, heavy: true }, 1: { ...south, heavy: true } });
  const events = wait(state, 40, { 0: NORTH, 1: south });
  assert.ok(events.some((e) => e.type === 'clash'));
  assert.ok(gap(state.players[0]!, state.players[1]!) > 14);
  assert.equal(state.players[0]!.kos + state.players[1]!.kos, 0);
});

test('zryw omija cios, a w locie po ciosie hamuje', () => {
  const dodged = fight(9);
  wait(dodged, RULES.heavy.most, { 0: { ...NORTH, heavy: true } });
  tick(dodged, { 0: NORTH, 1: { x: 1, y: 0, z: 0, dash: true } });
  assert.ok(isSafe(dodged, dodged.players[1]!));
  wait(dodged, 40, { 0: NORTH });
  assert.equal(dodged.players[1]!.hp, RULES.hp);

  const state = fight(9);
  wait(state, RULES.heavy.most, { 0: { ...NORTH, heavy: true } });
  while (state.players[1]!.how !== 'flung') tick(state, { 0: NORTH });
  wait(state, RULES.dash.from, { 0: NORTH });
  tick(state, { 0: NORTH, 1: { dash: true } });
  assert.equal(state.players[1]!.how, 'fly');
});

test('rzucony w dom przelatuje przez ściany, a ten, kto uderzył, dostaje punkt', () => {
  const state = fight(9);
  const town = townOf(state.town);
  const b = town.buildings.findIndex((one) => one.h >= 4 && one.w >= 2);
  const { x, y, d } = town.buildings[b]!;
  const south = y - (d * CHUNK.wide) / 2;
  Object.assign(state.players[0]!, { x: x + 3, y: south - 9, z: 8 });
  Object.assign(state.players[1]!, { x: x + 3, y: south - 3, z: 8 });
  const before = state.players[0]!.points;
  wait(state, RULES.heavy.most, { 0: { ...NORTH, heavy: true } });
  const events = wait(state, 60, { 0: NORTH });
  assert.ok(events.some((e) => e.type === 'through' && e.by === 0));
  assert.notEqual(state.masks[b], fullMask(town.buildings[b]!));
  assert.equal(state.players[0]!.walls, 1);
  assert.ok(state.players[0]!.points >= before + RULES.points.wall);
});

test('nokaut: punkty dla tego, kto bił, pomoc dla poprzedniego i powrót z nieba', () => {
  const state = fight(8);
  hurt(state, 1, 2, 30);
  state.events = [];
  hurt(state, 1, 0, 500);
  assert.equal(state.players[0]!.points, RULES.points.ko);
  assert.equal(state.players[2]!.points, RULES.points.assist);
  const p = state.players[1]!;
  assert.equal(p.how, 'gone');
  while ((p.how as string) !== 'drop') tick(state);
  assert.ok(p.z > 60);
  // Spada na podwórko, bo na dachu zatrzymałby się wyżej.
  const yard = townOf(state.town).yards[0]!;
  Object.assign(p, { x: yard.x, y: yard.y });
  while ((p.how as string) === 'drop') {
    Object.assign(state.players[2]!, { x: p.x + 1, y: p.y, z: RULES.field.ground, how: 'fly' });
    tick(state);
  }
  assert.ok(state.players[2]!.hp < RULES.hp, 'kto stał pod spodem, dostał z nieba');
  assert.equal(p.points, RULES.points.drop);
});

test('laser pali rywala, topi ścianę i sam się kończy', () => {
  const state = fight(20, LASER);
  wait(state, 60, { 0: { ...NORTH, power: true } });
  assert.ok(state.players[1]!.hp < RULES.hp - 15);
  wait(state, 60, { 0: { ...NORTH, power: true } });
  assert.ok(state.players[0]!.energy < 12);
});

test('wielka pięść rzuca przed siebie, a klaśnięcie zrywa dachy', () => {
  const state = fight(7, FIST);
  tick(state, { 0: { ...NORTH, power: true } });
  wait(state, 60, { 0: NORTH });
  assert.ok(state.players[1]!.y > 0);

  const clap = fight(12, CLAP);
  const town = townOf(clap.town);
  const b = town.buildings.findIndex((one) => one.h >= 4);
  const one = town.buildings[b]!;
  const top = chunkAt(one, one.w * one.d * (one.h - 1));
  Object.assign(clap.players[0]!, { x: top.x, y: top.y - 16, z: top.z });
  tick(clap, { 0: { ...NORTH, power: true } });
  wait(clap, 30, { 0: NORTH });
  assert.notEqual(clap.masks[b], fullMask(one));
});

test('prędkość trafia każdego po drodze tylko raz', () => {
  const state = fight(12);
  const events = wait(state, RULES.speed.ticks, { 0: { ...NORTH, power: true } });
  assert.equal(events.filter((e) => e.type === 'hit' && e.player === 1).length, 1);
  assert.equal(state.players[1]!.hp, RULES.hp - RULES.speed.damage);
});

test('skok ląduje za plecami i wzmacnia następny cios', () => {
  const state = fight(30, BLINK);
  Object.assign(state.players[1]!, { ay: -1 });
  tick(state, { 0: { ...NORTH, power: true }, 1: { x: 0, y: -1, z: 0 } });
  assert.ok(state.players[0]!.y > state.players[1]!.y + 2);
  assert.ok(state.players[0]!.ay < -0.9);
  assert.ok(state.players[0]!.bonus > state.tick);
});

test('magnes przyciąga, a z S odpycha', () => {
  const pull = fight(25, MAGNET);
  tick(pull, { 0: { ...NORTH, power: true } });
  wait(pull, 40, { 0: NORTH });
  assert.ok(gap(pull.players[0]!, pull.players[1]!) < 8);
  const push = fight(12, MAGNET);
  tick(push, { 0: { ...NORTH, power: true, go: -1 } });
  wait(push, 40, { 0: NORTH });
  assert.ok(gap(push.players[0]!, push.players[1]!) > 25);
});

test('niewidzialnego nikt nie łapie na cel z daleka, a znika po czasie', () => {
  const state = fight(14, GHOST);
  assert.equal(pickTarget(state, 0, 30, 0.9), 1);
  tick(state, { 1: { ...NORTH, power: true } });
  assert.ok(isGhost(state, state.players[1]!));
  assert.equal(pickTarget(state, 0, 30, 0.9), -1);
  wait(state, RULES.ghost.ticks);
  assert.ok(!isGhost(state, state.players[1]!));
});

test('cofnięcie wraca na stare miejsce z dawnymi siłami, także w locie', () => {
  const state = fight(9, REWIND);
  wait(state, 200, { 0: NORTH });
  const old = state.players[1]!.y;
  wait(state, RULES.heavy.most, { 0: { ...NORTH, heavy: true } });
  while (state.players[1]!.how !== 'flung') tick(state, { 0: NORTH });
  wait(state, 8, { 0: NORTH });
  tick(state, { 1: { power: true } });
  assert.equal(state.players[1]!.how, 'fly');
  assert.equal(state.players[1]!.hp, RULES.hp);
  assert.ok(Math.abs(state.players[1]!.y - old) < 1);
});

test('złodziej zabiera moc, a okradziony przez chwilę nie ma żadnej', () => {
  const state = fight(10, THIEF);
  state.players[1]!.power = LASER;
  tick(state, { 0: { ...NORTH, power: true } });
  wait(state, 25, { 0: NORTH });
  assert.equal(powerOf(state, state.players[0]!), LASER);
  assert.equal(powerOf(state, state.players[1]!), -1);
  wait(state, RULES.thief.ticks);
  assert.equal(powerOf(state, state.players[0]!), THIEF);
  assert.equal(powerOf(state, state.players[1]!), LASER);
});

test('zupa leczy, a kocioł przez chwilę jest pusty', () => {
  const state = fight(20);
  const pot = townOf(state.town).pots[0]!;
  const p = state.players[0]!;
  Object.assign(p, { hp: 40, byAt: state.tick, x: pot.x, y: pot.y, z: RULES.field.ground });
  const events = wait(state, 3);
  assert.ok(events.some((e) => e.type === 'soup'));
  assert.ok(p.hp > 40);
  assert.ok(state.soup[0]! > state.tick);
});

test('atest na pelerynę: zryw wraca szybciej, ale mocny cios ładuje się dłużej', () => {
  const state = fight(9);
  HEROES.outfit!(state, 0);
  const p = state.players[0]!;
  wait(state, 30, { 0: { ...NORTH, heavy: true }, 2: { ...NORTH, heavy: true } });
  assert.ok(p.charge < state.players[2]!.charge);
  wait(state, 60);
  tick(state, { 0: { dash: true }, 2: { dash: true } });
  wait(state, Math.ceil(RULES.dash.every * RULES.kit.dash) + 1);
  const events = tick(state, { 0: { dash: true }, 2: { dash: true } });
  assert.deepEqual(events.flatMap((e) => (e.type === 'dash' ? [e.player] : [])), [0]);
});

test('każdy gatunek ma pięć mocy', () => {
  for (const [group] of KINDS.entries()) assert.equal(POWERS.filter((p) => p.group === group).length, 5);
});

test('rzut: kawał domu znika, leci i odrzuca trafionego, a kto dostał w trakcie zamachu, ten upuszcza', () => {
  const state = fight(20, TOSS);
  const town = townOf(state.town);
  const { x, y, w, h } = town.buildings.find((b) => b.h >= 4)!;
  // Nad samym dachem, żeby było co wyrwać, a rywal wisi z dala od domów.
  const z = h * CHUNK.tall + 6;
  Object.assign(state.players[0]!, { x: x + (w * CHUNK.wide) / 2, y, z });
  Object.assign(state.players[1]!, { x: x + (w * CHUNK.wide) / 2, y: y + 18, z });
  const grabbed = tick(state, { 0: { ...NORTH, power: true } });
  assert.ok(grabbed.some((e) => e.type === 'break'));
  assert.equal(state.thrown.length, 1);
  const events = wait(state, 60, { 0: NORTH });
  assert.ok(events.some((e) => e.type === 'hit' && e.player === 1 && e.by === 0));
  assert.equal(state.players[1]!.hp, RULES.hp - RULES.toss.damage);
  assert.equal(state.thrown.length, 0);

  const dropped = fight(20, TOSS);
  tick(dropped, { 0: { ...NORTH, power: true } });
  assert.ok(dropped.thrown[0]!.car, 'wysoko nad miastem nie ma domu pod ręką');
  hurt(dropped, 0, 1, 500);
  assert.ok(tick(dropped).some((e) => e.type === 'smash'));
  assert.equal(dropped.thrown.length, 0);
});

test('żywa kula leci na wylot przez dom, zbija rywali i płaci za ściany', () => {
  const state = fight(20, BALL);
  const town = townOf(state.town);
  const b = town.buildings.findIndex((one) => one.h >= 4 && one.w >= 2);
  const { x, y, d } = town.buildings[b]!;
  Object.assign(state.players[0]!, { x: x + 3, y: y - (d * CHUNK.wide) / 2 - 8, z: 8 });
  Object.assign(state.players[1]!, { x: x + 3, y: y - (d * CHUNK.wide) / 2 - 3, z: 8 });
  wait(state, 30, { 0: { ...NORTH, power: true } });
  const p = state.players[0]!;
  assert.ok(p.y > y + (d * CHUNK.wide) / 2, 'jest po drugiej stronie domu');
  assert.notEqual(state.masks[b], fullMask(town.buildings[b]!));
  assert.ok(p.hp < RULES.hp);
  assert.ok(state.players[1]!.hp <= RULES.hp - RULES.ball.damage);
  wait(state, RULES.ball.ticks - 28, { 0: NORTH });
  assert.ok(p.stun > state.tick, 'na końcu kręci mu się w głowie');
});

test('gumowe ręce trzymają rywala tam, gdzie się patrzy, i puszczają go po drugim naciśnięciu', () => {
  const state = fight(24, ARMS);
  const east = { x: 1, y: 0, z: 0 };
  tick(state, { 0: { ...NORTH, power: true } });
  wait(state, 40, { 0: east });
  const [p, q] = [state.players[0]!, state.players[1]!];
  assert.equal(q.tow, 0);
  assert.ok(Math.abs(q.x - p.x - RULES.arms.near) < 2 && Math.abs(q.y - p.y) < 2, 'wisi na wschód od trzymającego');
  tick(state, { 0: { ...east, power: true } });
  wait(state, 25, { 0: east });
  assert.equal(q.tow, -1);
  assert.ok(q.x - p.x > 22);
});

test('trzymany wypada z rąk, gdy ktoś uderzy trzymającego', () => {
  const state = fight(16, ARMS);
  tick(state, { 0: { ...NORTH, power: true } });
  wait(state, 20, { 0: NORTH });
  assert.equal(state.players[1]!.tow, 0);
  state.players[0]!.stun = state.tick + 20;
  tick(state, { 0: NORTH });
  assert.equal(state.players[1]!.tow, -1);
  assert.equal(state.players[1]!.how, 'fly');
});

test('kolos przechodzi przez ściany bez szkody, bije mocniej i lata wolniej', () => {
  const state = fight(20, GIANT);
  const town = townOf(state.town);
  const b = town.buildings.findIndex((one) => one.h >= 4 && one.w >= 2);
  const { x, y, d } = town.buildings[b]!;
  Object.assign(state.players[0]!, { x: x + 3, y: y - (d * CHUNK.wide) / 2 - 4, z: 8 });
  tick(state, { 0: { ...NORTH, power: true } });
  wait(state, 100, { 0: { ...NORTH, go: 1 } });
  assert.ok(state.players[0]!.y > y);
  assert.notEqual(state.masks[b], fullMask(town.buildings[b]!));
  assert.equal(state.players[0]!.hp, RULES.hp);

  const strong = fight(7, GIANT);
  tick(strong, { 0: { ...NORTH, power: true } });
  while (strong.players[1]!.hp === RULES.hp) tick(strong, { 0: { ...NORTH, hit: true } });
  assert.ok(RULES.hp - strong.players[1]!.hp > RULES.jab.damage * 1.3);
});

test('kopie mylą celownik, pękają od ciosu i biją razem z generałem', () => {
  const state = fight(6, TWINS);
  tick(state, { 1: { ...NORTH, power: true } });
  const q = state.players[1]!;
  const twins = [1, 2].map((k) => twinAt(state, q, k)!);
  assert.ok(twins.every(Boolean));
  assert.equal(new Set([q.x, ...twins.map((t) => t.x)].map((n) => Math.round(n))).size, 3);
  // Celownik na kopii: cios trafia w nią, a generał jest cały.
  const p = state.players[0]!;
  const near = gap(p, twins[0]!) < gap(p, twins[1]!) ? 0 : 1;
  const way = { x: twins[near]!.x - p.x, y: twins[near]!.y - p.y, z: 0 };
  const events = wait(state, 14, { 0: { ...way, hit: true } });
  assert.ok(events.some((e) => e.type === 'pop' && e.player === 1));
  assert.equal(q.hp, RULES.hp);
  assert.equal(twinAt(state, q, near + 1), null);

  const pair = fight(7, TWINS);
  const south = { x: 0, y: -1, z: 0 };
  tick(pair, { 0: { ...NORTH, power: true }, 1: south });
  while (pair.players[1]!.hp === RULES.hp) tick(pair, { 0: { ...NORTH, hit: true }, 1: south });
  assert.ok(Math.abs(pair.players[1]!.hp - (RULES.hp - RULES.jab.damage * RULES.kinds[2].jab - 2 * RULES.twins.damage)) < 1e-6);
  wait(pair, RULES.twins.ticks);
  assert.equal(twinAt(pair, pair.players[0]!, 1), null);
});

test('odrastanie: siły wracają, zwykły cios jest mocniejszy, ale mocnego nie ma', () => {
  const state = fight(7, REGROW);
  const p = state.players[0]!;
  Object.assign(p, { hp: 50, byAt: state.tick });
  tick(state, { 0: { ...NORTH, power: true } });
  assert.ok(p.hp < 50);
  wait(state, 30, { 0: { ...NORTH, heavy: true } });
  assert.equal(p.charge, 0);
  while (state.players[1]!.hp === RULES.hp) tick(state, { 0: { ...NORTH, hit: true } });
  assert.ok(RULES.hp - state.players[1]!.hp > RULES.jab.damage * 1.3);
  wait(state, RULES.regrow.ticks);
  assert.ok(p.hp > 80);
});

test('gatunki: Śmigacz lata szybciej od Osiłka, a Kombinator najmocniej bije w plecy', () => {
  const far = (power: number) => {
    const state = fight(40, power);
    const from = state.players[0]!.y;
    wait(state, 60, { 0: { ...NORTH, go: 1 } });
    return state.players[0]!.y - from;
  };
  assert.ok(far(SPEED) > far(FIST) * 1.1);
  const loss = (power: number, look: number) => {
    const state = fight(7, power);
    const way = { x: 0, y: look, z: 0 };
    while (state.players[1]!.hp === RULES.hp) tick(state, { 0: { ...NORTH, hit: true }, 1: way });
    return RULES.hp - state.players[1]!.hp;
  };
  assert.ok(loss(GHOST, 1) > loss(GHOST, -1) * 1.3, 'w plecy boli bardziej');
  assert.equal(loss(FIST, 1), loss(FIST, -1));
  assert.ok(loss(FIST, -1) > loss(SPEED, -1), 'Osiłek bije mocniej');
});

/** To samo tuż pod sufitem, żeby w pierwszym ticku nikogo nie ściągało w dół. */
function close(far: number, power = SPEED): HeroesState {
  const state = fight(far, power);
  for (const p of state.players) p.z = 38;
  return state;
}
const ko = (events: GameEvent[]) => events.find((e) => e.type === 'ko');

test('chwyt: złapany wisi przed łapiącym, a potem leci tam, gdzie tamten patrzy', () => {
  const state = close(6);
  const [p, q] = [state.players[0]!, state.players[1]!];
  const events = wait(state, RULES.grab.lunge, { 0: { ...NORTH, grab: true } });
  assert.ok(events.some((e) => e.type === 'seize' && e.player === 1));
  assert.equal(q.how, 'held');
  const east = { x: 1, y: 0, z: 0 };
  wait(state, 14, { 0: east });
  assert.ok(gap(p, { ...q, x: q.x - RULES.grab.near }) < 1, 'wisi po tej stronie, w którą patrzy łapiący');
  const thrown = wait(state, RULES.grab.most, { 0: east });
  assert.ok(thrown.some((e) => e.type === 'hurl'), 'po sekundzie i tak rzuca');
  assert.ok(q.x - p.x > 10 && q.hp < RULES.hp);
});

test('zryw wyrywa z chwytu, a łapiący przez chwilę nic nie może', () => {
  const state = close(6);
  wait(state, RULES.grab.lunge, { 0: { ...NORTH, grab: true } });
  assert.equal(state.players[1]!.how, 'held');
  assert.ok(!tick(state, { 0: NORTH, 1: { dash: true } }).some((e) => e.type === 'free'), 'nie od razu');
  wait(state, RULES.grab.escape, { 0: NORTH });
  assert.ok(tick(state, { 0: NORTH, 1: { dash: true } }).some((e) => e.type === 'free' && e.player === 1));
  assert.equal(state.players[1]!.how, 'fly');
  assert.ok(state.players[0]!.hold < 0 && state.players[0]!.stun > state.tick);
});

test('cios z boku przerywa chwyt', () => {
  const state = close(6);
  wait(state, RULES.grab.lunge, { 0: { ...NORTH, grab: true } });
  hurt(state, 0, 2, 5);
  assert.equal(state.players[1]!.how, 'fly');
  assert.equal(state.players[0]!.hold, -1);
});

test('chwyt przegrywa ze zwykłym ciosem, a wygrywa z ładowaniem mocnego', () => {
  const south = { x: 0, y: -1, z: 0 };
  const jab = close(6);
  tick(jab, { 0: { ...NORTH, grab: true }, 1: { ...south, hit: true } });
  wait(jab, 20, { 0: NORTH, 1: south });
  assert.ok(jab.players.every((p) => p.how !== 'held'));
  assert.ok(jab.players[0]!.hp < RULES.hp && jab.players[1]!.hp === RULES.hp);
  const heavy = close(6);
  wait(heavy, RULES.grab.lunge, { 0: { ...NORTH, grab: true }, 1: { ...south, heavy: true } });
  assert.equal(heavy.players[1]!.how, 'held');
  assert.equal(heavy.players[1]!.charge, 0);
});

test('wykończenie: tylko na kimś, komu została ćwierć sił, i zależy od tego, czym się bije', () => {
  const strong = { 0: { ...NORTH, heavy: true } };
  const healthy = close(6);
  wait(healthy, RULES.heavy.most, strong);
  assert.ok(!wait(healthy, 30, { 0: NORTH }).some((e) => e.type === 'finish'));

  const gut = close(6);
  wait(gut, RULES.heavy.most, strong);
  gut.players[1]!.hp = RULES.hp * RULES.finish.part - 2;
  const events = wait(gut, 90, { 0: NORTH });
  assert.ok(events.some((e) => e.type === 'finish' && e.player === 1 && e.end === END.gut));
  const end = ko(events);
  assert.ok(end?.type === 'ko' && end.end === END.gut && end.by === 0);
  assert.equal(gut.players[0]!.points, RULES.points.ko, 'punkty jak za zwykłe pokonanie');

  const grab = (ay: number) => {
    const state = close(6);
    Object.assign(state.players[1]!, { hp: 20, ay });
    const done = ko(wait(state, 90, { 0: { ...NORTH, grab: true } }));
    return done?.type === 'ko' ? done.end : -1;
  };
  assert.equal(grab(1), END.knee, 'od tyłu łamie na kolanie');
  assert.ok([END.slam, END.lift, END.whiskers].includes(grab(-1)), 'z przodu zależy od gatunku');

  const clap = close(4, CLAP);
  clap.players[1]!.hp = 20;
  const done = ko(wait(clap, 90, { 0: { ...NORTH, power: true } }));
  assert.ok(done?.type === 'ko' && done.end === END.clap);
});

test('dziewięć mocy ma własne wykończenia, a na zdrowym ich nie widać', () => {
  /** Gracz 1 wisi tak daleko przed graczem 0, a ten przez chwilę robi to, co w `input`. */
  const play = (power: number, far: number, input: Partial<Input>, hp = 20, set: (state: HeroesState) => void = () => {}): number => {
    const state = close(far, power);
    Object.assign(state.players[1]!, { hp, power: SPEED, ready: 9999 });
    set(state);
    const done = wait(state, 70, { 0: { ...NORTH, ...input } }).find((e) => e.type === 'finish');
    return done?.type === 'finish' && done.player === 1 ? done.end : -1;
  };
  const power = { power: true };
  for (const [end, which, far] of [[END.eyes, LASER, 4], [END.hammer, TOSS, 4], [END.carpet, BALL, 9], [END.slices, SPEED, 12], [END.inside, BLINK, 15]] as const) {
    assert.equal(play(which, far, power), end, ENDS[end]!.key);
    assert.equal(play(which, far, power, RULES.hp), -1, `${ENDS[end]!.key}: zdrowego to nie rusza`);
  }
  assert.equal(play(BLINK, RULES.finish.blink + 5, power), -1, 'z daleka to zwykły skok za plecy');
  const hit = { hit: true };
  assert.equal(play(GHOST, 4, hit, 20, (state) => tick(state, { 0: { ...NORTH, power: true } })), END.neck);
  assert.equal(play(REWIND, 4, hit, 20, (state) => (state.players[0]!.bonus = state.tick + 99)), END.again);
  assert.notEqual(play(REWIND, 4, hit), END.again, 'tylko zaraz po cofnięciu');
  const third = (state: HeroesState) => Object.assign(state.players[0]!, { combo: 2, comboAt: state.tick });
  assert.equal(play(REGROW, 4, hit, 20, (state) => (tick(state, { 0: { ...NORTH, power: true } }), third(state))), END.arm, 'trzeci cios z serii');
  assert.equal(play(SPEED, 4, hit, 20, third), END.upper, 'bez odrastania to samo daje podbródkowy');
});

test('Magnes: kto ledwo żyje i doleci do ręki, traci guziki', () => {
  const state = close(20, MAGNET);
  Object.assign(state.players[1]!, { hp: RULES.hp * RULES.finish.part - 1, ready: 9999 });
  const events = wait(state, 160, { 0: { ...NORTH, power: true } });
  assert.ok(events.some((e) => e.type === 'finish' && e.player === 1 && e.end === END.metal));
  assert.ok(events.some((e) => e.type === 'ko' && e.player === 1 && e.by === 0));
});

test('wykończenie z rozpędu zatrzymuje bieg i nie ogłusza bijącego', () => {
  const state = close(12, SPEED);
  Object.assign(state.players[1]!, { hp: 20, ready: 9999 });
  while (!tick(state, { 0: { ...NORTH, power: true } }).some((e) => e.type === 'finish'));
  const p = state.players[0]!;
  while (!tick(state).some((e) => e.type === 'ko'));
  assert.ok(p.until < state.tick && p.stun <= state.tick + RULES.finish.gloat);
  assert.equal(p.how, 'fly');
});

test('w czasie wykończenia ofiary nikt inny nie ruszy, a trafiony bijący ją puszcza', () => {
  const state = close(6);
  state.players[1]!.hp = 20;
  wait(state, RULES.grab.lunge, { 0: { ...NORTH, grab: true } });
  const q = state.players[1]!;
  assert.ok(state.players[0]!.end >= 0 && isSafe(state, q));
  hurt(state, 0, 2, 5);
  assert.equal(q.how, 'fly');
  assert.ok(isSafe(state, q), 'przez chwilę nikt jej nie poprawi');
  assert.ok(!wait(state, 90).some((e) => e.type === 'ko'));
});

test('wykończenie widać przez pół sekundy do sekundy, a potem bijący ma spokojną chwilę', () => {
  for (const { key, ticks } of ENDS) assert.ok(ticks >= 30 && ticks <= 60, key);
  const state = close(6);
  state.players[1]!.hp = 20;
  wait(state, RULES.grab.lunge, { 0: { ...NORTH, grab: true } });
  while (!tick(state).some((e) => e.type === 'ko'));
  assert.ok(isSafe(state, state.players[0]!));
  wait(state, RULES.finish.gloat);
  assert.ok(!isSafe(state, state.players[0]!));
});

test('po wstaniu nikt go nie ruszy, dopóki sam nie zaatakuje', () => {
  const calm = fight(4);
  recover(calm, calm.players[1]!, 1);
  const before = calm.players[1]!.hp;
  wait(calm, 40, { 0: { ...NORTH, hit: true } });
  assert.equal(calm.players[1]!.hp, before);
  wait(calm, 60, { 0: { ...NORTH, hit: true } });
  assert.ok(calm.players[1]!.hp < before, 'oddech w końcu mija');
  const eager = fight(4);
  recover(eager, eager.players[1]!, 1);
  assert.ok(isSafe(eager, eager.players[1]!));
  tick(eager, { 1: { ...NORTH, hit: true } });
  assert.ok(!isSafe(eager, eager.players[1]!), 'własny cios kończy oddech');
});

test('odwet na tym, kto Cię pokonał, daje punkt więcej, i to raz', () => {
  const state = fight(4);
  const fall = (id: number, by: number): number => {
    const before = state.players[by]!.points;
    hurt(state, id, by, RULES.hp * 2);
    return state.players[by]!.points - before;
  };
  assert.equal(fall(0, 1), RULES.points.ko);
  assert.equal(state.players[0]!.foe, 1);
  wait(state, RULES.goneTicks + 1);
  assert.equal(state.players[0]!.foe, 1, 'nowe życie pamięta');
  assert.equal(fall(1, 0), RULES.points.ko + RULES.points.revenge);
  assert.ok(state.events.some((e) => e.type === 'revenge' && e.player === 0 && e.whom === 1));
  assert.equal(state.players[0]!.foe, -1);
});

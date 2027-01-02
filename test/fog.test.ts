import assert from 'node:assert/strict';
import test from 'node:test';
import { copy } from '../src/net/rules.ts';
import { BOT_SKILLS } from '../src/fog/data/bots.ts';
import { RULES, sizeOf } from '../src/fog/data/rules.ts';
import { botInput, createBot } from '../src/fog/sim/bots.ts';
import { createFog, far, flightOf, IDLE_INPUT, nextTo, placesOf, pointsAt, replayAt, soundOf, step, whereAt } from '../src/fog/sim/fog.ts';
import { FOG } from '../src/fog/sim/online.ts';
import type { FogState, GameEvent, Input } from '../src/fog/sim/types.ts';
import { Ears } from '../src/fog/ui/ears.ts';

/** Walka od pierwszego ticku, bez czekania na komendę. */
function fight(players = 4, seed = 3): FogState {
  const state = createFog(players, seed);
  while (state.phase === 'ready') step(state, []);
  return state;
}
function run(state: FogState, ticks: number, input: (id: number) => Partial<Input> = () => ({})): GameEvent[] {
  const all: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, ...input(id) })));
    all.push(...state.events);
  }
  return all;
}
function game(players: number, seed: number, skill: keyof typeof BOT_SKILLS = 'normal'): FogState {
  const state = createFog(players, seed);
  const minds = state.players.map((_, id) => createBot(BOT_SKILLS[skill], seed + id));
  while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id)));
  return state;
}
const aimAt = (state: FogState, id: number, to: { x: number; y: number }): Partial<Input> => {
  const p = state.players[id]!;
  const d = far(p, to) || 1;
  return { dirX: (to.x - p.x) / d, dirY: (to.y - p.y) / d, reach: d };
};

test('fog: to samo ziarno daje tę samą partię', () => {
  assert.deepEqual(game(5, 11), game(5, 11));
  assert.notDeepEqual(createFog(5, 11).spots, createFog(5, 12).spots);
});

test('fog: każdy stoi na innym stanowisku i z każdego da się gdzieś pchnąć działo', () => {
  for (const players of [3, 8, 16]) {
    for (let seed = 1; seed < 6; seed++) {
      const state = createFog(players, seed);
      assert.equal(state.spots.length, sizeOf(players).spots);
      assert.equal(new Set(state.players.map((p) => p.from)).size, players);
      for (let i = 0; i < state.spots.length; i++) {
        assert.ok(nextTo(state.spots, i).length > 0, `osób ${players}, ziarno ${seed}: stanowisko ${i} bez sąsiada`);
        assert.ok(state.spots.every((spot, k) => k === i || far(spot, state.spots[i]!) > 0.6));
      }
    }
  }
});

test('fog: pocisk spada tam, gdzie celowała lufa, i nikt nie dowiaduje się, kto trafił', () => {
  const state = fight();
  const [me, other] = [state.players[0]!, state.players[1]!];
  run(state, 200, (id) => (id ? {} : aimAt(state, 0, other)));
  const shot = run(state, 1, (id) => (id ? {} : { ...aimAt(state, 0, other), act: true }));
  assert.ok(shot.some((e) => e.type === 'shot' && e.by === 0));
  assert.ok(shot.some((e) => e.type === 'flash' && e.kind === 'shot'));
  const events = run(state, flightOf(far(me, other)));
  assert.ok(events.some((e) => e.type === 'silent' && e.on === 1));
  assert.equal(other.backAt - state.tick, RULES.back);
  assert.equal(me.points, RULES.points.kill);
  assert.equal(other.points, RULES.points.lost);
  const spot = { x: other.x, y: other.y };
  const back = run(state, RULES.back);
  assert.ok(back.some((e) => e.type === 'back' && e.player === 1));
  assert.equal(other.backAt, 0);
  assert.ok(far(other, spot) > 0.5, 'nowe działo ma stać gdzie indziej');
});

test('fog: po strzale trzeba załadować, a do tego czasu działa nie da się ani użyć, ani ruszyć', () => {
  const state = fight();
  const me = state.players[0]!;
  const empty = state.spots.reduce((a, b) => (state.players.every((p) => far(p, b) > 0.6) ? b : a));
  const push = () => {
    const to = state.spots[nextTo(state.spots, me.from)[0]!]!;
    const d = far(to, me);
    return { moveX: (to.x - me.x) / d, moveY: (to.y - me.y) / d };
  };
  run(state, 1, (id) => (id ? {} : { ...aimAt(state, 0, empty), act: true }));
  assert.equal(me.shots, 1);
  run(state, RULES.shell.load - 1, (id) => (id ? {} : { act: true, ...push() }));
  assert.equal(me.shots, 1);
  assert.equal(me.to, -1);
  const from = me.from;
  run(state, 2, (id) => (id ? {} : push()));
  assert.ok(me.to >= 0);
  // Raz pchnięte działo samo dojeżdża na stanowisko, a w drodze nie strzela.
  run(state, 30, (id) => (id ? {} : { act: true }));
  run(state, 400);
  assert.equal(me.to, -1);
  assert.notEqual(me.from, from);
  assert.equal(me.shots, 1);
});

test('fog: po cichu nie skrzypi, ale idzie wolniej, a filc to naprawia', () => {
  const ride = (soft: boolean, felt = false) => {
    const state = fight();
    const me = state.players[0]!;
    me.felt = felt;
    me.sneezeAt = Infinity;
    const to = state.spots[nextTo(state.spots, me.from)[0]!]!;
    const d = far(to, me);
    let [ticks, squeaks] = [0, 0];
    do {
      const events = run(state, 1, (id) => (id ? {} : { soft, ...(ticks ? {} : { moveX: (to.x - me.x) / d, moveY: (to.y - me.y) / d }) }));
      squeaks += events.filter((e) => e.type === 'squeak' && e.by === 0).length;
    } while (++ticks < 900 && me.to >= 0);
    return { ticks, squeaks };
  };
  const [loud, soft, felt] = [ride(false), ride(true), ride(true, true)];
  assert.ok(loud.squeaks > 1);
  assert.equal(soft.squeaks, 0);
  assert.equal(felt.squeaks, 0);
  assert.ok(soft.ticks > loud.ticks * 1.4);
  assert.ok(felt.ticks < soft.ticks * 0.8);
});

test('fog: petarda błyska na innym stanowisku, a kto w nią strzeli, daje punkt właścicielowi', () => {
  const state = fight();
  const [me, other] = [state.players[0]!, state.players[1]!];
  const bait = state.spots.findIndex((spot) => far(spot, me) > 1 && far(spot, me) < 4 && state.players.every((p) => far(p, spot) > 1));
  const goal = state.spots[bait]!;
  run(state, 150, (id) => aimAt(state, id, goal));
  run(state, 1, (id) => ({ ...aimAt(state, id, goal), trick: id === 0 }));
  const events = run(state, RULES.cracker.fly, (id) => aimAt(state, id, goal));
  const flash = events.find((e) => e.type === 'flash' && e.kind === 'cracker');
  assert.ok(flash);
  assert.equal(state.lures.length, 1);
  assert.ok(far(state.lures[0]!, goal) < 0.01);
  assert.equal(me.crackers, 0);
  run(state, 1, (id) => ({ ...aimAt(state, id, goal), act: id === 1 }));
  assert.equal(other.shots, 1);
  assert.equal(me.fooled, 1);
  assert.equal(me.points, RULES.points.fooled);
});

test('fog: kto siedzi cicho, temu szeregowy kicha, a strzał to odsuwa', () => {
  const state = fight();
  const quiet = run(state, RULES.sneeze.after + 1, (id) => (id === 1 ? { act: true, ...aimAt(state, 1, { x: 0, y: 0 }) } : {}));
  assert.ok(quiet.some((e) => e.type === 'sneeze' && e.by === 0));
  assert.ok(!quiet.some((e) => e.type === 'sneeze' && e.by === 1));
});

test('fog: huk idzie kratkę na sekundę', () => {
  assert.equal(soundOf(1), 60);
  assert.equal(soundOf(3.5), 210);
});

test('fog: akta pokazują dokładnie to, co się stało', () => {
  const state = game(8, 21);
  const end = state.fightAt + RULES.fight + RULES.calm;
  assert.deepEqual(pointsAt(state, end), state.players.map((p) => p.points));
  assert.equal(state.shots.length, state.players.reduce((sum, p) => sum + p.shots, 0));
  for (const shot of state.shots) {
    const from = whereAt(state, shot.by, shot.at);
    // Kto oberwał w tym samym ticku, tego na mapie już nie ma.
    if (from) assert.ok(far(from, shot) < 0.02);
    if (shot.on >= 0) assert.ok(far({ x: shot.toX, y: shot.toY }, { x: shot.onX, y: shot.onY }) <= RULES.blast.kill);
  }
  state.tick = state.phaseAt;
  assert.ok(replayAt(state) >= state.fightAt);
  assert.equal(replayAt({ ...state, tick: state.phaseAt + RULES.replay }), end);
});

test('fog: partia zawsze się kończy, a boty trafiają ani za często, ani za rzadko', () => {
  let [shots, hits] = [0, 0];
  for (let seed = 1; seed <= 8; seed++) {
    const state = game(seed % 2 ? 4 : 8, seed * 17);
    assert.equal(state.tick, RULES.ready + RULES.fight + RULES.calm + RULES.replay + RULES.verdict);
    assert.ok(placesOf(state).includes(1));
    shots += state.shots.length;
    hits += state.shots.filter((shot) => shot.on >= 0).length;
  }
  assert.ok(hits / shots > 0.2 && hits / shots < 0.5, `trafione ${hits} z ${shots}`);
});

test('fog: lepszy bot wygrywa częściej, a strzelanie w ciemno przegrywa', () => {
  const wins = (first: keyof typeof BOT_SKILLS, games = 30) => {
    let won = 0;
    for (let g = 0; g < games; g++) {
      const state = createFog(4, g * 101 + 7);
      const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id ? 'normal' : first], g * 13 + id));
      while (state.phase !== 'files') step(state, minds.map((mind, id) => botInput(mind, state, id)));
      if (placesOf(state)[0] === 1) won++;
    }
    return won / games;
  };
  assert.ok(wins('hard') >= 0.45);
  assert.ok(wins('blind') <= 0.15);
  assert.ok(wins('idle') <= 0.05);
});

test('fog: kopia stanu dla sieci dzieli akta, ale nie graczy', () => {
  const state = fight();
  run(state, 300, (id) => ({ act: true, ...aimAt(state, id, { x: 1, y: 1 }) }));
  const twin = FOG.copy!(state);
  assert.deepEqual(twin, copy(state));
  assert.equal(twin.steps, state.steps);
  assert.notEqual(twin.players[0], state.players[0]);
  const before = state.steps.length;
  run(twin, 600, () => ({ moveX: 1 }));
  assert.equal(state.steps.length, before);
});

test('fog: huk dochodzi do gracza po tylu sekundach, ile jest kratek, a wcześniej gra nic nie zdradza', () => {
  const state = fight(4, 3);
  const ears = new Ears();
  let flashed = 0;
  for (let i = 0; i < 20 * 60 && !ears.fresh.length; i++) {
    step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, act: id === 1 && !flashed })));
    ears.tick(state, 0);
    if (!flashed && ears.marks.length) flashed = state.tick;
    if (!ears.fresh.length) assert.ok(ears.marks.every((mark) => !mark.heard));
  }
  const [mark] = ears.fresh;
  assert.ok(mark && flashed);
  assert.ok(Math.abs(state.tick - flashed - mark.d * 60) <= 2, `${state.tick - flashed} ticków na ${mark.d} kratek`);
  assert.equal(mark.spot, null);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/downhill/data/bots.ts';
import { CARTS, RULES } from '../src/downhill/data/rules.ts';
import { PARTS, PARTS_PER_RACE } from '../src/downhill/data/track.ts';
import { botInput, createBot } from '../src/downhill/sim/bots.ts';
import { createDownhill, IDLE_INPUT, placesOf, ranking, step, targetOf, trackIn, trainAt } from '../src/downhill/sim/downhill.ts';
import { halfAt, type Thing, trackOf } from '../src/downhill/sim/track.ts';
import type { DownhillState, GameEvent, Input } from '../src/downhill/sim/types.ts';

/** Bieg już trwa, a wszyscy jadą po pustym kawałku pod startem, każdy osobno. */
function rolling(players = 3, seed = 3): DownhillState {
  const state = createDownhill(players, seed);
  while (state.phase === 'grid') step(state, []);
  state.players.forEach((_, id) => seat(state, id, 0, 30 - id * 12));
  return state;
}
/** Sadza kogoś w jego wózku w podanym miejscu, z napiętą sprężyną i bez ochrony. */
function seat(state: DownhillState, id: number, x: number, y: number, v = 20): void {
  const [p, cart] = [state.players[id]!, state.carts[id]!];
  Object.assign(cart, { x, y, z: 0, v, vx: 0, vz: 0, driver: id, last: id });
  Object.assign(p, { how: 'ride', cart: id, x, y, z: 0, v, vx: 0, vz: 0, wound: 0, seated: -999, numb: 0 });
}
function tick(state: DownhillState, inputs: Record<number, Partial<Input>> = {}): GameEvent[] {
  step(state, state.players.map((_, id) => ({ ...IDLE_INPUT, ...inputs[id] })));
  return state.events;
}
/** Kręci zegarem, aż coś się stanie. Oddaje wszystkie zdarzenia po drodze. */
function until(state: DownhillState, done: (e: GameEvent) => boolean, inputs: Record<number, Partial<Input>> = {}, limit = 200): GameEvent[] {
  const all: GameEvent[] = [];
  for (let n = 0; n < limit; n++) {
    all.push(...tick(state, inputs));
    if (all.some(done)) return all;
  }
  throw new Error(`Nic z tego: ${all.map((e) => e.type).join(', ')}`);
}
const thingOf = (kind: Thing['kind'], ok: (it: Thing) => boolean = () => true): { state: DownhillState; it: Thing } => {
  for (let seed = 1; seed < 60; seed++) {
    const state = rolling(3, seed);
    const it = trackIn(state).things.find((t) => t.kind === kind && ok(t));
    if (it) return { state, it };
  }
  throw new Error(`Nie ma: ${kind}`);
};

test('Petarda: skok w bok wyrzuca rywala z fotela, a wózek zmienia właściciela', () => {
  const state = rolling();
  seat(state, 0, -2, 40);
  seat(state, 1, 1.5, 40);
  assert.equal(targetOf(state, 0, 1, 0), 1);
  assert.equal(targetOf(state, 0, -1, 0), -1);
  const first = tick(state, { 0: { move: 1, jump: true } });
  assert.ok(first.some((e) => e.type === 'leap' && e.player === 0 && e.aim === 1 && e.on === 1));
  const events = until(state, (e) => e.type === 'seat', { 0: { move: 1 } });
  assert.ok(events.some((e) => e.type === 'seat' && e.how === 'steal' && e.cart === 1 && e.on === 1));
  assert.equal(state.carts[1]!.driver, 0);
  assert.equal(state.carts[0]!.driver, -1);
  assert.equal(state.players[1]!.how, 'air');
  assert.deepEqual([state.players[0]!.steals, state.players[1]!.robbed], [1, 1]);
  until(state, (e) => e.type === 'helmet' && e.player === 1);
  assert.equal(state.players[1]!.how, 'slide');
  // Zaraz po kradzieży sprężyna dopiero się napina, więc nie da się skakać z fotela na fotel.
  seat(state, 2, state.carts[1]!.x - 3.5, state.carts[1]!.y);
  tick(state, { 0: { move: -1, jump: true } });
  assert.equal(state.players[0]!.aim, 1);
});

test('Petarda: kto podskoczy na czas, ten spada złodziejowi na głowę', () => {
  const state = rolling();
  seat(state, 0, -2, 40);
  seat(state, 1, 1.5, 40);
  tick(state, { 0: { move: 1, jump: true } });
  for (let n = 0; n < 24; n++) tick(state, { 0: { move: 1 } });
  tick(state, { 1: { jump: true } });
  const events = until(state, (e) => e.type === 'seat' && e.player === 1);
  const back = events.find((e) => e.type === 'seat' && e.player === 1);
  assert.ok(back?.type === 'seat' && back.how === 'return' && back.on === 0);
  assert.equal(state.carts[1]!.driver, 1);
  assert.equal(state.players[0]!.how, 'air');
});

test('Petarda: świeżo zajętego fotela nie da się od razu zabrać', () => {
  const state = rolling();
  seat(state, 0, -2, 40);
  seat(state, 1, 1.5, 40);
  state.players[1]!.seated = state.tick + 30;
  tick(state, { 0: { move: 1, jump: true } });
  until(state, (e) => e.type === 'bounce' && e.player === 0, { 0: { move: 1 } });
  assert.equal(state.carts[1]!.driver, 1);
});

test('Petarda: skok trafia tam, gdzie pokazuje ramka, także w kogoś z ukosa i przy długo trzymanym klawiszu', () => {
  for (const [x, y] of [[3, 0], [6, 0], [3, 3], [3, -3], [0, 7], [2, 6], [0, -6], [-3, 4]] as const) {
    let aimed = 0;
    for (const lean of [-1, 0, 1]) {
      const move = Math.sign(x);
      const state = rolling();
      seat(state, 0, -x / 2, 45);
      seat(state, 1, x / 2, 45 + y);
      seat(state, 2, 0, 15);
      if (targetOf(state, 0, move, lean) !== 1) continue;
      aimed++;
      tick(state, { 0: { move, lean, jump: true } });
      until(state, (e) => e.type === 'seat' && e.player === 0 && e.on === 1, { 0: { move, lean } }, 90);
    }
    assert.ok(aimed, `nikt nie celuje w ${x}, ${y}`);
  }
});

test('Petarda: szlaban strąca z fotela, a podskok go mija', () => {
  for (const hop of [false, true]) {
    const { state, it } = thingOf('bar');
    seat(state, 0, it.x, it.y - 8);
    const events: GameEvent[] = [];
    for (let n = 0; n < 80; n++) events.push(...tick(state, { 0: { jump: hop && it.y - state.players[0]!.y < 4.5 && state.players[0]!.y < it.y } }));
    assert.equal(events.some((e) => e.type === 'bar' && e.player === 0), !hop);
    assert.equal(events.some((e) => e.type === 'over' && e.player === 0), hop);
    if (hop) assert.equal(state.carts[0]!.driver, 0);
  }
});

test('Petarda: kamień zabiera koło, a ostatnie rozbija wózek', () => {
  const { state, it } = thingOf('rock');
  seat(state, 0, it.x, it.y - 4);
  const { hp } = state.carts[0]!;
  until(state, (e) => e.type === 'hit' && e.cart === 0);
  assert.equal(state.carts[0]!.hp, hp - 1);
  state.carts[0]!.hp = 1;
  seat(state, 0, it.x, it.y - 4);
  until(state, (e) => e.type === 'wreck' && e.cart === 0 && e.why === 'hit');
  assert.equal(state.carts[0]!.kind, -1);
  assert.notEqual(state.players[0]!.how, 'ride');
});

test('Petarda: przed pociągiem trzeba się zatrzymać albo go wyprzedzić', () => {
  const { state, it } = thingOf('train');
  while (trainAt(it, state.tick) < 40) state.tick++;
  state.phaseEndsAt = state.tick + 3000;
  seat(state, 0, 3, it.y - 5);
  const events = until(state, (e) => e.type === 'down' && e.player === 0);
  assert.ok(events.some((e) => e.type === 'wreck' && e.why === 'train'));
  // Po chwili wychodzi po drugiej stronie torów, na hełmie.
  until(state, (e) => e.type === 'up' && e.player === 0);
  assert.equal(state.players[0]!.how, 'slide');
  assert.ok(state.players[0]!.y > it.y);
});

test('Petarda: petarda rozpędza, osmala tego z tyłu i nie działa dwa razy', () => {
  const state = rolling();
  seat(state, 0, 0, 50);
  seat(state, 1, 0.4, 45);
  seat(state, 2, -6, 20);
  state.carts[0]!.fuse = true;
  const events = tick(state, { 0: { fire: true } });
  assert.ok(events.some((e) => e.type === 'burn' && e.player === 0 && e.on === 1));
  assert.ok(state.carts[1]!.v < 17);
  for (let n = 0; n < RULES.rocket.ticks - 5; n++) tick(state);
  assert.ok(state.carts[0]!.v > state.carts[2]!.v + 4);
  for (let n = 0; n < 20; n++) tick(state);
  assert.ok(!tick(state, { 0: { fire: true } }).some((e) => e.type === 'fire'));
});

test('Petarda: po wewnętrznej zakrętu jest bliżej', () => {
  const run = (side: number) => {
    const state = rolling(3, 5);
    const { bend } = trackIn(state);
    const at = bend.findIndex((b, i) => i > 120 && Math.abs(b) > 0.008);
    const way = Math.sign(bend[at]!) * side;
    const p = { ...state.carts[0]! };
    seat(state, 0, way * 5, at);
    for (let n = 0; n < 30; n++) {
      Object.assign(state.carts[0]!, { x: way * 5, vx: 0, v: 20, hp: p.hp });
      tick(state);
    }
    return state.carts[0]!.y - at;
  };
  assert.ok(run(1) > run(-1) + 0.5);
});

test('Petarda: kto się ślizga, po chwili dostaje pusty wózek prosto pod nogi', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const state = rolling(3, seed);
    Object.assign(state.carts[0]!, { kind: -1, driver: -1 });
    Object.assign(state.players[0]!, { how: 'slide', cart: -1, x: 5, y: 130, v: 15, since: state.tick });
    seat(state, 1, 0, 90);
    seat(state, 2, 0, 80);
    let waited = 0;
    while (state.players[0]!.how !== 'ride' && waited < 15 * 60) {
      tick(state);
      waited++;
    }
    assert.ok(waited < 12 * 60, `ziarno ${seed}: ${waited} ticków`);
  }
});

test('Petarda: pierwszy na mecie dostaje najwięcej, a reszta ma jeszcze chwilę', () => {
  const state = rolling();
  const { length } = trackIn(state);
  seat(state, 1, 0, length - 3);
  seat(state, 2, 3, length - 30);
  const events = until(state, (e) => e.type === 'home');
  assert.ok(events.some((e) => e.type === 'home' && e.player === 1 && e.place === 1));
  assert.ok(state.phaseEndsAt <= state.tick + RULES.late);
  until(state, (e) => e.type === 'home' && e.player === 2);
  until(state, (e) => e.type === 'score', {}, RULES.late + 5);
  assert.deepEqual(state.players.map((p) => p.gain), [0, 2, 1]);
  assert.deepEqual(ranking(state), [1, 2, 0]);
  // Na drugi zjazd ostatni rusza z przodu.
  until(state, (e) => e.type === 'grid', {}, RULES.finish + 5);
  assert.equal(state.race, 1);
  assert.deepEqual(state.players.map((p) => p.place), [0, 0, 0]);
  const order = ranking(state);
  assert.ok(state.players[0]!.y >= state.players[order.at(-1)!]!.y);
});

test('Petarda: każda trasa da się przejechać, a drugi zjazd ma inne odcinki', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const [a, b] = [trackOf(seed, 0, false), trackOf(seed, 1, false)];
    const keys = (track: typeof a) => track.parts.slice(1, -1).map((p) => p.key);
    assert.equal(keys(a).length, PARTS_PER_RACE);
    assert.equal(new Set(keys(a)).size, PARTS_PER_RACE);
    // Nowe są wszystkie, na które starczyło odcinków.
    assert.equal(keys(b).filter((k) => !keys(a).includes(k)).length, PARTS.length - PARTS_PER_RACE);
    for (const track of [a, b]) {
      for (const it of track.things) {
        if (!['rock', 'bale', 'bar', 'crate'].includes(it.kind)) continue;
        const half = halfAt(track, it.y);
        assert.ok(Math.abs(it.x) < half, `${it.kind} poza drogą, ziarno ${seed}`);
        // Obok każdej przeszkody w jednym rzędzie mieści się wózek, albo da się ją przeskoczyć.
        const row = track.things.filter((o) => ['rock', 'wall'].includes(o.kind) && Math.abs(o.y - it.y) < 1.5);
        const edges = [-half, ...row.flatMap((o) => [o.x - 1, o.x + 1]).sort((p, q) => p - q), half];
        assert.ok(edges.some((e, i) => i % 2 === 0 && edges[i + 1]! - e > RULES.size.wide * 2 + 0.5), `zastawione, ziarno ${seed}, metr ${it.y}`);
      }
    }
  }
  assert.ok(CARTS.every((cart) => cart.hp >= 2));
});

test('Petarda: lepszy bot wygrywa częściej, a głupie strategie przegrywają', () => {
  const wins = (first: keyof typeof BOT_SKILLS) => {
    let won = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const state = createDownhill(4, seed);
      const minds = state.players.map((_, id) => createBot(BOT_SKILLS[id ? 'normal' : first], seed * 31 + id));
      while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id)));
      if (placesOf(state)[0] === 1) won++;
    }
    return won;
  };
  const best = wins('hard');
  assert.ok(best >= 8, `hard: ${best}`);
  for (const way of ['idle', 'driver', 'hopper', 'slider'] as const) assert.ok(wins(way) <= 4, way);
});

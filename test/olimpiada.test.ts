import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/olimpiada/data/bots.ts';
import { BIKE, DIVE, FENCE, HAMMER, HORSE, LIFT, MOUSE, RULES, SKI, type SportKey, SPORTS, SPRINT, SWIM, VAULT, WALK, WAY } from '../src/olimpiada/data/rules.ts';
import { TEXTS } from '../src/olimpiada/data/texts.ts';
import { botInput, createBot } from '../src/olimpiada/sim/bots.ts';
import { clockOf, createOlimpiada, IDLE_INPUT, placesOf, pointsFor, pointsOf, rankOf, sportOf, step } from '../src/olimpiada/sim/olimpiada.ts';
import { type Cause, Streak } from '../src/olimpiada/sim/causes.ts';
import { judgeOf, landAt, PLAY } from '../src/olimpiada/sim/sports.ts';
import type { GameEvent, Input, OlimpiadaState } from '../src/olimpiada/sim/types.ts';
import { SPORTS as COSTUMES } from '../src/olimpiada/ui/costumes.ts';
import { Demo } from '../src/olimpiada/ui/demo.ts';

const keys = (what: Partial<Input>): Input => ({ ...IDLE_INPUT, ...what });
const [A, D, TAP] = [keys({ left: true }), keys({ right: true }), keys({ act: true, hold: true })];
const side = (s: number): Input => (s < 0 ? A : D);
/** Partia, w której pierwszy jest ten sport, tuż przed strzałem. */
function ready(sport: SportKey, players = 3, seed = 5): OlimpiadaState {
  const state = createOlimpiada(players, seed);
  state.sports[0] = sport;
  state.course = PLAY[sport].lay(state);
  return state;
}
/** Ta sama partia w chwili strzału. */
function started(sport: SportKey, players = 3, seed = 5): OlimpiadaState {
  const state = ready(sport, players, seed);
  while (state.phase !== 'play') step(state, []);
  return state;
}
/** Gra do końca konkurencji. `pick` mówi, co kto naciska w ticku liczonym od strzału. */
function play(state: OlimpiadaState, pick: (id: number, t: number) => Input | null): GameEvent[] {
  const all: GameEvent[] = [];
  while (state.phase === 'play') {
    step(state, state.players.map((_, id) => pick(id, clockOf(state) + 1) ?? IDLE_INPUT));
    all.push(...state.events);
  }
  return all;
}
const slips = (events: readonly GameEvent[], player: number) => events.flatMap((e) => (e.type === 'slip' && e.player === player ? [e.why] : []));
/** Na zmianę, co tyle ticków. */
const pace = (every: number) => (t: number): Input | null => (t % every ? null : side((t / every) % 2 ? -1 : 1));

test('na partię wypadają trzy różne sporty, po jednym z każdej grupy, i dokładnie jeden na mysz', () => {
  const seen = new Set<SportKey>();
  for (let seed = 1; seed < 80; seed++) {
    const { sports } = createOlimpiada(4, seed);
    assert.equal(sports.length, RULES.rounds);
    for (const group of RULES.groups) assert.equal(sports.filter((s) => group.includes(s)).length, 1);
    assert.equal(sports.filter((s) => MOUSE.has(s)).length, 1);
    for (const s of sports) seen.add(s);
  }
  assert.equal(seen.size, SPORTS.length);
});

test('każdy sport ma strój, opis i klawisze', () => {
  assert.deepEqual([...COSTUMES], [...SPORTS]);
  for (const sport of SPORTS) {
    const { name, steps, keys } = TEXTS.sport[sport];
    assert.ok(name && steps.length && steps.length < 3 && keys.length && keys.every(({ key, text }) => key && text), sport);
  }
});

test('punkty są za pokonanych i za medale, a remis daje to samo', () => {
  assert.deepEqual([1, 2, 3, 4, 8].map((place) => pointsFor(place, 8)), [11, 8, 6, 4, 0]);
  assert.deepEqual(rankOf([5, 9, 9, 1]), [3, 1, 1, 4]);
});

test('kto tylko stoi, nie dostaje ani punktu', () => {
  for (const sport of ['sprint', 'hammer', 'lift', 'swim', 'dive', 'ribbon', 'fence'] as const) {
    const state = started(sport);
    play(state, () => null);
    assert.deepEqual(pointsOf(state), [0, 0, 0], sport);
    assert.deepEqual(state.players[0]!.medals, [0, 0, 0], sport);
  }
});

test('sprint: szybsze nogi wygrywają, a ten sam klawisz dwa razy to potknięcie', () => {
  const state = started('sprint');
  const events = play(state, (id, t) => (id === 2 ? (t % 8 ? null : A) : pace(id ? 9 : 6)(t)));
  assert.deepEqual(state.players.map((p) => p.places[0]), [1, 2, 3]);
  assert.deepEqual([slips(events, 0), slips(events, 1)], [[], []]);
  assert.ok(slips(events, 2).includes('trip'));
  assert.ok(state.players[0]!.marks[0]!.ok);
});

test('sprint: ruch przed strzałem to falstart, a walenie w oba klawisze nic nie daje', () => {
  const state = ready('sprint');
  while (state.phase !== 'ready') step(state, []);
  while (state.tick < state.phaseAt + 25) step(state, []);
  step(state, [A]);
  assert.ok(state.events.some((e) => e.type === 'slip' && e.player === 0 && e.why === 'early'));
  assert.equal(state.players[0]!.body.lock, SPRINT.falseStart);
  while (state.phase === 'ready') step(state, []);
  play(state, (id, t) => (id === 1 ? pace(7)(t) : id === 2 && t % 3 === 0 ? keys({ left: true, right: true }) : null));
  assert.ok(state.players[2]!.body.x < 5);
});

test('chód: biec wolno tylko wtedy, gdy sędzia czyta', () => {
  const state = started('walk');
  const { course } = state;
  const run = keys({ hold: true });
  const events = play(state, (id, t) => (id === 0 || (id === 1 && judgeOf(course, t).left > 20) ? run : null));
  assert.ok(slips(events, 0).includes('card'));
  assert.deepEqual(slips(events, 1), []);
  assert.deepEqual(state.players.map((p) => p.places[0]), [2, 1, 3]);
  assert.ok(!state.players[2]!.marks[0]!.ok, 'samym chodzeniem nie dojdzie się do mety');
  assert.ok(judgeOf(course, course[0]!).left === 0 && judgeOf(course, course[0]! - 1).left === 1);
  assert.ok(WALK.warn.from >= 35, 'na reakcję i zwolnienie musi zostać czas');
});

test('konie: nad rowem wystarcza tylko długi skok, czyli przytrzymany klawisz', () => {
  for (const clean of [false, true]) {
    const state = started('horse');
    state.course = [HORSE.first, 1];
    const hop = HORSE.hops[clean ? 1 : 0]!;
    const middle = HORSE.first + HORSE.wide / 2;
    let at = 0;
    const events = play(state, (id, t) => {
      const { body } = state.players[0]!;
      if (id) return null;
      if (!at && body.x >= middle - (hop / 2) * HORSE.pace * (clean ? HORSE.heavy : 1)) return ((at = t), TAP);
      return at && t < at + (clean ? 20 : 5) ? keys({ hold: true }) : null;
    });
    assert.equal(slips(events, 0).includes('rail'), !clean);
    assert.ok(slips(events, 1).includes('rail'), 'bez skoku drążek spada');
    assert.equal(state.players[0]!.marks[0]!.ok, true);
  }
});

test('tyczka: wyżej leci ten, kto puszcza, gdy się prostuje, a bez wbicia nie ma skoku', () => {
  const state = started('vault', 4);
  const at = [VAULT.best, 0.5];
  const events = play(state, (id, t) => {
    const { body } = state.players[id]!;
    if (id === 3) return body.x > 6 && !body.stage ? TAP : pace(8)(t);
    if (id === 2) return pace(8)(t);
    if (body.stage === 0) return body.x > VAULT.runway - 0.5 ? TAP : pace(8)(t);
    return body.stage === 1 && body.a < at[id]! ? keys({ hold: true }) : null;
  });
  const [first, second, third, fourth] = state.players.map((p) => p.marks[0]!.value);
  assert.ok(first! > second! && second! > third! && first! > fourth!, `${first} ${second} ${third} ${fourth}`);
  assert.equal(state.players[0]!.body.tries.length, VAULT.tries);
  assert.ok(slips(events, 2).includes('blunt'));
  assert.ok(slips(events, 3).includes('dig'), 'wbita za wcześnie tylko przewraca');
});

test('kocioł: liczą się obroty myszy, a puszczony musi być z przodu', () => {
  const state = started('hammer', 4);
  const turn = (t: number, speed: number) => keys({ hold: true, aim: (t * speed + 1000) % 1 });
  const events = play(state, (id, t) => {
    const { body } = state.players[id]!;
    if (body.stage) return null;
    // Puszcza po dwustu tickach: z przodu, z tyłu, a trzecia osoba kręci w drugą stronę i dwa razy wolniej.
    const speed = [HAMMER.fast, HAMMER.fast, -HAMMER.fast / 2][id];
    if (speed === undefined) return keys({ hold: true, aim: 0.3 });
    const front = Math.abs(body.a - Math.round(body.a) - (id === 1 ? 0.5 : 0));
    return t - body.since > 200 && Math.min(front, 1 - front) < 0.03 ? null : turn(t, speed);
  });
  const marks = state.players.map((p) => p.marks[0]!.value);
  assert.ok(marks[0]! > 60, String(marks));
  assert.ok(marks[2]! > HAMMER.near && marks[2]! < 40, String(marks));
  assert.deepEqual([marks[1], marks[3]], [0, 0]);
  assert.ok(slips(events, 1).includes('cage') && !slips(events, 0).includes('cage'));
});

test('kocioł: wielkość kółek nic nie daje, a klik bez kręcenia nie rzuca', () => {
  const state = started('hammer', 1);
  for (let i = 0; i < 20; i++) step(state, [keys({ hold: i % 4 < 2, aim: 0.1 })]);
  assert.equal(state.players[0]!.body.stage, 0);
  // Mysz przeskakuje na drugą stronę koła co tick: to nie jest kręcenie.
  for (let i = 0; i < 120; i++) step(state, [keys({ hold: true, aim: i % 2 ? 0.49 : 0 })]);
  assert.ok(Math.abs(state.players[0]!.body.v) < HAMMER.fast / 2);
});

test('ciężary: w górę idą od walenia w spację, a trzyma dłużej ten, kto poprawia przechył', () => {
  const state = started('lift');
  const events = play(state, (id, t) => {
    const { body } = state.players[id]!;
    if (body.stage === 0) return t % 8 ? null : id === 2 ? side(t % 16 ? -1 : 1) : TAP;
    return id === 0 && t % 6 === 0 && Math.abs(body.a + body.b * 12) > 0.12 ? side(-(body.a + body.b * 12)) : null;
  });
  assert.ok(state.players[0]!.marks[0]!.value > state.players[1]!.marks[0]!.value + 20);
  assert.ok(slips(events, 1).includes('drop'));
  assert.ok(state.players[1]!.marks[0]!.value >= LIFT.base);
  assert.equal(state.players[2]!.marks[0]!.ok, false);
});

test('rower: wygrywa bieg pasujący do terenu, a zły zrywa łańcuch', () => {
  const state = started('bike');
  const { course } = state;
  const events = play(state, (id, t) => {
    const { body } = state.players[id]!;
    if (id === 2) return null;
    const want = landAt(course, body.x) + 1;
    const way = id || !body.n || t % 8 ? 0 : Math.sign(want - body.n);
    return keys({ holdUp: true, higher: way > 0, lower: way < 0 });
  });
  assert.deepEqual(state.players.map((p) => p.places[0]), [1, 2, 3]);
  assert.deepEqual(slips(events, 0), []);
  assert.ok(new Set(course).size > 2 && course.every((land, i) => land !== course[i - 1]));
  const stuck = started('bike', 1);
  stuck.course = [2, ...Array.from({ length: 10 }, () => 0)];
  const torn = play(stuck, (_id, t) => keys({ holdUp: true, higher: t === 3 || t === 9 }));
  assert.ok(slips(torn, 0).includes('chain'));
  assert.equal(BIKE.paces.length, BIKE.gears);
});

test('narty: bez telemarku jest wywrotka i krótszy skok', () => {
  const state = started('ski');
  const events = play(state, (id) => {
    const { body } = state.players[id]!;
    const since = clockOf(state) + 1 - body.since;
    if (id > 1) return null;
    if (body.stage === 0) return since === SKI.inrun ? TAP : null;
    if (body.stage !== 1) return null;
    if (SKI.flight - since === SKI.ideal) return id ? null : TAP;
    return keys({ aim: -body.b / SKI.reach });
  });
  const [first, second] = state.players.map((p) => p.body.tries);
  assert.ok(first!.every((x, i) => x > second![i]! * 1.5), `${first} ${second}`);
  assert.ok(slips(events, 1).every((why) => why === 'crash') && !slips(events, 0).length);
  // Kto w ogóle nie rusza myszą, tego zwykle przewraca wiatr.
  const falls = [1, 2, 3, 4, 5, 6].map((seed) => slips(play(started('ski', 1, seed), () => null), 0).filter((why) => why === 'crash').length);
  assert.ok(falls.every((n) => n > 0), String(falls));
});

test('pływanie: liczy się trafianie w rytm, a bez oddechu woda idzie nosem', () => {
  const state = started('swim', 4);
  const { course } = state;
  const events = play(state, (id, t) => {
    const i = course.findIndex((at, k) => k % 2 === 0 && at === t);
    if (id === 1) return pace(5)(t);
    if (i < 0 || id === 3) return null;
    const way = course[i + 1]!;
    return way === WAY.up ? (id === 2 ? null : keys({ up: true })) : side(way === WAY.left ? -1 : 1);
  });
  assert.ok(state.players[0]!.marks[0]!.ok);
  assert.ok(state.players[1]!.body.x < SWIM.length / 3);
  assert.deepEqual(slips(events, 0), []);
  assert.ok(slips(events, 2).length && slips(events, 2).every((why) => why === 'gulp'));
  assert.ok(state.players[2]!.marks[0]!.value > state.players[0]!.marks[0]!.value + 0.5);
  const breaths = course.filter((way, k) => k % 2 && way === WAY.up).length;
  assert.ok(breaths >= 5 && breaths < course.length / 8, String(breaths));
});

test('woda: głową w dół daje punkty, a stanie na trampolinie nie', () => {
  const state = started('dive');
  const events = play(state, (id) => {
    const { body } = state.players[id]!;
    if (body.stage !== 1 || id === 2) return null;
    // Gdzie skończy, jeśli teraz puści klawisz.
    const end = body.a + (DIVE.fall - (clockOf(state) - body.since)) * DIVE.open + (body.v - DIVE.open) / DIVE.turn;
    return id || end < 2.5 ? keys({ holdDown: true }) : null;
  });
  const { tries } = state.players[0]!.body;
  assert.equal(tries.length, DIVE.tries);
  assert.ok(tries.every((x) => x > DIVE.base + 1.5 * DIVE.each), String(tries));
  assert.ok(slips(events, 2).length === DIVE.tries && slips(events, 2).every((why) => why === 'flop'));
});

test('wstążka: cztery strony, zła plącze, a machanie między nutami nic nie znaczy', () => {
  const state = started('ribbon');
  const { course } = state;
  const at = (t: number) => course.findIndex((x, i) => i % 2 === 0 && x === t);
  const swing = (spot: number) => keys({ act: true, spot });
  const events = play(state, (id, t) => {
    const i = at(t);
    // Pierwsza osoba dokłada machnięcie w przeciwną stronę w połowie drogi do następnej nuty.
    if (i < 0) return id === 0 && at(t - 18) >= 0 && course.every((x, k) => k % 2 || Math.abs(x - t) > 14) ? swing(1) : null;
    return id > 1 ? null : swing(id ? 1 + (course[i + 1]! % 4) : course[i + 1]!);
  });
  assert.equal(state.players[0]!.marks[0]!.value, 10);
  assert.equal(state.players[1]!.marks[0]!.value, 0);
  assert.ok(slips(events, 1).every((why) => why === 'tangle') && !slips(events, 0).length);
  assert.deepEqual([...new Set(course.filter((_, i) => i % 2))].sort(), [1, 2, 3, 4]);
  // Układ mieści się na kartce trzy na trzy, więc mysz nie ucieka z ekranu, i nigdy nie każe machnąć dwa razy w tę samą stronę.
  let [x, y] = [0, 0];
  for (let i = 1; i < course.length; i += 2) {
    const way = course[i]!;
    assert.notEqual(way, course[i - 2]);
    x += Number(way === WAY.right) - Number(way === WAY.left);
    y += Number(way === WAY.up) - Number(way === WAY.down);
    assert.ok(Math.abs(x) < 2 && Math.abs(y) < 2);
  }
});

test('szermierka: szybszy dostaje premię, a szeregowego z białą flagą się nie tnie', () => {
  const state = started('fence', 4);
  const { course } = state;
  const sent = (t: number, late: number) => course.findIndex((x, i) => i % 3 === 0 && x === t - late);
  const events = play(state, (id, t) => {
    const i = sent(t, [24, 32, 32, 30][id]!);
    if (i < 0) return null;
    const [dummy, white] = [course[i + 1]!, course[i + 2]!];
    if (id === 3) return keys({ act: true, spot: -1 });
    if (id === 2 && white >= 0) return keys({ act: true, spot: white });
    return dummy < 0 ? null : keys({ act: true, spot: dummy });
  });
  const touches = events.filter((e) => e.type === 'touch');
  assert.equal(touches.length, FENCE.bouts);
  assert.ok(touches.every((e) => e.type === 'touch' && e.player === 0));
  assert.deepEqual(state.players.map((p) => p.places[0]), [1, 2, 3, 4]);
  assert.equal(slips(events, 2).filter((why) => why === 'white').length, FENCE.fakes + FENCE.mixed);
  assert.equal(slips(events, 1).length, 0);
  assert.ok(slips(events, 3).includes('miss'));
  for (let i = 0; i < course.length; i += 3) assert.ok(course[i + 1] !== course[i + 2] && course[i + 1]! < FENCE.spots.length);
});

test('witaminy skracają karę po potknięciu', () => {
  const locks = [false, true].map((gear) => {
    const state = started('sprint');
    state.players[0]!.gear = gear;
    step(state, [A]);
    for (let i = 0; i < 9; i++) step(state, []);
    step(state, [A]);
    return state.players[0]!.body.lock - clockOf(state);
  });
  assert.ok(locks[1]! < locks[0]!);
});

test('partia trwa około półtorej minuty, a lepszy gracz zwykle wygrywa', () => {
  let [wins, ticks] = [0, 0];
  const games = 24;
  for (let g = 0; g < games; g++) {
    const state = createOlimpiada(6, 100 + g);
    const minds = state.players.map((_, id) => createBot(id ? BOT_SKILLS.normal : BOT_SKILLS.hard, g * 50 + id));
    while (state.phase !== 'over') step(state, minds.map((mind, id) => botInput(mind, state, id)));
    wins += Number(placesOf(state)[0] === 1);
    ticks += state.tick;
    assert.equal(state.players[0]!.marks.length, RULES.rounds);
    assert.ok(sportOf(state));
  }
  assert.ok(wins >= games / 2, `wygrane ${wins} z ${games}`);
  assert.ok(ticks / games / 60 > 75 && ticks / games / 60 < 110, `${ticks / games / 60} s`);
});

test('pokaz przed konkurencją kończy się dobrze, mieści się w karcie i nie rusza meczu', () => {
  for (const sport of SPORTS) {
    for (let seed = 1; seed < 7; seed++) {
      const real = createOlimpiada(4, seed);
      real.sports[0] = sport;
      real.course = PLAY[sport].lay({ rng: seed * 77 });
      const before = JSON.stringify(real.players);
      const demo = new Demo();
      const seen: GameEvent[] = [];
      let on = 0;
      for (; real.tick < real.phaseEndsAt; real.tick++) {
        const shown = demo.follow(real, 1);
        if (shown) on++;
        assert.equal(shown?.tick ?? real.tick, real.tick);
        seen.push(...demo.events);
      }
      assert.equal(on, RULES.demo, sport);
      assert.equal(JSON.stringify(real.players), before);
      assert.deepEqual(seen.filter((e) => e.type === 'slip'), [], `${sport} ${seed}`);
      // W chodzie nie ma dobrych ruchów, tam wystarczy nie dostać kartki.
      if (sport !== 'walk') assert.ok(seen.some((e) => e.type === 'good' && e.q > 0.8), `${sport} ${seed}`);
      real.phase = 'ready';
      assert.equal(demo.follow(real, 1), null);
    }
  }
});

/** Gra sam pierwszy gracz, a wynik to kolejne podpowiedzi, które by zobaczył. */
function told(sport: SportKey, pick: (state: OlimpiadaState, t: number) => Input, seed = 5): Cause[] {
  const state = started(sport, 2, seed);
  const streak = new Streak();
  const tips: Cause[] = [];
  while (state.phase === 'play' && tips.length < 3) {
    step(state, [pick(state, clockOf(state) + 1)]);
    const cause = state.phase === 'play' && streak.watch(sport, state.events, 0, state.players[0]!.body, clockOf(state), state.course);
    if (cause) {
      assert.ok(TEXTS.tips[sport]?.[cause], `${sport}: ${cause}`);
      tips.push(cause);
    }
  }
  return tips;
}

test('podpowiedź trafia w to, co ktoś psuje', () => {
  const body = (state: OlimpiadaState) => state.players[0]!.body;
  const hop = (early: number, hold: boolean) => {
    let last = -1;
    return (state: OlimpiadaState) => {
      const { x, n, v } = body(state);
      if (n === last || state.course[n * 2]! - x >= early * Math.max(v, 0.1)) return IDLE_INPUT;
      last = n;
      return keys({ act: true, hold });
    };
  };
  // Skok na długo przed drążkiem kończy się lądowaniem tuż przed nim.
  assert.equal(told('horse', hop(34, false))[0], 'soon');
  assert.equal(told('horse', hop(1, false))[0], 'late');
  assert.ok(told('horse', hop(16, false)).includes('short'));
  assert.equal(told('walk', () => keys({ hold: true }))[0], 'judge');
  assert.equal(told('vault', () => IDLE_INPUT)[0], 'blunt');
  assert.equal(told('vault', (_, t) => (t === 20 ? TAP : IDLE_INPUT))[0], 'dig');
  const plant = (release: number) => (state: OlimpiadaState) => {
    const { stage, a, x } = body(state);
    return stage ? keys({ hold: a < release }) : x > VAULT.runway - 1 ? TAP : IDLE_INPUT;
  };
  assert.equal(told('vault', plant(0.3))[0], 'soon');
  assert.equal(told('vault', plant(9))[0], 'late');
  const spin = (at: number, way = 1) => {
    let turn = 0;
    return (state: OlimpiadaState) => {
      if (body(state).stage) return IDLE_INPUT;
      turn += 0.03 * way;
      return keys({ aim: ((turn % 1) + 1) % 1, hold: Math.abs(turn) < at });
    };
  };
  assert.equal(told('hammer', spin(4.7))[0], 'soon');
  assert.equal(told('hammer', spin(5.3))[0], 'late');
  assert.equal(told('hammer', spin(4.7, -1))[0], 'soon');
  assert.equal(told('hammer', spin(99))[0], 'dizzy');
  assert.equal(told('bike', () => keys({ holdUp: true, higher: true }))[0], 'heavy');
  assert.equal(told('bike', () => keys({ holdUp: true, lower: true }))[0], 'light');
  const jump = (at: number, aim: number) => (state: OlimpiadaState, t: number) => keys({ act: !body(state).stage && t - body(state).since === at, aim });
  assert.deepEqual(told('ski', jump(SKI.inrun - SKI.jump * 2 + 1, 1)).slice(0, 2), ['soon', 'lean']);
  assert.equal(told('ski', () => IDLE_INPUT)[0], 'late');
  const stroke = (off: number, pick: (way: number) => Partial<Input>) => (state: OlimpiadaState, t: number) => {
    const { n } = body(state);
    return t === state.course[n * 2]! + off ? keys(pick(state.course[n * 2 + 1]!)) : IDLE_INPUT;
  };
  const arm = (way: number): Partial<Input> => (way === WAY.up ? { up: true, holdUp: true } : way === WAY.left ? { left: true } : { right: true });
  assert.equal(told('swim', stroke(0, (way) => arm(way === WAY.left ? WAY.right : WAY.left)))[0], 'wrong');
  // Kto wali na oślep, ten czasem trafi, więc żadna pomyłka nie powtarza się z rzędu.
  assert.equal(told('swim', (_, t) => (t % 9 ? IDLE_INPUT : D)).at(-1), 'often');
  assert.equal(told('ribbon', stroke(0, (way) => ({ act: true, spot: way === WAY.left ? WAY.right : WAY.left })))[0], 'wrong');
  assert.equal(told('dive', () => IDLE_INPUT).length > 0, true);
  const cut = (wait: number, pick: (dummy: number, white: number) => number) => (state: OlimpiadaState, t: number) => {
    const { n } = body(state);
    const [at, dummy, white] = state.course.slice(n * 3);
    const spot = pick(dummy!, white!);
    return t === at! + wait && spot >= 0 ? keys({ act: true, spot }) : IDLE_INPUT;
  };
  assert.equal(told('fence', cut(-10, () => 0))[0], 'soon');
  assert.equal(told('fence', () => IDLE_INPUT)[0], 'late');
  assert.ok(told('fence', cut(20, (_, white) => white), 7).includes('white') || told('fence', cut(20, (_, white) => white), 8).includes('white'));
});

test('kto gra dobrze, nie dostaje podpowiedzi', () => {
  for (const sport of SPORTS) {
    const mind = createBot({ mash: 7.5, aim: 0.6, react: 13, slip: 0 }, 3);
    assert.deepEqual(told(sport, (state) => botInput(mind, state, 0)).filter((cause) => cause !== 'feet'), [], sport);
  }
});

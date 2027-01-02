import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/parade/data/bots.ts';
import { recruitsFor, RULES } from '../src/parade/data/rules.ts';
import { botInput, createBot, type BotMind } from '../src/parade/sim/bots.ts';
import { PARADE } from '../src/parade/sim/online.ts';
import { canWrite, columnOf, createParade, dutyOf, IDLE_INPUT, INSPECTION, kindsOf, meaning, MIRROR, NOWHERE, PAIRS, PLAIN, results, skipped, step } from '../src/parade/sim/parade.ts';
import type { GameEvent, Input, ParadeState, Pose, Show } from '../src/parade/sim/types.ts';
import { Sight } from '../src/parade/ui/sight.ts';
import { freshSeed } from '../src/net/fresh.ts';
import { Referee, RemoteRound } from '../src/net/round.ts';

const crew = (state: ParadeState, seed: number, levels: Difficulty[] = []): BotMind[] => state.players.map((_, id) => createBot(BOT_SKILLS[levels[id] ?? 'normal'], seed + id * 31));
const orders = (state: ParadeState, minds: BotMind[], show: Show = state): Input[] => minds.map((mind, id) => botInput(mind, show, { player: id, seat: state.hidden.seats[id]! }));

function play(state: ParadeState, minds: BotMind[], until: (s: ParadeState) => boolean): GameEvent[] {
  const seen: GameEvent[] = [];
  while (!until(state)) {
    step(state, orders(state, minds));
    seen.push(...state.events);
  }
  return seen;
}

/** Marsz już trwa, padła jedna komenda, a nikt nic nie robi. */
function marching(players = 5, seed = 3): ParadeState {
  const state = createParade(players, seed);
  while (state.order.number < 1) step(state, []);
  return state;
}
const point = (recruit: number): Input => ({ ...IDLE_INPUT, aim: recruit, point: true });
/** Rekrut, za którym nikt się nie ukrywa. */
const real = (state: ParadeState): number => state.recruits.findIndex((_, i) => !state.hidden.seats.includes(i));

test('to samo ziarno i te same rozkazy dają ten sam przebieg, także po skopiowaniu stanu w połowie gry', () => {
  for (const copy of [(s: ParadeState) => structuredClone(s), (s: ParadeState) => JSON.parse(JSON.stringify(s)) as ParadeState]) {
    const a = createParade(8, 42);
    play(a, crew(a, 7), (s) => s.tick === 1500);
    const b = copy(a);
    assert.deepEqual(b, a);
    play(a, crew(a, 9), (s) => s.phase === 'over');
    play(b, crew(b, 9), (s) => s.phase === 'over');
    assert.deepEqual(b, a);
  }
});

test('bot nie dostaje ani miejsc innych graczy, ani niczego, co jest ukryte', () => {
  const state = createParade(8, 5);
  const honest = crew(state, 11);
  const blindfolded = crew(state, 11);
  while (state.phase !== 'over') {
    // Każde sięgnięcie do ukrytej części kończy się błędem.
    const show = new Proxy(state, { get: (s, key) => { if (key === 'hidden') throw new Error('bot podgląda'); return s[key as keyof ParadeState]; } }) as Show;
    const inputs = orders(state, honest);
    assert.deepEqual(orders(state, blindfolded, show), inputs);
    step(state, inputs);
  }
});

test('ukryty gracz i prawdziwy rekrut zostawiają na ekranie taki sam ślad', () => {
  const state = marching();
  const [mine, other] = [state.hidden.seats[0]!, real(state)];
  const plan = state.hidden.plans[other]!;
  Object.assign(plan, { pose: 4, at: state.tick + 1, fixAt: -1 });
  step(state, [{ ...IDLE_INPUT, pose: 4 }]);
  assert.deepEqual(state.recruits[mine], state.recruits[other]);
  // Czkawka po pudle i czkawka prawdziwego rekruta też są takie same.
  state.hidden.nextHiccupAt = state.tick + 1;
  step(state, [point(other)]);
  const hiccups = state.events.filter((e) => e.type === 'hiccup');
  assert.equal(hiccups.length, 2);
  const [a, b] = hiccups.map((e) => state.recruits[e.recruit]!.hiccupUntil);
  assert.equal(a, b);
});

test('kolumna to pełne szeregi, a każdy gracz stoi gdzie indziej', () => {
  for (const players of [5, 6, 7, 8]) {
    const state = createParade(players, players);
    assert.equal(state.recruits.length, recruitsFor(players));
    assert.equal(state.recruits.length % RULES.rows, 0);
    assert.equal(new Set(state.hidden.seats).size, players);
    play(state, crew(state, players), (s) => {
      const seats = s.hidden.seats.filter((seat) => seat !== NOWHERE);
      assert.equal(new Set(seats).size, seats.length);
      return s.phase === 'over';
    });
    assert.ok(!state.hidden.seats.includes(NOWHERE), 'na koniec każdy gdzieś stoi');
  }
});

test('każda komenda zmienia postawę, a zmyłki zaczynają się później i nigdy nie idą dwie z rzędu', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const state = createParade(5, seed);
    let tricks = 0;
    let count = 0;
    let before = { right: 0 as Pose, trick: false };
    while (state.phase !== 'over') {
      step(state, []);
      if (state.events.some((e) => e.type === 'next')) before = { right: 0, trick: false };
      if (!state.events.some((e) => e.type === 'order')) continue;
      count++;
      const { pose, right, trick } = state.order;
      assert.notEqual(pose, before.right);
      assert.equal(right, trick ? before.right : pose);
      assert.ok(!(trick && before.trick), 'dwie zmyłki z rzędu');
      if (trick) assert.ok(RULES.marchTicks - (state.phaseEndsAt - state.tick) >= RULES.tricksFrom[state.part ? 1 : 0]);
      if (trick) tricks++;
      assert.ok(state.phaseEndsAt - state.tick >= RULES.gapLast / 2, 'ostatnia komenda jest za późno');
      before = state.order;
    }
    assert.ok(count >= 50 && count <= 72, `${count} komend`);
    assert.ok(tricks >= 2, `${tricks} zmyłek przy ziarnie ${seed}`);
  }
});

test('prawdziwi rekruci zwykle maszerują równo, ale czasem się mylą', () => {
  let right = 0;
  let wrong = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const state = createParade(8, seed);
    while (state.phase !== 'over') {
      step(state, []);
      if (state.order.number && state.tick === state.order.at + 58) state.recruits.forEach((r, i) => {
        if (state.hidden.seats.includes(i)) return;
        if (r.pose === state.order.right) right++;
        else wrong++;
      });
    }
  }
  const share = wrong / (right + wrong);
  assert.ok(share > 0.01 && share < 0.06, `myli się ${(share * 100).toFixed(1)}% rekrutów`);
});

test('trafne wskazanie daje punkty, a złapany wraca w innym miejscu', () => {
  const state = marching();
  const victim = state.hidden.seats[1]!;
  step(state, [point(victim)]);
  assert.deepEqual(state.events, [{ type: 'caught', by: [0], victim: 1, recruit: victim }]);
  assert.equal(state.players[0]!.points, RULES.catchPoints);
  assert.equal(state.players[1]!.points, RULES.caughtPoints);
  assert.equal(state.hidden.seats[1], NOWHERE);
  // Drugi, spóźniony klik w to samo miejsce nic nie kosztuje, bo stoi tam już sam generał.
  step(state, [IDLE_INPUT, IDLE_INPUT, point(victim)]);
  assert.deepEqual(state.events, []);
  assert.equal(state.players[2]!.points, 0);
  for (let i = 0; i < RULES.unmaskedTicks; i++) step(state, []);
  assert.notEqual(state.hidden.seats[1], NOWHERE);
  assert.notEqual(state.hidden.seats[1], victim);
});

test('pudło kosztuje punkt i czkawkę u tego, kto wskazał', () => {
  const state = marching();
  step(state, [point(real(state))]);
  assert.equal(state.players[0]!.points, RULES.wrongPoints);
  assert.ok(state.events.some((e) => e.type === 'hiccup' && e.recruit === state.hidden.seats[0]));
  assert.ok(state.recruits[state.hidden.seats[0]!]!.hiccupUntil > state.tick);
  // Następny gwizdek dopiero po przerwie.
  const target = state.hidden.seats[1]!;
  step(state, [point(target)]);
  assert.equal(state.players[0]!.catches, 0);
  while (state.tick < state.players[0]!.readyAt - 1) step(state, []);
  step(state, [point(target)]);
  assert.equal(state.players[0]!.catches, 1);
});

test('w tym samym ticku punkty dostają wszyscy, którzy trafili, a dwóch może złapać siebie nawzajem', () => {
  const state = marching();
  const [a, b] = state.hidden.seats as [number, number];
  step(state, [point(b), point(a), point(b)]);
  assert.deepEqual(state.players.map((p) => p.points), [RULES.catchPoints + RULES.caughtPoints, RULES.catchPoints + RULES.caughtPoints, RULES.catchPoints, 0, 0]);
  assert.equal(state.players[1]!.caught, 1, 'dwa wskazania to jedna wpadka');
});

test('bzdurne rozkazy nic nie robią', () => {
  const state = marching();
  const mine = state.hidden.seats[0]!;
  const before = structuredClone(state.recruits[mine]);
  for (const aim of [mine, -5, 999, 1.5, NaN, Infinity]) step(state, [{ pose: 9 as Pose, aim, point: true, chalk: 9 as Pose, write: true }]);
  assert.deepEqual(state.players[0], { points: 0, catches: 0, caught: 0, wrong: 0, readyAt: 0, wrote: false });
  assert.equal(state.recruits[mine]!.pose, before!.pose);
});

test('kto wskoczył w nowego rekruta, nie odpowiada za komendę sprzed swojego przyjścia', () => {
  let checked = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const state = marching(5, seed);
    // Złapany tak, żeby wrócił dwa ticki po nowej komendzie, zanim ktokolwiek zdąży się ruszyć.
    while (state.tick < state.hidden.nextOrderAt + 1 - RULES.unmaskedTicks) step(state, []);
    step(state, [IDLE_INPUT, point(state.hidden.seats[0]!)]);
    while (state.hidden.seats[0] === NOWHERE) step(state, []);
    const seat = state.hidden.seats[0]!;
    const plan = state.hidden.plans[seat]!;
    if (state.tick > state.order.at + RULES.reactFrom || plan.fixAt > 0 || plan.at > state.order.at + 60) continue;
    while (state.tick < state.order.at + 60) step(state, []);
    assert.equal(state.recruits[seat]!.pose, state.order.right, `ziarno ${seed}`);
    checked++;
  }
  assert.ok(checked >= 15, `sprawdzone tylko ${checked} razy`);
});

test('wskazywanie na oślep przegrywa, a lepszy gracz wygrywa częściej, niż wypada z losu', () => {
  let blindPlaces = 0;
  let wins = 0;
  for (let g = 0; g < 40; g++) {
    const blind = createParade(8, g);
    const minds = crew(blind, g * 97);
    while (blind.phase !== 'over') {
      const inputs = orders(blind, minds);
      inputs[0] = { ...inputs[0]!, aim: (blind.tick * 7 + g) % blind.recruits.length, point: true };
      step(blind, inputs);
    }
    blindPlaces += results(blind).places[0]!;
    assert.ok(blind.players[0]!.points < 0);
    const state = createParade(8, g + 500);
    play(state, crew(state, g * 131, ['hard']), (s) => s.phase === 'over');
    if (results(state).places[0] === 1) wins++;
  }
  assert.ok(blindPlaces / 40 > 7.5, `na oślep średnie miejsce ${blindPlaces / 40}`);
  assert.ok(wins >= 14 && wins <= 32, `lepszy wygrał ${wins} z 40`);
});

test('przez internet gracza nie zdradza opóźnienie: ruchy graczy i prawdziwych rekrutów widać tak samo późno', () => {
  const players = 8;
  const referee = new Referee(PARADE, Array.from({ length: players }, (_, i) => i < 2), 11, 'normal');
  const sent: { at: number; from: number; tick: number; order: number[] }[] = [];
  const frames: { at: number; first: number; orders: number[][][]; margin: number }[] = [];
  let now = 0;
  // Trzy razy dłuższa droga niż zwykle, żeby różnica była wyraźna.
  const way = 20;
  const guests = [0, 1].map((me) => new RemoteRound(PARADE, { players, seed: 11, me, lead: way * 2 }, (tick, order) => sent.push({ at: now + way, from: me, tick, order })));
  const minds = [0, 1].map((me) => PARADE.createBot('normal', 70 + me));
  // Rekrut może ruszyć się drugi raz, zanim dojdzie wieść o pierwszym.
  const changed = referee.state.recruits.map(() => [] as number[]);
  const waits = { player: new Set<number>(), recruit: new Set<number>() };
  const moves = { player: 0, recruit: 0 };
  let before = structuredClone(referee.state.recruits);
  let seen = structuredClone(referee.state.recruits);
  while (referee.state.phase !== 'over') {
    now++;
    for (const s of sent.filter((s) => s.at === now)) referee.receive(s.from, s.tick, s.order);
    frames.push({ at: now + way, first: referee.state.tick + 1, orders: [referee.advance()], margin: Math.min(referee.margin(0), referee.margin(1)) });
    referee.state.recruits.forEach((r, i) => r.pose !== before[i]!.pose && changed[i]!.push(now));
    before = structuredClone(referee.state.recruits);
    for (const f of frames.filter((f) => f.at === now)) for (const g of guests) g.receive(f);
    guests.forEach((g, me) => g.advance(PARADE.think(minds[me]!, g.state, me)));
    const { recruits, hidden } = guests[0]!.state;
    recruits.forEach((r, i) => {
      if (r.pose === seen[i]!.pose) return;
      const wait = now - changed[i]!.shift()!;
      if (i === hidden.seats[0]) return;
      const kind = hidden.seats.includes(i) ? 'player' : 'recruit';
      waits[kind].add(wait);
      moves[kind]++;
    });
    seen = structuredClone(recruits);
  }
  assert.ok(moves.player > 100 && moves.recruit > 500, JSON.stringify(moves));
  assert.deepEqual([...waits.player], [way]);
  assert.deepEqual([...waits.recruit], [way]);
});

test('na ekranie własny rekrut rusza się od razu, a cudzy ruch zaczyna się od początku, nawet gdy wieść przyszła późno', () => {
  const state = marching();
  const [mine, other] = [state.hidden.seats[0]!, real(state)];
  const sight = new Sight();
  sight.reset(state);
  const late = structuredClone(state);
  late.tick += 15;
  Object.assign(late.recruits[other]!, { pose: 4, since: state.tick });
  const show = sight.follow(late, [{ type: 'hiccup', recruit: other }], mine, 3);
  assert.deepEqual([show.recruits[mine]!.pose, show.recruits[mine]!.since], [3, late.tick]);
  assert.deepEqual([show.recruits[other]!.pose, show.recruits[other]!.since], [4, late.tick]);
  assert.equal(show.recruits[other]!.hiccupUntil, late.tick + RULES.hiccupTicks);
  // Stan, na którym liczy się partia, zostaje nietknięty.
  assert.equal(late.recruits[mine]!.pose, 0);
});

test('rekrut słucha gracza, odkąd ten coś wciśnie, a powtarzany rozkaz niczego nie zmienia', () => {
  const state = marching();
  const seat = state.hidden.seats[0]!;
  state.hidden.joinedAt[0] = state.order.number;
  Object.assign(state.hidden.plans[seat]!, { pose: 4, at: state.tick + 5, fixAt: -1 });
  for (let i = 0; i < 20; i++) step(state, [{ ...IDLE_INPUT, pose: 3 }]);
  assert.equal(state.recruits[seat]!.pose, 3);
  assert.equal(state.recruits[seat]!.since, state.tick - 19);
});

test('gra trwa około 2:20, a przy równych punktach wyżej jest ten, kto rzadziej wpadł', () => {
  const whole = (RULES.countdownTicks + RULES.parades * RULES.marchTicks + (RULES.parades - 1) * (RULES.unveilTicks + RULES.againTicks)) / 60;
  assert.ok(whole >= 130 && whole <= 150, `${whole} s`);
  const player = { points: 3, catches: 0, caught: 1, wrong: 0, readyAt: 0, wrote: false };
  assert.deepEqual(results({ players: [player, { ...player, caught: 0 }, player, { ...player, points: -2 }] }).places, [2, 1, 2, 4]);
});

/** Przechodzi całą defiladę tego rodzaju i zagląda do stanu po każdym ticku. */
function parade(kind: 0 | 1 | 2 | 3, look: (state: ParadeState) => void, seed = 6): void {
  const state = createParade(8, seed, [kind, kind, kind]);
  const minds = crew(state, seed);
  while (state.phase !== 'over') {
    step(state, orders(state, minds));
    look(state);
  }
}

test('w partii są trzy różne defilady, zwykła idzie pierwsza, a brakuje za każdym razem innej', () => {
  const seen = [0, 0, 0, 0];
  for (let seed = 0; seed < 800; seed++) {
    const kinds = kindsOf(seed);
    assert.equal(kinds.length, RULES.parades);
    assert.equal(new Set(kinds).size, RULES.parades);
    assert.ok(kinds.indexOf(PLAIN) <= 0, String(kinds));
    seen[skipped({ kinds })]!++;
  }
  for (const count of seen) assert.ok(count > 140, String(seen));
  const past = {};
  const kinds: number[] = [];
  let roll = 1;
  for (let i = 0; i < 12; i++) kinds.push(skipped(PARADE.create(5, freshSeed(PARADE, 5, past, () => (roll += 17)))));
  for (let i = 2; i < kinds.length; i++) assert.equal(new Set(kinds.slice(i - 2, i + 1)).size, 3, String(kinds));
});

test('między defiladami wszyscy stoją bez przebrania, a potem chowają się na nowo, z punktami i kredą, ale bez podejrzeń', () => {
  const state = createParade(8, 21, kindsOf(21));
  const minds = crew(state, 4);
  for (let part = 1; part < RULES.parades; part++) {
    play(state, minds, (s) => s.phase === 'unveil');
    assert.ok(!state.hidden.seats.includes(NOWHERE));
    const seats = [...state.hidden.seats];
    const points = state.players.map((p) => p.points);
    const wrote = state.players.map((p) => p.wrote);
    play(state, minds, (s) => s.phase === 'countdown');
    assert.ok(state.events.some((e) => e.type === 'next'));
    assert.equal(state.part, part);
    assert.equal(state.kind, state.kinds[part]);
    assert.notDeepEqual(state.hidden.seats, seats);
    assert.equal(new Set(state.hidden.seats).size, 8);
    assert.deepEqual(state.players.map((p) => p.points), points);
    assert.deepEqual(state.players.map((p) => p.wrote), wrote);
    assert.equal(state.order.number, 0);
    assert.ok(state.recruits.every((r) => r.pose === 0 && !r.hiccupUntil));
  }
  play(state, minds, (s) => s.phase === 'over');
  assert.equal(state.part, RULES.parades - 1);
});

test('w lustrze kolumna robi odwrotnie, niż pokazuje tablica', () => {
  let checked = 0;
  parade(MIRROR, ({ order, events }) => {
    if (!events.some((e) => e.type === 'order') || order.trick) return;
    assert.equal(order.right, [0, 2, 1, 4, 3][order.pose]);
    checked++;
  });
  assert.ok(checked > 15);
});

test('na inspekcji kolumna przy oficerze zdejmuje czapki, a reszta słucha tablicy', () => {
  const visited = new Set<number>();
  let hats = 0;
  let due = 0;
  parade(INSPECTION, (state) => {
    const { officer, order, tick } = state;
    if (order.number) assert.notEqual(order.pose, 3, 'tablica też każe zdjąć czapkę');
    if (!officer || tick < officer.at || officer.column < 0) return;
    visited.add(officer.column);
    state.recruits.forEach((r, i) => {
      const here = columnOf(state, i) === officer.column;
      assert.equal(dutyOf(state, i).right, here ? 3 : order.right);
      if (!here || tick !== officer.at + 70 || state.hidden.seats.includes(i)) return;
      due++;
      if (r.pose === 3) hats++;
    });
  });
  assert.ok(visited.size >= 6, `oficer był tylko przy ${visited.size} kolumnach`);
  assert.ok(hats / due > 0.8, `czapki zdjęło ${hats} z ${due}`);
});

test('w dwóch naraz druga komenda jest tą, którą było już widać, i nic się między nie nie wciska', () => {
  let waiting: { pose: Pose; number: number; at: number } | null = null;
  let pairs = 0;
  parade(PAIRS, ({ order, chalk, tick, events }) => {
    if (order.next) assert.equal(chalk, null);
    if (!events.some((e) => e.type === 'order')) return;
    if (waiting) {
      assert.deepEqual([order.pose, order.right, order.number, order.trick, order.next], [waiting.pose, waiting.pose, waiting.number + 1, false, 0]);
      assert.ok(tick - waiting.at >= RULES.pairLeast);
      pairs++;
    }
    waiting = order.next ? { pose: order.next, number: order.number, at: tick } : null;
    if (order.next) assert.notEqual(order.next, order.pose);
  });
  assert.ok(pairs >= 10, `par było ${pairs}`);
});

test('kredy każdy używa raz, rekruci jej nie słuchają, a następna komenda czeka, aż ktoś się nabierze', () => {
  const state = createParade(5, 12);
  const write = (chalk: Pose): Input => ({ ...IDLE_INPUT, chalk, write: true });
  while (state.phase !== 'march' || state.tick < state.phaseEndsAt - RULES.marchTicks + RULES.chalkFrom - 1) {
    step(state, [write(1)]);
    assert.equal(state.players[0]!.wrote, false, 'za wcześnie na kredę');
  }
  let written = 0;
  let chalkAt = 0;
  while ((state.phase as ParadeState['phase']) !== 'over') {
    const before = state.chalk;
    step(state, state.players.map((_, id) => write(((id % 4) + 1) as Pose)));
    if (state.events.some((e) => e.type === 'chalk')) {
      written++;
      chalkAt = state.tick;
      assert.notEqual(state.chalk!.pose, state.order.right);
    }
    if (before && !state.chalk) assert.ok(state.tick - chalkAt >= RULES.chalkStay);
    if (state.chalk && state.tick === chalkAt + 90) {
      const wrong = state.recruits.filter((r, i) => !state.hidden.seats.includes(i) && r.pose === state.chalk!.pose);
      assert.equal(wrong.length, 0, 'rekrut posłuchał kredy');
    }
  }
  assert.equal(written, 5);
  assert.ok(state.players.every((p, id) => p.wrote && !canWrite(state, id)));
  assert.equal(meaning(MIRROR, meaning(MIRROR, 3)), 3);
});

test('symulacja nie używa niczego, co mogłoby dać inny wynik w innej przeglądarce', () => {
  const banned = /Math\.(random|sin|cos|tan|atan2?|asin|acos|pow|exp|log\w*|hypot|cbrt)\b|\*\*|\bDate\b|\bperformance\b/;
  for (const dir of ['src/parade/sim', 'src/parade/data']) {
    for (const file of readdirSync(dir)) {
      const code = readFileSync(`${dir}/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      assert.doesNotMatch(code, banned, `${dir}/${file}`);
    }
  }
});

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/survivors/data/bots.ts';
import { BOAR, FIELD, FOES, GEAR_MOST, GNAT, HANDS, MOOSE, RULES, SENT, SOUP } from '../src/survivors/data/rules.ts';
import { TEXTS } from '../src/survivors/data/texts.ts';
import { botInput, createBot, type BotMind } from '../src/survivors/sim/bots.ts';
import { SURVIVORS } from '../src/survivors/sim/online.ts';
import type { Foes, GameEvent, Input, SurvivorsState } from '../src/survivors/sim/types.ts';
import { createWatch, IDLE_INPUT, isBeast, neededFor, placesOf, reportTarget, step } from '../src/survivors/sim/watch.ts';

const crew = (state: SurvivorsState, seed: number, levels: Difficulty[] = []): BotMind[] => state.players.map((_, id) => createBot(BOT_SKILLS[levels[id] ?? 'normal'], seed + id * 31));

function play(state: SurvivorsState, minds: BotMind[], until: (s: SurvivorsState) => boolean): GameEvent[] {
  const seen: GameEvent[] = [];
  while (!until(state)) {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    seen.push(...state.events);
  }
  return seen;
}

/** Gra już trwa, a na polanie nie ma żadnego wroga. Gracze stoją daleko od siebie. */
function quiet(players = 5, seed = 3): SurvivorsState {
  const state = createWatch(players, seed);
  while (state.phase !== 'play') step(state, []);
  // Bez fal: test sam stawia wrogów.
  state.owed = -1000;
  state.players.forEach((p, i) => Object.assign(p, { x: 150 + i * 250, y: 400 }));
  return state;
}
function addFoe({ foes }: SurvivorsState, foe: Partial<Record<keyof Foes, number>>): void {
  const whole = { id: 9000 + foes.id.length, kind: GNAT, x: 0, y: 0, health: 1, aim: 0, spunUntil: 0, leaveAt: 0, ...foe };
  for (const key of Object.keys(foes) as (keyof Foes)[]) foes[key].push(whole[key]);
}
function addTin({ tins }: SurvivorsState, x: number, y: number, value = 1): void {
  tins.id.push(8000 + tins.id.length);
  tins.x.push(x);
  tins.y.push(y);
  tins.value.push(value);
}
/** Wykonuje kilka ticków i zbiera zdarzenia. */
function run(state: SurvivorsState, ticks: number, inputs: (Input | undefined)[] = []): GameEvent[] {
  const seen: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    step(state, inputs);
    seen.push(...state.events);
  }
  return seen;
}
const press = (card: 1 | 2 | 3): Input => ({ ...IDLE_INPUT, [`pick${card}`]: true });

test('to samo ziarno i te same rozkazy dają ten sam przebieg, także po skopiowaniu stanu w połowie gry', () => {
  for (const copy of [(s: SurvivorsState) => structuredClone(s), (s: SurvivorsState) => JSON.parse(JSON.stringify(s)) as SurvivorsState, SURVIVORS.copy!]) {
    const a = createWatch(8, 42);
    play(a, crew(a, 7), (s) => s.tick === 2500);
    const b = copy(a);
    assert.deepEqual({ ...b, events: [] }, { ...a, events: [] });
    play(a, crew(a, 9), (s) => s.phase === 'over');
    play(b, crew(b, 9), (s) => s.phase === 'over');
    assert.deepEqual(b, a);
  }
});

test('kopia stanu nie ma z nim nic wspólnego', () => {
  const a = createWatch(8, 4);
  play(a, crew(a, 7), (s) => s.tick === 3000);
  const before = JSON.stringify(a);
  const b = SURVIVORS.copy!(a);
  play(b, crew(b, 7), (s) => s.phase === 'over');
  assert.equal(JSON.stringify(a), before);
});

test('w całej grze liczby są zdrowe, a wrogów i konserw nie przybywa bez końca', () => {
  for (const players of [5, 8]) {
    const state = createWatch(players, 17);
    const minds = crew(state, 5, ['hard', 'easy']);
    while (state.phase !== 'over') {
      play(state, minds, (s) => s.tick % 120 === 0 || s.phase === 'over');
      const lengths = new Set(Object.values(state.foes).map((l) => l.length));
      assert.equal(lengths.size, 1);
      assert.ok(state.foes.x.length <= RULES.foesPerPlayer * players + 40);
      assert.ok(state.tins.x.length <= RULES.mostTins);
      for (const list of [...Object.values(state.foes), ...Object.values(state.tins), ...Object.values(state.slippers)]) assert.ok(list.every(Number.isFinite));
      for (const p of state.players) {
        assert.ok(p.x >= 0 && p.x <= FIELD.width && p.y >= 0 && p.y <= FIELD.height);
        assert.ok(Number.isInteger(p.points) && p.points >= 0);
        assert.ok(p.health >= 0 && p.health <= RULES.health);
        assert.ok(p.gear.every((n, gear) => n <= GEAR_MOST[gear]!));
      }
      step(state, minds.map((mind, id) => botInput(mind, state, id)));
    }
  }
});

test('nikt nie siedzi bezczynnie: padnięty od razu biega jako dzik, a po chwili wraca z pełnym zdrowiem', () => {
  const state = quiet();
  const me = state.players[0]!;
  Object.assign(me, { health: 1, points: 30 });
  addFoe(state, { kind: BOAR, health: 99, x: me.x + 20, y: me.y });
  const seen = run(state, 1);
  assert.ok(seen.some((e) => e.type === 'fall' && e.player === 0 && e.lost === 10));
  assert.equal(me.points, 20);
  assert.equal(state.tins.value.reduce((a, b) => a + b, 0), 10);
  assert.ok(isBeast(state, me));
  const from = me.x;
  run(state, 30, [{ ...IDLE_INPUT, moveX: 1 }]);
  assert.ok(me.x > from + 100);
  assert.ok(run(state, RULES.beastTicks).some((e) => e.type === 'back' && e.player === 0));
  assert.equal(me.health, RULES.health);
  assert.ok(!isBeast(state, me));
});

test('upadek kosztuje najwyżej tyle, ile ustalono', () => {
  const state = quiet();
  Object.assign(state.players[0]!, { health: 1, points: 500 });
  addFoe(state, { kind: BOAR, health: 99, x: state.players[0]!.x, y: 410 });
  run(state, 1);
  assert.equal(state.players[0]!.points, 500 - RULES.mostLost);
});

test('dzik zabiera konserwy staranowanemu, ale nie serca, i nie zbiera ich z ziemi', () => {
  const state = quiet();
  const [beast, victim] = state.players as [SurvivorsState['players'][number], SurvivorsState['players'][number]];
  beast.beastUntil = state.tick + 200;
  victim.points = 20;
  Object.assign(victim, { x: beast.x + 40, y: beast.y });
  addTin(state, beast.x - 60, beast.y, 5);
  run(state, 1);
  assert.equal(beast.points, RULES.ramSteal);
  assert.equal(victim.points, 20 - RULES.ramSteal);
  assert.equal(victim.health, RULES.health);
  Object.assign(victim, { x: 1200 });
  run(state, 60);
  assert.equal(beast.points, RULES.ramSteal);
  assert.equal(state.tins.x.length, 1);
});

test('donos wysyła dziki na tego, kto jest tuż przed graczem, a prowadzący trafia w drugiego', () => {
  const state = quiet();
  [10, 40, 25, 5, 60].forEach((points, i) => (state.players[i]!.points = points));
  assert.deepEqual([0, 1, 2, 3, 4].map((id) => reportTarget(state, id)), [2, 4, 1, 0, 1]);
  Object.assign(state.players[0]!, { offer: [0, 1], level: 1 });
  const seen = run(state, 1, [press(3)]);
  assert.ok(seen.some((e) => e.type === 'report' && e.player === 0 && e.victim === 2));
  assert.equal(state.players[0]!.points, 10 + RULES.reportReward);
  assert.equal(state.foes.kind.filter((k) => k === SENT).length, RULES.reportBoars);
  assert.ok(state.foes.aim.every((aim) => aim === 2));
  // Bez ofiary przed sobą i za sobą też działa, bo rywal zawsze jakiś jest.
  const equal = quiet();
  assert.notEqual(reportTarget(equal, 0), 0);
  assert.ok(reportTarget(equal, 0) >= 0);
});

test('dziki z donosu po czasie wracają do lasu', () => {
  const state = quiet();
  Object.assign(state.players[0]!, { offer: [0, 1], level: 1 });
  run(state, 1, [press(3)]);
  // Niech nikt ich nie zabije i niech nikt nie padnie.
  for (let i = 0; i < RULES.reportTicks + 1200 && state.foes.x.length; i++) {
    state.foes.health.fill(50);
    for (const p of state.players) p.health = RULES.health;
    run(state, 1);
  }
  assert.equal(state.foes.x.length, 0);
});

test('awans przychodzi po ustalonej liczbie konserw, karty są dwie różne, a gra przy nich nie staje', () => {
  const state = quiet();
  const me = state.players[0]!;
  addTin(state, me.x + 30, me.y, neededFor(1));
  assert.ok(run(state, 10).some((e) => e.type === 'level' && e.player === 0));
  run(state, 1);
  assert.equal(me.offer.length, 2);
  assert.notEqual(me.offer[0], me.offer[1]);
  const { x, y } = me;
  run(state, 30, [{ ...IDLE_INPUT, moveY: 1 }]);
  assert.ok(me.y > y + 60 && me.x === x);
  const [, second] = me.offer;
  const had = me.gear[second!]!;
  run(state, 1, [press(2)]);
  assert.equal(me.gear[second!], had + 1);
  assert.deepEqual(me.offer, []);
  // Kolejne naciśnięcie bez awansu nic nie robi.
  const gear = [...me.gear];
  assert.ok(!run(state, 5, [press(3)]).some((e) => e.type === 'report' || e.type === 'pick'));
  assert.deepEqual(me.gear, gear);
});

test('dwa awanse naraz dają dwa wybory po kolei', () => {
  const state = quiet();
  const me = state.players[0]!;
  addTin(state, me.x + 30, me.y, neededFor(2));
  run(state, 10);
  assert.equal(me.level, 2);
  assert.ok(run(state, 1, [press(1)]).some((e) => e.type === 'pick'));
  run(state, 1);
  assert.equal(me.offer.length, 2);
  run(state, 1, [press(1)]);
  run(state, 3);
  assert.deepEqual(me.offer, []);
});

test('kart starczy na najwięcej awansów, ile da się zdobyć', () => {
  const state = quiet();
  const me = state.players[0]!;
  me.level = 200;
  const most = GEAR_MOST.reduce((a, b) => a + b, 0) - 1;
  let picked = 0;
  for (let i = 0; i < 200; i++) {
    run(state, 1);
    assert.ok(me.offer.every((gear) => gear !== undefined && me.gear[gear]! < GEAR_MOST[gear]!), `awans ${i}: ${me.offer}`);
    if (run(state, 1, [press(me.offer.length ? 1 : 3)]).some((e) => e.type === 'pick')) picked++;
  }
  assert.equal(picked, most);
});

test('komar kąsa raz i ginie bez konserwy, a kapeć zostawia konserwę', () => {
  const state = quiet();
  const me = state.players[0]!;
  me.slipperAt = Infinity;
  addFoe(state, { x: me.x + 10, y: me.y });
  assert.ok(run(state, 1).some((e) => e.type === 'hurt' && e.player === 0 && e.kind === GNAT));
  assert.equal(me.health, RULES.health - 1);
  assert.equal(state.foes.x.length, 0);
  assert.equal(state.tins.x.length, 0);
  me.slipperAt = 0;
  addFoe(state, { x: me.x, y: me.y + 250 });
  const seen = run(state, 60);
  assert.ok(seen.some((e) => e.type === 'throw' && e.player === 0) && seen.some((e) => e.type === 'kill' && e.player === 0));
});

test('grochówka sięga dookoła, a dalej nie', () => {
  const state = quiet();
  const me = state.players[0]!;
  me.slipperAt = Infinity;
  me.gear[SOUP] = 1;
  const far = RULES.soupRadius[1]! + FOES[BOAR]!.radius;
  addFoe(state, { id: 1, kind: BOAR, health: 5, x: me.x + far - 12, y: me.y });
  addFoe(state, { id: 2, kind: BOAR, health: 5, x: me.x, y: me.y + far + 12 });
  run(state, 1);
  assert.deepEqual(state.foes.health, [5 - RULES.soupDamage[1]!, 5]);
});

test('Lepkie ręce sięgają dalej, a konserwę dostaje najbliższy', () => {
  const state = quiet();
  const [a, b] = state.players as [SurvivorsState['players'][number], SurvivorsState['players'][number]];
  Object.assign(b, { x: a.x + 180, y: a.y });
  a.gear[HANDS] = 3;
  addTin(state, a.x + 100, a.y);
  addTin(state, a.x + 130, a.y);
  run(state, 30);
  assert.deepEqual([a.points, b.points], [1, 1]);
});

test('łoś przychodzi dwa razy i zostawia konserwy dla wielu', () => {
  const state = createWatch(8, 9);
  assert.equal(play(state, crew(state, 3), (s) => s.phase === 'over').filter((e) => e.type === 'moose').length, 2);
  const calm = quiet(8);
  addFoe(calm, { kind: MOOSE, health: 1, x: calm.players[0]!.x + 200, y: 400 });
  run(calm, 40);
  assert.ok(calm.tins.x.length + calm.players.reduce((sum, p) => sum + p.points, 0) >= 12);
});

test('miejsca: więcej konserw, potem mniej upadków, a pełny remis daje to samo miejsce', () => {
  const state = createWatch(5, 1);
  [[9, 1], [12, 3], [9, 0], [2, 0], [9, 1]].forEach(([points, falls], i) => Object.assign(state.players[i]!, { points, falls }));
  assert.deepEqual(placesOf(state), [3, 1, 2, 5, 3]);
});

test('gra trwa tyle, ile ustalono, a po końcu nic się nie zmienia', () => {
  const state = createWatch(6, 8);
  play(state, crew(state, 2), (s) => s.phase === 'over');
  assert.equal(state.tick, RULES.countdownTicks + RULES.playTicks);
  const before = JSON.stringify({ ...state, events: [] });
  run(state, 5, [press(1)]);
  assert.equal(JSON.stringify({ ...state, events: [] }), before);
});

test('śmieci w rozkazie nie psują stanu', () => {
  const state = quiet();
  run(state, 5, [{ ...IDLE_INPUT, moveX: NaN, moveY: Infinity }, { ...IDLE_INPUT, moveX: 1e9 }]);
  assert.ok(state.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  assert.ok(Math.abs(state.players[1]!.vx) <= RULES.walkSpeed);
});

test('lepszy gracz wygrywa częściej, niż wynikałoby z losu, ale nie zawsze', () => {
  let wins = 0;
  for (let g = 0; g < 24; g++) {
    const state = createWatch(6, 100 + g * 7919);
    play(state, crew(state, 100 + g * 104729, ['hard']), (s) => s.phase === 'over');
    if (placesOf(state)[0] === 1) wins++;
  }
  assert.ok(wins >= 8 && wins <= 22, `wygrał ${wins} z 24`);
});

test('każde ulepszenie ma krótki opis na karcie', () => {
  assert.equal(TEXTS.gear.length, GEAR_MOST.length);
  for (const { name, how } of TEXTS.gear) assert.ok(name.length <= 12 && how.length <= 32, how);
});

test('symulacja i dane nie używają niczego, co bywa różne w różnych przeglądarkach', () => {
  const banned = /Math\.(random|sin|cos|tan|atan2?|asin|acos|pow|exp|log\w*|hypot|cbrt)\b|\*\*|\bDate\b|\bperformance\b/;
  for (const dir of ['src/survivors/sim', 'src/survivors/data']) for (const file of readdirSync(dir)) {
    const code = readFileSync(`${dir}/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(code, banned, `${dir}/${file}`);
  }
});

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BARRACKS_YARD } from '../src/data/arena.ts';
import { BOT_SKILLS } from '../src/data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../src/data/rules.ts';
import { GENERALS, voiceOf } from '../src/data/generals.ts';
import { COMMON_LINES, OWN_LINES } from '../src/data/voices.ts';
import { botInput, createBot } from '../src/sim/bots.ts';
import { isFree, resolveContacts, solidAt } from '../src/sim/geometry.ts';
import { bulletOf, createMatch, IDLE_INPUT, isLethal, leaderOf, pointsOf, stackHeight, standings, step } from '../src/sim/match.ts';
import { buildGrid, nextWaypoint } from '../src/sim/navigation.ts';
import type { Arena, Input, MatchState, Vec } from '../src/sim/types.ts';
import { Box3 } from 'three';
import { recorded } from '../src/data/clips.ts';
import { buildSolid, UNITS } from '../src/ui/yard.ts';
import { QUIET_MS } from '../src/ui/talk.ts';
import { Voices } from '../src/ui/voices.ts';

const grid = buildGrid(BARRACKS_YARD);
const EMPTY: Arena = { ...BARRACKS_YARD, solids: [] };
/** Jeden mur z worków między y = 226 a 254. */
const WALLED: Arena = { ...EMPTY, solids: [{ kind: 'rect', look: 'sandbags', x: 330, y: 226, w: 240, h: 28, height: 104 }] };

function playBots(seed: number, players = 8, onTick?: (state: MatchState) => void): MatchState {
  const state = createMatch(BARRACKS_YARD, players, seed);
  const minds = state.players.map((p) => createBot(BOT_SKILLS.normal, seed + p.id));
  while (state.phase !== 'over') {
    step(state, minds.map((m, id) => botInput(m, state, id, grid)), BARRACKS_YARD);
    onTick?.(state);
  }
  return state;
}

/** Mecz na pustej arenie, już po odliczaniu, z graczami w podanych miejscach. */
function duel(...places: [number, number][]): MatchState {
  const state = createMatch(EMPTY, places.length, 1);
  while (state.phase === 'countdown') step(state, [], EMPTY);
  places.forEach(([x, y], i) => Object.assign(state.players[i]!, { x, y }));
  return state;
}

const input = (change: Partial<Input>): Input => ({ ...IDLE_INPUT, ...change });

function run(state: MatchState, ticks: number, inputs: Input[] = [], arena = EMPTY): string[] {
  const seen: string[] = [];
  for (let i = 0; i < ticks; i++) {
    step(state, inputs, arena);
    seen.push(...state.events.map((e) => e.type));
  }
  return seen;
}

test('to samo ziarno daje dokładnie ten sam mecz', () => {
  assert.deepEqual(playBots(42), playBots(42));
  assert.notDeepEqual(standings(playBots(42)), standings(playBots(43)));
});

test('stan przeżywa zapis do JSON w środku meczu', () => {
  const state = createMatch(BARRACKS_YARD, 8, 5);
  const minds = state.players.map((p) => createBot(BOT_SKILLS.hard, p.id));
  const play = (s: MatchState, m: typeof minds, ticks: number) => {
    for (let i = 0; i < ticks; i++) step(s, m.map((mind, id) => botInput(mind, s, id, grid)), BARRACKS_YARD);
  };
  play(state, minds, 1500);
  const copy = JSON.parse(JSON.stringify({ state, minds })) as { state: MatchState; minds: typeof minds };
  play(state, minds, 1500);
  play(copy.state, copy.minds, 1500);
  // Porównujemy zapisy, bo JSON nie odróżnia 0 od -0.
  assert.equal(JSON.stringify(copy.state), JSON.stringify(state));
});

for (const players of [2, 5, 8]) {
  test(`przez cały mecz ${players} graczy naboje się nie gubią, a nikt nie wchodzi w mur`, () => {
    const stuck: number[] = [];
    playBots(7, players, (state) => {
      assert.equal(state.bullets.length, players);
      const holders = state.bullets.map((b) => b.holder).filter((h) => h >= 0);
      assert.equal(new Set(holders).size, holders.length, 'ktoś trzyma dwa naboje');
      for (const h of holders) assert.ok(state.players[h]!.alive, 'martwy trzyma nabój');
      for (const p of state.players) {
        assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
        if (p.alive) assert.ok(isFree(BARRACKS_YARD, p.x, p.y, RULES.playerRadius - 6), `gracz w murze: ${p.x}, ${p.y}`);
      }
      // Nabój może lecieć nad murem, ale nie może w nim utknąć ani zostać na jego wierzchu.
      for (const b of state.bullets) {
        const under = b.holder < 0 ? solidAt(BARRACKS_YARD, b, 0.01) : null;
        if (under) assert.ok(b.z >= under.height, `nabój w murze: ${b.x}, ${b.y}, ${b.z}`);
        const resting = under !== null && !isLethal(b);
        stuck[b.id] = resting ? (stuck[b.id] ?? 0) + 1 : 0;
        assert.ok(stuck[b.id]! < 90, `nabój został na murze: ${b.x}, ${b.y}, ${b.z}`);
      }
    });
  });
}

test('mecz trwa 90 sekund po odliczaniu', () => {
  assert.equal(playBots(3).tick, RULES.countdownTicks + RULES.matchTicks);
});

test('trafienie daje czapkę strzelcowi, rozsypuje część stosu, a trafiony wraca z jednym nabojem', () => {
  const state = duel([400, 400], [700, 400]);
  state.players[1]!.hats = [0, 0, 0, 0, 0, 0];
  const events = run(state, 1, [input({ lookX: 1, fire: true })]);
  events.push(...run(state, 30));
  assert.ok(events.includes('hit'));
  assert.deepEqual(state.players[0]!.hats, [1]);
  const lost = Math.ceil(6 * RULES.hatLossShare);
  assert.equal(state.players[1]!.hats.length, 6 - lost);
  assert.equal(state.hats.length, lost);
  assert.equal(state.players[1]!.alive, false);
  assert.equal(bulletOf(state, 0), undefined);
  run(state, RULES.respawnTicks);
  assert.equal(state.players[1]!.alive, true);
  assert.equal(state.bullets.filter((b) => b.holder === 1).length, 1);
  assert.equal(state.bullets.length, 2);
});

test('własny nabój jest groźny dopiero po odbiciu', () => {
  const state = duel([300, 400], [1500, 800]);
  const events = run(state, 1, [input({ lookX: -1, fire: true })]);
  assert.equal(state.players[0]!.alive, true);
  events.push(...run(state, 40));
  assert.ok(events.includes('bounce'));
  assert.equal(state.players[0]!.alive, false);
  assert.equal(state.players[0]!.kills, 0);
});

test('pudło kończy się nabojem na ziemi, który może zabrać każdy', () => {
  const state = duel([300, 100], [1500, 800]);
  run(state, 1, [input({ lookX: 1200, lookY: 60, fire: true })]);
  run(state, 400);
  const bullet = state.bullets[0]!;
  assert.equal(bullet.holder, -1);
  assert.equal(isLethal(bullet), false);
  const thief = state.players[1]!;
  state.bullets[1]!.holder = -1;
  Object.assign(state.bullets[1]!, { x: 60, y: 800 });
  Object.assign(thief, { x: bullet.x, y: bullet.y });
  run(state, 1);
  assert.equal(bullet.holder, 1);
});

/** Dwóch generałów po dwóch stronach muru. */
function acrossWall(hats: number): MatchState {
  const state = duel([450, 150], [450, 330]);
  state.players[1]!.hats = Array.from({ length: hats }, () => 0);
  return state;
}

test('mur zasłania generała, a strzał prosto w mur się odbija', () => {
  const state = acrossWall(0);
  const events = run(state, 1, [input({ lookY: 1, fire: true })], WALLED);
  events.push(...run(state, 10, [], WALLED));
  assert.ok(events.includes('bounce'));
  assert.equal(state.players[1]!.alive, true);
});

test('strzał nad murem strąca część stosu, ale generał przeżywa', () => {
  const state = acrossWall(9);
  const top = RULES.bodyHeight + stackHeight(9) - RULES.hatHeight;
  const events = run(state, 1, [input({ lookY: 1, slope: (top - RULES.eyeHeight) / 180, fire: true })], WALLED);
  events.push(...run(state, 20, [], WALLED));
  assert.ok(events.includes('knock'));
  assert.ok(!events.includes('hit'));
  assert.equal(state.players[1]!.alive, true);
  const lost = Math.ceil(9 * RULES.hatLossShare);
  assert.equal(state.players[1]!.hats.length, 9 - lost);
  assert.equal(state.hats.length, lost);
});

test('strzał w niebo spada na ziemię w obrębie areny i da się go podnieść', () => {
  const state = duel([300, 100], [1500, 800]);
  run(state, 1, [input({ lookX: 1, slope: 2, fire: true })], BARRACKS_YARD);
  run(state, 600, [], BARRACKS_YARD);
  const bullet = state.bullets[0]!;
  assert.equal(bullet.z, 0);
  assert.ok(isFree(BARRACKS_YARD, bullet.x, bullet.y, 0));
});

test('z wierzchu muru wszystko spada na ziemię, także tam, gdzie stykają się dwie ściany', () => {
  for (const solid of BARRACKS_YARD.solids) {
    if (solid.kind === 'disc') continue;
    const state = duel([1100, 60], [1300, 1240]);
    const { x, y, w, h, height } = solid;
    state.hats = [[1, 1], [w - 1, 1], [1, h - 1], [w - 1, h - 1], [w / 2, 1], [w / 2, h - 1], [1, h / 2], [w - 1, h / 2]].map(([dx, dy], id) => (
      { id, owner: 0, x: x + dx!, y: y + dy!, z: height + 5, vx: 0, vy: 0, vz: 0, pickableAt: Infinity }
    ));
    run(state, 150, [], BARRACKS_YARD);
    for (const hat of state.hats) assert.ok(hat.z === 0 && !solidAt(BARRACKS_YARD, hat, 0.01), `${solid.look} (${x}, ${y}): czapka w ${hat.x}, ${hat.y}, ${hat.z}`);
  }
});

test('bot nie widzi tego, co ma za plecami', () => {
  const behind = duel([700, 160], [300, 160]);
  const bot = createBot(BOT_SKILLS.hard, 1);
  behind.players[0]!.aimX = 1;
  behind.players[0]!.aimY = 0;
  assert.equal(botInput(bot, behind, 0, grid).fire, false);
  assert.equal(bot.sightedAt, -1);
});

test('szarża ogłusza i wytrąca nabój, a bez naboju wytrąca czapkę', () => {
  const state = duel([400, 400], [480, 400]);
  run(state, 12, [input({ moveX: 1, charge: true })]);
  assert.equal(bulletOf(state, 1), undefined);
  assert.ok(state.players[1]!.stunnedUntil > state.tick);

  const other = duel([400, 400], [480, 400]);
  other.players[1]!.hats = [0, 0];
  other.bullets[1]!.holder = -1;
  Object.assign(other.bullets[1]!, { x: 1500, y: 800 });
  run(other, 12, [input({ moveX: 1, charge: true })]);
  assert.equal(other.players[1]!.hats.length, 1);
});

test('szarża czołowa ogłusza obu, bez względu na numer gracza', () => {
  const state = duel([400, 400], [520, 400]);
  run(state, 8, [input({ moveX: 1, charge: true }), input({ moveX: -1, charge: true })]);
  for (const p of state.players) assert.ok(p.stunnedUntil > state.tick);
});

/** Czy strzał, który mija środek przeciwnika o tyle jednostek, w niego trafia. */
function hitsBeside(aside: number, slope = 0): boolean {
  const state = duel([400, 400], [700, 400 + aside]);
  return [...run(state, 1, [input({ lookX: 1, slope, fire: true })]), ...run(state, 20)].includes('hit');
}

test('nabój trafia tam, gdzie widać generała', () => {
  // Brzuch z łokciami ma na ekranie prawie metr w każdą stronę, czyli około 38 jednostek. Głowa jest węższa.
  const atBelly = -30 / 300;
  assert.ok(hitsBeside(36, atBelly), 'łokieć');
  assert.ok(!hitsBeside(50, atBelly), 'obok łokcia');
  assert.ok(hitsBeside(28), 'ucho');
  assert.ok(!hitsBeside(40), 'obok głowy');
});

test('generałowie nie wchodzą w siebie brzuchami', () => {
  const state = duel([400, 400], [470, 400]);
  run(state, 60, [input({ moveX: 1 }), input({ moveX: -1 })]);
  const [a, b] = state.players as [MatchState['players'][0], MatchState['players'][0]];
  // Najgrubszy ma na ekranie 0,65 m od środka do guzika.
  assert.ok((b.x - a.x) / 44 > 1.25, `${(b.x - a.x) / 44} m`);
});

test('biegnącego w poprzek z 8 metrów da się trafić, celując prosto w niego', () => {
  const state = duel([400, 100], [750, 100]);
  run(state, 30, [IDLE_INPUT, input({ moveY: 1 })]);
  const target = state.players[1]!;
  Object.assign(state.players[0]!, { x: target.x - 350, y: target.y });
  const events = run(state, 1, [input({ lookX: 1, slope: -0.05, fire: true }), input({ moveY: 1 })]);
  events.push(...run(state, 20, [IDLE_INPUT, input({ moveY: 1 })]));
  assert.ok(events.includes('hit'));
});

test('nabój odbija się od świeżo odrodzonego, zamiast przez niego przelecieć', () => {
  const state = duel([400, 400], [700, 400]);
  state.players[1]!.protectedUntil = state.tick + 60;
  const events = [...run(state, 1, [input({ lookX: 1, fire: true })]), ...run(state, 30)];
  assert.ok(events.includes('bounce'));
  assert.ok(state.bullets[0]!.x < 700);
});

test('świeżo odrodzonego nie da się trafić', () => {
  const state = duel([400, 400], [700, 400]);
  state.players[1]!.protectedUntil = state.tick + 60;
  run(state, 1, [input({ lookX: 1, fire: true })]);
  run(state, 30);
  assert.equal(state.players[1]!.alive, true);
});

test('kolejność: punkty, trafienia, zgony, a pełny remis daje wspólne miejsce', () => {
  const state = duel([100, 100], [200, 100], [300, 100], [400, 100]);
  Object.assign(state.players[0]!, { hats: [1], score: 1, kills: 1, deaths: 2 });
  Object.assign(state.players[1]!, { hats: [1, 2, 3], score: 0, kills: 0 });
  Object.assign(state.players[2]!, { hats: [1], score: 1, kills: 1, deaths: 2 });
  Object.assign(state.players[3]!, { hats: [1], score: 1, kills: 1, deaths: 5 });
  assert.deepEqual(standings(state).map((r) => [r.player, r.place, r.points]), [[1, 1, 3], [0, 2, 2], [2, 2, 2], [3, 4, 2]]);
});

test('punkty za trafienia zostają po śmierci, a za prowadzącego są trzy', () => {
  const state = duel([400, 400], [700, 400], [400, 1400]);
  Object.assign(state.players[1]!, { score: 6, kills: 6, hats: [0, 0, 0, 0] });
  assert.equal(leaderOf(state), 1);
  run(state, 1, [input({ lookX: 1, fire: true })]);
  run(state, 30);
  assert.equal(state.players[1]!.alive, false);
  assert.equal(state.players[1]!.score, 6, 'śmierć zabiera tylko czapki');
  assert.equal(state.players[1]!.hats.length, 4 - Math.ceil(4 * RULES.hatLossShare));
  assert.equal(state.players[0]!.score, RULES.points.leader);
  assert.equal(pointsOf(state.players[0]!), RULES.points.leader + 1, 'i jeszcze jego czapka');
  Object.assign(state.players[0]!, { hats: [1, 1, 1, 1, 1] });
  Object.assign(state.players[1]!, { score: 8, hats: [] });
  assert.equal(leaderOf(state), -1, 'przy remisie nikt nie prowadzi');
});

/** Czy bot dojdzie z punktu do punktu, ocierając się o ściany tak jak w grze. */
function walks(from: Vec, goal: Vec): boolean {
  const at = { ...from };
  for (let steps = 0; steps < 1000; steps++) {
    if (Math.hypot(at.x - goal.x, at.y - goal.y) <= 10) return true;
    const next = nextWaypoint(grid, at, goal);
    const d = Math.max(0.001, Math.hypot(next.x - at.x, next.y - at.y));
    at.x += ((next.x - at.x) / d) * Math.min(d, 4.8);
    at.y += ((next.y - at.y) / d) * Math.min(d, 4.8);
    resolveContacts(BARRACKS_YARD, at, RULES.playerRadius);
  }
  return false;
}

test('boty znajdują drogę dookoła przeszkód, także do budynków i z powrotem', () => {
  assert.ok(walks({ x: 1200, y: 820 }, { x: 1200, y: 480 }), 'dookoła pomnika');
  for (const from of BARRACKS_YARD.spawns) for (const to of BARRACKS_YARD.spawns) assert.ok(walks(from, to), `${from.x}, ${from.y} -> ${to.x}, ${to.y}`);
});

test('plac jest taki sam po obróceniu o 180 stopni', () => {
  const { width, height, solids, spawns } = BARRACKS_YARD;
  const key = (x: number, y: number, w: number, h: number, tall: number) => [x, y, w, h, tall].join(' ');
  const here = solids.map((s) => (s.kind === 'disc' ? key(s.x, s.y, s.r, s.r, s.height) : key(s.x, s.y, s.w, s.h, s.height)));
  const there = solids.map((s) => (s.kind === 'disc' ? key(width - s.x, height - s.y, s.r, s.r, s.height) : key(width - s.x - s.w, height - s.y - s.h, s.w, s.h, s.height)));
  assert.deepEqual(here.sort(), there.sort());
  assert.deepEqual(spawns.map((s) => `${s.x} ${s.y}`).sort(), spawns.map((s) => `${width - s.x} ${height - s.y}`).sort());
});

test('na placu nie ma szpar, w których generał by utknął', () => {
  const { width, height, solids, spawns } = BARRACKS_YARD;
  const box = (s: (typeof solids)[number]) => (s.kind === 'disc' ? { x: s.x, y: s.y, w: 0, h: 0, r: s.r } : { ...s, r: 0 });
  const wide = RULES.playerRadius * 2 + 8;
  solids.forEach((one, i) => {
    const a = box(one);
    for (const gap of [a.x - a.r, a.y - a.r, width - a.x - a.w - a.r, height - a.y - a.h - a.r]) assert.ok(gap >= wide, `${one.look} (${a.x}, ${a.y}) za blisko muru`);
    for (const other of solids.slice(i + 1)) {
      const b = box(other);
      // Najbliższe sobie punkty obu przeszkód, osobno w każdą stronę.
      const near = (a0: number, a1: number, b0: number, b1: number) => (a1 < b0 ? [a1, b0] : b1 < a0 ? [a0, b1] : [Math.max(a0, b0), Math.max(a0, b0)]) as [number, number];
      const [ax, bx] = near(a.x, a.x + a.w, b.x, b.x + b.w);
      const [ay, by] = near(a.y, a.y + a.h, b.y, b.y + b.h);
      const gap = Math.hypot(ax - bx, ay - by) - a.r - b.r;
      // Ściany budynku stykają się albo mają między sobą następną ścianę.
      if (gap < 1 || !isFree(BARRACKS_YARD, (ax + bx) / 2, (ay + by) / 2, 1)) continue;
      assert.ok(gap >= wide, `${one.look} (${a.x}, ${a.y}) i ${other.look} (${b.x}, ${b.y}): ${gap.toFixed(0)}`);
    }
  });
  for (const { x, y } of spawns) assert.ok(isFree(BARRACKS_YARD, x, y, RULES.playerRadius + 8), `początek ${x}, ${y}`);
});

test('symulacja nie używa niczego, co różni się między przeglądarkami', () => {
  const banned = /Math\.(random|pow|exp|log\w*|sin|cos|tan|atan2?|asin|acos|hypot|cbrt)\b|\*\*|Date\b|performance\b/;
  // Także symulacje kolejnych minigier, np. src/submarine/sim.
  for (const file of readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /(^|\/)sim\/.*\.ts$/.test(f))) {
    const code = readFileSync(`src/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    assert.doesNotMatch(code, banned, file);
  }
});


test('każdy generał ma czym kląć, a kwestie są krótkie', () => {
  // Własna lista może być pusta, wtedy generał mówi kwestie wspólne. Te muszą być na każdą okazję.
  for (const general of GENERALS) assert.ok(Object.values(OWN_LINES[voiceOf(general)]!).some((lines) => lines.length), general.name);
  for (const [moment, lines] of Object.entries(COMMON_LINES)) assert.ok(lines.length >= 2, moment);
  const all = [...Object.values(COMMON_LINES), ...Object.values(OWN_LINES).flatMap((own) => Object.values(own))].flat();
  for (const line of all) assert.ok(line.length <= 44, `${line.length} znaków: ${line}`);
});

test('kwestie nie powtarzają się pod rząd i każda jest nagrana głosem tego, kto mówi', () => {
  const cast = GENERALS.map((_, i) => i);
  const said: { player: number; text: string }[] = [];
  const voices = new Voices((player, text) => said.push({ player, text }));
  // Na śmierć jest mało kwestii. Gdy wszystkie padły przed chwilą, generał milczy.
  for (let i = 0; i < 900; i++) voices.say(i % 8, (['kill', 'miss', 'die'] as const)[i % 3]!, cast, i);
  assert.ok(said.length > 300);
  said.forEach(({ player, text }, i) => {
    const before = said.slice(Math.max(0, i - 8), i).map((b) => b.text);
    assert.ok(!before.includes(text), text);
    assert.equal(recorded(GENERALS[player]!.name, [text]).length, 1, text);
  });
});

test('generałowie nie gadają bez przerwy', () => {
  const grid = buildGrid(BARRACKS_YARD);
  const cast = GENERALS.map((_, i) => i);
  let lines = 0;
  for (let seed = 1; seed <= 3; seed++) {
    const state = createMatch(BARRACKS_YARD, 8, seed);
    const minds = state.players.map((p) => createBot(BOT_SKILLS.normal, seed + p.id * 31));
    const times: number[] = [];
    const voices = new Voices(() => times.push((state.tick * 1000) / TICKS_PER_SECOND));
    while (state.phase !== 'over') {
      step(state, minds.map((mind, id) => botInput(mind, state, id, grid)), BARRACKS_YARD);
      voices.onEvents(state.events, state, cast, 0, (state.tick * 1000) / TICKS_PER_SECOND);
    }
    times.slice(1).forEach((at, i) => assert.ok(at - times[i]! >= QUIET_MS, `${at - times[i]!} ms ciszy`));
    lines += times.length;
  }
  // Ale nie milczą: przez półtorej minuty pada przynajmniej kilka kwestii.
  assert.ok(lines >= 9, `${lines} kwestii w trzech meczach`);
});

test('przeszkodę widać dokładnie tam, gdzie zatrzymuje kule', () => {
  // Napisy na skrzyniach i ciężarówkach rysuje przeglądarka, więc tu sprawdzamy resztę.
  for (const solid of BARRACKS_YARD.solids.filter((s) => ['sandbags', 'fence', 'wall'].includes(s.look))) {
    assert.ok(solid.kind === 'rect');
    const box = new Box3().setFromObject(buildSolid(solid, 0, 0));
    const edges = [[box.min.x, solid.x], [box.max.x, solid.x + solid.w], [box.min.z, solid.y], [box.max.z, solid.y + solid.h]] as const;
    for (const [seen, real] of edges) assert.ok(Math.abs(seen * UNITS - real) < 12, `${solid.look} ${solid.x},${solid.y}: widać ${Math.round(seen * UNITS)}, a stoi ${real}`);
  }
});

test('każdy start jest z jednym nabojem, a naboi na placu nie przybywa', () => {
  for (const players of [5, 8]) {
    let spawns = 0;
    playBots(7, players, (state) => {
      assert.equal(state.bullets.length, players);
      for (const p of state.players) assert.ok(state.bullets.filter((b) => b.holder === p.id).length <= 1);
      for (const e of state.events) {
        if (e.type !== 'spawn') continue;
        spawns++;
        assert.ok(bulletOf(state, e.player), `gracz ${e.player} wrócił bez naboju`);
      }
    });
    assert.ok(spawns > players);
  }
});

test('magnes ściąga leżący nabój, ale nie zza muru i nie z daleka', () => {
  const catches = (from: [number, number], bullet: [number, number], magnet = true, arena = EMPTY) => {
    const state = duel(from, [1500, 800]);
    Object.assign(state.players[0]!, { magnet });
    Object.assign(state.bullets[0]!, { holder: -1, x: bullet[0], y: bullet[1], z: 6, vx: 0, vy: 0, vz: 0 });
    for (let i = 0; i < 90; i++) step(state, [input({})], arena);
    return bulletOf(state, 0) !== undefined;
  };
  assert.ok(catches([400, 400], [550, 400]));
  assert.ok(!catches([400, 400], [550, 400], false), 'bez magnesu trzeba podejść');
  assert.ok(!catches([400, 400], [400 + RULES.magnet.reach + 30, 400]), 'za daleko');
  assert.ok(!catches([450, 330], [450, 180], true, WALLED), 'przez mur');
});

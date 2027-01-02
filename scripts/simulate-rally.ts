// Rozgrywa Rajd samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-rally.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// Z --first grip pierwszy gracz nigdy nie wchodzi w poślizg, a z --first centre strzela zawsze prosto przed siebie. Poza tym są tacy jak zwykły bot.
// Z --course 2 wszyscy jadą zawsze tą samą trasą. Bez tego trasy idą po kolei.
// Z --first slow pierwszy gracz pięknie jeździ bokiem, ale powoli. Ma na tym tracić.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/rally/data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../src/rally/data/rules.ts';
import { ALL, COURSES, CROWD } from '../src/rally/data/track.ts';
import { VEHICLES } from '../src/rally/data/vehicles.ts';
import { botInput, createBot, type BotSkill } from '../src/rally/sim/bots.ts';
import { createRally, inRace, placesOf, roadOf, step, WEAPON } from '../src/rally/sim/race.ts';
import { gapAt, trackOf } from '../src/rally/sim/track.ts';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '200' },
    players: { type: 'string', default: '8' },
    skill: { type: 'string', default: 'normal' },
    first: { type: 'string' },
    seed: { type: 'string', default: '1' },
    course: { type: 'string' },
  },
});
const games = Number(values.games);
const players = Number(values.players);
const seed = Number(values.seed);
const firstSkill = values.first ?? values.skill;
const SKILLS: Record<string, BotSkill> = { ...BOT_SKILLS, grip: { ...BOT_SKILLS.normal, slide: 0 }, centre: { ...BOT_SKILLS.normal, blind: true }, slow: { ...BOT_SKILLS.hard, lazy: 0.6 } };
for (const name of [values.skill, firstSkill]) if (!(name in SKILLS)) throw new Error(`Nieznany poziom: ${name}`);

const perCourse = ALL.map(() => ({ games: 0, falls: 0, pushed: 0, gaps: 0, ticks: 0, done: 0, wrecks: 0, first: 0, jumps: 0 }));
const holes = new Map<string, number>();
const leaps: number[] = [];
const wins = new Array<number>(players).fill(0);
const perVehicle = VEHICLES.map(() => ({ starts: 0, wins: 0, places: 0, lap: 0, score: 0, done: 0, used: 0, spins: 0, spun: 0, wrecks: 0 }));
const causes: Record<string, number> = {};
let [ticks, firstPlaces, finished, gapSecond, gapLast, leads, crashes, bumps] = [0, 0, 0, 0, 0, 0, 0, 0];
const war = { wrecks: 0, at: 0, byOthers: 0, first: -1, firsts: 0, firstGames: 0, shots: 0, hits: 0, shoved: 0, health: 0, alive: 0, wreckWins: 0, wheels: 0, jams: 0, fixed: 0, lame: 0, none: 0 };
const drift = { scores: 0, best: 0, last: 0, banks: 0, banked: 0, lostSelf: 0, lostOther: 0, taken: 0, mult: 0, slides: 0, meters: 0, driven: 0, roadWins: 0, meta: 0 };

for (let g = 0; g < games; g++) {
  const course = values.course ? Number(values.course) : (g % COURSES.length) + (players >= CROWD ? COURSES.length : 0);
  const track = trackOf(course);
  const where = perCourse[course]!;
  where.games++;
  const state = createRally(track, players, seed + g * 7919, course);
  const minds = state.racers.map((r) => createBot(SKILLS[r.id === 0 ? firstSkill : values.skill]!, seed + g * 104729 + r.id * 31));
  const struck: number[] = [];
  let leader = -1;
  war.first = -1;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id, track)), track);
    for (const e of state.events) {
      if (e.type === 'spin') causes.slide = (causes.slide ?? 0) + 1;
      if (e.type === 'spin' && state.tick - (struck[e.player] ?? -999) < 60) causes['bączek po trafieniu'] = (causes['bączek po trafieniu'] ?? 0) + 1;
      if (e.type === 'knock') {
        struck[e.player] = state.tick;
        causes[e.cause] = (causes[e.cause] ?? 0) + 1;
        perVehicle[state.racers[e.by]!.vehicle]!.spins++;
        perVehicle[state.racers[e.player]!.vehicle]!.spun++;
      }
      if (e.type === 'rocket' || e.type === 'hook' || e.type === 'soup' || e.type === 'potato' || e.type === 'cannon') perVehicle[state.racers[e.player]!.vehicle]!.used++;
      if (e.type === 'shot') perVehicle[state.racers[e.player]!.vehicle]!.used += 1 / RULES.gun.shots;
      if (e.type === 'hooked') causes.hak = (causes.hak ?? 0) + 1;
      if (e.type === 'choke' && !e.armour) causes.kartofel = (causes.kartofel ?? 0) + 1;
      if (e.type === 'bank') { drift.banks++; drift.banked += e.points; }
      if (e.type === 'drift') drift.slides++;
      if (e.type === 'mult') drift.mult++;
      if (e.type === 'wreck') { war.wrecks++; war.at += state.racers[e.player]!.travel / track.goal; if (e.by !== e.player) war.byOthers++; if (war.first < 0) war.first = (state.tick - state.startedAt) / TICKS_PER_SECOND; }
      if (e.type === 'fall') {
        const r = state.racers[e.player]!;
        const lap = ((r.travel % track.length) + track.length) % track.length;
        where.falls++;
        if (e.by !== e.player) where.pushed++;
        if (gapAt(track, r.travel)) where.gaps++;
        const spot = `${course}: ${gapAt(track, r.travel) ? 'wyrwa' : `${Math.floor(lap / 25) * 25} m`}`;
        holes.set(spot, (holes.get(spot) ?? 0) + 1);
      }
      if (e.type === 'wreck') where.wrecks++;
      if (e.type === 'flown') leaps.push(e.meters);
      if (e.type === 'jump') where.jumps++;
      if (e.type === 'part') war[e.part === WEAPON ? 'jams' : 'wheels']++;
      if (e.type === 'fixed') war.fixed++;
      if (e.type === 'mortar') war.shots++;
      if (e.type === 'prize') war.hits++;
      if (e.type === 'lost' && e.taken === e.points && e.by !== e.player) war.shoved++;
      if (e.type === 'lost') { drift[e.by === e.player ? 'lostSelf' : 'lostOther'] += e.points; drift.taken += e.taken; }
      if (e.type === 'crash') crashes++;
      if (e.type === 'bump') bumps++;
    }
    if (state.phase === 'race') for (const r of state.racers) if (inRace(r) && r.vx * r.vx + r.vy * r.vy > 1) {
      drift.driven++;
      if (r.part >= 0) war.lame++;
      if (r.drift) drift.meters++;
    }
    if (state.phase === 'race' && state.tick % 30 === 0) {
      const now = state.racers.reduce((a, b) => (b.travel > a.travel ? b : a)).id;
      if (leader >= 0 && now !== leader) leads++;
      leader = now;
    }
  }
  if (!state.racers.some((r) => r.finishedAt >= 0)) war.none++;
  const places = placesOf(state);
  const order = [...state.racers].sort((a, b) => places[a.id]! - places[b.id]!);
  const winner = order[0]!;
  wins[winner.id]!++;
  for (const r of state.racers) {
    const v = perVehicle[r.vehicle]!;
    v.starts++;
    v.score += r.score;
    drift.scores += r.score;
    v.places += places[r.id]!;
    if (r === winner) v.wins++;
    if (r.wreckedAt < 0) { war.health += r.health; war.alive++; } else { v.wrecks++; if (r === winner) war.wreckWins++; }
    if (r.finishedAt >= 0) {
      finished++;
      where.done++;
      v.done++;
      v.lap += (r.finishedAt - state.startedAt) / track.laps / TICKS_PER_SECOND;
    }
  }
  if (war.first >= 0) { war.firsts += war.first; war.firstGames++; }
  const road = roadOf(state);
  const line = [...state.racers].sort((a, b) => road[a.id]! - road[b.id]!);
  if (line[0] === winner) drift.roadWins++;
  drift.best += winner.score;
  drift.last += order.at(-1)!.score;
  if (line[1]!.finishedAt >= 0) gapSecond += (line[1]!.finishedAt - line[0]!.finishedAt) / TICKS_PER_SECOND;
  gapLast += line[0]!.travel - line.at(-1)!.travel;
  firstPlaces += places[0]!;
  ticks += state.tick;
  where.ticks += state.tick;
  if (places[0] === 1) where.first++;
}

const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
console.log(`${games} wyścigów, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${firstSkill}`);
console.log(`długość gry:                 średnio ${(ticks / games / TICKS_PER_SECOND).toFixed(0)} s`);
console.log(`do mety dojeżdża:            ${share(finished, games * players)}, drugi traci ${(gapSecond / games).toFixed(1)} s, ostatni ${(gapLast / games).toFixed(0)} m`);
console.log(`zmiany prowadzącego:         ${(leads / games).toFixed(1)}, zderzenia: ${(bumps / games).toFixed(0)}, w wał: ${(crashes / games).toFixed(0)}`);
console.log(`bokiem:                      ${share(drift.meters, drift.driven)} czasu, poślizgów na gracza ${(drift.slides / games / players).toFixed(0)}, podbić mnożnika ${(drift.mult / games / players).toFixed(0)}`);
console.log(`punkty za drift:             średnio ${(drift.scores / games / players).toFixed(0)}, zwycięzca ${(drift.best / games).toFixed(0)}, ostatni ${(drift.last / games).toFixed(0)}, zapis po ${(drift.banked / drift.banks).toFixed(0)}`);
console.log(`stracone na gracza:          przez siebie ${(drift.lostSelf / games / players).toFixed(0)}, przez rywali ${(drift.lostOther / games / players).toFixed(0)}, w tym zabrane ${(drift.taken / games / players).toFixed(0)}`);
console.log(`pierwszy na mecie wygrywa:   ${share(drift.roadWins, games)}`);
console.log(`trafienia na wyścig:         ${Object.entries(causes).map(([cause, n]) => `${cause} ${(n / games).toFixed(1)}`).join(', ')}`);
console.log(`wraki na wyścig:             ${(war.wrecks / games).toFixed(1)}, z tego od rywali ${share(war.byOthers, war.wrecks)}, średnio po ${share(war.at, war.wrecks)} drogi, pierwszy po ${(war.firsts / Math.max(1, war.firstGames)).toFixed(0)} s, bez wraka ${share(games - war.firstGames, games)} wyścigów, wrak wygrywa ${share(war.wreckWins, games)}, nikt nie dojeżdża w ${share(war.none, games)}`);
console.log(`stan na mecie:               średnio ${share(war.health, war.alive)}, działo: strzałów ${(war.shots / games).toFixed(1)}, celnych ${share(war.hits, war.shots)}, przepchnięć z łupem ${(war.shoved / games).toFixed(1)}`);
console.log(`urwane na wyścig:            koła ${(war.wheels / games).toFixed(1)}, broń ${(war.jams / games).toFixed(1)}, naprawy ${(war.fixed / games).toFixed(1)}, zepsutym pojazdem ${share(war.lame, drift.driven)} jazdy`);
console.log('trasa  okrążenie  długość gry  do mety  wraki  spada na gracza  z tego zepchnięci, w wyrwę  wygrywa pierwszy gracz');
perCourse.forEach((c, i) => {
  if (!c.games) return;
  const all = c.games * players;
  console.log(`${String(i).padEnd(5)}  ${trackOf(i).length.toFixed(0).padStart(7)} m  ${(c.ticks / c.games / TICKS_PER_SECOND).toFixed(0).padStart(9)} s  ${share(c.done, all).padStart(7)}  ${(c.wrecks / c.games).toFixed(1).padStart(5)}  ${(c.falls / all).toFixed(2).padStart(15)}  ${share(c.pushed, c.falls).padStart(9)}, ${share(c.gaps, c.falls)}  ${share(c.first, c.games).padStart(12)}`);
});
if (leaps.length) {
  leaps.sort((a, b) => a - b);
  const at = (part: number) => leaps[Math.floor(part * (leaps.length - 1))]!.toFixed(0);
  console.log(`skok na mecie:               od ${at(0)} do ${at(1)} m, zwykle ${at(0.1)}-${at(0.9)} m`);
}
console.log(`wyskoki na gracza:           ${perCourse.flatMap((c, i) => (c.games ? [`${i}: ${(c.jumps / c.games / players).toFixed(1)}`] : [])).join(', ')}`);
console.log(`gdzie spadają:  ${[...holes].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([spot, n]) => `${spot} ${((100 * n) / Math.max(1, perCourse.reduce((sum, c) => sum + c.falls, 0))).toFixed(0)}%`).join(', ')}`);
console.log('pojazd      wygrane (równo: ' + share(1, players) + ')  średnie miejsce  okrążenie  drift  użycia  trafienia zadane/dostane  wraki');
VEHICLES.forEach((vehicle, i) => {
  const v = perVehicle[i]!;
  const n = Math.max(1, v.starts);
  console.log(`${vehicle.key.padEnd(10)}  ${share(v.wins, n).padStart(4)}  ${(v.places / n).toFixed(1).padStart(18)}  ${(v.lap / v.done).toFixed(1).padStart(16)} s  ${(v.score / n).toFixed(0).padStart(5)}  ${(v.used / n).toFixed(1).padStart(5)}  ${(v.spins / n).toFixed(1).padStart(8)} / ${(v.spun / n).toFixed(1)}  ${share(v.wrecks, n).padStart(12)}`);
});
console.log(`wygrane według numeru gracza: ${wins.map((w) => share(w, games)).join(' ')}`);
console.log(`pierwszy gracz: wygrywa ${share(wins[0]!, games)}, średnie miejsce ${(firstPlaces / games).toFixed(1)}`);

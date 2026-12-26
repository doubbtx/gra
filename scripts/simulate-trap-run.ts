// Rozgrywa Tor pułapek samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-trap-run.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
import { parseArgs } from 'node:util';
import { BOT_SKILLS, type Difficulty } from '../src/trap-run/data/bots.ts';
import { RULES, TICKS_PER_SECOND, TRAP_KINDS } from '../src/trap-run/data/rules.ts';
import { WINTER_RANGE } from '../src/trap-run/data/track.ts';
import { botInput, createBot } from '../src/trap-run/sim/bots.ts';
import { createRun, isRunning, results, step } from '../src/trap-run/sim/race.ts';
import { buildWay } from '../src/trap-run/sim/track.ts';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '200' },
    players: { type: 'string', default: '8' },
    skill: { type: 'string', default: 'normal' },
    first: { type: 'string' },
    seed: { type: 'string', default: '1' },
  },
});
const games = Number(values.games);
const players = Number(values.players);
const seed = Number(values.seed);
const firstSkill = values.first ?? values.skill;
for (const name of [values.skill, firstSkill]) if (!(name in BOT_SKILLS)) throw new Error(`Nieznany poziom: ${name}`);

const way = buildWay(WINTER_RANGE);
const zeros = (n: number) => new Array<number>(n).fill(0);
const wins = zeros(players);
const byKind = () => Object.fromEntries(TRAP_KINDS.map((k) => [k, 0])) as Record<string, number>;
const caughtBy = byKind();
const firedOf = byKind();
let ticks = 0;
let longest = 0;
let shoved = 0;
let ditches = 0;
let finished = 0;
let out = 0;
let own = 0;
let bestTime = 0;
let nobody = 0;
let firedIdle = 0;
let caughtByIdle = 0;
let winnerPoints = 0;
let lastPoints = 0;
let trapPoints = 0;
let allPoints = 0;
let shared = 0;
let leaderLost = 0;
let firstPlaces = 0;
let winnerWonNoRace = 0;

for (let g = 0; g < games; g++) {
  const state = createRun(WINTER_RANGE, players, seed + g * 7919);
  const minds = state.players.map((p) => createBot(BOT_SKILLS[(p.id === 0 ? firstSkill : values.skill) as Difficulty], seed + g * 104729 + p.id * 31));
  let startedAt = 0;
  let leaders: number[] = [];
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id, WINTER_RANGE, way)), WINTER_RANGE);
    for (const e of state.events) {
      if (e.type === 'go') startedAt = state.tick;
      if (e.type === 'shoved') shoved++;
      if (e.type === 'ditch') ditches++;
      if (e.type === 'out') out++;
      if (e.type === 'fired') {
        firedOf[state.traps[e.trap]!.kind]!++;
        if (!isRunning(state.players[e.player]!)) firedIdle++;
      }
      if (e.type === 'caught') {
        caughtBy[e.kind]!++;
        trapPoints += e.points;
        if (e.owner === e.victim) own++;
        else if (!isRunning(state.players[e.owner]!)) caughtByIdle++;
      }
      if (e.type === 'finish') {
        finished++;
        if (e.place === 1) bestTime += state.tick - startedAt;
      }
      if (e.type === 'raceOver') {
        if (state.players.every((p) => p.finishedAt < 0)) nobody++;
        if (e.round !== RULES.rounds - 2) continue;
        const top = Math.max(...state.players.map((p) => p.points));
        leaders = state.players.filter((p) => p.points === top).map((p) => p.id);
      }
    }
  }
  const { places } = results(state);
  const winners = places.flatMap((place, id) => (place === 1 ? [id] : []));
  for (const id of winners) wins[id]! += 1 / winners.length;
  if (winners.length > 1) shared++;
  if (!winners.some((id) => leaders.includes(id))) leaderLost++;
  if (!state.players[winners[0]!]!.places.includes(1)) winnerWonNoRace++;
  const sorted = state.players.map((p) => p.points).sort((a, b) => b - a);
  winnerPoints += sorted[0]!;
  lastPoints += sorted.at(-1)!;
  allPoints += sorted.reduce((a, b) => a + b, 0);
  firstPlaces += places[0]!;
  ticks += state.tick;
  longest = Math.max(longest, state.tick);
}

const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const seconds = (t: number) => (t / TICKS_PER_SECOND).toFixed(1);
const races = games * RULES.rounds;
const total = (of: Record<string, number>) => Object.values(of).reduce((a, b) => a + b, 0);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${firstSkill}`);
console.log(`długość gry:                  średnio ${seconds(ticks / games)} s, najdłuższa ${seconds(longest)} s`);
console.log(`dobiega ${share(finished, races * players)}, odpada ${share(out, races * players)}, biegi bez nikogo na mecie ${share(nobody, races)}`);
console.log(`czas zwycięzcy biegu:         ${seconds(bestTime / Math.max(1, races - nobody))} s`);
console.log(`odpalenia na gracza w biegu:  ${(total(firedOf) / races / players).toFixed(1)}, z tego po biegu ${share(firedIdle, total(firedOf))}`);
console.log(`złapani na gracza w biegu:    ${(total(caughtBy) / races / players).toFixed(2)}, przez tych, którzy już nie biegną ${share(caughtByIdle, total(caughtBy))}, we własną ${share(own, total(caughtBy))}`);
console.log(`ofiary na odpalenie:          ${TRAP_KINDS.map((k) => `${k} ${(caughtBy[k]! / Math.max(1, firedOf[k]!)).toFixed(2)} (${(firedOf[k]! / races).toFixed(1)} na bieg)`).join('  ')}`);
console.log(`na gracza w biegu:            rów ${(ditches / races / players).toFixed(2)}, pchnięcia ${(shoved / races / players).toFixed(2)}`);
console.log(`punkty zwycięzcy / ostatniego: ${(winnerPoints / games).toFixed(1)} / ${(lastPoints / games).toFixed(1)}, z pułapek ${share(trapPoints, allPoints)} wszystkich`);
console.log(`lider przed ostatnim biegiem przegrywa: ${share(leaderLost, games)}`);
console.log(`wygrywa ktoś bez wygranego biegu: ${share(winnerWonNoRace, games)}, wspólne pierwsze miejsce: ${share(shared, games)}`);
console.log(`wygrane według numeru gracza: ${wins.map((w) => share(w, games)).join(' ')}`);
console.log(`pierwszy gracz: wygrywa ${share(wins[0]!, games)}, średnie miejsce ${(firstPlaces / games).toFixed(1)}`);

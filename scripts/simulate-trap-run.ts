// Rozgrywa Tor pułapek samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-trap-run.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
import { parseArgs } from 'node:util';
import { BOT_SKILLS, type Difficulty } from '../src/trap-run/data/bots.ts';
import { RULES, TICKS_PER_SECOND, TRAP_KINDS } from '../src/trap-run/data/rules.ts';
import { WINTER_RANGE } from '../src/trap-run/data/track.ts';
import { botInput, createBot } from '../src/trap-run/sim/bots.ts';
import { createRun, results, step } from '../src/trap-run/sim/race.ts';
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
const finished = zeros(RULES.rounds);
const bestTime = zeros(RULES.rounds);
const meanTime = zeros(RULES.rounds);
const catches = zeros(RULES.rounds);
const ditches = zeros(RULES.rounds);
const caughtBy: Record<string, number> = Object.fromEntries(TRAP_KINDS.map((k) => [k, 0]));
const builtOf: Record<string, number> = Object.fromEntries(TRAP_KINDS.map((k) => [k, 0]));
let ticks = 0;
let longest = 0;
let shoved = 0;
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
      if (e.type === 'ditch') ditches[state.round]!++;
      if (e.type === 'built') builtOf[state.traps.find((t) => t.id === e.trap)!.kind]!++;
      if (e.type === 'caught') {
        catches[state.round]!++;
        caughtBy[e.kind]!++;
        trapPoints += e.points;
      }
      if (e.type === 'finish') {
        finished[state.round]!++;
        meanTime[state.round]! += state.tick - startedAt;
        if (e.place === 1) bestTime[state.round]! += state.tick - startedAt;
      }
      if (e.type === 'raceOver' && e.round === RULES.rounds - 2) {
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
const perRound = (f: (r: number) => string) => Array.from({ length: RULES.rounds }, (_, r) => f(r)).join('  ');
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${firstSkill}`);
console.log(`długość gry:                  średnio ${seconds(ticks / games)} s, najdłuższa ${seconds(longest)} s`);
console.log(`dobiega w kolejnych biegach:  ${perRound((r) => share(finished[r]!, games * players))}`);
console.log(`czas zwycięzcy biegu [s]:     ${perRound((r) => seconds(bestTime[r]! / games))}`);
console.log(`średni czas na mecie [s]:     ${perRound((r) => seconds(meanTime[r]! / Math.max(1, finished[r]!)))}`);
console.log(`złapani na gracza:            ${perRound((r) => (catches[r]! / games / players).toFixed(2))}`);
console.log(`wpadnięcia do rowu na gracza: ${perRound((r) => (ditches[r]! / games / players).toFixed(2))}`);
console.log(`ofiary na postawioną pułapkę: ${TRAP_KINDS.map((k) => `${k} ${(caughtBy[k]! / Math.max(1, builtOf[k]!)).toFixed(1)}`).join('  ')}`);
console.log(`pchnięcia na grę:             ${(shoved / games).toFixed(1)}`);
console.log(`punkty zwycięzcy / ostatniego: ${(winnerPoints / games).toFixed(1)} / ${(lastPoints / games).toFixed(1)}, z pułapek ${share(trapPoints, allPoints)} wszystkich`);
console.log(`lider przed ostatnim biegiem przegrywa: ${share(leaderLost, games)}`);
console.log(`wygrywa ktoś bez wygranego biegu: ${share(winnerWonNoRace, games)}, wspólne pierwsze miejsce: ${share(shared, games)}`);
console.log(`wygrane według numeru gracza: ${wins.map((w) => share(w, games)).join(' ')}`);
console.log(`pierwszy gracz: wygrywa ${share(wins[0]!, games)}, średnie miejsce ${(firstPlaces / games).toFixed(1)}`);

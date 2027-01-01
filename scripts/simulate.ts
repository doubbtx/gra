// Rozgrywa mecze samych botów bez przeglądarki i wypisuje, jak wyglądają.
// Użycie: npm run sim -- --matches 100 --players 8 --skill normal --seed 1
// --arena 1 mierzy Dworzec, a 2 Magazyn.
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
import { parseArgs } from 'node:util';
import { ARENAS } from '../src/data/arena.ts';
import { BOT_SKILLS, type Difficulty } from '../src/data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../src/data/rules.ts';
import { botInput, createBot } from '../src/sim/bots.ts';
import { createMatch, standings, step } from '../src/sim/match.ts';
import { buildGrid } from '../src/sim/navigation.ts';

const { values } = parseArgs({
  options: {
    matches: { type: 'string', default: '100' },
    players: { type: 'string', default: '8' },
    skill: { type: 'string', default: 'normal' },
    first: { type: 'string' },
    seed: { type: 'string', default: '1' },
    arena: { type: 'string', default: '0' },
  },
});
const matches = Number(values.matches);
const players = Number(values.players);
const seed = Number(values.seed);
const firstSkill = values.first ?? values.skill;
for (const name of [values.skill, firstSkill]) {
  if (!(name in BOT_SKILLS)) throw new Error(`Nieznany poziom: ${name}`);
}
const skillOf = (id: number) => BOT_SKILLS[(id === 0 ? firstSkill : values.skill) as Difficulty];

const arena = ARENAS[Number(values.arena)]!;
const grid = buildGrid(arena);
const count = { hit: 0, knock: 0, ricochet: 0, self: 0, shot: 0, tackle: 0, unarmed: 0, winnerHats: 0, winnerPoints: 0, lastPoints: 0, winnerKills: 0 };
const winsBySeat = new Array<number>(players).fill(0);
let leadChanges = 0;
let lateLeaderLost = 0;
let winnerNotTopKiller = 0;
let firstPlaces = 0;

for (let m = 0; m < matches; m++) {
  const state = createMatch(arena, players, seed + m * 7919);
  const minds = state.players.map((p) => createBot(skillOf(p.id), seed + m * 104729 + p.id * 31));
  let leader = -1;
  let leaderAt75 = -1;
  const lateTick = RULES.countdownTicks + RULES.matchTicks - 15 * TICKS_PER_SECOND;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id, grid)), arena);
    for (const e of state.events) {
      if (e.type === 'shot') count.shot++;
      if (e.type === 'tackle') count.tackle++;
      if (e.type === 'knock') count.knock++;
      if (e.type === 'hit') {
        count.hit++;
        if (e.bounces > 0) count.ricochet++;
        if (e.shooter === e.victim) count.self++;
      }
    }
    if (state.tick % 30 === 0) {
      const [first, second] = standings(state);
      if (first!.points > second!.points && first!.player !== leader) {
        if (leader >= 0) leadChanges++;
        leader = first!.player;
      }
    }
    if (state.tick === lateTick) leaderAt75 = standings(state)[0]!.player;
  }
  const table = standings(state);
  const winner = table[0]!;
  count.winnerHats += winner.hats;
  count.winnerKills += winner.kills;
  count.winnerPoints += winner.points;
  count.lastPoints += table[table.length - 1]!.points;
  count.unarmed += state.players.reduce((sum, p) => sum + p.unarmedTicks, 0);
  if (winner.player !== leaderAt75) lateLeaderLost++;
  if (table.some((row) => row.kills > winner.kills)) winnerNotTopKiller++;
  winsBySeat[winner.player]!++;
  firstPlaces += table.find((row) => row.player === 0)!.place;
}

const per = (n: number, digits = 1) => (n / matches).toFixed(digits);
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
console.log(`${matches} meczów, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${firstSkill}`);
console.log(`trafienia na mecz:            ${per(count.hit)}`);
console.log(`celność:                      ${share(count.hit, count.shot)}`);
console.log(`trafienia po odbiciu:         ${share(count.ricochet, count.hit)} (w tym siebie: ${share(count.self, count.hit)})`);
console.log(`strzały w stos na mecz:       ${per(count.knock)}`);
console.log(`szarże trafione na mecz:      ${per(count.tackle)}`);
console.log(`czas bez naboju:              ${share(count.unarmed, matches * players * RULES.matchTicks)}`);
console.log(`punkty zwycięzcy / ostatniego: ${per(count.winnerPoints)} / ${per(count.lastPoints)}, zwycięzca ma ${per(count.winnerKills)} trafień i ${per(count.winnerHats)} czapek`);
console.log(`zmiany prowadzącego na mecz:  ${per(leadChanges)}`);
console.log(`lider na 15 s przed końcem przegrywa: ${share(lateLeaderLost, matches)}`);
console.log(`wygrywa ktoś, kto nie miał najwięcej trafień: ${share(winnerNotTopKiller, matches)}`);
console.log(`wygrane według numeru gracza: ${winsBySeat.map((w) => share(w, matches)).join(' ')}`);
console.log(`pierwszy gracz: wygrywa ${share(winsBySeat[0]!, matches)}, średnie miejsce ${per(firstPlaces)}`);

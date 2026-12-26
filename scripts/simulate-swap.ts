// Rozgrywa Zamianę samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-swap.ts --games 400 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/swap/data/bots.ts';
import { BALLROOM } from '../src/swap/data/hall.ts';
import { RULES, TICKS_PER_SECOND } from '../src/swap/data/rules.ts';
import { botInput, createBot } from '../src/swap/sim/bots.ts';
import { createBrawl, isDown, playerIn, results, step } from '../src/swap/sim/brawl.ts';
import type { Difficulty } from '../src/data/bots.ts';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '400' },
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

const wins = new Array<number>(players).fill(0);
const perTurn = new Array<number>(RULES.turns).fill(0);
let ticks = 0;
let shared = 0;
let leaderLost = 0;
let firstPlaces = 0;
let winnerPoints = 0;
let lastPoints = 0;
let punches = 0;
let landed = 0;
let throws = 0;
let chairHits = 0;
let knockouts = 0;
let playTicks = 0;
let downTicks = 0;
let longestQuiet = 0;
let warned = 0;
let warnedNext = 0;
let inherited = 0;
let inheritedWeak = 0;

for (let g = 0; g < games; g++) {
  const state = createBrawl(BALLROOM, players, seed + g * 7919);
  const minds = state.players.map((p) => createBot(BOT_SKILLS[(p.id === 0 ? firstSkill : values.skill) as Difficulty], seed + g * 104729 + p.id * 31));
  const quiet = new Array<number>(players).fill(0);
  let leaders: number[] = [];
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id, BALLROOM)), BALLROOM);
    if (state.phase === 'play') {
      playTicks += players;
      for (const b of state.bodies) {
        if (isDown(state, b)) downTicks++;
        quiet[playerIn(state, b.id)]!++;
      }
    }
    for (const e of state.events) {
      if (e.type === 'swing') punches++;
      if (e.type === 'throw') throws++;
      if (e.type === 'knockout') knockouts++;
      if (e.type === 'hit') {
        if (e.chair) chairHits++;
        else landed++;
        perTurn[state.turn]! += e.damage;
        for (const id of [e.player, e.victim]) {
          longestQuiet = Math.max(longestQuiet, quiet[id]!);
          quiet[id] = 0;
        }
        const { next } = state.players[e.player]!;
        if (next >= 0) {
          warned++;
          if (next === e.body) warnedNext++;
        }
      }
      if (e.type === 'swap') {
        inherited += players;
        inheritedWeak += state.bodies.filter((b) => b.health <= 2).length;
        if (state.turn === RULES.turns - 2) {
          const top = Math.max(...state.players.map((p) => p.points));
          leaders = state.players.filter((p) => p.points === top).map((p) => p.id);
        }
      }
    }
  }
  const { places } = results(state);
  const winners = places.flatMap((place, id) => (place === 1 ? [id] : []));
  for (const id of winners) wins[id]! += 1 / winners.length;
  if (winners.length > 1) shared++;
  if (!winners.some((id) => leaders.includes(id))) leaderLost++;
  const sorted = state.players.map((p) => p.points).sort((a, b) => b - a);
  winnerPoints += sorted[0]!;
  lastPoints += sorted.at(-1)!;
  firstPlaces += places[0]!;
  ticks += state.tick;
}

const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const seconds = (t: number) => (t / TICKS_PER_SECOND).toFixed(1);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${firstSkill}`);
console.log(`długość gry:                 ${seconds(ticks / games)} s`);
console.log(`obrażenia w kolejnych turach: ${perTurn.map((d) => (d / games).toFixed(0)).join(' ')}`);
console.log(`na gracza: ciosy ${(punches / games / players).toFixed(1)} (trafia ${share(landed, punches)}), rzuty ${(throws / games / players).toFixed(1)} (trafia ${share(chairHits, throws)}), nokauty ${(knockouts / games / players).toFixed(1)}`);
console.log(`czas spędzony na leżeniu:    ${share(downTicks, playTicks)}, najdłużej bez trafienia i bez oberwania ${seconds(longestQuiet)} s`);
console.log(`po zapowiedzi: trafienia we własne przyszłe ciało ${share(warnedNext, warned)} (na oślep byłoby ${share(1, players - 1)})`);
console.log(`zamiana daje ciało z najwyżej 2 zdrowia: ${share(inheritedWeak, inherited)}`);
console.log(`punkty zwycięzcy / ostatniego: ${(winnerPoints / games).toFixed(1)} / ${(lastPoints / games).toFixed(1)}`);
console.log(`lider przed ostatnią turą przegrywa: ${share(leaderLost, games)}, wspólne pierwsze miejsce: ${share(shared, games)}`);
console.log(`wygrane według numeru gracza: ${wins.map((w) => share(w, games)).join(' ')}`);
console.log(`pierwszy gracz: wygrywa ${share(wins[0]!, games)}, średnie miejsce ${(firstPlaces / games).toFixed(1)}`);

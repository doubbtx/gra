// Rozgrywa Łopatą w łeb samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-lopata.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first idle nic nie robi, camper tylko bije, greedy trzyma głowę do oporu, tapper wygląda na moment, basher wali bez przerwy, saint nikogo nie bije, a wild bije każdego, kto wystaje.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/lopata/data/bots.ts';
import { botInput, createBot } from '../src/lopata/sim/bots.ts';
import { createLopata, placesOf, step } from '../src/lopata/sim/lopata.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill as 'hard'], BOT_SKILLS[first as 'hard']];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, swaps, top, mean, lowest, banked, stolen, stunned, peeking, biggest] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const count: Record<string, number> = {};
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createLopata(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let late = -1;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    if (state.phase === 'play') for (const p of state.players) {
      if (state.tick < p.stunUntil) stunned++;
      if (p.pot) peeking++;
    }
    for (const e of state.events) {
      count[e.type] = (count[e.type] ?? 0) + 1;
      if (e.type === 'bank') banked += e.points;
      if (e.type === 'bonk') stolen += e.stolen;
      if (e.type === 'last') late = placesOf(state).indexOf(1);
    }
  }
  const points = state.players.map((p) => p.points).sort((a, b) => b - a);
  top += points[0]!;
  lowest += points.at(-1)!;
  mean += points.reduce((a, b) => a + b, 0) / players;
  biggest += Math.max(...state.players.map((p) => p.best));
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) wins += 1 / winners.length;
  if (!winners.includes(late)) swaps++;
  place += places[0]!;
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const each = (n = 0) => (n / games / players).toFixed(1);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty: najlepszy ${(top / games).toFixed(0)}, średnio ${(mean / games).toFixed(0)}, ostatni ${(lowest / games).toFixed(0)}`);
console.log(`na osobę: schowane pule ${each(count.bank)} (średnio po ${(banked / (count.bank ?? 1)).toFixed(0)}, rekord partii ${(biggest / games).toFixed(0)}), machnięcia ${each(count.swing)}, trafienia ${each(count.bonk)}, zebrane po ucieczce ${each(count.scoop)}, pudła ${each(count.miss)}, nabrani na hełm ${each(count.fooled)} z ${each(count.decoy)}`);
console.log(`punkty z puli ${share(banked, banked + stolen)}, z bicia ${share(stolen, banked + stolen)}; z gwiazdkami ${share(stunned, games * players * 6600)} czasu, na widoku z pulą ${share(peeking, games * players * 6600)}; prowadzący przed końcówką przegrywa w ${share(swaps, games)} partii`);

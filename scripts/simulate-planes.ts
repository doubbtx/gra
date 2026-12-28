// Rozgrywa Dwupłatowce samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-planes.ts --games 100 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first straight leci prosto, circle krąży i strzela, peaceful nie strzela, cloud siedzi w chmurze, greedy nie pilnuje lufy, tame nie ucieka, a still nic nie robi.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/planes/data/bots.ts';
import { PARTS, RULES } from '../src/planes/data/rules.ts';
import { botInput, createBot } from '../src/planes/sim/bots.ts';
import { createPlanes, placesOf, step } from '../src/planes/sim/planes.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '100' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill], BOT_SKILLS[first]];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, own, rest, shots, hits, own2, flying, late] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
const lives: number[] = [];
const starts: number[] = [];
const count: Record<string, number> = {};
const off = PARTS.map(() => 0);
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createPlanes(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  const born: number[] = state.players.map(() => RULES.readyTicks);
  let opened = 0;
  let leader = -1;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    if (state.phase === 'play') flying += state.players.filter((p) => p.how === 'fly').length;
    if (state.phase === 'play' && state.phaseEndsAt - state.tick === 1200) leader = placesOf(state).indexOf(1);
    for (const e of state.events) {
      count[e.type] = (count[e.type] ?? 0) + 1;
      if (e.type === 'shot') shots++;
      if (e.type === 'hurt') hits++;
      if (e.type === 'off') off[e.part]!++;
      if (e.type === 'spawn') born[e.player] = state.tick;
      if (e.type === 'down') {
        lives.push((state.tick - born[e.player]!) / 60);
        if (!opened++) starts.push((state.tick - RULES.readyTicks) / 60);
        if (e.by < 0) own2++;
      }
    }
  }
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) wins += 1 / winners.length;
  if (!winners.includes(leader)) late++;
  place += places[0]!;
  state.players.forEach((p, id) => (id ? (rest += p.points) : (own += p.points)));
}
lives.sort((a, b) => a - b);
const at = (list: number[], part: number) => (list[Math.floor(part * (list.length - 1))] ?? 0).toFixed(1);
const each = (n: number) => (n / games / players).toFixed(1);
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty ${(own / games).toFixed(1)} (reszta ${(rest / games / (players - 1)).toFixed(1)}), ostatnie 20 s zmienia prowadzącego ${share(late, games)}`);
console.log(`życie samolotu: ${at(lives, 0.1)}, ${at(lives, 0.5)}, ${at(lives, 0.9)} s (co dziesiąty, środek, dziewięciu na dziesięciu), pierwszy spada po ${(starts.reduce((a, b) => a + b, 0) / games).toFixed(1)} s, w powietrzu ${share(flying, games * players * RULES.playTicks)} czasu`);
console.log(`na osobę: upadki ${each(count.down ?? 0)} (sam sobie winien ${share(own2, count.down ?? 0)}), urwane części ${each(count.off ?? 0)}, tarany ${each(count.ram ?? 0)}, naprawy ${each(count.fix ?? 0)}, worki ${each(count.bag ?? 0)}, oślepieni ${each(count.blind ?? 0)}, beczki ${each(count.roll ?? 0)}, zacięcia ${each(count.jam ?? 0)}, celność ${share(hits, shots)}`);
console.log(`odpada: ${PARTS.map((name, i) => `${name} ${share(off[i]!, off.reduce((a, b) => a + b, 0))}`).join(', ')}`);

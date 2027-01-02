// Rozgrywa Cyrk garnizonowy samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-cyrk.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first idle stoi, masher rzuca bez patrzenia, safe celuje jak najdalej od szeregowego, greedy zawsze tuż przy nim, a waiter czeka z nożami na koniec numeru.
// --gear daje pierwszemu graczowi szpikulce ze sklepu.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/cyrk/data/bots.ts';
import { botInput, createBot } from '../src/cyrk/sim/bots.ts';
import { createCyrk, placesOf, pointsOf, step } from '../src/cyrk/sim/cyrk.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' }, gear: { type: 'boolean', default: false } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill as 'hard'], BOT_SKILLS[first as 'hard']];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, ticks, mine, rest, top, low, swaps, unused] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
const count: Record<string, number> = {};
const rounds: Record<string, [number, number, number]> = {};
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createCyrk(players, seed);
  state.players[0]!.gear = values.gear;
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let half: number[] = [];
  while (state.phase !== 'over') {
    const left = state.players.reduce((sum, p) => sum + p.left, 0);
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    const key = state.tricks[state.round]!.length > 1 ? 'finał' : (state.tricks[state.round]![0] ?? 'plain');
    const row = (rounds[key] ??= [0, 0, 0]);
    for (const e of state.events) {
      const name = e.type === 'stick' ? e.what : e.type;
      count[name] = (count[name] ?? 0) + 1;
      if (e.type === 'stick' || e.type === 'split' || e.type === 'clash' || e.type === 'ouch') row[0]++;
      if (e.type === 'clash') row[1]++;
      if (e.type === 'ouch') row[2]++;
      if (e.type === 'score') unused += left;
      if (e.type === 'score' && state.round === 2) half = pointsOf(state);
    }
  }
  const points = pointsOf(state);
  ticks += state.tick;
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) wins += 1 / winners.length;
  if (!winners.includes(half.indexOf(Math.max(...half)))) swaps++;
  place += places[0]!;
  mine += points[0]!;
  rest += points.slice(1).reduce((a, b) => a + b, 0) / (players - 1);
  top += Math.max(...points);
  low += Math.min(...points);
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const each = (n = 0) => (n / games / players).toFixed(1);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}, partia trwa ${(ticks / games / 60).toFixed(0)} s`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty ${(mine / games).toFixed(1)} (reszta ${(rest / games).toFixed(1)}, najlepszy ${(top / games).toFixed(1)}, ostatni ${(low / games).toFixed(1)})`);
console.log(`na osobę: zwykłe ${each(count.plain)}, tuż przy nim ${each(count.close)}, klejnoty ${each(count.jewels)}, jabłka ${each(count.apple)}, balony ${each(count.balloon)}, odbite ${each(count.clash)}, wybite cudze ${each(count.split)}, w szeregowego ${each(count.ouch)}, nierzucone ${each(unused)}`);
console.log(`odbite i w szeregowego: ${Object.entries(rounds).map(([key, [all, clash, ouch]]) => `${key} ${share(clash, all)}/${share(ouch, all)}`).join(', ')}; prowadzący po trzech numerach przegrywa w ${share(swaps, games)} partii`);

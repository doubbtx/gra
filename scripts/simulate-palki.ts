// Rozgrywa Łap pałki samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-palki.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first idle stoi, masher klika na oślep, hugger łapie wszystko, co drgnie, a careful czeka, aż będzie pewny.
// --gear daje pierwszemu graczowi rękawice ze sklepu.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/palki/data/bots.ts';
import { RULES } from '../src/palki/data/rules.ts';
import { botInput, createBot } from '../src/palki/sim/bots.ts';
import { createPalki, placesOf, pointsOf, step } from '../src/palki/sim/palki.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' }, gear: { type: 'boolean', default: false } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill as 'hard'], BOT_SKILLS[first as 'hard']];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, ticks, mine, rest, swaps] = [0, 0, 0, 0, 0, 0];
const rounds = Array.from({ length: RULES.rounds }, () => ({ got: 0, high: 0, lost: 0, empty: 0, boom: 0, full: 0, points: 0 }));
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createPalki(players, seed);
  state.players[0]!.gear = values.gear;
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let half: number[] = [];
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    const row = rounds[state.round]!;
    for (const e of state.events) {
      if (e.type === 'catch') [row.got, row.high, row.points] = [row.got + 1, row.high + Number(e.high === 3), row.points + e.points];
      if (e.type === 'lost') row.lost++;
      if (e.type === 'empty') row.empty++;
      if (e.type === 'boom') row.boom++;
      if (e.type === 'full') row.full++;
      if (e.type === 'score' && state.round === 2) half = placesOf(state);
    }
  }
  const places = placesOf(state);
  const points = pointsOf(state);
  ticks += state.tick;
  place += places[0]!;
  if (places[0] === 1) wins++;
  if (places[half.indexOf(1)] !== 1) swaps++;
  mine += points[0]!;
  rest += points.slice(1).reduce((a, b) => a + b, 0) / (players - 1);
}
const pct = (n: number, of: number) => `${Math.round((100 * n) / of)}%`;
const each = games * players;
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}, partia trwa ${Math.round(ticks / games / 60)} s`);
console.log(`pierwszy gracz: wygrywa ${pct(wins, games)} (po równo ${pct(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty ${(mine / games).toFixed(1)} (reszta ${(rest / games).toFixed(1)}); prowadzący po trzech seriach przegrywa w ${pct(swaps, games)}`);
rounds.forEach((r, i) => console.log(`seria ${i + 1}: złapane ${(r.got / each).toFixed(1)} z 6, wysoko ${pct(r.high, r.got)}, puste łapy ${(r.empty / each).toFixed(2)}, granaty ${(r.boom / each).toFixed(2)}, komplety ${pct(r.full, each)}, punkty ${(r.points / each).toFixed(1)}`));

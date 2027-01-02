// Rozgrywa Pocztę wojskową samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-poczta.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first idle nic nie robi, masher łapie wszystko jak leci, blind bierze tylko w ciemno, patient tylko po prześwietleniu, a honest nie stempluje.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/poczta/data/bots.ts';
import { botInput, createBot } from '../src/poczta/sim/bots.ts';
import { createPoczta, placesOf, step } from '../src/poczta/sim/poczta.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill as 'hard'], BOT_SKILLS[first as 'hard']];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, swaps, made, top, mean, lowest, dark, most] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
const count: Record<string, number> = {};
const times = [0, 0, 0, 0];
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createPoczta(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let late = -1;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    most = Math.max(most, state.packs.length);
    for (const e of state.events) {
      count[e.type] = (count[e.type] ?? 0) + 1;
      if (e.type === 'take') {
        count[e.kind] = (count[e.kind] ?? 0) + 1;
        if (e.fake >= 0) count.fooled = (count.fooled ?? 0) + 1;
        if (e.dark && e.points > 0) dark++;
        if (e.points > 0) times[e.times - 1]!++;
      }
      if (e.type === 'last') late = placesOf(state).indexOf(1);
    }
  }
  made += state.next - 1;
  const points = state.players.map((p) => p.points).sort((a, b) => b - a);
  top += points[0]!;
  lowest += points.at(-1)!;
  mean += points.reduce((a, b) => a + b, 0) / players;
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) wins += 1 / winners.length;
  if (!winners.includes(late)) swaps++;
  place += places[0]!;
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const each = (n = 0) => (n / games / players).toFixed(1);
const good = (count.sausage ?? 0) + (count.mum ?? 0) + (count.bottle ?? 0) + (count.cash ?? 0);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}, paczek ${(made / games).toFixed(0)}, zabranych ${share(count.take ?? 0, made)}, naraz na taśmie najwyżej ${most}`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty: najlepszy ${(top / games).toFixed(0)}, średnio ${(mean / games).toFixed(0)}, ostatni ${(lowest / games).toFixed(0)}`);
console.log(`na osobę: dobre ${each(good)} (w ciemno ${share(dark, good)}), bomby ${each(count.bomb)}, gęsi ${each(count.goose)}, rachunki ${each(count.bill)}, spóźnienia ${each(count.late)}, stemple ${each(count.stamp)}, nabrani ${each(count.fooled)}`);
console.log(`mnożnik dobrych: ×1 ${share(times[0]!, good)}, ×2 ${share(times[1]!, good)}, ×3 ${share(times[2]!, good)}, ×4 ${share(times[3]!, good)}; prowadzący przed ostatnią dostawą przegrywa w ${share(swaps, games)} partii`);

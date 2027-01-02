// Rozgrywa Palanta samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-palant.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first idle nic nie robi, masher macha bez przerwy, early macha, gdy tylko zobaczy granat, tapper zawsze podbija, a plain nigdy.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/palant/data/bots.ts';
import { botInput, createBot } from '../src/palant/sim/bots.ts';
import { createPalant, placesOf, step } from '../src/palant/sim/palant.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill as 'hard'], BOT_SKILLS[first as 'hard']];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, ticks, rally, fast, flights, out, timeout, wait, swaps] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const count: Record<string, number> = {};
const how: Record<string, number> = {};
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createPalant(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let end = 0;
  let half = -1;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    if (state.tick === 60 * 60) half = placesOf(state).indexOf(1);
    for (const e of state.events) {
      count[e.type] = (count[e.type] ?? 0) + 1;
      if (e.type === 'hit') {
        how[e.how] = (how[e.how] ?? 0) + 1;
        flights += e.fly;
        if (e.fly <= 36) fast++;
      }
      if (e.type === 'blast') rally += e.hits;
      if (e.type === 'end') end = state.tick;
    }
  }
  ticks += end;
  if (state.players.filter((p) => p.lives > 0).length > 1) timeout++;
  for (const p of state.players) if (!p.lives) (out++, (wait += end - p.outAt));
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) wins += 1 / winners.length;
  if (!winners.includes(half)) swaps++;
  place += places[0]!;
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const each = (n = 0) => (n / games / players).toFixed(1);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}, partia trwa ${(ticks / games / 60).toFixed(0)} s, do końca czasu dochodzi ${share(timeout, games)}`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}`);
console.log(`na osobę: odbicia ${each(count.hit)}, podbicia ${each(count.tap)}, pudła ${each(count.whiff)}, wybuchy ${each(count.blast)}, rzuty zza worków ${each(count.throw)}, powroty ${each(count.back)}`);
console.log(`odbicia: w punkt ${share(how.perfect ?? 0, count.hit!)}, zwykłe ${share(how.good ?? 0, count.hit!)}, czubkiem ${share(how.weak ?? 0, count.hit!)}, średni lot ${(flights / count.hit! / 60).toFixed(2)} s, najszybsze ${share(fast, count.hit!)}, odbić na granat ${(rally / count.blast!).toFixed(1)}`);
console.log(`kto odpadł, czeka za workami średnio ${(wait / Math.max(1, out) / 60).toFixed(0)} s, prowadzący po minucie przegrywa w ${share(swaps, games)} partii`);

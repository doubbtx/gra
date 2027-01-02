// Rozgrywa Szlaban samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-szlaban.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first idle nic nie robi, hopper ciągle skacze, ducker ciągle kuca, daring zawsze czeka do ostatniej chwili, a careful nigdy.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/szlaban/data/bots.ts';

import { botInput, createBot } from '../src/szlaban/sim/bots.ts';
import { createSzlaban, placesOf, step } from '../src/szlaban/sim/szlaban.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill as 'hard'], BOT_SKILLS[first as 'hard']];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, ticks, limit, idle, swaps, early] = [0, 0, 0, 0, 0, 0, 0];
const count: Record<string, number> = {};
const points: number[] = [];
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createSzlaban(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let second = -1;
  let go = 0;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    for (const e of state.events) {
      const key = e.type === 'pass' && e.close ? 'close' : e.type === 'hit' ? (e.by >= 0 ? 'cranked' : e.low ? 'hitLow' : 'hitHigh') : e.type === 'trick' ? (e.by >= 0 ? 'crank' : 'auto') : e.type;
      count[key] = (count[key] ?? 0) + 1;
      if (e.type === 'hit' && state.tick - go < 600) early++;
      if (e.type === 'go') go = state.tick;
      if (e.type === 'score') {
        if (state.players.filter((p) => p.in).length > 1) limit++;
        for (const p of state.players) if (!p.in) idle += state.tick - p.outAt;
        if (state.round === 1) second = placesOf(state).indexOf(1);
      }
    }
  }
  ticks += state.tick;
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) wins += 1 / winners.length;
  if (!winners.includes(second)) swaps++;
  place += places[0]!;
  points.push(Math.max(...state.players.map((p) => p.points)));
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const each = (n = 0) => (n / games / players).toFixed(1);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}, partia trwa ${(ticks / games / 60).toFixed(0)} s, runda do końca czasu ${share(limit, games * 3)}`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, zwycięzca ma ${(points.reduce((a, b) => a + b, 0) / games).toFixed(1)} pkt`);
console.log(`na osobę: minięte ${each((count.pass ?? 0) + (count.close ?? 0))}, na styk ${each(count.close)}, trafienia nisko ${each(count.hitLow)}, wysoko ${each(count.hitHigh)}, przez cudzą korbę ${each(count.cranked)}, odpada w pierwszych 10 s ${share(early, games * players * 3)}`);
console.log(`na partię: korba ${((count.crank ?? 0) / games).toFixed(1)}, same sztuczki ${((count.auto ?? 0) / games).toFixed(1)}; odpadnięty czeka średnio ${(idle / games / (players - 1) / 3 / 60).toFixed(0)} s, prowadzący po 2. rundzie przegrywa w ${share(swaps, games)} partii`);

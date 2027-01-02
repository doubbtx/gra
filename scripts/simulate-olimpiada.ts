// Rozgrywa Olimpiadę samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-olimpiada.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first idle stoi, masher wali na zmianę bez patrzenia, a holder trzyma jeden klawisz.
// --sport ski rozgrywa tylko partie z tym sportem. --gear daje pierwszemu graczowi witaminy ze sklepu.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/olimpiada/data/bots.ts';
import { RULES, SPORTS, type SportKey } from '../src/olimpiada/data/rules.ts';
import { botInput, createBot } from '../src/olimpiada/sim/bots.ts';
import { createOlimpiada, placesOf, pointsOf, sportOf, step } from '../src/olimpiada/sim/olimpiada.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' }, sport: { type: 'string' }, gear: { type: 'boolean', default: false } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill as 'hard'], BOT_SKILLS[first as 'hard']];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

type Row = { many: number; wins: number; place: number; mine: number; rest: number; top: number; low: number; slips: number; ticks: number; open: number; ties: number };
const rows = Object.fromEntries(SPORTS.map((s): [SportKey, Row] => [s, { many: 0, wins: 0, place: 0, mine: 0, rest: 0, top: -1e9, low: 1e9, slips: 0, ticks: 0, open: 0, ties: 0 }]));
let [played, wins, place, ticks, swaps] = [0, 0, 0, 0, 0];
for (let seed = Number(values.seed); played < games; seed += 7919) {
  const state = createOlimpiada(players, seed);
  if (values.sport && !state.sports.includes(values.sport as SportKey)) continue;
  played++;
  state.players[0]!.gear = values.gear;
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let half: number[] = [];
  let began = 0;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    const row = rows[sportOf(state)]!;
    for (const e of state.events) {
      if (e.type === 'go') began = state.tick;
      if (e.type === 'slip') row.slips++;
      if (e.type !== 'score') continue;
      const marks = state.players.map((p) => p.marks.at(-1)!);
      const places = state.players.map((p) => p.places.at(-1)!);
      row.many++;
      row.ticks += state.tick - began;
      row.place += places[0]!;
      if (places[0] === 1) row.wins++;
      if (places.filter((p) => p === 1).length > 1) row.ties++;
      row.mine += marks[0]!.value;
      row.rest += marks.slice(1).reduce((a, m) => a + m.value, 0) / (players - 1);
      row.open += marks.filter((m) => !m.ok).length;
      row.top = Math.max(row.top, ...marks.map((m) => m.value));
      row.low = Math.min(row.low, ...marks.map((m) => m.value));
      if (state.round === RULES.rounds - 2) half = placesOf(state);
    }
  }
  const places = placesOf(state);
  ticks += state.tick;
  place += places[0]!;
  if (places[0] === 1) wins++;
  if (places[half.indexOf(1)] !== 1) swaps++;
  pointsOf(state);
}
const pct = (n: number, of: number) => `${Math.round((100 * n) / of)}%`;
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}, partia trwa ${Math.round(ticks / games / 60)} s`);
console.log(`pierwszy gracz: wygrywa ${pct(wins, games)} (po równo ${pct(1, players)}), średnie miejsce ${(place / games).toFixed(2)}; prowadzący przed ostatnim sportem przegrywa w ${pct(swaps, games)}`);
for (const sport of SPORTS) {
  const r = rows[sport]!;
  if (!r.many || (values.sport && sport !== values.sport)) continue;
  console.log(`${sport.padEnd(7)} ${String(r.many).padStart(4)}×  trwa ${(r.ticks / r.many / 60).toFixed(1).padStart(4)} s  pierwszy wygrywa ${pct(r.wins, r.many).padStart(4)}, miejsce ${(r.place / r.many).toFixed(1)}, wynik ${(r.mine / r.many).toFixed(1)} (reszta ${(r.rest / r.many).toFixed(1)}, od ${r.low.toFixed(1)} do ${r.top.toFixed(1)}), pomyłki ${(r.slips / r.many / players).toFixed(1)}, bez wyniku ${pct(r.open, r.many * players)}, remisy ${pct(r.ties, r.many)}`);
}

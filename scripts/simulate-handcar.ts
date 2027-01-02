// Rozgrywa Drezynę samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-handcar.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Głupie strategie: idle, masher, reckless, timid, peaceful, careless.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/handcar/data/bots.ts';
import { botInput, createBot } from '../src/handcar/sim/bots.ts';
import { createHandcar, fromLast, placesOf, step } from '../src/handcar/sim/handcar.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill as 'hard'], BOT_SKILLS[first as 'hard']];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, own, rest, ticks, late, credited, caught, steady, rounds, lastLong] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const count: Record<string, number> = {};
const spread: number[][] = [];
const how = [0, 0, 0];
let [speed, samples, meters, changes] = [0, 0, 0, 0];
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createHandcar(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let after = -1;
  let was = -1;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    if (state.phase === 'ride' && state.tick % 30 === 0) {
      const line = fromLast(state);
      for (const id of line) [speed, samples] = [speed + state.players[id]!.v, samples + 1];
      (spread[state.catches] ??= []).push(state.players[line.at(-1)!]!.x - state.players[line[0]!]!.x);
      // Jak często w ostatnich pięciu sekundach zmienia się ten, kto jest ostatni.
      if (state.catchAt - state.tick < 300) {
        if (was >= 0 && was !== line[0]) changes++;
        was = line[0]!;
        lastLong++;
      } else was = -1;
    }
    for (const e of state.events) {
      const key = e.type === 'siding' ? `siding ${e.kind}` : e.type === 'throw' ? `throw ${e.what}${e.by === e.on ? ' own' : ''}` : e.type;
      count[key] = (count[key] ?? 0) + 1;
      if (e.type === 'stroke') how[e.how]!++;
      if (e.type === 'caught') {
        caught++;
        if (e.by >= 0) credited++;
      }
      if (e.type !== 'score') continue;
      rounds++;
      meters += Math.max(...state.players.map((p) => p.x));
      if (state.round === 0) after = placesOf(state).indexOf(1);
    }
  }
  ticks += state.tick;
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) wins += 1 / winners.length;
  if (!winners.includes(after)) late++;
  if (winners.length === 1) steady++;
  place += places[0]!;
  state.players.forEach((p, id) => (id ? (rest += p.points) : (own += p.points)));
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const mean = (list: readonly number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : NaN);
const each = (key: string) => ((count[key] ?? 0) / rounds / players).toFixed(2);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}, partia trwa ${(ticks / games / 60).toFixed(0)} s`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty ${(own / games).toFixed(1)} (reszta ${(rest / games / (players - 1)).toFixed(1)}), po pierwszej rundzie prowadzi kto inny niż na końcu ${share(late, games)}, bez remisu ${share(steady, games)}`);
console.log(`średnia prędkość ${(speed / samples).toFixed(1)}, trasa ${(meters / rounds).toFixed(0)} m, rozrzut przed kolejnym złapaniem: ${spread.map((list) => mean(list).toFixed(0)).join(', ')} m, ostatni zmienia się ${((60 * 5 * changes) / Math.max(1, lastLong * 30)).toFixed(2)} razy w końcówce, złapani przez kogoś ${share(credited, caught)}`);
console.log(`na osobę i rundę: celne ruchy ${share(how[2]!, how[0]! + how[1]! + how[2]!)}, złe ${share(how[0]!, how[0]! + how[1]! + how[2]!)}, wywrotki ${each('derail')}, krowy ${each('siding cow')} (zderzenia ${each('cow')}), siano ${each('siding hay')}, kury ${each('siding hens')}, łopata w cudzą ${each('throw shovel')}, we własną ${each('throw shovel own')}, na darmo ${each('wasted')}, węgiel ${each('throw coal')}, trafienia ${each('hit')}, uniki ${each('duck')}`);

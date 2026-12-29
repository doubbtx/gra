// Rozgrywa Ostatni gwóźdź samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-nail.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first idle nic nie robi, masher wali bez przerwy, guesser zgaduje, kiedy szeregowy puści, a peaceful nie przeszkadza.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/nail/data/bots.ts';
import { KINDS } from '../src/nail/data/rules.ts';
import { botInput, createBot } from '../src/nail/sim/bots.ts';
import { createNail, nailOf, placesOf, step } from '../src/nail/sim/nail.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill as 'hard'], BOT_SKILLS[first as 'hard']];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, own, rest, late, ticks] = [0, 0, 0, 0, 0, 0];
const count: Record<string, number> = {};
const kinds = Object.fromEntries(KINDS.map((kind) => [kind, { n: 0, done: [0, 0, 0, 0, 0, 0], top: 0, ms: [] as number[] }]));
const hurt = [0, 1, 2, 3].map(() => ({ n: 0, points: 0 }));
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createNail(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let leader = -1;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    for (const e of state.events) {
      count[e.type] = (count[e.type] ?? 0) + 1;
      if (e.type === 'show' && e.nail === 10) leader = placesOf(state).indexOf(1);
      if (e.type !== 'score') continue;
      const kind = kinds[nailOf(state).kind]!;
      for (const [id, p] of state.players.entries()) {
        kind.n++;
        kind.done[p.done]!++;
        if (p.done === 1) kind.ms.push(p.ms);
        if (id === 0 && p.place === 1) kind.top++;
        hurt[p.trouble]!.n++;
        hurt[p.trouble]!.points += p.gain;
      }
    }
  }
  ticks += state.tick;
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) wins += 1 / winners.length;
  if (!winners.includes(leader)) late++;
  place += places[0]!;
  state.players.forEach((p, id) => (id ? (rest += p.points) : (own += p.points)));
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const each = (n = 0) => (n / games / players).toFixed(1);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}, partia trwa ${(ticks / games / 60).toFixed(0)} s`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty ${(own / games).toFixed(1)} (reszta ${(rest / games / (players - 1)).toFixed(1)}), dwa ostatnie gwoździe zmieniają prowadzącego ${share(late, games)}`);
console.log(`na osobę: po palcach ${each(count.fingers)}, śruby ${each(count.screw)}, krzywo ${each(count.bounce)}, pięści ${each(count.fist)}, kłopoty ${each(count.pick)}`);
for (const [name, { n, done, top, ms }] of Object.entries(kinds)) {
  ms.sort((a, b) => a - b);
  console.log(`${name.padEnd(6)} wbite ${share(done[1]!, n)}, palce ${share(done[2]!, n)}, śruba ${share(done[3]!, n)}, nie wbite ${share(done[4]!, n)}, czas ${ms[Math.floor(ms.length * 0.1)] ?? '-'} / ${ms[Math.floor(ms.length / 2)] ?? '-'} / ${ms[Math.floor(ms.length * 0.9)] ?? '-'} ms, pierwszy gracz najszybszy ${share(top * players, n)}`);
}
console.log(`punkty za gwóźdź: bez kłopotu ${(hurt[0]!.points / hurt[0]!.n).toFixed(2)}, ${['kapeć', 'łokieć', 'para'].map((name, i) => `${name} ${(hurt[i + 1]!.points / Math.max(1, hurt[i + 1]!.n)).toFixed(2)}`).join(', ')}`);

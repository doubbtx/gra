// Rozgrywa Nadgenerałów samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-heroes.ts --games 100 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first still nic nie robi, jabber bije tylko zwykłym ciosem, charger tylko mocnym, coward ucieka, plain nie używa mocy, a camper wisi pod chmurami.
// --power laser daje pierwszemu graczowi zawsze tę moc.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/heroes/data/bots.ts';
import { ENDS } from '../src/heroes/data/ends.ts';
import { indexOf, POWERS, type PowerKey } from '../src/heroes/data/powers.ts';
import { fullMask, townOf } from '../src/heroes/data/town.ts';
import { botInput, createBot } from '../src/heroes/sim/bots.ts';
import { createHeroes, placesOf, step } from '../src/heroes/sim/heroes.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '100' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, power: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill], BOT_SKILLS[first]];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);
const forced = values.power ? indexOf(values.power as PowerKey) : -1;

let [wins, place, own, rest, late, down, stood, busy, sky] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
const lives: number[] = [];
const ends = ENDS.map(() => ({ tried: 0, done: 0 }));
const count: Record<string, number> = {};
const sum = { kos: 0, assists: 0, walls: 0, falls: 0, selves: 0 };
const halves = POWERS.map(() => ({ n: 0, points: 0, uses: 0 }));
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createHeroes(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  const born = state.players.map(() => 0);
  let before = state.players.map(() => 0);
  let leader = -1;
  while (state.phase !== 'over') {
    if (forced >= 0 && state.phase === 'pick') state.players[0]!.offer = [forced, forced, forced];
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    if (state.phase === 'play') {
      busy += state.players.length;
      down += state.players.filter((p) => p.how !== 'fly').length;
      if (state.half === 1 && state.phaseEndsAt - state.tick === 1200) leader = placesOf(state).indexOf(1);
    }
    for (const e of state.events) {
      count[e.type] = (count[e.type] ?? 0) + 1;
      if (e.type === 'start') born.fill(state.tick);
      if (e.type === 'land') sky += e.hits;
      if (e.type === 'land') born[e.player] = state.tick;
      if (e.type === 'power') halves[e.power]!.uses++;
      if (e.type === 'finish') ends[e.end]!.tried++;
      if (e.type === 'ko') {
        if (e.end >= 0) ends[e.end]!.done++;
        lives.push((state.tick - born[e.player]!) / 60);
        if (e.by < 0) sum.selves++;
      }
      if (e.type === 'half' || e.type === 'over') {
        state.players.forEach((p, id) => {
          const half = halves[p.power]!;
          half.n++;
          half.points += p.points - before[id]!;
        });
        before = state.players.map((p) => p.points);
        townOf(state.town).buildings.forEach((b, i) => {
          for (let bit = 0; 1 << bit <= fullMask(b); bit++) {
            stood++;
            if (!(state.masks[i]! & (1 << bit))) count.ruins = (count.ruins ?? 0) + 1;
          }
        });
      }
    }
  }
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) wins += 1 / winners.length;
  if (!winners.includes(leader)) late++;
  place += places[0]!;
  state.players.forEach((p, id) => {
    id ? (rest += p.points) : (own += p.points);
    for (const key of ['kos', 'assists', 'walls', 'falls'] as const) sum[key] += p[key];
  });
}
lives.sort((a, b) => a - b);
const at = (part: number) => (lives[Math.floor(part * (lives.length - 1))] ?? 0).toFixed(1);
const each = (n = 0) => (n / games / players).toFixed(1);
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const mean = halves.reduce((a, h) => a + h.points, 0) / halves.reduce((a, h) => a + h.n, 0);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}${values.power ? ` z mocą ${values.power}` : ''}`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty ${(own / games).toFixed(1)} (reszta ${(rest / games / (players - 1)).toFixed(1)}), ostatnie 20 s zmienia prowadzącego ${share(late, games)}`);
console.log(`na osobę: pokonani ${each(sum.kos)}, pomoc ${each(sum.assists)}, przebite domy ${each(sum.walls)}, porażki ${each(sum.falls)} (sami sobie winni ${share(sum.selves, sum.falls)}), zupy ${each(count.soup)}, uniki ${each(count.dash)}, zwarcia ${each(count.clash)}, kręgle ${each(count.bowl)}, trafieni z nieba ${each(sky)}`);
console.log(`życie: ${at(0.1)}, ${at(0.5)}, ${at(0.9)} s, bez kontroli ${share(down, busy)} czasu, zburzone ${share(count.ruins ?? 0, stood)} miasta, ciosy celne ${each(count.hit)} z ${each(count.swing)}`);
console.log(`chwyty ${each(count.seize)} na osobę, rzuceni ${share(count.hurl ?? 0, count.seize ?? 0)}, wyrwani ${share(count.free ?? 0, count.seize ?? 0)}; wykończenia ${share(ends.reduce((a, e) => a + e.done, 0), sum.kos)} pokonanych, udaje się ${share(ends.reduce((a, e) => a + e.done, 0), ends.reduce((a, e) => a + e.tried, 0))}: ${ENDS.map(({ key }, i) => `${key} ${ends[i]!.done}/${ends[i]!.tried}`).join(', ')}`);
console.log(`punkty mocy na połowę względem średniej: ${POWERS.map((p, i) => `${p.key} ${share(halves[i]!.points / Math.max(1, halves[i]!.n), mean)} (użyta ${(halves[i]!.uses / Math.max(1, halves[i]!.n)).toFixed(1)}×)`).join(', ')}`);

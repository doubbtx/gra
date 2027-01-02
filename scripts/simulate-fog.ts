// Rozgrywa Artylerię na ślepo samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-fog.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Głupie strategie: idle, blind, static, deaf, loud, runner.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/fog/data/bots.ts';
import { sizeOf } from '../src/fog/data/rules.ts';
import { botInput, createBot } from '../src/fog/sim/bots.ts';
import { createFog, far, placesOf, step } from '../src/fog/sim/fog.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill as 'hard'], BOT_SKILLS[first as 'hard']];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, own, rest, ticks, shared, reach, hitReach, hits, near, gaps] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const mine = { kills: 0, downs: 0, shots: 0, fooled: 0 };
const count: Record<string, number> = {};
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createFog(players, seed);
  gaps += Math.min(...state.spots.flatMap((a, i) => state.spots.slice(i + 1).map((b) => far(a, b))));
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    for (const e of state.events) {
      const key = e.type === 'flash' ? `flash-${e.kind}` : e.type === 'silent' && e.by === e.on ? 'suicide' : e.type;
      count[key] = (count[key] ?? 0) + 1;
    }
  }
  for (const shot of state.shots) {
    const d = far(shot, { x: shot.toX, y: shot.toY });
    reach += d;
    if (shot.on >= 0) [hits, hitReach] = [hits + 1, hitReach + d];
    if (shot.lure >= 0) near++;
  }
  const places = placesOf(state);
  const top = places.filter((p) => p === 1).length;
  if (places[0] === 1) wins += 1 / top;
  if (top > 1) shared++;
  place += places[0]!;
  const me = state.players[0]!;
  own += me.points;
  rest += state.players.slice(1).reduce((sum, p) => sum + p.points, 0) / (players - 1);
  for (const key of ['kills', 'downs', 'shots', 'fooled'] as const) mine[key] += me[key];
  ticks += state.tick;
}
const share = (a: number, b: number) => `${((100 * a) / Math.max(1, b)).toFixed(0)}%`;
const per = (key: string) => ((count[key] ?? 0) / games / players).toFixed(1);
const { w, h, spots } = sizeOf(players);
console.log(`${games} gier, ${players} graczy, mapa ${w} na ${h}, ${spots} stanowisk co najmniej ${(gaps / games).toFixed(2)} od siebie, poziom ${values.skill}, pierwszy gracz ${first}, partia trwa ${(ticks / games / 60).toFixed(0)} s`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty ${(own / games).toFixed(1)} (reszta ${(rest / games).toFixed(1)}), remis na czele ${share(shared, games)}`);
console.log(`pierwszy gracz na partię: strzały ${(mine.shots / games).toFixed(1)}, rozwalone ${(mine.kills / games).toFixed(1)}, sam wylatuje ${(mine.downs / games).toFixed(1)}, nabrani ${(mine.fooled / games).toFixed(1)}`);
console.log(`na osobę: strzały ${per('shot')}, trafione ${share(hits, (count.land ?? 0))} (z ${(hitReach / Math.max(1, hits)).toFixed(1)} kratki, wszystkie z ${(reach / Math.max(1, count.land ?? 0)).toFixed(1)}), samobóje ${per('suicide')}, petardy ${per('flash-cracker')}, nabrani ${(near / games / players).toFixed(1)}, kichnięcia ${per('sneeze')}, pchania ${per('push')}`);

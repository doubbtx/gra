import { parseArgs } from 'node:util';
import { createGolf, placesOf, step } from '../src/golf/sim/golf.ts';
import { botInput, createBot } from '../src/golf/sim/bots.ts';
import { SKILL } from '../src/golf/data/bots.ts';
import { COURSES } from '../src/golf/data/rules.ts';
const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '200' },
    players: { type: 'string', default: '8' },
    first: { type: 'string', default: 'normal' },
    seed: { type: 'string', default: '1' },
  },
});
const games = Number(values.games),
  n = Number(values.players);
const tracks = COURSES.map((pole) => ({ pole, holes: 0, done: 0, aces: 0, shots: 0, outs: 0, walls: 0, umbrellas: 0, shells: 0, hits: 0, seconds: 0 }));
let wins = 0,
  seconds = 0,
  cups = 0,
  flips = 0;
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const s = createGolf(n, seed);
  const bots = s.players.map((_, i) => createBot(i ? 'normal' : (values.first as keyof typeof SKILL), seed + i + 300));
  while (s.phase !== 'over') {
    const hole = s.hole,
      track = tracks[s.plan[hole]!]!;
    step(
      s,
      bots.map((b, i) => botInput(b, s, i)),
    );
    if (hole !== s.hole || (s.phase as string) === 'over') track.holes++;
    track.seconds += 1 / 60;
    for (const e of s.events) {
      if (e.type === 'cup') {
        track.done++;
        track.aces += Number(s.players[e.player]!.shots === 1);
      }
      if (e.type === 'fire') track.shots++;
      if (e.type === 'out') track.outs++;
      if (e.type === 'wall') track.walls++;
      if (e.type === 'umbrella') track.umbrellas++;
      if (e.type === 'shell') track.shells++;
      if (e.type === 'blast' && e.victim !== -1) track.hits++;
    }
  }
  wins += Number(placesOf(s)[0] === 1);
  seconds += s.tick / 60;
  for (const p of s.players) {
    cups += p.finished;
    flips += p.flips;
  }
}
console.log(
  values.first,
  n,
  'graczy',
  games,
  'partii. Wygrane',
  (wins / games) * 100,
  '%, sekund',
  seconds / games,
  'dołków na osobę',
  cups / games / n,
  'odwróceń na mecz',
  flips / games,
);

console.table(
  tracks.map((t) => ({
    pole: t.pole,
    'w dołku %': Math.round((t.done * 100) / t.holes / n),
    'za pierwszym %': Math.round((t.aces * 100) / t.holes / n),
    'strzałów na osobę': +(t.shots / t.holes / n).toFixed(1),
    'poza pole': +(t.outs / t.holes).toFixed(1),
    'w mur': +(t.walls / t.holes).toFixed(1),
    parasole: +(t.umbrellas / t.holes).toFixed(1),
    ostrzał: +(t.shells / t.holes).toFixed(1),
    zestrzeleni: +(t.hits / t.holes).toFixed(1),
    sekund: Math.round(t.seconds / t.holes),
  })),
);

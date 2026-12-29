import { parseArgs } from 'node:util';
import { createGolf, placesOf, step } from '../src/golf/sim/golf.ts';
import { botInput, createBot } from '../src/golf/sim/bots.ts';
import { SKILL } from '../src/golf/data/bots.ts';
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
let wins = 0,
  seconds = 0,
  cups = 0,
  flips = 0;
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const s = createGolf(n, seed);
  const bots = s.players.map((_, i) => createBot(i ? 'normal' : (values.first as keyof typeof SKILL), seed + i + 300));
  while (s.phase !== 'over')
    step(
      s,
      bots.map((b, i) => botInput(b, s, i)),
    );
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

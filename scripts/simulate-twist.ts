import { parseArgs } from 'node:util';
import type { MinigameKey } from '../src/campaign/data/minigames.ts';
import { FITS, type Twist } from '../src/campaign/data/twists.ts';
import { RULES } from '../src/net/games.ts';
import { bend } from '../src/net/twists.ts';

// Czy w dziwnej rundzie lepszy gracz dalej wygrywa i czy partia trwa tyle samo. Pierwszy bot jest lepszy od reszty.
// node scripts/simulate-twist.ts --only swap --games 60 --players 8 --twist drunk
const { values } = parseArgs({ options: { only: { type: 'string' }, twist: { type: 'string' }, games: { type: 'string', default: '60' }, players: { type: 'string', default: '8' } } });
const games = Number(values.games);
const players = Number(values.players);

for (const key of Object.keys(RULES) as MinigameKey[]) {
  if (values.only && key !== values.only) continue;
  // Ciemność i wielkie głowy botom nie robią różnicy.
  const twists = FITS[key].filter((t) => t !== 'dark' && t !== 'heads' && t !== 'fast' && (!values.twist || t === values.twist));
  if (!twists.length) continue;
  const line = ([null, ...twists] as (Twist | null)[]).map((twist) => {
    const rules = bend(key, RULES[key], twist);
    let [wins, places, ticks] = [0, 0, 0];
    for (let game = 0; game < games; game++) {
      const seed = 1000 + game * 7;
      const state = rules.create(players, seed);
      const minds = Array.from({ length: players }, (_, i) => rules.createBot(i ? 'normal' : 'hard', seed + 31 * (i + 1)));
      while (state.phase !== 'over') rules.step(state, minds.map((mind, i) => rules.think(mind, state, i)));
      const table = rules.places(state);
      if (table[0] === 1) wins += 1 / table.filter((p) => p === 1).length;
      places += table[0]!;
      ticks += state.tick;
    }
    return `${twist ?? 'zwykła'} ${((100 * wins) / games).toFixed(0)}% (${(places / games).toFixed(2)}), ${(ticks / games / 60 / (rules.tempo ?? 1)).toFixed(0)} s`;
  });
  console.log(`${key.padEnd(11)} ${line.join(' | ')}`);
}

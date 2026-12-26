import { parseArgs } from 'node:util';
import { BOT_SKILLS, type Difficulty } from '../src/data/bots.ts';
import { RULES } from '../src/net/games.ts';
import { equip } from '../src/net/kits.ts';
import type { AnyRules } from '../src/net/rules.ts';

// Ile daje rzecz ze sklepu i ile zabiera zepsuta grochówka. Boty mają równe siły, a zakupy ma pierwszy gracz.
// node scripts/simulate-gear.ts --only rally --games 100 --players 8 --kit gear|soup|none
const { values } = parseArgs({ options: { only: { type: 'string' }, games: { type: 'string', default: '100' }, players: { type: 'string', default: '8' }, kit: { type: 'string', default: 'gear' }, bots: { type: 'string', default: 'normal' } } });
const games = Number(values.games);
const players = Number(values.players);
const level = values.bots as Difficulty;
if (!(level in BOT_SKILLS)) throw new Error(`Nie ma botów ${level}`);
const kits = Array.from({ length: players }, (_, i) => ({ gear: i === 0 && values.kit === 'gear', soup: i === 0 && values.kit === 'soup' ? 1 : 0 }));

for (const [key, plain] of Object.entries(RULES) as [string, AnyRules][]) {
  if (values.only && key !== values.only) continue;
  const rules = equip(plain, kits);
  let wins = 0;
  let places = 0;
  for (let game = 0; game < games; game++) {
    const seed = 1000 + game * 7;
    const state = rules.create(players, seed);
    const minds = kits.map((_, i) => rules.createBot(level, seed + 31 * (i + 1)));
    while (state.phase !== 'over') rules.step(state, minds.map((mind, i) => rules.think(mind, state, i)));
    const table = rules.places(state);
    if (table[0] === 1) wins += 1 / table.filter((p) => p === 1).length;
    places += table[0]!;
  }
  console.log(`${key.padEnd(11)} ${values.kit}: wygrywa ${((100 * wins) / games).toFixed(0)}% z ${games} (po równo ${(100 / players).toFixed(0)}%), średnie miejsce ${(places / games).toFixed(2)} (po równo ${((players + 1) / 2).toFixed(1)})`);
}

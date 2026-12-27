// Rozgrywa „Kapral patrzy” samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-corporal.ts --games 400 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first blind biegnie i nie patrzy na kaprala, idle stoi, sneak ciągle się skrada, gentle nie pcha, bully tylko pcha,
// one i three biorą po jednej albo trzy skrzynki, a rush i calm biegają szybciej albo wolniej od reszty.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/corporal/data/bots.ts';
import { TICKS_PER_SECOND } from '../src/corporal/data/rules.ts';
import { botInput, createBot, type BotSkill } from '../src/corporal/sim/bots.ts';
import { createCorporal, placesOf, step } from '../src/corporal/sim/corporal.ts';
import type { Difficulty } from '../src/data/bots.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '400' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const TRICKS: Record<string, BotSkill> = {
  ...Object.fromEntries((['blind', 'idle', 'sneak', 'gentle', 'bully'] as const).map((trick) => [trick, { ...others, trick }])),
  one: { ...others, load: 1 },
  three: { ...others, load: 3 },
  rush: { ...others, bold: others.bold * 1.4 },
  calm: { ...others, bold: others.bold * 0.7 },
};
const best = BOT_SKILLS[first as Difficulty] ?? TRICKS[first];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

const count: Record<string, number> = {};
const add = (key: string, by = 1) => void (count[key] = (count[key] ?? 0) + by);
let leader = -1;
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createCorporal(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    for (const e of state.events) {
      add(e.type);
      if (e.type === 'caught' && e.by >= 0) add('shovedOut');
    }
    if (state.phase === 'play' && state.phaseEndsAt - state.tick === 20 * TICKS_PER_SECOND) leader = placesOf(state).indexOf(1);
  }
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) add('wins', 1 / winners.length);
  if (!winners.includes(leader)) add('late');
  add('place', places[0]);
  state.players.forEach((p, id) => {
    const who = id ? 'rest' : 'own';
    add(`${who}Points`, p.points / (id ? players - 1 : 1));
    add(`${who}Crates`, p.delivered / (id ? players - 1 : 1));
    add(`${who}Caught`, p.caught / (id ? players - 1 : 1));
  });
}
const per = (key: string, digits = 1) => ((count[key] ?? 0) / games).toFixed(digits);
console.log(`${first}: wygrywa ${((100 * (count.wins ?? 0)) / games).toFixed(0)}% z ${games} (po równo ${(100 / players).toFixed(0)}%), miejsce ${per('place', 2)}, punkty ${per('ownPoints')} (reszta ${per('restPoints')}), skrzynki ${per('ownCrates')} (${per('restCrates')}), wpadki ${per('ownCaught')} (${per('restCaught')})`);
console.log(`  na partię: patrzy ${per('look')}, udaje ${per('feint')}, pchnięcia ${per('shove')}, wpadki przez innych ${per('shovedOut')} z ${per('caught')}, wiadra ${per('clang')}, ostatnie 20 s zmienia prowadzącego ${((100 * (count.late ?? 0)) / games).toFixed(0)}%`);

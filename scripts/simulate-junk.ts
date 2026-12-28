// Rozgrywa Chowanego w graty samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-junk.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first mad strzela do wszystkiego, deaf nie słucha hałasów, shy nigdy nie gwiżdże, loud gwiżdże, kiedy się da, runner ciągle łazi,
// rare przebiera się za rzadkie graty, snitch zawsze zdradza, bluff zawsze kopie puste graty, calm po znalezieniu stoi, a idle nie robi nic.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/junk/data/bots.ts';
import { KINDS } from '../src/junk/data/things.ts';
import { botInput, createBot, type BotSkill } from '../src/junk/sim/bots.ts';
import { createJunk, isHidden, placesOf, seekerOf, step } from '../src/junk/sim/junk.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const TRICKS = Object.fromEntries((['mad', 'deaf', 'shy', 'loud', 'runner', 'rare', 'snitch', 'bluff', 'calm', 'idle'] as const).map((trick) => [trick, { ...others, trick }])) as Record<string, BotSkill>;
const best = BOT_SKILLS[first as Difficulty] ?? TRICKS[first];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

const count: Record<string, number> = {};
const add = (key: string, by = 1) => void (count[key] = (count[key] ?? 0) + by);
const kinds = KINDS.map(() => ({ hid: 0, found: 0 }));
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createJunk(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let were: number[] = [];
  while (state.phase !== 'over') {
    const kind = state.players.map((p) => p.kind);
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    for (const e of state.events) {
      add(e.type);
      if (e.type === 'noise' && e.paid) add('paid');
      if (e.type === 'hunt') state.players.forEach((p, id) => isHidden(state, id) && kinds[p.kind]!.hid++);
      if (e.type === 'found') {
        kinds[kind[e.whom]!]!.found++;
        if (e.tip >= 0) add('betrayed');
        if (e.whom === 0) add('ownFound');
      }
      if (e.type === 'wrong' && e.tip >= 0) add('fooled');
      if (e.type === 'show') {
        const seeker = seekerOf(state);
        add('ticks', state.tick - state.huntAt);
        if (e.all) add('all');
        add('seekPoints', state.players[seeker]!.gained);
        if (seeker === 0) add('ownSeek', state.players[0]!.gained);
        state.players.forEach((p, id) => {
          if (id === seeker) return;
          add('hidePoints', p.gained / (players - 1));
          if (id === 0) add('ownHide', p.gained / (players - 1));
        });
        were = state.players.map((p) => p.gained);
      }
    }
  }
  if (were.length !== players) throw new Error('Brak rund');
  add('time', state.tick / 60);
  const places = placesOf(state);
  const winners = places.filter((p) => p === 1).length;
  if (places[0] === 1) add('wins', 1 / winners);
  if (winners > 1) add('tie');
  add('place', places[0]);
  const points = state.players.map((p) => p.points).sort((a, b) => b - a);
  add('top', points[0]);
  add('low', points.at(-1));
}
const rounds = games * players;
const per = (key: string, by = rounds, digits = 1) => ((count[key] ?? 0) / by).toFixed(digits);
console.log(`${first}: wygrywa ${per('wins', games / 100, 0)}% z ${games} (po równo ${(100 / players).toFixed(0)}%), miejsce ${per('place', games, 2)}; szukając ${per('ownSeek', games)}, chowając się ${per('ownHide', games, 2)} na rundę, znaleziony ${per('ownFound', games)} razy`);
console.log(`  runda: szukanie ${(Number(per('ticks')) / 60).toFixed(1)} s, znalezionych ${per('found')} z ${players - 1} (wszyscy w ${per('all', rounds / 100, 0)}%), pudła ${per('wrong')}, hałasy ${per('noise')}, w tym płatne ${per('paid')}, kopniaki ${per('kick')}, zdrady ${per('betrayed', rounds, 2)}, nabrani ${per('fooled', rounds, 2)}`);
console.log(`  punkty: szukający ${per('seekPoints')}, schowany ${per('hidePoints', rounds, 2)}; zwycięzca ${per('top', games)}, ostatni ${per('low', games)}, remis o pierwsze ${per('tie', games / 100, 0)}%, czas ${per('time', games, 0)} s`);
console.log(`  znajdowani według grata: ${kinds.map((k, i) => `${KINDS[i]!.key} ${k.hid ? Math.round((100 * k.found) / k.hid) : 0}% z ${k.hid}`).join(', ')}`);

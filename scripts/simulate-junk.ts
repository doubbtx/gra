// Rozgrywa Chowanego w graty samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-junk.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first idle nic nie robi, statue tylko się chowa, greedy zawsze bierze pełne ręce, single nosi po jednej rzeczy, runner łazi na oczach szukających,
// loud gwiżdże, kiedy się da, kicker kopie każdego kolegę, mad strzela do wszystkiego, deaf nie słucha, a camper stoi pod oknem.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/junk/data/bots.ts';
import { PLACES } from '../src/junk/data/things.ts';
import { botInput, createBot, type BotSkill } from '../src/junk/sim/bots.ts';
import { createJunk, isHidden, placesOf, roundsOf, seekersOf, seeks, step } from '../src/junk/sim/junk.ts';
import { placeOf } from '../src/junk/sim/stash.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const TRICKS = Object.fromEntries((['idle', 'statue', 'greedy', 'single', 'runner', 'loud', 'kicker', 'mad', 'deaf', 'camper'] as const).map((trick) => [trick, { ...others, trick }])) as Record<string, BotSkill>;
const best = BOT_SKILLS[first as Difficulty] ?? TRICKS[first];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

const count: Record<string, number> = {};
const add = (key: string, by = 1) => void (count[key] = (count[key] ?? 0) + by);
const sites = PLACES.map(() => ({ rounds: 0, found: 0, stolen: 0 }));
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createJunk(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  while (state.phase !== 'over') {
    const site = sites[placeOf(state.stash)]!;
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    if (state.phase === 'hunt') state.players.forEach((p, id) => {
      if (seeks(state, id)) return;
      add('hideTicks');
      if (!isHidden(state, id)) add('outTicks');
      else if (p.vx * p.vx + p.vy * p.vy > 0.3) add('moveTicks');
      if (p.loot.length) add('fullTicks');
    });
    for (const e of state.events) {
      add(e.type);
      if (e.type === 'noise') add(e.own ? 'own' : 'slip');
      if (e.type === 'noise' && e.paid) add('paid');
      if (e.type === 'kick' && e.lost >= 0) add('lost');
      if (e.type === 'found') {
        site.found++;
        add('foundPoints', e.points);
        if (e.whom === 0) add('ownFound');
      }
      if (e.type === 'out') {
        site.stolen += e.count;
        add('things', e.count);
      }
      if (e.type === 'show') {
        site.rounds++;
        const bosses = seekersOf(state);
        state.players.forEach((p, id) => {
          add(bosses.includes(id) ? 'seekPoints' : 'hidePoints', p.gained);
          add(bosses.includes(id) ? 'seekCount' : 'hideCount');
          if (id === 0) add(bosses.includes(id) ? 'ownSeek' : 'ownHide', p.gained);
          if (id === 0 && !bosses.includes(id)) add('ownHideCount');
          if (p.gained === 0 && !bosses.includes(id)) add('empty');
        });
      }
    }
  }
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
const rounds = games * roundsOf(players);
const per = (key: string, by = rounds, digits = 1) => ((count[key] ?? 0) / by).toFixed(digits);
const share = (key: string) => per(key, count['hideTicks']! / 100, 0);
console.log(`${first}: wygrywa ${per('wins', games / 100, 0)}% z ${games} (po równo ${(100 / players).toFixed(0)}%), miejsce ${per('place', games, 2)}; szukając ${per('ownSeek', games)}, chowając się ${per('ownHide', count['ownHideCount'], 2)} na rundę, znaleziony ${per('ownFound', games)} razy`);
console.log(`  runda: znalezionych ${per('found')}, pudła ${per('wrong')}, śrut w kolegę ${per('pellet', rounds, 2)}, wyniesionych rzeczy ${per('things')} w ${per('out')} kursach; hałasy z nudów ${per('slip')}, gwizdy ${per('own')} (płatne ${per('paid')}), kopniaki ${per('kick', rounds, 2)} (zgubiony łup ${per('lost', rounds, 2)})`);
console.log(`  schowany: idzie ${share('moveTicks')}% czasu, z łupem ${share('fullTicks')}%, za oknem ${share('outTicks')}%, bez punktu kończy ${per('empty', count['hideCount']! / 100, 0)}% rund`);
console.log(`  punkty na rundę: szukający ${per('seekPoints', count['seekCount'])}, schowany ${per('hidePoints', count['hideCount'], 2)}; za znalezionego ${per('foundPoints', count['found'], 2)}; zwycięzca ${per('top', games)}, ostatni ${per('low', games)}, remis o pierwsze ${per('tie', games / 100, 0)}%, czas ${per('time', games, 0)} s`);
console.log(`  miejsca: ${sites.map((s, i) => `${PLACES[i]!.key} ${(s.found / Math.max(1, s.rounds)).toFixed(1)} znalezionych, ${(s.stolen / Math.max(1, s.rounds)).toFixed(1)} wyniesionych`).join('; ')}`);

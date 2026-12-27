// Rozgrywa Przemyt samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-smuggle.ts --games 400 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first none i full: zawsze wozi pustą albo pełną walizkę. shy: nie robi kontroli. blind: kontroluje byle co. rush: wciska od razu, zanim coś zobaczy. mess: chowa byle jak. sharp: tylko chowa dobrze, a patrzy jak reszta.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/smuggle/data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../src/smuggle/data/rules.ts';
import { botInput, createBot, type BotSkill } from '../src/smuggle/sim/bots.ts';
import { bottlesOf, createSmuggle, placesOf, step } from '../src/smuggle/sim/smuggle.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '400' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const TRICKS: Record<string, BotSkill> = { none: { ...others, carry: 0 }, full: { ...others, carry: 3 }, shy: { ...others, shy: true }, blind: { ...others, blind: true }, rush: { ...others, rush: true }, mess: { ...others, tries: 1 }, sharp: { ...others, tries: BOT_SKILLS.hard.tries } };
const best = BOT_SKILLS[first as Difficulty] ?? TRICKS[first];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, ticks, winner, last, shared, late] = [0, 0, 0, 0, 0, 0, 0];
const loads = Array.from({ length: 4 }, () => ({ seen: 0, checked: 0 }));
const rounds = Array.from({ length: RULES.rounds }, () => ({ checks: 0, good: 0, unused: 0 }));
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createSmuggle(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let leader = -1;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    for (const e of state.events) {
      if (e.type === 'pack' && e.round === RULES.rounds - 1) leader = placesOf(state).indexOf(1);
      if (e.type === 'scan') loads[bottlesOf(state.players[e.player]!)]!.seen++;
      if (e.type !== 'check') continue;
      loads[e.bottles]!.checked++;
      rounds[state.round]!.checks++;
      if (e.bottles) rounds[state.round]!.good++;
    }
  }
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) wins += 1 / winners.length;
  if (winners.length > 1) shared++;
  if (!winners.includes(leader)) late++;
  const money = state.players.map((p) => p.money).sort((a, b) => b - a);
  winner += money[0]!;
  last += money.at(-1)!;
  place += places[0]!;
  ticks += state.tick;
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}`);
console.log(`trwa ${(ticks / games / TICKS_PER_SECOND).toFixed(0)} s, zwycięzca ma ${(winner / games).toFixed(0)} zł, ostatni ${(last / games).toFixed(0)} zł, remis na szczycie ${share(shared, games)}, ostatnia runda zmienia prowadzącego ${share(late, games)}`);
const cases = games * players * RULES.rounds;
console.log(`walizki: ${loads.map((l, i) => `${i} but. ${share(l.seen, cases)} (kontrola ${share(l.checked, l.seen)})`).join(', ')}`);
console.log(`kontrole w rundach: ${rounds.map((r) => `${(r.checks / games).toFixed(1)} z ${players} walizek, celne ${share(r.good, r.checks)}`).join('; ')}`);

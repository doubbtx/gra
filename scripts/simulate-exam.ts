// Rozgrywa Egzamin na generała samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-exam.ts --games 400 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first rush: od razu klika byle co. silent: nigdy nie podnosi kartki. liar: zawsze podnosi fałszywą, a honest prawdziwą. shy: nie odpowiada, gdy nie wie. lazy: nie pisze fałszywek.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/exam/data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../src/exam/data/rules.ts';
import { botInput, createBot, type BotSkill } from '../src/exam/sim/bots.ts';
import { createExam, placesOf, step, taskOf } from '../src/exam/sim/exam.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '400' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const kinds: Record<string, BotSkill> = {
  ...BOT_SKILLS,
  rush: { ...others, know: 0, truth: 0, read: [15, 30], guess: 1, trust: 0 },
  silent: { ...others, card: 0 },
  liar: { ...others, card: 1, honest: 0 },
  honest: { ...others, card: 1, honest: 1 },
  shy: { ...others, guess: 0, trust: 0 },
  lazy: others,
};
for (const name of [values.skill, first]) if (!(name in kinds)) throw new Error(`Nieznany poziom: ${name}`);

const wins = new Array<number>(players).fill(0);
const total = { ticks: 0, winner: 0, last: 0, shared: 0, place: 0, cards: 0, fooledByCard: 0, leaderLost: 0 };
const rounds = RULES.tasks.map(() => ({ right: 0, answered: 0, ticks: 0, points: 0 }));
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createExam(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : kinds[first]!, seed + id * 31 + 5));
  let leader = -1;
  let started = 0;
  while (state.phase !== 'over') {
    const inputs = minds.map((mind, id) => {
      const input = botInput(mind, state, id);
      return !id && first === 'lazy' && taskOf(state).kind === 'lie' && state.phase === 'ask' ? { ...input, send: false, letters: 0 } : input;
    });
    step(state, inputs);
    const row = rounds[state.round]!;
    for (const e of state.events) {
      if (e.type === 'ready') started = state.tick;
      if (e.type === 'ready' && e.round === RULES.tasks.length - 1) leader = placesOf(state).indexOf(1);
      if (e.type === 'card') total.cards++;
      if (e.type !== 'reveal') continue;
      row.ticks += state.phaseEndsAt - started;
      row.right += state.players.filter((p) => p.good).length;
      row.answered += state.players.filter((p) => p.doneAt >= 0).length;
      row.points += state.players.reduce((sum, p) => sum + p.gained, 0);
    }
  }
  const places = placesOf(state);
  const winners = places.flatMap((place, id) => (place === 1 ? [id] : []));
  for (const id of winners) wins[id]! += 1 / winners.length;
  if (winners.length > 1) total.shared++;
  if (!winners.includes(leader)) total.leaderLost++;
  const points = state.players.map((p) => p.points).sort((a, b) => b - a);
  total.winner += points[0]!;
  total.last += points.at(-1)!;
  total.place += places[0]!;
  total.ticks += state.tick;
  for (const p of state.players) total.fooledByCard += p.fooled;
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const mean = (sum: number, count = games) => (sum / count).toFixed(1);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`trwa ${mean(total.ticks / TICKS_PER_SECOND)} s, punkty zwycięzcy ${mean(total.winner)}, ostatniego ${mean(total.last)}`);
rounds.forEach((r, i) => console.log(`pytanie ${i + 1} (${RULES.tasks[i]!.kind}): odpowiada ${share(r.answered, games * players)}, dobrze ${share(r.right, games * players)}, punktów na osobę ${mean(r.points, games * players)}, trwa ${mean(r.ticks / TICKS_PER_SECOND)} s`));
console.log(`kartek na grę: ${mean(total.cards)}, nabranych kolegów: ${mean(total.fooledByCard)}`);
console.log(`ostatnie pytanie zmienia prowadzącego: ${share(total.leaderLost, games)}, remis na szczycie: ${share(total.shared, games)}`);
console.log(`pierwszy gracz: wygrywa ${share(wins[0]!, games)}, średnie miejsce ${mean(total.place)}`);

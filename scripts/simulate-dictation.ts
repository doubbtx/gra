// Rozgrywa Dyktando samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-dictation.ts --games 400 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first typist: pisze dwa razy szybciej, ale robi dwa razy więcej byków. careful: na odwrót. kind: nie rzuca kleksami. guess: zawsze robi byka i nie umie go znaleźć.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/dictation/data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../src/dictation/data/rules.ts';
import type { Level } from '../src/dictation/data/words.ts';
import { botInput, createBot, type BotSkill } from '../src/dictation/sim/bots.ts';
import { createDictation, placesOf, step } from '../src/dictation/sim/dictation.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '400' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const times = ([from, to]: readonly [number, number], by: number) => [from * by, to * by] as const;
const slips = (by: number) => Object.fromEntries(Object.entries(others.slip).map(([level, chance]) => [level, Math.min(0.97, chance * by)])) as Record<Level, number>;
const kinds: Record<string, BotSkill> = {
  ...BOT_SKILLS,
  typist: { ...others, pace: times(others.pace, 0.5), slip: slips(2) },
  careful: { ...others, pace: times(others.pace, 1.6), slip: slips(0.4) },
  kind: others,
  guess: { ...others, slip: slips(9), fix: 0 },
};
for (const name of [values.skill, first]) if (!(name in kinds)) throw new Error(`Nieznany poziom: ${name}`);

const wins = new Array<number>(players).fill(0);
const total = { ticks: 0, winner: 0, last: 0, shared: 0, place: 0, blots: 0, wasted: 0, leaderLost: 0, nobody: 0 };
const rounds = RULES.tasks.map(() => ({ right: 0, jams: 0, best: 0, ticks: 0 }));
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createDictation(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : kinds[first]!, seed + id * 31 + 5));
  let leader = -1;
  while (state.phase !== 'over') {
    const inputs = minds.map((mind, id) => {
      const input = botInput(mind, state, id);
      return !id && first === 'kind' ? { ...input, toss: false } : input;
    });
    const started = state.phaseAt;
    step(state, inputs);
    const row = rounds[state.round]!;
    for (const e of state.events) {
      if (e.type === 'toss') total.blots++;
      if (e.type === 'wrong') row.jams++;
      if (e.type === 'right') row.right++;
      if (e.type === 'ready' && e.round === RULES.tasks.length - 1) leader = placesOf(state).indexOf(1);
      if (e.type !== 'reveal') continue;
      const done = state.players.flatMap((p) => (p.doneAt >= 0 ? [p.doneAt] : []));
      row.ticks += state.tick - started;
      row.best += (done.length ? Math.min(...done) : state.tick) - started;
      if (!done.length) total.nobody++;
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
  for (const p of state.players) total.wasted += p.ink;
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const mean = (sum: number, count = games) => (sum / count).toFixed(1);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`trwa ${mean(total.ticks / TICKS_PER_SECOND)} s, punkty zwycięzcy ${mean(total.winner)}, ostatniego ${mean(total.last)}`);
rounds.forEach((r, i) => console.log(`zadanie ${i + 1} (${RULES.tasks[i]!.level}): dobrze ${share(r.right, games * players)}, byków na osobę ${mean(r.jams, games * players)}, pierwszy po ${mean(r.best / TICKS_PER_SECOND)} s, całe ${mean(r.ticks / TICKS_PER_SECOND)} s`));
console.log(`kleksów na grę: ${mean(total.blots)}, niewykorzystanych ${mean(total.wasted)}, słów, których nikt nie napisał: ${mean(total.nobody)}`);
console.log(`ostatnie zadanie zmienia prowadzącego: ${share(total.leaderLost, games)}, remis na szczycie: ${share(total.shared, games)}`);
console.log(`pierwszy gracz: wygrywa ${share(wins[0]!, games)}, średnie miejsce ${mean(total.place)}`);

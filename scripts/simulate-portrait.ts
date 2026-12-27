// Rozgrywa Portret pamięciowy samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-portrait.ts --games 400 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first rush: klika byle co i od razu oddaje. kind: nikomu nic nie podmienia. blind: nie zauważa podmian. slow: składa dwa razy dłużej.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/portrait/data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../src/portrait/data/rules.ts';
import { botInput, createBot, type BotSkill } from '../src/portrait/sim/bots.ts';
import { createPortrait, placesOf, step } from '../src/portrait/sim/portrait.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '400' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const kinds: Record<string, BotSkill> = {
  ...BOT_SKILLS,
  rush: { ...others, memory: 0, pick: [12, 20], check: [1, 5] },
  kind: others,
  blind: { ...others, notice: 0 },
  slow: { ...others, pick: [others.pick[0] * 2, others.pick[1] * 2] },
};
for (const name of [values.skill, first]) if (!(name in kinds)) throw new Error(`Nieznany poziom: ${name}`);

const wins = new Array<number>(players).fill(0);
const total = { ticks: 0, winner: 0, last: 0, shared: 0, place: 0, swaps: 0, wasted: 0, leaderLost: 0, bonus: 0 };
const rounds = RULES.rounds.map(() => ({ right: 0, full: 0, late: 0 }));
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createPortrait(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : kinds[first]!, seed + id * 31 + 5));
  let leader = -1;
  while (state.phase !== 'over') {
    const inputs = minds.map((mind, id) => {
      const input = botInput(mind, state, id);
      return !id && first === 'kind' ? { ...input, swap: false } : input;
    });
    const { round } = state;
    step(state, inputs);
    for (const e of state.events) {
      if (e.type === 'swap') total.swaps++;
      if (e.type === 'show' && e.round === RULES.rounds.length - 1) leader = placesOf(state).indexOf(1);
      if (e.type !== 'reveal') continue;
      const row = rounds[round]!;
      for (const p of state.players) {
        row.right += p.right;
        if (p.right === state.parts.length) row.full++;
        if (p.doneAt < 0) row.late++;
        if (p.swap) total.wasted++;
        total.bonus += p.bonus;
      }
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
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const mean = (sum: number, count = games) => (sum / count).toFixed(1);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`trwa ${mean(total.ticks / TICKS_PER_SECOND)} s, punkty zwycięzcy ${mean(total.winner)}, ostatniego ${mean(total.last)}, z premii ${mean(total.bonus, games * players)}`);
rounds.forEach((r, i) => console.log(`runda ${i + 1}: zgodnych rzeczy ${mean(r.right, games * players)}, kompletów ${share(r.full, games * players)}, nie zdążyło ${share(r.late, games * players)}`));
console.log(`podmian na grę: ${mean(total.swaps)}, niewykorzystanych ${mean(total.wasted)}`);
console.log(`ostatnia runda zmienia prowadzącego: ${share(total.leaderLost, games)}, remis na szczycie: ${share(total.shared, games)}`);
console.log(`pierwszy gracz: wygrywa ${share(wins[0]!, games)}, średnie miejsce ${mean(total.place)}`);

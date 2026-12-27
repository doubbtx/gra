// Rozgrywa Składanie broni samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-assembly.ts --games 400 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first peaceful: składa, ale nie strzela. hider: ciągle siedzi pod stołem, gdy tylko może. rush: łapie byle którą z podobnych części.
// fast i slow: te same umiejętności, tylko szybsze albo wolniejsze ręce. calm: nigdy się nie chowa. gentle: nie wali w stół. idle: nic nie robi.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/assembly/data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../src/assembly/data/rules.ts';
import { botInput, createBot, type BotSkill } from '../src/assembly/sim/bots.ts';
import { createAssembly, IDLE_INPUT, isAlive, placesOf, step } from '../src/assembly/sim/assembly.ts';
import type { Input } from '../src/assembly/sim/types.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '400' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const odd: Record<string, BotSkill> = {
  peaceful: others,
  hider: others,
  idle: others,
  fast: { ...others, pace: [others.pace[0] * 0.7, others.pace[1] * 0.7] },
  slow: { ...others, pace: [others.pace[0] * 1.5, others.pace[1] * 1.5] },
  rush: { ...others, memory: 0, pace: [others.pace[0] * 0.8, others.pace[1] * 0.8] },
  calm: { ...others, wary: 0 },
  gentle: { ...others, slam: 0 },
};
const best = BOT_SKILLS[first as Difficulty] ?? odd[first];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, ticks, winner, last, shared] = [0, 0, 0, 0, 0, 0];
const count: Record<string, number> = {};
const rounds = RULES.rounds.map(() => ({ seen: 0, ticks: 0, first: 0, firsts: 0, built: 0, alive: 0, late: 0 }));
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createAssembly(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let armed = false;
  while (state.phase !== 'over') {
    const twist = (input: Input): Input => {
      if (first === 'idle') return IDLE_INPUT;
      if (first === 'peaceful') return { ...input, fire: false };
      if (first === 'hider') return { ...input, duck: input.duck || (!state.players[0]!.bench.work && state.players[0]!.bench.held < 0 && state.players[0]!.armedAt < 0) };
      return input;
    };
    step(state, minds.map((mind, id) => (id ? botInput(mind, state, id) : twist(botInput(mind, state, id)))));
    const r = rounds[state.round]!;
    for (const e of state.events) {
      const key = e.type === 'shot' ? (e.hit ? 'trafienia' : 'pudła') : e.type;
      count[key] = (count[key] ?? 0) + 1;
      if (e.type === 'show') armed = false;
      if (e.type === 'armed' && !armed) {
        armed = true;
        r.first += state.tick - state.phaseAt;
        r.firsts++;
      }
      if (e.type === 'armed') r.built++;
      if (e.type !== 'tally') continue;
      r.seen++;
      r.alive += state.players.filter(isAlive).length;
    }
    if (state.phase === 'build') r.ticks++;
  }
  const places = placesOf(state);
  const top = places.filter((x) => x === 1).length;
  wins += places[0] === 1 ? 1 / top : 0;
  shared += Number(top > 1);
  place += places[0]!;
  ticks += state.tick;
  const points = state.players.map((p) => p.points).sort((a, b) => b - a);
  winner += points[0]!;
  last += points.at(-1)!;
}
const pct = (x: number, all: number) => `${Math.round((x / all) * 100)}%`;
const per = (key: string) => ((count[key] ?? 0) / games / RULES.rounds.length).toFixed(2);
console.log(`${games} partii, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`pierwszy gracz: wygrywa ${pct(wins, games)} (po równo ${pct(1, players)}), średnie miejsce ${(place / games).toFixed(2)}`);
console.log(`trwa ${(ticks / games / TICKS_PER_SECOND).toFixed(0)} s, zwycięzca ma ${(winner / games).toFixed(1)}, ostatni ${(last / games).toFixed(1)}, remis na szczycie ${pct(shared, games)}`);
console.log(`na rundę: trafień ${per('trafienia')}, pudeł ${per('pudła')}, wybuchów ${per('burst')}, zmarnowanych ${per('wasted')}, nie wchodzi ${per('clank')}, sprężyn w twarz ${per('spring')}, pięści w stół ${per('slam')}, łusek ${per('flick')}`);
rounds.forEach((r, i) => console.log(`runda ${i + 1}: trwa ${(r.ticks / r.seen / TICKS_PER_SECOND).toFixed(0)} s, pierwszy ma broń po ${(r.first / Math.max(1, r.firsts) / TICKS_PER_SECOND).toFixed(0)} s, składa ${(r.built / r.seen).toFixed(1)} osób, zostaje żywych ${(r.alive / r.seen).toFixed(1)}`));

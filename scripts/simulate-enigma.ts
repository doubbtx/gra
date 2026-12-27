// Rozgrywa Enigmę samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-enigma.ts --games 400 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first rush: od razu nadaje byle co. solo: nie patrzy na cudze próby. honest: nigdy nie kłamie. liar: kłamie od razu. wait: czeka, aż inni nadadzą po dwie próby.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/enigma/data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../src/enigma/data/rules.ts';
import { botInput, createBot, type BotSkill } from '../src/enigma/sim/bots.ts';
import { createEnigma, IDLE_INPUT, isFake, placesOf, step, victimsOf } from '../src/enigma/sim/enigma.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '400' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const odd: Record<string, BotSkill> = {
  rush: { ...others, first: [0.5, 1], think: [3, 3.2], reads: 0, looks: 1, tweaks: 0 },
  solo: { ...others, reads: 0 },
  honest: { ...others, lie: 0 },
  liar: { ...others, lie: 1 },
  wait: others,
};
const best = BOT_SKILLS[first as Difficulty] ?? odd[first];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, ticks, winner, last, shared] = [0, 0, 0, 0, 0, 0];
const rounds = RULES.ciphers.map(() => ({ seen: 0, first: 0, solved: 0, none: 0, tries: 0, lies: 0, victims: 0, ticks: 0 }));
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createEnigma(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let started = 0;
  while (state.phase !== 'over') {
    const late = first === 'wait' && state.players.reduce((sum, p, id) => sum + (id ? p.tries.length : 0), 0) < 2 * (players - 1);
    step(state, minds.map((mind, id) => (!id && late ? IDLE_INPUT : botInput(mind, state, id))));
    const r = rounds[state.round]!;
    for (const e of state.events) {
      if (e.type === 'start') started = state.tick;
      if (e.type === 'cracked' && e.place === 1) r.first += state.tick - started;
      if (e.type !== 'reveal') continue;
      r.seen++;
      r.ticks += state.tick - started;
      const solved = state.players.filter((p) => p.cracked).length;
      r.solved += solved;
      r.none += Number(!solved);
      state.players.forEach((p, id) => {
        r.tries += p.tries.length;
        r.lies += Number(p.tries.some(isFake));
        r.victims += victimsOf(state, id).length;
      });
    }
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
console.log(`${games} partii, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`pierwszy gracz: wygrywa ${pct(wins, games)} (po równo ${pct(1, players)}), średnie miejsce ${(place / games).toFixed(2)}`);
console.log(`trwa ${(ticks / games / TICKS_PER_SECOND).toFixed(0)} s, zwycięzca ma ${(winner / games).toFixed(1)}, ostatni ${(last / games).toFixed(1)}, remis na szczycie ${pct(shared, games)}`);
rounds.forEach((r, i) => console.log(`szyfr ${i + 1}: pierwszy łamie po ${(r.first / Math.max(1, r.seen - r.none) / TICKS_PER_SECOND).toFixed(0)} s, łamie ${(r.solved / r.seen).toFixed(1)} osób, nikt ${pct(r.none, r.seen)}, prób ${(r.tries / r.seen).toFixed(1)}, kłamstw ${(r.lies / r.seen).toFixed(1)}, nabranych na kłamstwo ${(r.victims / Math.max(1, r.lies)).toFixed(2)}`));

// Rozgrywa Desant samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-airdrop.ts --games 400 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first coward otwiera zaraz po skoku, stone nigdy, blind nie zbiera puszek, calm nikogo nie zaczepia, bully tylko zaczepia, tame nie ucieka przed gęsiami i ich nie strząsa, a brave i careful otwierają niżej albo wyżej od reszty.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/airdrop/data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../src/airdrop/data/rules.ts';
import { createAirdrop, placesOf, step } from '../src/airdrop/sim/airdrop.ts';
import { botInput, createBot, type BotSkill } from '../src/airdrop/sim/bots.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '400' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const TRICKS: Record<string, BotSkill> = {
  ...Object.fromEntries((['coward', 'stone', 'blind', 'calm', 'bully', 'tame'] as const).map((trick) => [trick, { ...others, trick }])),
  brave: { ...others, low: others.low - 40 },
  careful: { ...others, low: others.low + 80 },
};
const best = BOT_SKILLS[first as Difficulty] ?? TRICKS[first];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, ticks, crashes, mine, kicks, cords, inside, cans, late, geese, pecks, swaps, last] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const opened: number[] = [];
const falls = [0, 0, 0];
const scores: number[] = [];
let ownScore = 0;
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createAirdrop(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let leader = -1;
  let from = 0;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    for (const e of state.events) {
      if (e.type === 'jump') from = state.tick;
      if (e.type === 'ready' && e.jump === RULES.jumps - 1) leader = placesOf(state).indexOf(1);
      if (e.type === 'open' && e.by < 0) opened.push(e.z);
      if (e.type === 'can') cans += e.worth;
      if (e.type === 'goose') e.from < 0 ? geese++ : swaps++;
      if (e.type === 'peck') pecks++;
      if (e.type === 'open' && state.players[e.player]!.goose >= 0) last++;
      if (e.type === 'land' && e.inside) inside++;
      if (e.type === 'show') falls[state.jump]! += state.tick - from;
    }
  }
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) wins += 1 / winners.length;
  if (!winners.includes(leader)) late++;
  state.players.forEach((p, id) => {
    crashes += p.crashes;
    kicks += p.kicks;
    cords += p.cords;
    if (!id) mine += p.crashes;
    if (id) scores.push(p.points);
    else ownScore += p.points;
  });
  place += places[0]!;
  ticks += state.tick;
}
opened.sort((a, b) => a - b);
const at = (part: number) => Math.round(opened[Math.floor(part * (opened.length - 1))] ?? 0);
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const jumps = games * players * RULES.jumps;
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty ${(ownScore / games).toFixed(1)} (reszta ${(scores.reduce((a, b) => a + b, 0) / Math.max(1, scores.length)).toFixed(1)}), rozbija się w ${share(mine, games * RULES.jumps)} skoków`);
console.log(`trwa ${(ticks / games / TICKS_PER_SECOND).toFixed(0)} s, spadanie ${falls.map((t) => (t / games / TICKS_PER_SECOND).toFixed(0)).join(', ')} s, ostatni skok zmienia prowadzącego ${share(late, games)}`);
console.log(`na skok: otwarcie ${at(0.1)}, ${at(0.5)}, ${at(0.9)} m (co dziesiąty, środek, dziewięciu na dziesięciu), rozbite ${share(crashes, jumps)}, w kole ${share(inside, jumps)}, puszki ${(cans / jumps).toFixed(1)} pkt na osobę, kopniaki ${(kicks / games / RULES.jumps).toFixed(1)}, linki ${(cords / games / RULES.jumps).toFixed(1)}`);
console.log(`gęsi: łapie je ${share(geese, jumps)} skoków, przekopane na innych ${(swaps / games / RULES.jumps).toFixed(1)} na skok, zjedzone punkty ${(pecks / jumps).toFixed(1)} na osobę, z gęsią otwiera ${share(last, jumps)}`);

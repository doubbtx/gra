import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/bomb/data/bots.ts';
import { KINDS, PRANKS } from '../src/bomb/data/rules.ts';
import { bombAt, createBombs, placesOf, step } from '../src/bomb/sim/bomb.ts';
import { botInput, createBot } from '../src/bomb/sim/bots.ts';

// Boty rozgrywają Rozbrajanie bomby. Pierwszy gracz może mieć inny poziom niż reszta.
// node scripts/simulate-bomb.ts --games 200 --players 8 --first hard
const { values } = parseArgs({ options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } } });
const [games, players, seed] = [Number(values.games), Number(values.players), Number(values.seed)];
const first = values.first ?? values.skill;
for (const name of [first, values.skill]) if (!(name in BOT_SKILLS)) throw new Error(`Nie ma botów ${name}. Są: ${Object.keys(BOT_SKILLS).join(', ')}`);
const level = (id: number) => BOT_SKILLS[(id ? values.skill : first) as keyof typeof BOT_SKILLS];

let [wins, places, points, rest, parts, bombs, booms, pranks] = [0, 0, 0, 0, 0, 0, 0, 0];
const tries = KINDS.map(() => ({ good: 0, bad: 0 }));
const jokes = PRANKS.map(() => 0);
for (let game = 0; game < games; game++) {
  const state = createBombs(players, seed + game * 7919);
  const minds = state.players.map((_, id) => createBot(level(id), seed + game * 131 + id * 7));
  while (state.phase !== 'over') {
    const before = state.players.map((_, id) => bombAt(state, id));
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    for (const e of state.events) {
      if (e.type === 'safe' || e.type === 'wrong') tries[KINDS.indexOf(before[e.player]!.sides[e.side]!.kind)]![e.type === 'safe' ? 'good' : 'bad']++;
      if (e.type === 'prank') jokes[e.what]!++;
    }
  }
  const place = placesOf(state);
  if (place[0] === 1) wins += 1 / place.filter((p) => p === 1).length;
  places += place[0]!;
  points += state.players[0]!.points;
  for (const [id, p] of state.players.entries()) {
    if (id) rest += p.points / (players - 1);
    parts += p.hits / players;
    bombs += p.bombs / players;
    booms += p.falls / players;
  }
  pranks += state.players.length;
}
const per = (n: number, digits = 1) => (n / games).toFixed(digits);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`pierwszy gracz: wygrywa ${((100 * wins) / games).toFixed(0)}% (po równo ${(100 / players).toFixed(0)}%), średnie miejsce ${per(places, 2)}, punkty ${per(points)} (reszta ${per(rest)})`);
console.log(`na osobę: klapki ${per(parts)}, całe bomby ${per(bombs)}, wybuchy ${per(booms, 2)}, psikusy ${(jokes.map((n) => (n / pranks).toFixed(1))).join(' / ')} (czas / strona / lampa)`);
console.log(`trafnie: ${KINDS.map((kind, i) => `${kind} ${((100 * tries[i]!.good) / Math.max(1, tries[i]!.good + tries[i]!.bad)).toFixed(0)}% z ${per(tries[i]!.good + tries[i]!.bad)}`).join(', ')}`);

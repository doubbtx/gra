// Rozgrywa Pętlę samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-loop.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
import { parseArgs } from 'node:util';
import { BOT_SKILLS, type Difficulty } from '../src/loop/data/bots.ts';
import { floorFor } from '../src/loop/data/floor.ts';
import { RULES, TICKS_PER_SECOND } from '../src/loop/data/rules.ts';
import { botInput, createBot } from '../src/loop/sim/bots.ts';
import { createLoop, placesOf, step } from '../src/loop/sim/loop.ts';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '200' },
    players: { type: 'string', default: '8' },
    skill: { type: 'string', default: 'normal' },
    first: { type: 'string' },
    seed: { type: 'string', default: '1' },
  },
});
const games = Number(values.games);
const players = Number(values.players);
const seed = Number(values.seed);
const firstSkill = values.first ?? values.skill;
for (const name of [values.skill, firstSkill]) if (!(name in BOT_SKILLS)) throw new Error(`Nieznany poziom: ${name}`);

const floor = floorFor(players);
const perRound = () => new Array<number>(RULES.rounds).fill(0);
const wins = new Array<number>(players).fill(0);
const [moved, byCopies, shovedLive, shovedCopies, lost] = [perRound(), perRound(), perRound(), perRound(), perRound()];
const [stolen, thrown] = [perRound(), perRound()];
const how = { shove: 0, crate: 0, trip: 0 };
let ticks = 0;
let firstPlaces = 0;
let shared = 0;
let leaderLost = 0;
let best = 0;
let worst = 0;

for (let g = 0; g < games; g++) {
  const state = createLoop(floor);
  const minds = state.players.map((p) => createBot(BOT_SKILLS[(p.id === 0 ? firstSkill : values.skill) as Difficulty], seed + g * 104729 + p.id * 31));
  let leaders: number[] = [];
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id, floor)), floor);
    for (const e of state.events) {
      if (e.type === 'deliver') {
        moved[state.round]!++;
        if (state.actors[e.actor]!.tape >= 0) byCopies[state.round]!++;
      }
      if (e.type === 'steal') stolen[state.round]!++;
      if (e.type === 'throw') thrown[state.round]!++;
      if (e.type === 'shoved') {
        how[e.how]++;
        (state.actors[e.victim]!.tape >= 0 ? shovedCopies : shovedLive)[state.round]!++;
        if (e.crate >= 0) lost[state.round]!++;
      }
      if (e.type === 'roundOver' && e.round === RULES.rounds - 2) {
        const top = Math.max(...state.players.map((p) => p.points));
        leaders = state.players.filter((p) => p.points === top).map((p) => p.id);
      }
    }
  }
  const places = placesOf(state);
  const winners = places.flatMap((place, id) => (place === 1 ? [id] : []));
  for (const id of winners) wins[id]! += 1 / winners.length;
  if (winners.length > 1) shared++;
  if (!winners.some((id) => leaders.includes(id))) leaderLost++;
  const points = state.players.map((p) => p.points);
  best += Math.max(...points);
  worst += Math.min(...points);
  firstPlaces += places[0]!;
  ticks += state.tick;
}

const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const line = (list: number[], show: (n: number, r: number) => string) => list.map(show).join('  ');
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${firstSkill}`);
console.log(`długość gry:                 średnio ${(ticks / games / TICKS_PER_SECOND).toFixed(0)} s`);
console.log(`odniesione skrzynie w zmianie: ${line(moved, (n) => share(n, games * floor.crates.length))}`);
console.log(`z tego przyniosły kopie:     ${line(byCopies, (n, r) => share(n, moved[r]!))}`);
console.log(`przewróceni żywi / kopie:    ${line(shovedLive, (n, r) => `${(n / games).toFixed(1)}/${(shovedCopies[r]! / games).toFixed(1)}`)}`);
console.log(`kradzieże / rzuty:           ${line(stolen, (n, r) => `${(n / games).toFixed(1)}/${(thrown[r]! / games).toFixed(1)}`)}`);
console.log(`czym przewrócono na grę:     pchnięciem ${(how.shove / games).toFixed(0)}, skrzynią ${(how.crate / games).toFixed(0)}, potknięcia kopii ${(how.trip / games).toFixed(0)}`);
console.log(`zgubione skrzynie:           ${line(lost, (n) => (n / games).toFixed(1))}`);
console.log(`punkty pierwszego / ostatniego: ${(best / games).toFixed(1)} / ${(worst / games).toFixed(1)}`);
console.log(`lider przed ostatnią zmianą przegrywa: ${share(leaderLost, games)}, wspólne pierwsze miejsce: ${share(shared, games)}`);
console.log(`wygrane według numeru gracza: ${wins.map((w) => share(w, games)).join(' ')}`);
console.log(`pierwszy gracz: wygrywa ${share(wins[0]!, games)}, średnie miejsce ${(firstPlaces / games).toFixed(1)}`);

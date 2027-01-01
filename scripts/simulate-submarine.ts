// Rozgrywa Okręt podwodny samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-submarine.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first idle nic nie robi, patcher tylko łata, pumper tylko pompuje w prawo, a masher wali w klawisz.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/submarine/data/bots.ts';
import { RULES } from '../src/submarine/data/rules.ts';
import { botInput, createBot } from '../src/submarine/sim/bots.ts';
import { createSubmarine, openHoles, placesOf, step } from '../src/submarine/sim/submarine.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill as 'hard'], BOT_SKILLS[first as 'hard']];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, own, rest, late, ticks, alive, full] = [0, 0, 0, 0, 0, 0, 0, 0];
const count: Record<string, number> = {};
const how = [0, 0, 0];
const outs: number[][] = Array.from({ length: players }, () => []);
const levels: number[][] = [];
const ends: number[] = [];
let [credited, drowned, holes, samples, leader, steady] = [0, 0, 0, 0, 0, 0];
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createSubmarine(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let dead = 0;
  let after = -1;
  let go = 0;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    const second = (state.tick - state.phaseAt) / 60;
    if (state.phase === 'flood' && second % 10 === 0) {
      const list = (levels[second / 10] ??= []);
      for (const id of state.order) list.push(state.players[id]!.water);
    }
    if (state.phase === 'flood' && state.tick % 30 === 0) for (const id of state.order) [holes, samples] = [holes + openHoles(state.players[id]!), samples + 1];
    for (const e of state.events) {
      const key = e.type === 'leak' ? `leak ${e.why}` : e.type;
      count[key] = (count[key] ?? 0) + 1;
      if (e.type === 'go') [dead, go] = [0, state.tick];
      if (e.type === 'stroke') how[e.how]!++;
      if (e.type === 'drown') {
        outs[dead++]!.push((state.tick - go) / 60);
        drowned++;
        if (e.by >= 0) credited++;
      }
      if (e.type !== 'score') continue;
      ends.push((state.tick - go) / 60);
      if (state.order.length > 1) full++;
      alive += state.order.length;
      if (state.round === 0) after = placesOf(state).indexOf(1);
    }
  }
  ticks += state.tick;
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) wins += 1 / winners.length;
  if (!winners.includes(after)) late++;
  place += places[0]!;
  state.players.forEach((p, id) => (id ? (rest += p.points) : (own += p.points)));
  leader += Math.max(...state.players.map((p) => p.points));
  if (winners.length === 1) steady++;
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const mean = (list: readonly number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : NaN);
const each = (key: string) => ((count[key] ?? 0) / games / players / RULES.rounds).toFixed(1);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}, partia trwa ${(ticks / games / 60).toFixed(0)} s`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty ${(own / games).toFixed(1)} (reszta ${(rest / games / (players - 1)).toFixed(1)}, zwycięzca ${(leader / games).toFixed(1)}), druga runda zmienia prowadzącego ${share(late, games)}, bez remisu ${share(steady, games)}`);
console.log(`kolejne utonięcia w sekundzie: ${outs.map((list) => `${mean(list).toFixed(0)}`).join(', ')}; runda trwa ${mean(ends).toFixed(0)} s, do końca czasu ${share(full, games * RULES.rounds)}, na końcu żyje ${(alive / games / RULES.rounds).toFixed(1)}, utonięcia z czyjejś wody ${share(credited, drowned)}`);
console.log(`woda co 10 s: ${levels.map((list) => mean(list).toFixed(2)).join(' ')}; otwartych dziur naraz ${(holes / samples).toFixed(2)}`);
console.log(`na osobę i rundę: ruchy pompą ${each('stroke')} (celne ${share(how[2]!, how[0]! + how[1]! + how[2]!)}, złe ${share(how[0]!, how[0]! + how[1]! + how[2]!)}), zatarcia ${each('jam')}, łaty ${each('patch')}, dociśnięcia ${each('tight')}, puściły ${each('leak pop')}, zawór ${each('shut')}, odbicia ${each('return')}, wiercenia ${each('drill')}, strącenia ${each('bonk')}`);

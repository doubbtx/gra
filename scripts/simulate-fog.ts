// Rozgrywa Artylerię na ślepo samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-fog.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Głupie strategie: idle, camper, spammer, static, blind, loud.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/fog/data/bots.ts';
import { botInput, createBot } from '../src/fog/sim/bots.ts';
import { aliveOf, createFog, placesOf, step } from '../src/fog/sim/fog.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill as 'hard'], BOT_SKILLS[first as 'hard']];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, own, rest, ticks, turned, rounds, fights, left, clears, early] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const count: Record<string, number> = {};
const firstKill: number[] = [];
const outFor: number[] = [];
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createFog(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let after = -1;
  let killed = false;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    for (const e of state.events) {
      const key = e.type === 'flash' ? (e.real ? 'flash' : 'fake') : e.type === 'kill' && e.by === e.on ? 'suicide' : e.type;
      count[key] = (count[key] ?? 0) + 1;
      if (e.type === 'go') killed = false;
      if (e.type === 'kill') {
        if (!killed) firstKill.push((state.tick - state.phaseAt) / 60);
        killed = true;
        if (state.tick >= state.clearAt) clears++;
        else early++;
        outFor.push(Math.max(0, state.phaseAt + 66 * 60 - state.tick) / 60);
      }
      if (e.type !== 'score') continue;
      rounds++;
      fights += (state.tick - state.phaseEndsAt + 5.5 * 60) / 60;
      left += aliveOf(state).length;
      if (state.round === 0) after = placesOf(state).indexOf(1);
    }
  }
  const places = placesOf(state);
  if (places[0] === 1) wins += 1 / places.filter((p) => p === 1).length;
  if (after !== places.indexOf(1)) turned++;
  place += places[0]!;
  own += state.players[0]!.points;
  rest += state.players.slice(1).reduce((sum, p) => sum + p.points, 0) / (players - 1);
  ticks += state.tick;
}
const share = (a: number, b: number) => `${((100 * a) / Math.max(1, b)).toFixed(0)}%`;
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
const per = (key: string) => ((count[key] ?? 0) / rounds / players).toFixed(2);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}, partia trwa ${(ticks / games / 60).toFixed(0)} s`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty ${(own / games).toFixed(1)} (reszta ${(rest / games).toFixed(1)}), po pierwszej rundzie prowadzi kto inny niż na końcu ${share(turned, games)}`);
console.log(`pierwsze działo pada w ${mean(firstKill).toFixed(0)}. s, rundę przeżywa ${(left / rounds).toFixed(1)}, rozwalone w mgle ${early} i bez mgły ${clears}, w balonie ${mean(outFor).toFixed(0)} s`);
console.log(`na osobę i rundę: strzały ${per('shot')}, trafienia ${per('kill')}, obok ${per('graze')}, samobóje ${per('suicide')}, petardy i worki ${per('fake')}, kichnięcia ${per('sneeze')}, skrzynie ${per('take')}, race ${per('flare')} (z punktem ${per('paid')}), krowy ${per('cow')}`);

// Rozgrywa Warsztat samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-workshop.ts --games 300 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first honest: nigdy nie kradnie. thief: kradnie, kiedy się da. sloppy: nie dokręca od razu. calm: nie bije i nie goni. idle: nie robi nic.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { VEHICLES } from '../src/workshop/data/parts.ts';
import { BOT_SKILLS } from '../src/workshop/data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../src/workshop/data/rules.ts';
import { botInput, createBot, type BotSkill } from '../src/workshop/sim/bots.ts';
import { createWorkshop, IDLE_INPUT, placesOf, step } from '../src/workshop/sim/workshop.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '300' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const odd: Record<string, BotSkill> = { honest: { ...others, greed: -20 }, thief: { ...others, greed: 1.7 }, sloppy: { ...others, care: 0 }, calm: { ...others, guard: 0 }, idle: others };
const best = BOT_SKILLS[first as Difficulty] ?? odd[first];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, ticks, winner, last, shared, firsts, seen, left, unfinished] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const count: Record<string, number> = {};
const inner = [0, 0];
const stood = [0, 0];
const byCar = VEHICLES.map(() => ({ rounds: 0, first: 0, left: 0 }));
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createWorkshop(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => (!id && first === 'idle' ? IDLE_INPUT : botInput(mind, state, id))));
    for (const e of state.events) {
      count[e.type] = (count[e.type] ?? 0) + 1;
      if ('player' in e && e.player === 0) count[`my-${e.type}`] = (count[`my-${e.type}`] ?? 0) + 1;
      if (e.type === 'bonk' && e.with === 'part') count.thrown = (count.thrown ?? 0) + 1;
      if (e.type === 'leave') {
        count.lost = (count.lost ?? 0) + e.lost;
        if (e.place === 1) {
          firsts += state.tick - state.phaseAt;
          seen++;
          byCar[state.vehicles[state.round]!]!.first += state.tick - state.phaseAt;
        }
      }
      if (e.type === 'tally') {
        const car = byCar[state.vehicles[state.round]!]!;
        car.rounds++;
        car.left += state.cars.filter((c) => c.goneAt >= 0).length;
        left += state.cars.filter((c) => c.goneAt >= 0).length;
        unfinished += state.cars.filter((c) => c.goneAt < 0 && c.slots.every((slot) => slot.on)).length;
        for (const p of state.players) {
          const where = p.bay % 4 === 1 || p.bay % 4 === 2 ? 0 : 1;
          inner[where]! += p.gained;
          stood[where]!++;
        }
      }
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
const rounds = games * RULES.rounds;
const per = (key: string) => ((count[key] ?? 0) / rounds).toFixed(1);
const my = (key: string) => ((count[`my-${key}`] ?? 0) / games).toFixed(1);
console.log(`${games} partii, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`pierwszy gracz: wygrywa ${pct(wins, games)} (po równo ${pct(1, players)}), średnie miejsce ${(place / games).toFixed(2)}; na partię: dokręconych ${my('tight')}, silników ${my('leave')}, ukradzionych ${my('stolen')}, z tego u siebie ${my('loot')}, uderzeń ${my('bonk')}`);
console.log(`trwa ${(ticks / games / TICKS_PER_SECOND).toFixed(0)} s, zwycięzca ma ${(winner / games).toFixed(1)}, ostatni ${(last / games).toFixed(1)}, remis na szczycie ${pct(shared, games)}`);
console.log(`pierwszy silnik po ${(firsts / Math.max(1, seen) / TICKS_PER_SECOND).toFixed(0)} s, wyjeżdża ${(left / rounds).toFixed(1)} z ${players}, z kompletem nie zdążyło ${(unfinished / rounds).toFixed(1)}`);
console.log(`na rundę: dokręconych ${per('tight')}, złych ruchów ${per('slip')}, podniesionych ${per('pick')}, rzutów ${per('throw')}, kradzieży ${per('stolen')} z ${per('pry')} prób, u złodzieja ${per('loot')}, z grzebania ${per('dug')} z ${per('dig')}, uderzeń ${per('bonk')} (rzutem ${per('thrown')}), zgubionych przy wyjeździe ${per('lost')}, przepompowanych kół ${per('burst')}`);
console.log(`punkty na osobę i rundę: bliżej sterty ${(inner[0]! / stood[0]!).toFixed(2)}, dalej ${(inner[1]! / stood[1]!).toFixed(2)}`);
console.log(byCar.map((c, i) => `${VEHICLES[i]!.key}: pierwszy po ${(c.first / Math.max(1, c.rounds) / TICKS_PER_SECOND).toFixed(0)} s, wyjeżdża ${(c.left / Math.max(1, c.rounds)).toFixed(1)}`).join('; '));

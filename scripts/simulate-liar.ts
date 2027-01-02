// Rozgrywa Kłamcę samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-liar.ts --games 400 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first honest kłamie tylko wtedy, gdy musi, liar zawsze, paranoid sprawdza prawie każdego, trusting nikogo, blind na oślep, one kładzie po jednej karcie, a idle nic nie robi.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/liar/data/bots.ts';
import { botInput, createBot } from '../src/liar/sim/bots.ts';
import { createLiar, isLie, lastLay, placesOf, step } from '../src/liar/sim/liar.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '400' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill], BOT_SKILLS[first]];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let naps = 0;
let bells = 0;
/** Ile ticków każdy czeka na własny ruch albo na koniec przesiadki, a ile trwa cała partia. */
let idle = 0;
let [wins, place, own, rest, deals, lays, lies, calls, right, deaths, alive, seconds, took, kicks, bare] = Array<number>(15).fill(0) as [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number];
const sizes = [0, 0, 0, 0];
const caught = [0, 0, 0, 0];
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createLiar(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    for (const at of state.tables) if (at.phase === 'done') idle += at.seats.length;
    for (const e of state.events) {
      if (e.type === 'bell') bells++;
      const at = state.tables[e.table];
      if (!at) continue;
      const last = lastLay(at);
      if (e.type === 'deal') deals++;
      if (e.type === 'lay') {
        lays++;
        sizes[e.count]!++;
        took += last!.took;
        if (isLie(at, last!)) lies++;
      }
      if (e.type === 'call') {
        calls++;
        caught[last!.cards.length]!++;
        if (at.check!.lie) right++;
      }
      if (e.type === 'shot') deaths++;
      if (e.type === 'nap') naps++;
      if (e.type === 'kick') e.hand ? kicks++ : bare++;
    }
  }
  seconds += state.tick / 60;
  alive += state.players.filter((p) => !p.out).length;
  const places = placesOf(state);
  if (places[0] === 1) wins += 1 / places.filter((p) => p === 1).length;
  place += places[0]!;
  own += state.players[0]!.points;
  rest += state.players.slice(1).reduce((sum, p) => sum + p.points, 0) / (players - 1);
}
const percent = (part: number, all: number) => `${Math.round((100 * part) / Math.max(1, all))}%`;
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`pierwszy gracz: wygrywa ${percent(wins, games)} (po równo ${percent(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty ${(own / games).toFixed(1)} (reszta ${(rest / games).toFixed(1)})`);
console.log(`partia: ${(seconds / games).toFixed(0)} s, rozdania ${(deals / games).toFixed(1)}, ruchów na osobę ${(lays / games / players).toFixed(1)}, ruch trwa ${(took / lays / 60).toFixed(1)} s, odpada ${(deaths / games).toFixed(1)} osób, zostaje ${(alive / games).toFixed(1)}`);
console.log(`ruchy: po jednej, dwie, trzy karty ${sizes.slice(1).map((n) => percent(n, lays)).join(', ')}, kłamstwa ${percent(lies, lays)}, sprawdzane ${percent(calls, lays)} (po liczbie kart ${[1, 2, 3].map((k) => percent(caught[k]!, sizes[k]!)).join(', ')}), trafnie ${percent(right, calls)}`);
console.log(`przespane kolejki na partię ${(naps / games).toFixed(1)}; kopniaki: w rękę ${(kicks / games).toFixed(1)}, w stół ${(bare / games).toFixed(1)}`);
console.log(`przesiadek na partię ${(bells / games).toFixed(1)}, na resztę stołów czeka się razem ${(idle / games / players / 60).toFixed(1)} s na osobę`);

// Rozgrywa Przemyt samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-smuggle.ts --games 1000 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first socks, booze i trap: zawsze wozi to samo. shut: niczego nie otwiera. blind: otwiera byle co. nodog: nie wysyła psa.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { nextRandom } from '../src/sim/rng.ts';
import { BOT_SKILLS } from '../src/smuggle/data/bots.ts';
import { ITEMS, RULES, TICKS_PER_SECOND, type Item } from '../src/smuggle/data/rules.ts';
import { botInput, createBot } from '../src/smuggle/sim/bots.ts';
import { createSmuggle, NOBODY, openersOf, orderOf, placesOf, step } from '../src/smuggle/sim/smuggle.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '1000' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const always = ITEMS.indexOf(first as Item);
if (!others || !(first in BOT_SKILLS || always >= 0 || ['shut', 'blind', 'nodog'].includes(first))) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);
const best = BOT_SKILLS[first as Difficulty] ?? (first === 'nodog' ? { ...others, dog: -1 } : others);

let [wins, place, ticks, winner, last, shared, late] = [0, 0, 0, 0, 0, 0, 0];
const row = () => ({ seen: 0, items: [0, 0, 0], clean: 0, openers: 0, loud: 0, shut: 0, earned: [0, 0, 0] });
const rows = new Map<string, ReturnType<typeof row>>();
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createSmuggle(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  const luck = { rng: seed };
  let leader = -1;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => {
      const input = botInput(mind, state, id);
      if (id) return input;
      if (always >= 0 && input.pack) return { ...input, item: always };
      if (first === 'shut') return { ...input, sniff: false, whom: input.open ? NOBODY : 0 };
      if (first === 'blind' && input.open) return { ...input, whom: 1 + Math.floor(nextRandom(luck) * (players - 1)) };
      return input;
    }));
    for (const e of state.events) {
      if (e.type === 'order' && e.round === RULES.rounds - 1) leader = placesOf(state).indexOf(1);
      if (e.type !== 'stamp') continue;
      const name = orderOf(state);
      const r = rows.get(name) ?? row();
      rows.set(name, r);
      r.seen++;
      state.players.forEach((p, id) => {
        const by = openersOf(state, id).length;
        r.items[p.item]!++;
        r.shut += Number(p.open === NOBODY);
        if (!p.item) return;
        r.loud++;
        r.openers += by;
        r.clean += Number(p.item === 1 && !by);
        r.earned[p.item]! += by;
      });
    }
  }
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) wins += 1 / winners.length;
  if (winners.length > 1) shared++;
  if (!winners.includes(leader)) late++;
  const money = state.players.map((p) => p.money).sort((a, b) => b - a);
  winner += money[0]!;
  last += money.at(-1)!;
  place += places[0]!;
  ticks += state.tick;
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}`);
console.log(`trwa ${(ticks / games / TICKS_PER_SECOND).toFixed(0)} s, zwycięzca ma ${(winner / games).toFixed(0)} zł, ostatni ${(last / games).toFixed(0)} zł, remis na szczycie ${share(shared, games)}, ostatni kurs zmienia prowadzącego ${share(late, games)}`);
for (const [name, r] of rows) console.log(`${name.padEnd(8)} skarpety ${share(r.items[0]!, r.seen * players)}, bimber ${share(r.items[1]!, r.seen * players)}, podpucha ${share(r.items[2]!, r.seen * players)}; bimber przejeżdża ${share(r.clean, r.items[1]!)}, otwierających na podpuchę ${(r.earned[2]! / Math.max(1, r.items[2]!)).toFixed(2)}, nie otwiera nic ${share(r.shut, r.seen * players)}`);

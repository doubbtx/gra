import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/auction/data/bots.ts';
import { KINDS, kindOf } from '../src/auction/data/things.ts';
import { createAuction, placesOf, step } from '../src/auction/sim/auction.ts';
import { botInput, createBot, type BotSkill } from '../src/auction/sim/bots.ts';
import type { Difficulty } from '../src/data/bots.ts';

// node scripts/simulate-auction.ts --games 400 --players 8 --bots normal --first hard
// --first idle nic nie robi, greedy przebija zawsze, seller tylko sprzedaje, honest pakuje same dobre rzeczy, dear skarb i jeden kłopot, dump same śmieci,
// random nie pakuje sam, peaceful nie rzuca butem, naive liczy tylko to, co widać, a oracle widzi całą skrzynię i swojego klienta
const TRICKS = ['idle', 'greedy', 'seller', 'honest', 'dump', 'random', 'peaceful', 'naive', 'oracle', 'dear'] as const;
const { values } = parseArgs({ options: { games: { type: 'string', default: '400' }, players: { type: 'string', default: '8' }, bots: { type: 'string', default: 'normal' }, first: { type: 'string', default: 'normal' }, seed: { type: 'string', default: '1' } } });
const games = Number(values.games);
const players = Number(values.players);
const level = values.bots as Difficulty;
const trick = TRICKS.find((t) => t === values.first);
const first: BotSkill | undefined = trick ? { ...BOT_SKILLS[level], trick } : BOT_SKILLS[values.first as Difficulty];
if (!first) throw new Error(`Nie ma bota ${values.first}`);

const sum = { wins: 0, place: 0, cash: 0, rest: 0, best: 0, worst: 0, ticks: 0, ties: 0, raises: 0, throws: 0, hits: 0, lots: 0, sold: 0, own: 0, lotTicks: 0, seen: 0, price: 0, worth: 0, loss: 0, negative: 0 };
/** Osobno dla każdego początku skrzyni: ile razy, średnia cena i zysk kupującego. */
const tops = KINDS.map(() => [0, 0, 0, 0]);
for (let game = 0; game < games; game++) {
  const seed = Number(values.seed) * 100_000 + game * 17;
  const state = createAuction(players, seed);
  const minds = state.players.map((_, i) => createBot(i ? BOT_SKILLS[level] : first, seed + 31 * (i + 1)));
  let began = 0;
  while (state.phase !== 'over') {
    const { leader } = state;
    step(state, minds.map((mind, i) => botInput(mind, state, i)));
    for (const e of state.events) {
      if (e.type === 'lot') began = state.tick;
      if (e.type === 'raise') sum.raises++;
      if (e.type === 'throw') sum.throws++;
      if (e.type === 'hit') sum.hits++;
      if (e.type === 'sold' || e.type === 'unsold') {
        sum.lots++;
        sum.lotTicks += state.tick - began;
        sum.seen += state.seen;
        if (e.type === 'unsold' && leader >= 0) sum.own++;
      }
      if (e.type !== 'count') continue;
      const row = tops[kindOf(state.sales.at(-1)!.items[0]!)]!;
      row[0]!++;
      if (e.buyer < 0) continue;
      sum.sold++;
      sum.price += e.price;
      sum.worth += e.worth;
      sum.loss += Number(e.worth < e.price);
      row[1]!++;
      row[2]! += e.price;
      row[3]! += e.worth - e.price;
    }
  }
  const places = placesOf(state);
  const cash = state.players.map((p) => p.cash);
  if (places[0] === 1) sum.wins += 1 / places.filter((p) => p === 1).length;
  sum.place += places[0]!;
  sum.cash += cash[0]!;
  sum.rest += cash.slice(1).reduce((all, c) => all + c, 0) / (players - 1);
  sum.best += Math.max(...cash);
  sum.worst += Math.min(...cash);
  sum.ties += players - new Set(places).size;
  sum.ticks += state.tick;
}
const per = (n: number, d = 1) => (n / games).toFixed(d);
const lot = (n: number, d = 0, of = sum.lots) => (n / Math.max(1, of)).toFixed(d);
console.log(`${values.first} w ${players} osób (${level}, ${games} gier): wygrywa ${((100 * sum.wins) / games).toFixed(0)}% (po równo ${(100 / players).toFixed(0)}%), miejsce ${per(sum.place, 2)}, kasa ${per(sum.cash, 0)} (reszta ${per(sum.rest, 0)}, najlepszy ${per(sum.best, 0)}, ostatni ${per(sum.worst, 0)})`);
console.log(`  trwa ${per(sum.ticks / 60, 0)} s, skrzynia ${lot(sum.lotTicks / 60, 1)} s, widać ${lot(sum.seen, 1)} z 6, podbić ${lot(sum.raises, 1)}, sprzedane ${lot(100 * sum.sold)}%, własne ${lot(100 * sum.own)}%, cena ${lot(sum.price, 0, sum.sold)}, warta ${lot(sum.worth, 0, sum.sold)}, ze stratą ${lot(100 * sum.loss, 0, sum.sold)}%, buty ${per(sum.throws)}/${per(sum.hits)}, remisy ${per(sum.ties, 2)}`);
console.log(`  na wierzchu: ${tops.map(([all, sold, price, gain], k) => `${KINDS[k]} ${all} szt. po ${(price! / Math.max(1, sold!)).toFixed(0)}, zysk kupującego ${(gain! / Math.max(1, sold!)).toFixed(0)}`).join('; ')}`);

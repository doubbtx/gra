import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/auction/data/bots.ts';
import { RULES } from '../src/auction/data/rules.ts';
import { THINGS, tierOf } from '../src/auction/data/things.ts';
import { createAuction, placesOf, step } from '../src/auction/sim/auction.ts';
import { botInput, createBot, type BotSkill } from '../src/auction/sim/bots.ts';
import type { Difficulty } from '../src/data/bots.ts';

// node scripts/simulate-auction.ts --games 400 --players 8 --bots normal --first hard
// --first idle nic nie robi, honest sprzedaje od najdroższej i nie kłamie, liar wciska same graty, greedy przebija zawsze,
// blind niczego nie sprawdza, seller tylko sprzedaje, a peaceful nie rzuca butem
const { values } = parseArgs({ options: { games: { type: 'string', default: '400' }, players: { type: 'string', default: '8' }, bots: { type: 'string', default: 'normal' }, first: { type: 'string', default: 'normal' }, seed: { type: 'string', default: '1' } } });
const games = Number(values.games);
const players = Number(values.players);
const level = values.bots as Difficulty;
const TRICKS: Record<string, BotSkill> = Object.fromEntries((['idle', 'honest', 'liar', 'greedy', 'blind', 'seller', 'peaceful', 'oracle'] as const).map((trick) => [trick, { ...BOT_SKILLS[level], trick }]));
const first = BOT_SKILLS[values.first as Difficulty] ?? TRICKS[values.first!];
if (!first) throw new Error(`Nie ma bota ${values.first}`);

const sum = { wins: 0, place: 0, points: 0, rest: 0, ticks: 0, ties: 0, raises: 0, throws: 0, hits: 0, bribes: 0, checks: 0, caught: 0 };
/** Osobno dla prawdy i kłamstwa: ile skrzyń wystawiono, ile poszło, za ile i z jakim zyskiem kupującego. */
const kinds = { 'prawda, skarb': [0, 0, 0, 0], 'prawda, średnia': [0, 0, 0, 0], 'prawda, grat': [0, 0, 0, 0], kłamstwo: [0, 0, 0, 0] } as Record<string, number[]>;
const perRound = Array.from({ length: RULES.rounds }, () => [0, 0, 0]);
for (let game = 0; game < games; game++) {
  const seed = Number(values.seed) * 100_000 + game * 17;
  const state = createAuction(players, seed);
  const minds = state.players.map((_, i) => createBot(i ? BOT_SKILLS[level] : first, seed + 31 * (i + 1)));
  while (state.phase !== 'over') {
    step(state, minds.map((mind, i) => botInput(mind, state, i)));
    for (const e of state.events) {
      if (e.type === 'raise') sum.raises++;
      if (e.type === 'throw') sum.throws++;
      if (e.type === 'hit') sum.hits++;
      if (e.type === 'check') (sum.checks++, (sum.caught += Number(!e.fits)));
      if (e.type !== 'show') continue;
      for (const p of state.players) {
        const sale = p.sales.at(-1)!;
        const row = kinds[sale.item !== sale.label ? 'kłamstwo' : ['prawda, skarb', 'prawda, średnia', 'prawda, grat'][tierOf(sale.item)]!]!;
        row[0]!++;
        sum.bribes += Number(p.deal.bribed);
        perRound[sale.round]![0]!++;
        if (sale.buyer < 0) continue;
        row[1]!++;
        row[2]! += sale.price;
        row[3]! += THINGS[sale.item]!.value - sale.price;
        perRound[sale.round]![1]!++;
        perRound[sale.round]![2]! += sale.price;
      }
    }
  }
  const places = placesOf(state);
  if (places[0] === 1) sum.wins += 1 / places.filter((p) => p === 1).length;
  sum.place += places[0]!;
  sum.points += state.players[0]!.points;
  sum.rest += state.players.slice(1).reduce((all, p) => all + p.points, 0) / (players - 1);
  sum.ties += players - new Set(places).size;
  sum.ticks += state.tick;
}
const per = (n: number, d = 1) => (n / games).toFixed(d);
console.log(`${games} gier, ${players} graczy, poziom ${level}, pierwszy gracz ${values.first}`);
console.log(`pierwszy gracz: wygrywa ${((100 * sum.wins) / games).toFixed(0)}% (po równo ${(100 / players).toFixed(0)}%), średnie miejsce ${per(sum.place, 2)}, majątek ${per(sum.points, 0)} (reszta ${per(sum.rest, 0)})`);
console.log(`trwa ${per(sum.ticks / 60, 0)} s, podbić na skrzynię ${(sum.raises / games / players / RULES.rounds).toFixed(1)}, buty ${per(sum.throws)}, trafione ${per(sum.hits)}, łapówki ${per(sum.bribes)}, sprawdzeń ${per(sum.checks)}, z tego wykryte kłamstwo ${((100 * sum.caught) / Math.max(1, sum.checks)).toFixed(0)}%, powtórzone miejsca ${per(sum.ties, 2)}`);
for (const [name, [all, sold, price, gain]] of Object.entries(kinds)) console.log(`${name}: ${per(all!)} na partię, sprzedane ${((100 * sold!) / Math.max(1, all!)).toFixed(0)}%, cena ${(price! / Math.max(1, sold!)).toFixed(0)}, zysk kupującego ${(gain! / Math.max(1, sold!)).toFixed(0)}`);
console.log(perRound.map(([all, sold, price], i) => `runda ${i + 1}: sprzedane ${((100 * sold!) / all!).toFixed(0)}% po ${(price! / Math.max(1, sold!)).toFixed(0)}`).join(', '));

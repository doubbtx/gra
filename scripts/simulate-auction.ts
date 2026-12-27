import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/auction/data/bots.ts';
import { THINGS } from '../src/auction/data/things.ts';
import { createAuction, lotNow, placesOf, step, worth } from '../src/auction/sim/auction.ts';
import { botInput, createBot, type BotSkill } from '../src/auction/sim/bots.ts';
import type { Difficulty } from '../src/data/bots.ts';

// node scripts/simulate-auction.ts --games 400 --players 8 --bots normal --first hard
// --first idle nie licytuje, greedy trzyma do końca, blind nie patrzy na wskazówkę, deaf nie słucha szeptów, peaceful nie rzuca butem, a pusher tylko podbija
const { values } = parseArgs({ options: { games: { type: 'string', default: '400' }, players: { type: 'string', default: '8' }, bots: { type: 'string', default: 'normal' }, first: { type: 'string', default: 'normal' }, seed: { type: 'string', default: '1' } } });
const games = Number(values.games);
const players = Number(values.players);
const level = values.bots as Difficulty;
const TRICKS: Record<string, BotSkill> = Object.fromEntries((['idle', 'greedy', 'blind', 'deaf', 'peaceful', 'pusher'] as const).map((trick) => [trick, { ...BOT_SKILLS[level], trick }]));
const first = BOT_SKILLS[values.first as Difficulty] ?? TRICKS[values.first!];
if (!first) throw new Error(`Nie ma bota ${values.first}`);

let [wins, place, points, rest, ticks, sold, profit, prices, throws, hits, lies, whispers, unsold, joined, ties, bought] = Array.from({ length: 16 }, () => 0) as number[] as [number, ...number[]] & number[];
const cheap: number[] = [];
for (let game = 0; game < games; game++) {
  const seed = Number(values.seed) * 100_000 + game * 17;
  const state = createAuction(players, seed);
  const minds = state.players.map((_, i) => createBot(i ? BOT_SKILLS[level] : first, seed + 31 * (i + 1)));
  while (state.phase !== 'over') {
    step(state, minds.map((mind, i) => botInput(mind, state, i)));
    for (const e of state.events) {
      if (e.type === 'sold') {
        sold!++;
        prices! += e.price;
        const lot = lotNow(state);
        const gain = worth(state.crate, lot.items[lot.truth]!) - e.price;
        profit! += gain;
        cheap.push(gain);
        if (!e.player) bought!++;
      }
      if (e.type === 'unsold') unsold!++;
      if (e.type === 'up') joined!++;
      if (e.type === 'throw') throws!++;
      if (e.type === 'hit') hits!++;
      if (e.type === 'whisper') whispers!++;
    }
  }
  const places = placesOf(state);
  if (places[0] === 1) wins += 1 / places.filter((p) => p === 1).length;
  place! += places[0]!;
  points! += state.players[0]!.points;
  rest! += state.players.slice(1).reduce((sum, p) => sum + p.points, 0) / (players - 1);
  lies! += state.players.reduce((sum, p) => sum + p.lies, 0);
  ties! += players - new Set(places).size;
  ticks! += state.tick;
}
cheap.sort((a, b) => a - b);
const per = (n: number, d = 1) => (n / games).toFixed(d);
console.log(`${games} gier, ${players} graczy, poziom ${level}, pierwszy gracz ${values.first}`);
console.log(`pierwszy gracz: wygrywa ${((100 * wins) / games).toFixed(0)}% (po równo ${(100 / players).toFixed(0)}%), średnie miejsce ${per(place!, 2)}, majątek ${per(points!, 0)} (reszta ${per(rest!, 0)}), kupuje ${per(bought!, 2)} skrzyń`);
console.log(`trwa ${per(ticks! / 60, 0)} s, sprzedane ${per(sold!, 2)}, bez chętnych ${per(unsold!, 2)}, cena ${(prices! / sold!).toFixed(0)}, zysk ${(profit! / sold!).toFixed(0)} (co dziesiąty ${cheap[Math.floor(cheap.length * 0.1)]}, ${cheap[Math.floor(cheap.length * 0.9)]}), tabliczki na skrzynię ${(joined! / games / 6).toFixed(1)}`);
console.log(`buty ${per(throws!)}, trafione ${per(hits!)}, szepty ${per(whispers!)}, kłamstwa ${per(lies!)}, powtórzone miejsca ${per(ties!, 2)}, rzeczy w spisie ${THINGS.length}`);

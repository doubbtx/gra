// Rozgrywa całe kampanie samych botów bez przeglądarki. Zamiast minigier losuje wyniki według siły graczy.
// Użycie: node scripts/simulate-campaign.ts --campaigns 2000 --players 8 --first 6
// --first 6 znaczy, że pierwszy gracz ma siłę 6, a reszta po 1. Wszystkie siły naraz: --strengths 4,3,2,2,1,1,1,1
// --map 12 rozgrywa wszystkie wojny na jednej mapie i mówi, jak często wygrywa która stolica.
// --first-wits 0 daje pierwszemu graczowi mapę klikaną na oślep, więc widać, ile znaczą decyzje na mapie.
import { parseArgs } from 'node:util';
import { isGold, type Medal } from '../src/campaign/data/medals.ts';
import { CAMPAIGN } from '../src/campaign/data/rules.ts';
import { botBuy, botOrders, createCampaignBot, remember } from '../src/campaign/sim/bots.ts';
import { applyResult, createCampaign, medals, ranking, resolve, shop, shopFor } from '../src/campaign/sim/campaign.ts';
import { mapCount } from '../src/campaign/sim/map.ts';
import { oddsOf, randomResult } from '../src/campaign/sim/minigame.ts';
import { nextRandom } from '../src/sim/rng.ts';

const { values } = parseArgs({
  options: {
    campaigns: { type: 'string', default: '2000' },
    players: { type: 'string', default: '8' },
    first: { type: 'string', default: '1' },
    strengths: { type: 'string' },
    'first-wits': { type: 'string', default: '1' },
    seed: { type: 'string', default: '1' },
    map: { type: 'string' },
  },
});
const campaigns = Number(values.campaigns);
const strengths = values.strengths?.split(',').map(Number)
  ?? Array.from({ length: Number(values.players) }, (_, id) => (id === 0 ? Number(values.first) : 1));
const players = strengths.length;
const seed = Number(values.seed);
if (!(campaigns > 0) || strengths.some((s) => !(s > 0))) throw new Error('Liczba kampanii i siły muszą być dodatnie');

const EARLY = 3;
const wins = new Array<number>(players).fill(0);
const winsByCapital = new Map<number, { played: number; won: number }>();
const count = { take: 0, steal: 0, blocked: 0, trapped: 0, cutoff: 0, breach: 0, spare: 0, item: 0, full: 0 };
const sum = { best: 0, worst: 0, steps: 0, leadChanges: 0, neutral: 0 };
let minigameWins = 0;
let early = 0;
let sole = 0;
let lastWins = 0;
let lastWinShare = 0;
let lastTopHalf = 0;
let finalFlip = 0;
let ties = 0;
/** Medale: ile razy który, ile razy zmieniły zwycięzcę i ile razy jedna osoba zgarnęła wszystkie złote. */
const given = new Map<Medal, number>();
/** Zakupy: ile czego poszło i jaka część graczy ma dojście do sklepu od drugiej rundy. */
const bought = new Map<string, number>();
let shoppers = 0;
let left = 0;
let flipped = 0;
let swept = 0;
let bounced = 0;
/** Według miejsca w minigrze: ile prowincji zajął i ile z nich miał jeszcze na koniec rundy. */
const kept = Array.from({ length: players }, () => ({ took: 0, kept: 0, gain: 0, rounds: 0 }));

for (let c = 0; c < campaigns; c++) {
  const state = values.map ? createCampaign(players, seed + c * 7919, Number(values.map)) : createCampaign(players, seed + c * 7919);
  const luck = { rng: seed + c * 104729 };
  const bots = state.players.map((p) => createCampaignBot(seed + c * 15485863 + p.id * 31, p.id === 0 ? Number(values['first-wits']) : 1));
  let leader = -1;
  let earlyLeaders: number[] = [];
  let earlyLast: number[] = [];
  let beforeFinal: number[] = [];
  while (state.phase !== 'over') {
    // Lepszy gracz trafia częściej, ale trafianie i wygrywanie to nie to samo.
    const buys = bots.map((bot, id) => botBuy(bot, state, id));
    shop(state, buys);
    for (const e of state.events) if (e.type === 'buy') bought.set(e.buy.what, (bought.get(e.buy.what) ?? 0) + 1);
    if (state.round > 1) shoppers += state.players.filter((p) => shopFor(state, p.id) >= 0).length / players;
    const tally = strengths.map((s) => ({ hits: Math.floor(nextRandom(luck) * 4 * Math.sqrt(s) + nextRandom(luck) * 3), falls: Math.floor(nextRandom(luck) * 6), hats: state.minigame ? 0 : Math.floor(nextRandom(luck) * 5) }));
    applyResult(state, { ...randomResult(luck, strengths.map((s, id) => s * oddsOf(state.kits[id]))), tally });
    if (state.places[0] === 1) minigameWins++;
    const orders = bots.map((bot, id) => botOrders(bot, state, id));
    const round = state.round;
    const taken = new Map<number, number>();
    resolve(state, orders);
    bots.forEach((bot, id) => remember(bot, state, id));
    for (const e of state.events) {
      if (e.type in count) count[e.type as keyof typeof count]++;
      if (e.type === 'take') {
        if (e.from >= 0) count.steal++;
        if (taken.has(e.province)) bounced++;
        taken.set(e.province, e.player);
      }
      if (e.type === 'take' || e.type === 'breach' || e.type === 'blocked' || e.type === 'trapped') sum.steps++;
    }
    const land = state.history[round - 1]!;
    state.places.forEach((place, id) => {
      const row = kept[place - 1]!;
      const took = new Set(state.events.flatMap((e) => (e.type === 'take' && e.player === id ? [e.province] : [])));
      row.rounds++;
      row.took += took.size;
      row.kept += [...took].filter((province) => state.owner[province] === id).length;
      row.gain += land[id]! - (state.history[round - 2]?.[id] ?? 1);
    });
    const top = Math.max(...land);
    const leaders = land.flatMap((n, id) => (n === top ? [id] : []));
    if (leaders.length === 1 && leaders[0] !== leader) {
      if (leader >= 0) sum.leadChanges++;
      leader = leaders[0]!;
    }
    if (round === EARLY) {
      earlyLeaders = leaders;
      const low = Math.min(...land);
      earlyLast = land.flatMap((n, id) => (n === low ? [id] : []));
      sum.neutral += state.owner.filter((o) => o < 0).length;
    }
    if (round === CAMPAIGN.rounds - 1) beforeFinal = leaders;
  }
  const table = ranking(state);
  const awards = medals(state);
  for (const { medal } of awards) given.set(medal, (given.get(medal) ?? 0) + 1);
  if (ranking(state, [])[0]!.player !== table[0]!.player) flipped++;
  if (new Set(awards.filter((a) => isGold(a.medal)).map((a) => a.player)).size === 1) swept++;
  const winner = table[0]!;
  left += state.players.reduce((sum, p) => sum + p.money, 0) / players;
  if (table[1]!.place === 1) ties++;
  wins[winner.player]!++;
  sum.best += winner.land;
  sum.worst += table[table.length - 1]!.land;
  if (earlyLeaders.length === 1) {
    sole++;
    if (earlyLeaders[0] === winner.player) early++;
  }
  if (earlyLast.includes(winner.player)) lastWins++;
  lastWinShare += earlyLast.length / players;
  lastTopHalf += earlyLast.filter((id) => table.findIndex((row) => row.player === id) < players / 2).length / earlyLast.length;
  if (!beforeFinal.includes(winner.player)) finalFlip++;
  for (const p of state.players) {
    const key = p.capital;
    const row = winsByCapital.get(key) ?? { played: 0, won: 0 };
    row.played++;
    if (p.id === winner.player) row.won++;
    winsByCapital.set(key, row);
  }
}

const per = (n: number, digits = 1) => (n / campaigns).toFixed(digits);
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const rounds = campaigns * CAMPAIGN.rounds;
console.log(`${campaigns} kampanii, ${players} graczy, siły ${strengths.join(' ')}, spryt pierwszego ${values['first-wits']}`);
console.log(`pierwszy gracz: wygrywa ${share(minigameWins, rounds)} minigier i ${share(wins[0]!, campaigns)} kampanii`);
console.log(`wygrane kampanie według gracza: ${wins.map((w) => share(w, campaigns)).join(' ')}`);
console.log(`samodzielny lider po ${EARLY} rundach wygrywa: ${share(early, sole)} (samodzielny lider jest w ${share(sole, campaigns)} kampanii)`);
console.log(`ostatni po ${EARLY} rundach: wygrywa ktoś z nich w ${share(lastWins, campaigns)} (przy samym losie byłoby ${share(lastWinShare, campaigns)}), górna połowa ${share(lastTopHalf, campaigns)}`);
console.log(`ostatnia runda zmienia zwycięzcę: ${share(finalFlip, campaigns)}`);
console.log(`zmiany samodzielnego lidera na kampanię: ${per(sum.leadChanges)}`);
console.log(`prowincje zwycięzcy / ostatniego: ${per(sum.best)} / ${per(sum.worst)}, remis o zwycięstwo: ${share(ties, campaigns)}`);
console.log(`niczyje prowincje po ${EARLY} rundach: ${per(sum.neutral)}`);
console.log(`na rundę: ruchów do pokazania ${(sum.steps / rounds).toFixed(1)}, zajęć cudzych ${(count.steal / rounds).toFixed(1)}, przejęć w tej samej rundzie ${(bounced / rounds).toFixed(1)}`);
console.log(`na rundę: tarcza zatrzymała ${(count.blocked / rounds).toFixed(2)}, pułapka ${(count.trapped / rounds).toFixed(2)}, odcięte ${(count.cutoff / rounds).toFixed(2)}, zbędne ${(count.spare / rounds).toFixed(2)}, zniszczone płoty ${(count.breach / rounds).toFixed(2)}, przedmiotów ${(count.item / rounds).toFixed(2)}`);
console.log(`według miejsca w minigrze, zajęte i utrzymane do końca rundy: ${kept.map((k) => `${(k.took / k.rounds).toFixed(1)}→${(k.kept / k.rounds).toFixed(1)}`).join('  ')}`);
console.log(`według miejsca w minigrze, zmiana wielkości państwa w rundzie: ${kept.map((k) => (k.gain / k.rounds).toFixed(1)).join('  ')}`);
if (values.map) console.log(`wygrane według stolicy: ${[...winsByCapital].sort((a, b) => a[0] - b[0]).map(([key, r]) => `${key} ${share(r.won, r.played)}`).join('  ')}`);
else console.log(`mapy: ${mapCount()}, po jednej sprawdza --map`);
console.log(`medale zmieniają zwycięzcę w ${share(flipped, campaigns)} wojen, a w ${share(swept, campaigns)} wszystkie złote bierze jedna osoba`);
console.log(`medale na wojnę: ${[...given].map(([medal, n]) => `${medal} ${(n / campaigns).toFixed(2)}`).join(', ')}`);
console.log(`sklepy: dojście ma ${share(shoppers, campaigns * (CAMPAIGN.rounds - 1))} graczy, zakupy na rundę: ${[...bought].map(([what, n]) => `${what} ${(n / rounds).toFixed(2)}`).join(', ')}, zostaje pieniędzy ${per(left)}`);

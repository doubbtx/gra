// Rozgrywa całe kampanie samych botów bez przeglądarki. Zamiast minigier losuje wyniki według siły graczy.
// Użycie: node scripts/simulate-campaign.ts --campaigns 2000 --players 8 --first 6
// --first 6 znaczy, że pierwszy gracz ma siłę 6, a reszta po 1. Wszystkie siły naraz: --strengths 4,3,2,2,1,1,1,1
// --map 12 rozgrywa wszystkie wojny na jednej mapie i mówi, jak często wygrywa która stolica.
// --style peaceful, warlord, builder albo idle zmienia pierwszemu graczowi sposób gry: nie atakuje graczy, nie buduje, tylko buduje albo nic nie robi.
// --style spy albo gunner każe mu ciągle szpiegować albo strzelać z baterii, a plain nie robić ani jednego, ani drugiego.
// --set '{"ground":2,"units":{"tank":{"price":3}}}' podmienia liczby z data/rules.ts na jeden pomiar.
// --first-wits 0 daje pierwszemu graczowi mapę klikaną na oślep, więc widać, ile znaczą decyzje na mapie.
import { parseArgs } from 'node:util';
import { isGold, type Medal } from '../src/campaign/data/medals.ts';
import { CAMPAIGN } from '../src/campaign/data/rules.ts';
import { botBet, botBuy, botPlans, createCampaignBot, finalOrders, remember, type Style } from '../src/campaign/sim/bots.ts';
import { applyResult, armyOf, createCampaign, medals, powers, ranking, resolve, shop, shopFor, sizes, unitsOf } from '../src/campaign/sim/campaign.ts';
import { mapsFor, sizeFor } from '../src/campaign/sim/map.ts';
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
    style: { type: 'string' },
    set: { type: 'string', default: '{}' },
  },
});
type Tree = { [key: string]: Tree | number };
const change = (into: Tree, from: Tree): void => {
  for (const [key, value] of Object.entries(from)) typeof value === 'object' ? change(into[key] as Tree, value) : (into[key] = value);
};
change(CAMPAIGN as unknown as Tree, JSON.parse(values.set) as Tree);
const campaigns = Number(values.campaigns);
const strengths = values.strengths?.split(',').map(Number)
  ?? Array.from({ length: Number(values.players) }, (_, id) => (id === 0 ? Number(values.first) : 1));
const players = strengths.length;
const seed = Number(values.seed);
if (!(campaigns > 0) || strengths.some((s) => !(s > 0))) throw new Error('Liczba kampanii i siły muszą być dodatnie');

const EARLY = 3;
const wins = new Array<number>(players).fill(0);
const winsByCapital = new Map<number, { played: number; won: number }>();
const tally: Record<string, number> = {};
const bump = (key: string, n = 1) => (tally[key] = (tally[key] ?? 0) + n);
const sum = { best: 0, worst: 0, steps: 0, leadChanges: 0, neutral: 0, bestLand: 0, worstLand: 0, alone: 0 };
const parts = { land: 0, factories: 0, battles: 0, tasks: 0, minigames: 0, gold: 0 };
const tasks = new Map<string, { given: number; done: number }>();
/** Armia, pieniądze i dochód na gracza po kolejnych rundach. */
const growth = Array.from({ length: CAMPAIGN.rounds }, () => ({ army: 0, tanks: 0, money: 0, income: 0, power: 0 }));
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
/** Według miejsca w minigrze: ile prowincji i potęgi przybyło w rundzie. */
const kept = Array.from({ length: players }, () => ({ land: 0, power: 0, rounds: 0 }));

for (let c = 0; c < campaigns; c++) {
  const state = values.map ? createCampaign(players, seed + c * 7919, Number(values.map)) : createCampaign(players, seed + c * 7919);
  const luck = { rng: seed + c * 104729 };
  const bots = state.players.map((p) => createCampaignBot(seed + c * 15485863 + p.id * 31, p.id === 0 ? Number(values['first-wits']) : 1, p.id === 0 ? (values.style as Style | undefined) : undefined));
  let leader = -1;
  let earlyLeaders: number[] = [];
  let earlyLast: number[] = [];
  let beforeFinal: number[] = [];
  while (state.phase !== 'over') {
    // Lepszy gracz trafia częściej, ale trafianie i wygrywanie to nie to samo.
    const buys = bots.map((bot, id) => botBuy(bot, state, id));
    shop(state, buys, bots.map((bot, id) => botBet(bot, state, id, buys[id]!)));
    bump('zakłady', state.bets.filter((on) => on >= 0).length);
    for (const e of state.events) if (e.type === 'buy') bought.set(e.buy.what, (bought.get(e.buy.what) ?? 0) + 1);
    if (state.round > 1) shoppers += state.players.filter((p) => shopFor(state, p.id) >= 0).length / players;
    const hits = strengths.map((s) => ({ hits: Math.floor(nextRandom(luck) * 4 * Math.sqrt(s) + nextRandom(luck) * 3), falls: Math.floor(nextRandom(luck) * 6), hats: state.minigame ? 0 : Math.floor(nextRandom(luck) * 5) }));
    applyResult(state, { ...randomResult(luck, strengths.map((s, id) => s * oddsOf(state.kits[id]))), tally: hits });
    if (state.places[0] === 1) minigameWins++;
    bump('trafione zakłady', state.players.filter((p) => p.income.bet).length);
    const orders = finalOrders(bots, state, botPlans(bots, state));
    const round = state.round;
    const [landBefore, powerBefore] = [sizes(state), powers(state)];
    for (const p of state.players) {
      const row = tasks.get(p.task!.key) ?? { given: 0, done: 0 };
      if (p.task!.since === round) row.given++;
      tasks.set(p.task!.key, row);
      growth[round - 1]!.income += p.income.total / players;
    }
    for (const o of orders) bump('rozkazy', o.length);
    resolve(state, orders);
    bots.forEach((bot, id) => remember(bot, state, id));
    for (const e of state.events) {
      if (e.type === 'build') bump(e.what);
      if (e.type === 'recruit') bump(e.unit, e.n);
      if (e.type === 'move') bump('przerzuty');
      if (e.type === 'shell') bump(e.fort ? 'zburzone mury' : e.killed ? 'trafione ostrzały' : 'puste ostrzały');
      if (e.type === 'spy') bump('szpiedzy');
      if (e.type === 'task') tasks.get(e.task.key)!.done++;
      if (e.type !== 'battle') continue;
      sum.steps++;
      bump(e.owner < 0 ? 'niczyje' : e.won ? (unitsOf(e.met) || e.fort ? 'zdobyte' : 'puste') : 'odparte');
    }
    const row = growth[round - 1]!;
    state.players.forEach((p) => {
      row.army += armyOf(state, p.id) / players;
      row.tanks += state.land.reduce((n, l) => n + (l.owner === p.id ? l.tanks : 0), 0) / players;
      row.money += p.money / players;
    });
    const land = state.history[round - 1]!;
    row.power += Math.max(...land) - land.reduce((a, b) => a + b, 0) / players;
    const now = sizes(state);
    sum.alone += now.filter((n) => n === 1).length;
    state.places.forEach((place, id) => {
      const at = kept[place - 1]!;
      at.rounds++;
      at.land += now[id]! - landBefore[id]!;
      at.power += land[id]! - powerBefore[id]!;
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
      sum.neutral += state.land.filter((l) => l.owner < 0).length;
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
  sum.best += winner.total;
  sum.worst += table[table.length - 1]!.total;
  for (const key of Object.keys(parts) as (keyof typeof parts)[]) parts[key] += table.reduce((n, r) => n + r[key], 0) / players;
  sum.bestLand += Math.max(...sizes(state));
  sum.worstLand += Math.min(...sizes(state));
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
console.log(`${campaigns} kampanii, ${players} graczy, siły ${strengths.join(' ')}, spryt pierwszego ${values['first-wits']}${values.style ? `, styl ${values.style}` : ''}`);
console.log(`pierwszy gracz: wygrywa ${share(minigameWins, rounds)} minigier i ${share(wins[0]!, campaigns)} kampanii`);
console.log(`wygrane kampanie według gracza: ${wins.map((w) => share(w, campaigns)).join(' ')}`);
console.log(`samodzielny lider po ${EARLY} rundach wygrywa: ${share(early, sole)} (samodzielny lider jest w ${share(sole, campaigns)} kampanii)`);
console.log(`ostatni po ${EARLY} rundach: wygrywa ktoś z nich w ${share(lastWins, campaigns)} (przy samym losie byłoby ${share(lastWinShare, campaigns)}), górna połowa ${share(lastTopHalf, campaigns)}`);
console.log(`ostatnia runda zmienia zwycięzcę: ${share(finalFlip, campaigns)}`);
console.log(`zmiany samodzielnego lidera na kampanię: ${per(sum.leadChanges)}`);
console.log(`potęga zwycięzcy / ostatniego: ${per(sum.best)} / ${per(sum.worst)}, najwięcej i najmniej ziemi: ${per(sum.bestLand)} / ${per(sum.worstLand)}, remis o zwycięstwo: ${share(ties, campaigns)}`);
console.log(`z czego jest potęga, średnio: ${Object.entries(parts).map(([key, n]) => `${key} ${per(n)}`).join(', ')}`);
console.log(`niczyje prowincje po ${EARLY} rundach: ${per(sum.neutral)}, sama stolica zostaje w ${share(sum.alone, rounds * players)} rund gracza`);
console.log(`na rundę: bitew ${(sum.steps / rounds).toFixed(1)}; ${Object.entries(tally).map(([key, n]) => `${key} ${(n / rounds).toFixed(2)}`).join(', ')}`);
console.log(`runda po rundzie, armia (czołgi) pieniądze dochód przewaga lidera: ${growth.map((g) => `${per(g.army)} (${per(g.tanks)}) ${per(g.money)} zł +${per(g.income)} ^${per(g.power, 0)}`).join(' | ')}`);
console.log(`zadania, dane i wykonane na wojnę: ${[...tasks].map(([key, t]) => `${key} ${per(t.given)}/${per(t.done)}`).join(', ')}`);
console.log(`według miejsca w minigrze, przyrost ziemi i potęgi w rundzie: ${kept.map((k) => `${(k.land / k.rounds).toFixed(2)}/${(k.power / k.rounds).toFixed(1)}`).join('  ')}`);
if (values.map) console.log(`wygrane według stolicy: ${[...winsByCapital].sort((a, b) => a[0] - b[0]).map(([key, r]) => `${key} ${share(r.won, r.played)}`).join('  ')}`);
else {
  const { first, count } = mapsFor(sizeFor(players));
  console.log(`mapy: ${first}–${first + count - 1}, po jednej sprawdza --map`);
}
console.log(`medale zmieniają zwycięzcę w ${share(flipped, campaigns)} wojen, a w ${share(swept, campaigns)} wszystkie złote bierze jedna osoba`);
console.log(`medale na wojnę: ${[...given].map(([medal, n]) => `${medal} ${(n / campaigns).toFixed(2)}`).join(', ')}`);
console.log(`sklepy: dojście ma ${share(shoppers, campaigns * (CAMPAIGN.rounds - 1))} graczy, zakupy na rundę: ${[...bought].map(([what, n]) => `${what} ${(n / rounds).toFixed(2)}`).join(', ')}, zostaje pieniędzy ${per(left)}`);

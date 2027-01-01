// Szuka map prowincji, na których każda stolica ma podobne szanse, i dopisuje je do src/campaign/data/maps.ts.
// Użycie: node scripts/find-maps.ts --size 0 --from 1 --to 2000 --out plik.json. Kilka zakresów może iść naraz.
// `--size` to miejsce w `LANDS`: 0 jest dla 5–8 graczy, 1 dla 9–12, a 2 dla 13–16, a 3 dla 3–4.
// Potem: node scripts/find-maps.ts --size 0 --write a.json b.json. Zastępuje tylko mapy tej wielkości.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { LANDS } from '../src/campaign/data/map.ts';
import { ATLAS, type MapEntry } from '../src/campaign/data/maps.ts';
import { botBuy, botOrders, createCampaignBot, remember } from '../src/campaign/sim/bots.ts';
import { applyResult, createCampaign, ranking, resolve, shop } from '../src/campaign/sim/campaign.ts';
import { bordersOf, codeOf, draw, mapsFor } from '../src/campaign/sim/map.ts';
import { oddsOf, randomResult } from '../src/campaign/sim/minigame.ts';
import { nextRandom } from '../src/sim/rng.ts';

const { values, positionals } = parseArgs({
  options: { size: { type: 'string', default: '0' }, from: { type: 'string', default: '1' }, to: { type: 'string', default: '100' }, out: { type: 'string' }, write: { type: 'boolean' } },
  allowPositionals: true,
});

const size = Number(values.size);
const LAND = LANDS[size]!;
const [LEAST, MOST] = LAND.players;
/**
 * O ile najwyżej częściej i rzadziej niż po równo może wygrywać stolica, a dalej ile wojen idzie na pierwsze sito i ile na ostateczne sprawdzenie.
 * Im więcej graczy, tym rzadziej każdy wygrywa i tym więcej w wyniku czystego losu, więc sito jest luźniejsze.
 * Stolice i tak rozdaje los, więc nierówna mapa nikomu stale nie pomaga.
 */
const { most: RICH, least: POOR, odd: ODD, trial: TRIAL, proof: PROOF, tries: TRIES } = [
  { most: 1.32, least: 0.68, odd: 0.62, trial: 240, proof: 1400, tries: 5 },
  { most: 1.6, least: 0.45, odd: 0.95, trial: 180, proof: 800, tries: 4 },
  { most: 1.7, least: 0.38, odd: 1.1, trial: 180, proof: 800, tries: 4 },
  { most: 1.2, least: 0.8, odd: 0.3, trial: 200, proof: 900, tries: 4 },
][size]!;
const entries = ATLAS[size] as MapEntry[];

/** Jak często wygrywa która stolica, w porównaniu z równym podziałem. */
function chances(entry: MapEntry, players: number, wars: number, seed: number): number[] {
  entries.push(entry);
  const map = mapsFor(size).first + (entries.length - 1) * 4;
  const wins = new Map<number, number>();
  for (let c = 0; c < wars; c++) {
    const state = createCampaign(players, seed + c * 7919, map);
    if (!c) for (const p of state.players) wins.set(p.capital, 0);
    const luck = { rng: seed + c * 104729 };
    const bots = state.players.map((p) => createCampaignBot(seed + c * 15485863 + p.id * 31));
    while (state.phase !== 'over') {
      shop(state, bots.map((bot, id) => botBuy(bot, state, id)));
      applyResult(state, randomResult(luck, state.kits.map((kit) => oddsOf(kit))));
      resolve(state, bots.map((bot, id) => botOrders(bot, state, id)));
      bots.forEach((bot, id) => remember(bot, state, id));
    }
    const winner = state.players[ranking(state)[0]!.player]!.capital;
    wins.set(winner, wins.get(winner)! + 1);
  }
  return [...wins.values()].map((n) => (n / wars) * players);
}

const spread = (all: readonly number[]): number => Math.max(...all.map((n) => Math.abs(n - 1)));

/** Zestawy stolic daleko od siebie i z podobną ilością ziemi, a do każdego trzy sklepy, do których wszyscy mają podobnie. */
function proposals(random: { rng: number }, next: readonly number[][], players: number): { seats: number[]; shops: number[] }[] {
  const all = next.map((_, from) => {
    const steps = next.map(() => 99);
    steps[from] = 0;
    const queue = [from];
    for (const a of queue) for (const b of next[a]!) if (steps[b] === 99) queue.push(((steps[b] = steps[a]! + 1), b));
    return steps;
  });
  const found: { seats: number[]; odd: number }[] = [];
  const n = LAND.provinces;
  for (let i = 0; i < 2500; i++) {
    const seats: number[] = [];
    for (let t = 0; t < 40 && seats.length < players; t++) {
      const id = Math.floor(nextRandom(random) * n);
      if (next[id]!.length >= 3 && seats.every((s) => all[s]![id]! >= 2)) seats.push(id);
    }
    if (seats.length < players) continue;
    const share = seats.map(() => 0);
    const ring = seats.map(() => 0);
    for (let p = 0; p < n; p++) {
      const steps = seats.map((s) => all[s]![p]!);
      const near = Math.min(...steps);
      const rivals = steps.filter((d) => d === near).length;
      steps.forEach((d, k) => {
        if (d === near) share[k]! += 1 / rivals;
        if (d === 1) ring[k]! += 1 / steps.filter((o) => o === 1).length;
      });
    }
    const gap = (list: number[]) => Math.max(...list) - Math.min(...list);
    const crowd = seats.map((s) => seats.reduce((sum, o) => sum + (o === s ? 0 : 1 / all[s]![o]!), 0));
    found.push({ seats, odd: gap(share) + 0.7 * gap(ring) + 1.5 * gap(crowd) });
  }
  found.sort((a, b) => a.odd - b.odd);
  return found.slice(0, TRIES).map(({ seats }) => {
    let shops: number[] = [];
    let odd = Infinity;
    for (let i = 0; i < 500; i++) {
      const set: number[] = [];
      for (let t = 0; t < 30 && set.length < 3; t++) {
        const id = Math.floor(nextRandom(random) * n);
        if (!seats.includes(id) && set.every((s) => all[s]![id]! >= 3)) set.push(id);
      }
      if (set.length < 3) continue;
      const steps = seats.map((s) => Math.min(...set.map((id) => all[s]![id]!)));
      // Sklep za płotem stolicy to prezent, więc niech ma go jak najmniej osób.
      const value = steps.reduce((sum, d) => sum + (d === 1 ? 3 : d), 0) + 3 * (Math.max(...steps) - Math.min(...steps));
      if (value < odd) [shops, odd] = [set, value];
    }
    return { seats: seats.sort((a, b) => a - b), shops: shops.sort((a, b) => a - b) };
  }).filter((p) => p.shops.length === 3);
}

/** Dla każdej liczby graczy najrówniejszy zestaw albo null, gdy na tej mapie się nie da. */
function find(seed: number): MapEntry | null {
  const layout = draw(seed, size);
  if (!layout) return null;
  const next = bordersOf(layout, size);
  const random = { rng: seed * 31 + 7 };
  let [seats, shops] = ['', ''];
  // Od największej liczby, bo tam najtrudniej o równe szanse.
  for (let players = MOST; players >= LEAST; players--) {
    const pack = (p: { seats: number[]; shops: number[] }): MapEntry => {
      let before = 0;
      for (let n = LEAST; n < players; n++) before += n;
      return [seed, '0'.repeat(before) + p.seats.map(codeOf).join(''), '000'.repeat(players - LEAST) + p.shops.map(codeOf).join('')];
    };
    const tried = proposals(random, next, players).map((p) => ({ p, odd: spread(chances(pack(p), players, TRIAL, 11)) })).sort((a, b) => a.odd - b.odd);
    const good = tried.slice(0, 2).find(({ p, odd }) => {
      if (odd > ODD) return false;
      const proof = chances(pack(p), players, PROOF, 900007);
      return Math.max(...proof) < RICH && Math.min(...proof) > POOR;
    });
    if (!good) {
      console.log(`ziarno ${seed}: przy ${players} graczach nierówno, najlepiej ${tried[0]?.odd.toFixed(2) ?? 'brak miejsca'}`);
      return null;
    }
    seats = good.p.seats.map(codeOf).join('') + seats;
    shops = good.p.shops.map(codeOf).join('') + shops;
  }
  return [seed, seats, shops];
}

const FILE = 'src/campaign/data/maps.ts';
if (values.write) {
  const all = [...new Map(positionals.flatMap((file) => JSON.parse(readFileSync(file, 'utf8')) as MapEntry[]).map((e) => [e[0], e])).values()].sort((a, b) => a[0] - b[0]);
  const NAME = 'export const ATLAS: readonly (readonly MapEntry[])[] = [';
  const head = readFileSync(FILE, 'utf8').split(NAME)[0]!;
  const list = (maps: readonly MapEntry[]) => `[\n${maps.map(([seed, seats, shops]) => `  [${seed}, '${seats}', '${shops}'],\n`).join('')}]`;
  writeFileSync(FILE, `${head}${NAME}${ATLAS.map((maps, i) => list(i === size ? all : maps)).join(', ')}];\n`);
  console.log(`zapisane mapy: ${all.length}`);
} else {
  const good: MapEntry[] = [];
  let drawn = 0;
  for (let seed = Number(values.from); seed <= Number(values.to); seed++) {
    if (draw(seed, size)) drawn++;
    const entry = find(seed);
    if (!entry) continue;
    good.push(entry);
    if (values.out) writeFileSync(values.out, JSON.stringify(good));
  }
  console.log(`ziarna ${values.from}–${values.to}: ładnych ${drawn}, równych ${good.length}`);
}

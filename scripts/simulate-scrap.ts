import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/scrap/data/bots.ts';
import { COMBOS, combosOf, PARTS, SLOTS } from '../src/scrap/data/parts.ts';
import { botInput, createBot } from '../src/scrap/sim/bots.ts';
import { createScrap, placesOf, step } from '../src/scrap/sim/scrap.ts';

// Wojna złomów samymi botami: node scripts/simulate-scrap.ts --games 200 --players 8 --first hard
// Dla każdej części i połączenia liczy, ile punktów w bitwie daje ponad średnią stołu i jak często wygrywa bitwę.
const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, first: { type: 'string', default: 'normal' }, rest: { type: 'string', default: 'normal' }, seed: { type: 'string', default: '1' },
  },
});
const games = Number(values.games);
const n = Number(values.players);

type Row = { used: number; won: number; points: number; lived: number };
const empty = (): Row => ({ used: 0, won: 0, points: 0, lived: 0 });
const parts = PARTS.map((list) => list.map(empty));
const combos = COMBOS.map(empty);
const all = empty();
const causes: Record<string, number> = {};
const cost: Record<string, number> = {};
let [pressed, barrels] = [0, 0];
let [wins, place, seconds, flips, torn, wrecks, crushed, fights] = [0, 0, 0, 0, 0, 0, 0, 0];
const first = empty();
let [stalls, ran, dark] = [0, 0, 0];
const stalledAt: number[] = [];
const choked: Record<string, number> = {};

for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createScrap(n, seed);
  const bots = state.players.map((_, i) => createBot(BOT_SKILLS[i ? values.rest! : values.first!]!, seed * 31 + i * 977));
  let before = state.players.map(() => 0);
  let began = 0;
  let last: Record<number, string> = {};
  while (state.phase !== 'over') {
    const hp = state.players.map((p) => p.hp);
    step(state, bots.map((bot, i) => botInput(bot, state, i)));
    if (state.phase === 'fight') {
      const struck = state.players.map(() => 0);
      for (const e of state.events) if (e.type === 'hit') struck[e.player]! += e.damage;
      state.players.forEach((p, i) => (cost['po trochu'] = (cost['po trochu'] ?? 0) + Math.max(0, hp[i]! - p.hp - struck[i]!)));
    }
    for (const e of state.events) {
      if (e.type === 'start') {
        began = state.tick;
        before = state.players.map((p) => p.points);
        last = {};
      }
      if (e.type === 'hit') {
        last[e.player] = e.cause;
        cost[e.cause] = (cost[e.cause] ?? 0) + e.damage;
      }
      if (e.type === 'flip') flips++;
      if (e.type === 'stall') {
        stalls++;
        stalledAt[e.player] = state.tick;
        const blow = state.events.filter((o) => o.type === 'hit' && o.player === e.player).at(-1);
        const why = blow?.type === 'hit' ? blow.cause : 'prąd';
        choked[why] = (choked[why] ?? 0) + 1;
      }
      if (e.type === 'running') {
        ran++;
        dark += state.tick - (stalledAt[e.player] ?? state.tick);
      }
      if (e.type === 'machine') pressed++;
      if (e.type === 'boom' && e.what === 'barrel') barrels++;
      if (e.type === 'tear') torn++;
      if (e.type === 'wreck') {
        wrecks++;
        const why = last[e.player] ?? '?';
        causes[why] = (causes[why] ?? 0) + 1;
      }
      if (e.type === 'rest') {
        fights++;
        seconds += (state.tick - began) / 60;
        const earned = state.players.map((p, i) => p.points - before[i]!);
        const mean = earned.reduce((a, b) => a + b, 0) / n;
        const best = Math.max(...earned);
        const winners = earned.filter((x) => x === best).length;
        state.players.forEach((p, i) => {
          const rows = [all, ...p.car.map((part, slot) => parts[slot]![part]!), ...combosOf(p.car).map((combo) => combos[COMBOS.indexOf(combo)]!)];
          if (!i) rows.push(first);
          for (const row of rows) {
            row.used++;
            row.points += earned[i]! - mean;
            row.won += earned[i] === best ? 1 / winners : 0;
            row.lived += Number(p.how === 'drive');
          }
        });
      }
    }
  }
  const places = placesOf(state);
  wins += places[0] === 1 ? 1 / places.filter((x) => x === 1).length : 0;
  place += places[0]!;
  for (const p of state.players) crushed += p.crushed;
}

const show = (name: string, row: Row) => `  ${name.padEnd(24)} ${String(row.used).padStart(5)} razy, wygrywa bitwę ${((row.won / row.used) * n).toFixed(2).padStart(5)}× po równo, punkty ${(row.points / row.used).toFixed(2).padStart(5)}, dożywa ${Math.round((row.lived / row.used) * 100)}%`;
console.log(`${values.first} na ${n} graczy, ${games} partii: wygrywa ${((wins / games) * 100).toFixed(1)}%, średnie miejsce ${(place / games).toFixed(2)}, dożywa końca bitwy ${Math.round((first.lived / first.used) * 100)}%`);
console.log(`Bitwa trwa ${(seconds / fights).toFixed(1)} s, a w niej: wraków ${(wrecks / fights).toFixed(1)}, oderwanych części ${(torn / fights).toFixed(1)}, przewrotek ${(flips / fights).toFixed(1)}, trafień z dźwigu ${(crushed / fights).toFixed(1)}, uruchomionych maszyn ${(pressed / fights).toFixed(1)}, wybuchów beczek ${(barrels / fights).toFixed(1)}`);
PARTS.forEach((list, slot) => console.log([SLOTS[slot], ...list.flatMap((part, i) => (parts[slot]![i]!.used ? [show(part.name, parts[slot]![i]!)] : []))].join('\n')));
console.log(['Połączenia', ...COMBOS.flatMap((combo, i) => (combos[i]!.used ? [show(combo.name, combos[i]!)] : []))].join('\n'));
const share = (from: Record<string, number>) => Object.entries(from).sort((a, b) => b[1] - a[1]).map(([name, v]) => `${name} ${Math.round((v / Object.values(from).reduce((a, b) => a + b, 0)) * 100)}%`).join(', ');
console.log(`Obrażenia: ${share(cost)}\nOstatni cios: ${share(causes)}`);
console.log(`Silnik gaśnie ${(stalls / fights / n).toFixed(1)} razy na auto i bitwę i stoi ${(dark / Math.max(1, ran) / 60).toFixed(1)} s: ${share(choked)}`);

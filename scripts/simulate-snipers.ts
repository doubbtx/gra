// Rozgrywa Zawody snajperskie samymi botami bez przeglądarki i wypisuje, jak wyglądają.
// Użycie: node scripts/simulate-snipers.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first near: strzela tylko do najbliższego rzędu. far: tylko do najdalszego. calm: udaje, że nie ma wiatru. spite: strzela tylko na złość.
// stiff: nie uczy się broni i nie poprawia po pudle. --gun 3: tylko ta broń, i w pierwszej, i w drugiej połowie.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/snipers/data/bots.ts';
import { GUNS } from '../src/snipers/data/guns.ts';
import { RULES } from '../src/snipers/data/rules.ts';
import { botInput, createBot, type BotSkill } from '../src/snipers/sim/bots.ts';
import { createSnipers, placesOf, step } from '../src/snipers/sim/snipers.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' }, gun: { type: 'string' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const kinds: Record<string, BotSkill> = { ...BOT_SKILLS, near: others, far: others, calm: others, spite: { ...others, spite: 9 }, stiff: { ...others, learn: 1 } };
for (const name of [values.skill, first]) if (!(name in kinds)) throw new Error(`Nieznany poziom: ${name}`);
/** Do czego wolno strzelać pierwszemu graczowi. */
const only: Record<string, (row: number) => boolean> = { near: (row) => row === 0, far: (row) => row === 4 };

const wins = new Array<number>(players).fill(0);
const hits: Record<string, number> = {};
const aimed: Record<string, number> = {};
const guns = GUNS.map(() => ({ games: 0, shots: 0, hits: 0, points: 0 }));
const total = { shots: 0, winner: 0, last: 0, shared: 0, cow: 0, smoke: 0, cows: 0, gold: 0, goldAfter: 0, leaderLost: 0, place: 0, points: 0 };
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createSnipers(players, seed);
  if (values.gun) state.guns = state.guns.map((held) => ({ ...held, gun: Number(values.gun) }));
  for (const { gun } of state.guns) guns[gun]!.games++;
  const minds = state.players.map((_, id) => createBot(id ? others : kinds[first]!, seed + id * 31 + 5));
  let leader = -1;
  let goldAt = 0;
  while (state.phase !== 'over') {
    const inputs = minds.map((mind, id) => {
      const seen = id || (!only[first] && first !== 'calm') ? state : { ...state, wind: first === 'calm' ? { ...state.wind, now: 0 } : state.wind, targets: state.targets.map((t) => (only[first]?.(t.row) ?? true ? t : { ...t, upAt: 1e9 })) };
      return botInput(mind, seen, id);
    });
    step(state, inputs);
    inputs.forEach((input, id) => {
      if (!input.fire || !state.events.some((e) => e.type === 'shot' && e.player === id)) return;
      const { kind } = state.targets[minds[id]!.target]!;
      const name = state.targets[minds[id]!.target]!.cart ? `${kind} na wózku` : kind;
      aimed[name] = (aimed[name] ?? 0) + 1;
    });
    const held = guns[state.guns[state.slot]!.gun]!;
    for (const e of state.events) {
      if (e.type === 'shot') held.shots++;
      if (e.type === 'hit') (held.hits++, (held.points += e.points));
      if (e.type === 'hit') {
        const name = state.targets[e.target]!.cart ? `${e.kind} na wózku` : e.kind;
        hits[name] = (hits[name] ?? 0) + 1;
      }
      if (e.type === 'hit' && e.kind === 'gold') (total.gold++, (total.goldAfter += state.tick - goldAt));
      if (e.type === 'gold') {
        goldAt = state.tick;
        leader = placesOf(state).indexOf(1);
      }
      if (e.type === 'cow' || e.type === 'smoke' || e.type === 'cows') total[e.type]++;
    }
  }
  const places = placesOf(state);
  const winners = places.flatMap((place, id) => (place === 1 ? [id] : []));
  for (const id of winners) wins[id]! += 1 / winners.length;
  if (winners.length > 1) total.shared++;
  if (!winners.includes(leader)) total.leaderLost++;
  const points = state.players.map((p) => p.points).sort((a, b) => b - a);
  total.winner += points[0]!;
  total.last += points.at(-1)!;
  total.shots += state.players.reduce((sum, p) => sum + p.shots, 0);
  total.place += places[0]!;
  total.points += state.players[0]!.points;
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const mean = (sum: number, count = games) => (sum / count).toFixed(1);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`strzałów na gracza: ${mean(total.shots, games * players)}`);
for (const kind of [...RULES.rows.flatMap((r) => (r.cart ? [r.kind, `${r.kind} na wózku`] : [r.kind])), 'gold', 'barrel', 'bell']) console.log(`${kind.padEnd(17)} strzałów na grę ${mean(aimed[kind] ?? 0).padStart(5)}, trafień ${mean(hits[kind] ?? 0).padStart(5)}, celnych ${share(hits[kind] ?? 0, aimed[kind] ?? 0)}`);
console.log(`na grę: dym ${mean(total.smoke)}, krowy ${mean(total.cows)}, trafione krowy ${mean(total.cow)}, złoty krasnal pada w ${share(total.gold, games)} po ${mean(total.goldAfter / 60, Math.max(1, total.gold))} s`);
console.log(`punkty zwycięzcy / ostatniego: ${mean(total.winner)} / ${mean(total.last)}, wspólne pierwsze miejsce ${share(total.shared, games)}, lider na 20 s przed końcem przegrywa ${share(total.leaderLost, games)}`);
console.log(`wygrane według numeru gracza: ${wins.map((w) => share(w, games)).join(' ')}`);
console.log(`pierwszy gracz: wygrywa ${share(wins[0]!, games)}, średnie miejsce ${mean(total.place)}, punkty ${mean(total.points)}`);
GUNS.forEach(({ name }, i) => {
  const g = guns[i]!;
  if (g.games) console.log(`${name.padEnd(20)} strzałów na gracza ${mean(g.shots, g.games * players).padStart(5)}, celnych ${share(g.hits, g.shots)}, punktów wszystkich razem ${mean(g.points, g.games)}`);
});

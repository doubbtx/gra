// Rozgrywa Nocną wartę samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-survivors.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first still: pierwszy stoi w miejscu. --first random: wybiera karty na chybił trafił.
// --first snitch: zawsze donosi. --first saint: nie donosi nigdy.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/survivors/data/bots.ts';
import { MOOSE, RULES, TICKS_PER_SECOND } from '../src/survivors/data/rules.ts';
import { TEXTS } from '../src/survivors/data/texts.ts';
import { botInput, createBot, type BotSkill } from '../src/survivors/sim/bots.ts';
import { createWatch, placesOf, step } from '../src/survivors/sim/watch.ts';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '200' },
    players: { type: 'string', default: '8' },
    skill: { type: 'string', default: 'normal' },
    first: { type: 'string' },
    seed: { type: 'string', default: '1' },
  },
});
const games = Number(values.games);
const players = Number(values.players);
const seed = Number(values.seed);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const kinds: Record<string, BotSkill> = { ...BOT_SKILLS, still: others, random: { ...others, wise: 0 }, snitch: others, saint: others };
for (const name of [values.skill, first]) if (!(name in kinds)) throw new Error(`Nieznany poziom: ${name}`);

const wins = new Array<number>(players).fill(0);
const sum = { points: 0, winner: 0, last: 0, kills: 0, falls: 0, reports: 0, level: 0, foes: 0, most: 0, ticks: 0, shared: 0, leaderLost: 0, rams: 0, moose: 0, mooseLife: 0 };
const mine = { place: 0, points: 0, kills: 0, falls: 0, reports: 0 };
const gear = { taken: [0, 0, 0, 0, 0, 0], winners: [0, 0, 0, 0, 0, 0] };
const fallsAt = new Array<number>(6).fill(0);
const work: number[] = [];

for (let g = 0; g < games; g++) {
  const state = createWatch(players, seed + g * 7919);
  const minds = state.players.map((_, id) => createBot(id === 0 ? kinds[first]! : others, seed + g * 104729 + id * 31));
  let leaders: number[] = [];
  let mooseSince = 0;
  while (state.phase !== 'over') {
    const inputs = minds.map((mind, id) => botInput(mind, state, id));
    if (first === 'still') Object.assign(inputs[0]!, { moveX: 0, moveY: 0 });
    const i = inputs[0]!;
    const picks = i.pick1 || i.pick2 || i.pick3;
    if (first === 'snitch' && picks) inputs[0] = { ...i, pick1: false, pick2: false, pick3: true };
    if (first === 'saint' && i.pick3) inputs[0] = { ...i, pick1: true, pick3: false };
    const since = performance.now();
    step(state, inputs);
    work.push(performance.now() - since);
    sum.foes += state.foes.x.length;
    sum.most = Math.max(sum.most, state.foes.x.length);
    sum.ticks++;
    if (state.phaseEndsAt - state.tick === 10 * TICKS_PER_SECOND) leaders = placesOf(state).flatMap((p, id) => (p === 1 ? [id] : []));
    for (const e of state.events) {
      if (e.type === 'fall') fallsAt[Math.min(5, Math.floor((6 * (state.tick - RULES.countdownTicks)) / RULES.playTicks))]!++;
      if (e.type === 'ram') sum.rams++;
      if (e.type === 'moose') mooseSince = state.tick;
      if (e.type === 'kill' && e.kind === MOOSE) {
        sum.moose++;
        sum.mooseLife += state.tick - mooseSince;
      }
    }
  }
  const places = placesOf(state);
  const winners = places.flatMap((place, id) => (place === 1 ? [id] : []));
  for (const id of winners) wins[id]! += 1 / winners.length;
  if (winners.length > 1) sum.shared++;
  if (!winners.some((id) => leaders.includes(id))) sum.leaderLost++;
  const points = state.players.map((p) => p.points).sort((a, b) => b - a);
  sum.winner += points[0]!;
  sum.last += points.at(-1)!;
  for (const p of state.players) {
    for (const key of ['points', 'kills', 'falls', 'reports', 'level'] as const) sum[key] += p[key];
    p.gear.forEach((n, i) => (gear.taken[i]! += n));
    if (places[p.id] === 1) p.gear.forEach((n, i) => (gear.winners[i]! += n));
  }
  for (const key of ['points', 'kills', 'falls', 'reports'] as const) mine[key] += state.players[0]![key];
  mine.place += places[0]!;
}

const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const mean = (total: number, count = games) => (total / count).toFixed(1);
const each = games * players;
work.sort((a, b) => a - b);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`na gracza: konserwy ${mean(sum.points, each)}, wrogowie ${mean(sum.kills, each)}, awanse ${mean(sum.level, each)}, donosy ${mean(sum.reports, each)}, upadki ${mean(sum.falls, each)}`);
console.log(`upadki w kolejnych kwadransach minuty: ${fallsAt.map((n) => mean(n)).join(' ')}, staranowani: ${mean(sum.rams)}`);
console.log(`wrogów naraz: średnio ${mean(sum.foes, sum.ticks)}, najwięcej ${sum.most}. Łoś padł ${mean(sum.moose)} raza, średnio po ${mean(sum.mooseLife / TICKS_PER_SECOND, Math.max(1, sum.moose))} s`);
console.log(`konserwy zwycięzcy / ostatniego: ${mean(sum.winner)} / ${mean(sum.last)}`);
console.log(`lider na 10 s przed końcem przegrywa: ${share(sum.leaderLost, games)}, wspólne pierwsze miejsce: ${share(sum.shared, games)}`);
console.log(`ulepszenia na gracza / u zwycięzcy: ${gear.taken.map((n, i) => `${TEXTS.gear[i]!.name} ${mean(n, each)}/${mean(gear.winners[i]!)}`).join(', ')}`);
console.log(`liczenie ticku: średnio ${(work.reduce((a, b) => a + b, 0) / work.length).toFixed(3)} ms, 99% ${work[Math.floor(work.length * 0.99)]!.toFixed(3)} ms`);
console.log(`wygrane według numeru gracza: ${wins.map((w) => share(w, games)).join(' ')}`);
console.log(`pierwszy gracz: wygrywa ${share(wins[0]!, games)}, średnie miejsce ${mean(mine.place)}, konserwy ${mean(mine.points)}, wrogowie ${mean(mine.kills)}, upadki ${mean(mine.falls)}, donosy ${mean(mine.reports)}`);

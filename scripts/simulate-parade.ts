// Rozgrywa Defiladę samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-parade.ts --games 400 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first blind: pierwszy gracz maszeruje jak reszta, ale wskazuje na oślep. --first quiet: nie wskazuje nigdy.
// --kind 1 mierzy lustro, 2 inspekcję, 3 dwa naraz, a 0 zwykłą defiladę. --first clean nigdy nie pisze kredą.
// --first hasty: wskazuje po pierwszej wpadce, nie czeka na drugą. --first frozen: szuka jak reszta, ale nie maszeruje.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/parade/data/bots.ts';
import { RULES, recruitsFor, TICKS_PER_SECOND } from '../src/parade/data/rules.ts';
import { botInput, createBot, type BotSkill } from '../src/parade/sim/bots.ts';
import { createParade, dutyOf, kindsOf, results, step } from '../src/parade/sim/parade.ts';
import type { Kind } from '../src/parade/sim/types.ts';
import type { Difficulty } from '../src/data/bots.ts';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '400' },
    players: { type: 'string', default: '8' },
    skill: { type: 'string', default: 'normal' },
    first: { type: 'string' },
    seed: { type: 'string', default: '1' },
    kind: { type: 'string' },
  },
});
const games = Number(values.games);
const players = Number(values.players);
const seed = Number(values.seed);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const kinds: Record<string, BotSkill> = { ...BOT_SKILLS, blind: { ...others, notice: 0 }, quiet: { ...others, nerve: 1e9 }, hasty: { ...others, nerve: 0.7 }, frozen: { ...others }, clean: { ...others } };
for (const name of [values.skill, first]) if (!(name in kinds)) throw new Error(`Nieznany poziom: ${name}`);

const wins = new Array<number>(players).fill(0);
const perPart = new Array<number>(RULES.parades).fill(0);
const firstScore = { place: 0, points: 0, catches: 0, caught: 0, wrong: 0 };
const total = { catches: 0, caught: 0, wrong: 0, orders: 0, winner: 0, last: 0, shared: 0, leaderLost: 0 };
const odd = { player: 0, recruit: 0 };
const hiccups = { player: 0, recruit: 0 };
const chalk = { written: 0, fooled: 0, caught: 0 };
let quietest = 0;
let quietSum = 0;

for (let g = 0; g < games; g++) {
  const state = createParade(players, seed + g * 7919, values.kind === undefined ? kindsOf(seed + g * 7919) : new Array<Kind>(RULES.parades).fill(Number(values.kind) as Kind));
  const minds = state.players.map((_, id) => createBot(id === 0 ? kinds[first]! : others, seed + g * 104729 + id * 31));
  let lastCatch = RULES.countdownTicks;
  let longest = 0;
  let leaders: number[] = [];
  while (state.phase !== 'over') {
    const inputs = minds.map((mind, id) => botInput(mind, state, { player: id, seat: state.hidden.seats[id]! }));
    if (first === 'blind' && state.phase === 'march' && state.tick >= state.players[0]!.readyAt) inputs[0] = { ...inputs[0]!, aim: (state.tick * 7 + g) % state.recruits.length, point: true };
    if (first === 'clean') inputs[0] = { ...inputs[0]!, write: false };
    if (first === 'frozen') inputs[0] = { ...inputs[0]!, pose: 0 };
    const before = state.recruits.map((r) => r.pose);
    step(state, inputs);
    if (state.chalk) for (const seat of state.hidden.seats) if (seat >= 0 && state.recruits[seat]!.pose !== before[seat] && state.recruits[seat]!.pose !== dutyOf(state, seat).right) chalk.fooled++;
    if (state.phase === 'march' && state.tick === state.order.at + 58) {
      state.recruits.forEach((r, i) => {
        if (r.pose !== dutyOf(state, i).right) odd[state.hidden.seats.includes(i) ? 'player' : 'recruit']++;
      });
    }
    if (state.part === state.kinds.length - 1 && state.phase === 'march' && state.phaseEndsAt - state.tick === 10 * TICKS_PER_SECOND) {
      const { places } = results(state);
      leaders = places.flatMap((p, id) => (p === 1 ? [id] : []));
    }
    for (const e of state.events) {
      if (e.type === 'order') total.orders++;
      if (e.type === 'chalk') chalk.written++;
      if (e.type === 'caught' && state.chalk) chalk.caught++;
      if (e.type === 'hiccup') hiccups[state.hidden.seats.includes(e.recruit) ? 'player' : 'recruit']++;
      if (e.type !== 'caught') continue;
      perPart[state.part]!++;
      longest = Math.max(longest, state.tick - lastCatch);
      lastCatch = state.tick;
    }
  }
  quietest = Math.max(quietest, longest);
  quietSum += longest;
  const { places } = results(state);
  const winners = places.flatMap((place, id) => (place === 1 ? [id] : []));
  for (const id of winners) wins[id]! += 1 / winners.length;
  if (winners.length > 1) total.shared++;
  if (!winners.some((id) => leaders.includes(id))) total.leaderLost++;
  const points = state.players.map((p) => p.points).sort((a, b) => b - a);
  total.winner += points[0]!;
  total.last += points.at(-1)!;
  for (const key of ['catches', 'caught', 'wrong'] as const) {
    for (const p of state.players) total[key] += p[key];
    firstScore[key] += state.players[0]![key];
  }
  firstScore.points += state.players[0]!.points;
  firstScore.place += places[0]!;
}

const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const mean = (sum: number, count = games) => (sum / count).toFixed(1);
const seconds = (t: number) => (t / TICKS_PER_SECOND).toFixed(1);
console.log(`${games} gier, ${players} graczy, ${recruitsFor(players)} rekrutów, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`komendy: ${mean(total.orders)}, złapania w kolejnych defiladach: ${perPart.map((n) => mean(n)).join(' ')}`);
console.log(`na gracza: złapania ${mean(total.catches, games * players)}, wpadki ${mean(total.caught, games * players)}, pomyłki ${mean(total.wrong, games * players)} (trafność ${share(total.catches, total.catches + total.wrong)})`);
console.log(`wyróżnia się sekundę po komendzie: gracze ${mean(odd.player, total.orders)}, rekruci ${mean(odd.recruit, total.orders)} (to gracz w ${share(odd.player, odd.player + odd.recruit)})`);
console.log(`kreda: ${mean(chalk.written)} napisów, na jeden nabiera się ${mean(chalk.fooled, chalk.written)} osób, a wpada ${mean(chalk.caught, chalk.written)}`);
console.log(`czkawkę ma gracz w ${share(hiccups.player, hiccups.player + hiccups.recruit)}`);
console.log(`najdłużej bez złapania: średnio ${seconds(quietSum / games)} s, najgorzej ${seconds(quietest)} s`);
console.log(`punkty zwycięzcy / ostatniego: ${mean(total.winner)} / ${mean(total.last)}`);
console.log(`lider na 10 s przed końcem przegrywa: ${share(total.leaderLost, games)}, wspólne pierwsze miejsce: ${share(total.shared, games)}`);
console.log(`wygrane według numeru gracza: ${wins.map((w) => share(w, games)).join(' ')}`);
console.log(`pierwszy gracz: wygrywa ${share(wins[0]!, games)}, średnie miejsce ${mean(firstScore.place)}, punkty ${mean(firstScore.points)}, złapania ${mean(firstScore.catches)}, wpadki ${mean(firstScore.caught)}, pomyłki ${mean(firstScore.wrong)}`);

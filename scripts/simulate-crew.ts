// Rozgrywa Załogę samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-crew.ts --games 400 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// Z --first parked pierwszy gracz jako kierowca stoi w miejscu, z peaceful nie strzela, a z ghost nie robi nic.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/crew/data/bots.ts';
import { TICKS_PER_SECOND } from '../src/crew/data/rules.ts';
import { botInput, createBot, type BotSkill } from '../src/crew/sim/bots.ts';
import { createCrew, damages, IDLE_INPUT, isDown, isLoaded, placesOf, seatOf, step } from '../src/crew/sim/crew.ts';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '400' },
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
const LAZY = ['parked', 'peaceful', 'ghost'];
const skillOf = (name: string): BotSkill => {
  if (LAZY.includes(name)) return BOT_SKILLS.normal;
  if (!(name in BOT_SKILLS)) throw new Error(`Nieznany poziom: ${name}`);
  return BOT_SKILLS[name as keyof typeof BOT_SKILLS];
};

const counts: Record<string, number> = {};
const add = (name: string, by = 1) => (counts[name] = (counts[name] ?? 0) + by);
let wins = 0;
let shared = 0;
let places = 0;
let ticks = 0;
let down = 0;
let blind = 0;
let dry = 0;
let ready = 0;
let range = 0;
const points = { first: 0, last: 0, middle: 0 };
const longest: number[] = [];
const bill: Record<string, number> = {};

for (let g = 0; g < games; g++) {
  const state = createCrew(players, seed + g * 7919);
  const minds = state.players.map((_, id) => createBot(skillOf(id === 0 ? first : values.skill), seed + g * 104729 + id * 31));
  // Cisza w czołgu: jak długo ani nikogo nie trafił, ani sam nie oberwał.
  let quiet = state.tanks.map(() => 0);
  let worst = 0;
  while (state.phase !== 'over') {
    const inputs = minds.map((mind, id) => botInput(mind, state, id));
    if (LAZY.includes(first) && state.phase === 'play') {
      const { role } = seatOf(state, 0);
      if (first === 'ghost' || (first === 'parked') === (role === 'driver')) inputs[0] = IDLE_INPUT;
    }
    step(state, inputs);
    if (state.phase === 'play') {
      ticks++;
      state.tanks.forEach((t, i) => {
        if (isDown(state, t)) down++;
        if (!t.ammo) dry++;
        if (isLoaded(state, i)) ready++;
        worst = Math.max(worst, ++quiet[i]!);
      });
    }
    for (const e of state.events) {
      add(e.type);
      if (e.type === 'seats') quiet = quiet.map(() => 0);
      if (e.type === 'hit') {
        quiet[e.tank] = quiet[e.by] = 0;
        add(e.ram ? 'taran' : 'pocisk', e.plates);
        if (!e.ram) {
          add('trafienia');
          range += Math.hypot(state.tanks[e.by]!.x - e.x, state.tanks[e.by]!.y - e.y);
        }
        if (e.rear) add('w tył');
      }
      if (e.type === 'crate') add(`skrzynia ${e.kind}`);
    }
  }
  const place = placesOf(state);
  places += place[0]!;
  if (place[0] === 1) wins++;
  if (place.filter((p) => p === 1).length > 1) shared++;
  const sorted = state.players.map((p) => p.points).sort((a, b) => b - a);
  points.first += sorted[0]!;
  points.last += sorted.at(-1)!;
  points.middle += sorted[Math.floor(players / 2)]!;
  longest.push(worst);
  for (const [key, count] of Object.entries(damages(state))) bill[key] = (bill[key] ?? 0) + count;
  blind = Math.max(blind, worst);
}

const per = (name: string) => ((counts[name] ?? 0) / games).toFixed(1);
const percent = (part: number, whole: number) => `${((100 * part) / whole).toFixed(1)}%`;
longest.sort((a, b) => a - b);
console.log(`Załoga: ${games} partii, graczy ${players}, pierwszy ${first}, reszta ${values.skill}`);
console.log(`pierwszy gracz: wygrywa ${percent(wins, games)}, średnie miejsce ${(places / games).toFixed(2)}, wspólne pierwsze miejsce ${percent(shared, games)}`);
console.log(`punkty: pierwszy ${(points.first / games).toFixed(1)}, środek ${(points.middle / games).toFixed(1)}, ostatni ${(points.last / games).toFixed(1)}`);
console.log(`na partię: strzały ${per('shot')}, celne ${percent(counts.trafienia ?? 0, counts.shot ?? 1)}, średnio z ${(range / (counts.trafienia ?? 1)).toFixed(0)} m, blachy z pocisków ${per('pocisk')}, z tarana ${per('taran')}, w tył ${per('w tył')}, rozbite czołgi ${per('wreck')}, odbite ${per('ping')}`);
console.log(`zrywy ${per('boost')}, zderzenia ${per('bump')}, skrzynie z amunicją ${per('skrzynia ammo')}, z naprawą ${per('skrzynia repair')}`);
console.log(`czołg rozbity ${percent(down, ticks * Math.max(3, Math.ceil(players / 2)))} czasu, bez pocisków ${percent(dry, ticks * Math.max(3, Math.ceil(players / 2)))}, nabity ${percent(ready, ticks * Math.max(3, Math.ceil(players / 2)))}`);
console.log(`najdłuższa cisza w czołgu: zwykle ${(longest[Math.floor(games / 2)]! / TICKS_PER_SECOND).toFixed(0)} s, w co dziesiątej partii ${(longest[Math.floor(games * 0.9)]! / TICKS_PER_SECOND).toFixed(0)} s`);
console.log(`rachunek: ${Object.entries(bill).map(([key, count]) => `${key} ${(count / games).toFixed(0)}`).join(', ')}`);

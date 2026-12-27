// Rozgrywa Zamianę samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-swap.ts --games 400 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --hall 1 mierzy dach koszar, a 0 salę balową.
// Z --first stayer pierwszy gracz nigdy nie rzuca czapką. Ma wyraźnie przegrywać.
import { parseArgs } from 'node:util';
import { BOT_SKILLS, HARD_STAYER, STAYER } from '../src/swap/data/bots.ts';
import { HALLS } from '../src/swap/data/hall.ts';
import { TICKS_PER_SECOND } from '../src/swap/data/rules.ts';
import { WEAPONS } from '../src/swap/data/weapons.ts';
import { botInput, createBot } from '../src/swap/sim/bots.ts';
import { createBrawl, gone, results, step } from '../src/swap/sim/brawl.ts';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '400' },
    players: { type: 'string', default: '8' },
    skill: { type: 'string', default: 'normal' },
    first: { type: 'string' },
    seed: { type: 'string', default: '1' },
    hall: { type: 'string', default: '0' },
  },
});
const games = Number(values.games);
const players = Number(values.players);
const seed = Number(values.seed);
const hall = HALLS[Number(values.hall)]!;
const firstSkill = values.first ?? values.skill;
const SKILLS = { ...BOT_SKILLS, stayer: STAYER, hardstayer: HARD_STAYER };
const skillOf = (name: string) => {
  if (!(name in SKILLS)) throw new Error(`Nieznany poziom: ${name}`);
  return SKILLS[name as keyof typeof SKILLS];
};
const skills = Array.from({ length: players }, (_, id) => skillOf(id === 0 ? firstSkill : values.skill));

const wins = new Array<number>(players).fill(0);
const counts: Record<string, number> = {};
const add = (name: string, by = 1) => (counts[name] = (counts[name] ?? 0) + by);
const arms = WEAPONS.map(() => ({ held: 0, hits: 0, points: 0, downs: 0, places: 0, starts: 0 }));
const longest: number[] = [];
const winnerPoints: number[] = [];
let ticks = 0;
let away = 0;
let shared = 0;
let leaderLost = 0;
let firstPlaces = 0;
let lastPoints = 0;
let rescued = 0;

for (let g = 0; g < games; g++) {
  const state = createBrawl(hall, players, seed + g * 7919);
  const minds = state.players.map((p) => createBot(skills[p.id]!, seed + g * 104729 + p.id * 31));
  // Cisza wokół gracza: jak długo ani nikogo nie trafił, ani sam nie oberwał.
  const quiet = new Array<number>(players).fill(0);
  const worst = new Array<number>(players).fill(0);
  let leaders: number[] = [];
  let saves = 0;
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id, hall)), hall);
    if (state.phase === 'play') {
      ticks++;
      for (const p of state.players) {
        const body = state.bodies[p.body]!;
        if (gone(state, body)) away++;
        else arms[body.weapon]!.held++;
        worst[p.id] = Math.max(worst[p.id]!, ++quiet[p.id]!);
      }
      if (state.phaseEndsAt - state.tick === 15 * TICKS_PER_SECOND) {
        const top = Math.max(...state.players.map((p) => p.points));
        leaders = state.players.filter((p) => p.points === top).map((p) => p.id);
      }
    }
    for (const e of state.events) {
      add(e.type);
      if (e.type === 'hit') {
        arms[e.weapon]!.hits++;
        quiet[e.player] = quiet[e.victim] = 0;
      }
      if (e.type === 'knockout' || e.type === 'out') {
        if (e.player < 0) add('jumped');
        else {
          arms[state.bodies[state.players[e.player]!.body]!.weapon]!.points++;
          quiet[e.player] = 0;
        }
        arms[state.bodies[e.body]!.weapon]!.downs++;
        quiet[e.victim] = 0;
      }
      if (e.type === 'bump') add(`bump ${e.how}`);
      if (e.type === 'parry') add(e.from < 0 ? 'parry shot' : 'parry blow');
      if (e.type === 'swap') {
        quiet[e.player] = quiet[e.victim] = 0;
        const gain = e.health[1] - e.health[0];
        add(gain > 0 ? 'swap up' : gain < 0 ? 'swap down' : 'swap even');
        if (e.health[0] === 1 && e.health[1] > 1) saves++;
      }
    }
  }
  if (saves) rescued++;
  add('saves', saves);
  longest.push(...worst);
  const { places } = results(state);
  const winners = places.flatMap((place, id) => (place === 1 ? [id] : []));
  for (const id of winners) wins[id]! += 1 / winners.length;
  if (winners.length > 1) shared++;
  if (!winners.some((id) => leaders.includes(id))) leaderLost++;
  const sorted = state.players.map((p) => p.points).sort((a, b) => b - a);
  winnerPoints.push(sorted[0]!);
  lastPoints += sorted.at(-1)!;
  firstPlaces += places[0]!;
  for (const p of state.players) {
    arms[p.pick]!.starts++;
    arms[p.pick]!.places += places[p.id]!;
  }
}

const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const minutes = (ticks / TICKS_PER_SECOND / 60) * players;
const rate = (name: string) => ((counts[name] ?? 0) / minutes).toFixed(1);
longest.sort((a, b) => a - b);
const quietAt = (part: number) => (longest[Math.min(longest.length - 1, Math.floor(longest.length * part))]! / TICKS_PER_SECOND).toFixed(1);
const average = (list: readonly number[]) => (list.reduce((a, b) => a + b, 0) / list.length).toFixed(1);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${firstSkill}, ${hall.key}`);
console.log(`na gracza na minutę: zamachy ${rate('swing')}, trafienia ${rate('hit')}, nokauty ${rate('knockout')}, wyrzucenia z sali ${rate('out')} (same z siebie ${rate('jumped')}), uniki ${rate('dash')}`);
console.log(`wpadnięcia: na ścianę ${rate('bump wall')}, na stół ${rate('bump table')}, na kogoś ${rate('bump body')}. Pokrywa odbiła ciosów ${rate('parry blow')}, czapek i korków ${rate('parry shot')}`);
console.log(`czapki: rzuty ${rate('toss')}, celne ${rate('swap')} (${share(counts.swap ?? 0, counts.toss ?? 0)}). Rzucający zyskał serca ${share(counts['swap up'] ?? 0, counts.swap ?? 0)}, tyle samo ${share(counts['swap even'] ?? 0, counts.swap ?? 0)}, stracił ${share(counts['swap down'] ?? 0, counts.swap ?? 0)}`);
console.log(`czapka uratowała kogoś z ostatnim sercem ${((counts.saves ?? 0) / games).toFixed(1)} razy na mecz, choć raz w ${share(rescued, games)} meczów`);
console.log(`najdłuższa cisza wokół gracza: zwykle ${quietAt(0.5)} s, u co dziesiątego ${quietAt(0.9)} s. Leży albo jest za oknem ${share(away, ticks * players)} czasu`);
console.log('broń: trafienia, punkty i upadki na minutę w rękach, a potem średnie miejsce tego, kto z nią zaczął');
arms.forEach((a, i) => {
  const time = Math.max(1, a.held) / TICKS_PER_SECOND / 60;
  console.log(`  ${WEAPONS[i]!.key.padEnd(9)} ${(a.hits / time).toFixed(1).padStart(5)} ${(a.points / time).toFixed(1).padStart(5)} ${(a.downs / time).toFixed(1).padStart(5)}   ${(a.places / Math.max(1, a.starts)).toFixed(2)}`);
});
console.log(`punkty zwycięzcy / ostatniego: ${average(winnerPoints)} / ${(lastPoints / games).toFixed(1)}. Wspólne pierwsze miejsce: ${share(shared, games)}, prowadzący na 15 s przed końcem przegrywa: ${share(leaderLost, games)}`);
console.log(`wygrane według numeru gracza: ${wins.map((w) => share(w, games)).join(' ')}`);
console.log(`pierwszy gracz: wygrywa ${share(wins[0]!, games)}, średnie miejsce ${(firstPlaces / games).toFixed(1)}`);

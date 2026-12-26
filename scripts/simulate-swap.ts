// Rozgrywa Zamianę samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-swap.ts --games 400 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// Z --first brute pierwszy gracz bije najbliższego i nie patrzy na zamianę. Ma wyraźnie przegrywać.
import { parseArgs } from 'node:util';
import { BOT_SKILLS, BRUTE } from '../src/swap/data/bots.ts';
import { BALLROOM } from '../src/swap/data/hall.ts';
import { RULES, TICKS_PER_SECOND } from '../src/swap/data/rules.ts';
import { botInput, createBot } from '../src/swap/sim/bots.ts';
import { createBrawl, hearts, isDown, isOut, results, step } from '../src/swap/sim/brawl.ts';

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
const firstSkill = values.first ?? values.skill;
const SKILLS = { ...BOT_SKILLS, brute: BRUTE };
const skillOf = (name: string) => {
  if (!(name in SKILLS)) throw new Error(`Nieznany poziom: ${name}`);
  return SKILLS[name as keyof typeof SKILLS];
};
const skills = Array.from({ length: players }, (_, id) => skillOf(id === 0 ? firstSkill : values.skill));

const wins = new Array<number>(players).fill(0);
const counts: Record<string, number> = {};
const add = (name: string, by = 1) => (counts[name] = (counts[name] ?? 0) + by);
const longest: number[] = [];
let playTicks = 0;
let awayTicks = 0;
let shared = 0;
let leaderLost = 0;
let firstPlaces = 0;
let winnerPoints = 0;
let lastPoints = 0;
let firstNext = 0;
let firstHits = 0;

for (let g = 0; g < games; g++) {
  const state = createBrawl(BALLROOM, players, seed + g * 7919);
  const minds = state.players.map((p) => createBot(skills[p.id]!, seed + g * 104729 + p.id * 31));
  // Cisza wokół gracza: jak długo ani nikogo nie trafił, ani sam nie oberwał.
  const quiet = new Array<number>(players).fill(0);
  const worst = new Array<number>(players).fill(0);
  let leaders: number[] = [];
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id, BALLROOM)), BALLROOM);
    if (state.phase === 'play') {
      playTicks++;
      for (const p of state.players) {
        const body = state.bodies[p.body]!;
        if (isDown(state, body) || isOut(state, body)) awayTicks++;
        worst[p.id] = Math.max(worst[p.id]!, ++quiet[p.id]!);
      }
    }
    const busy = (...ids: number[]) => ids.forEach((id) => (quiet[id] = 0));
    const owner = (body: number) => state.players.find((p) => p.body === body)!.id;
    for (const e of state.events) {
      add(e.type);
      if (e.type === 'hit') {
        add(`hit ${e.how}`);
        busy(e.player, e.victim);
        const { next } = state.players[e.player]!;
        if (e.player === 0 && next >= 0) {
          firstHits++;
          if (next === e.body) firstNext++;
        }
      }
      if (e.type === 'out') {
        if (e.player < 0) add('jumped');
        else busy(e.player);
        busy(e.victim);
      }
      if (e.type === 'grab' || e.type === 'hurl') busy(owner(e.body), owner(e.held));
      if (e.type === 'swap') {
        for (const b of state.bodies) add(`hearts ${hearts(b)}`);
        if (state.turn === RULES.turns - 2) {
          const top = Math.max(...state.players.map((p) => p.points));
          leaders = state.players.filter((p) => p.points === top).map((p) => p.id);
        }
      }
    }
  }
  longest.push(...worst);
  const { places } = results(state);
  const winners = places.flatMap((place, id) => (place === 1 ? [id] : []));
  for (const id of winners) wins[id]! += 1 / winners.length;
  if (winners.length > 1) shared++;
  if (!winners.some((id) => leaders.includes(id))) leaderLost++;
  const sorted = state.players.map((p) => p.points).sort((a, b) => b - a);
  winnerPoints += sorted[0]!;
  lastPoints += sorted.at(-1)!;
  firstPlaces += places[0]!;
}

const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const minutes = (playTicks / TICKS_PER_SECOND / 60) * players;
const rate = (name: string) => ((counts[name] ?? 0) / minutes).toFixed(1);
longest.sort((a, b) => a - b);
const quietAt = (part: number) => (longest[Math.min(longest.length - 1, Math.floor(longest.length * part))]! / TICKS_PER_SECOND).toFixed(1);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${firstSkill}`);
console.log(`na gracza na minutę:  trafienia ${rate('hit')}, nokauty ${rate('knockout')}, wyrzucenia z sali ${rate('out')}`);
console.log(`w tym: ${['jab', 'strong', 'body', 'wall', 'table', 'chair', 'cake', 'bowl', 'barrel'].map((how) => `${how} ${rate(`hit ${how}`)}`).join(', ')}`);
console.log(`ciosy ${rate('swing')}, próby chwytu ${rate('reach')}, udane ${rate('grab')}, rzuty rywalem ${rate('hurl')}, wyrwania ${rate('escape')}, rzuty rzeczą ${rate('throw')}, poślizgi ${rate('slip')}, uniki ${rate('dash')}, skoki przez okno ${rate('jumped')}`);
console.log(`najdłuższa cisza wokół gracza w partii: zwykle ${quietAt(0.5)} s, u co dziesiątego ${quietAt(0.9)} s, najgorzej ${quietAt(1)} s`);
console.log(`leży albo jest za oknem: ${share(awayTicks, playTicks * players)} czasu`);
console.log(`serca nowego ciała przy zamianie: ${Array.from({ length: 7 }, (_, n) => `${n}: ${share(counts[`hearts ${n}`] ?? 0, games * players * RULES.turns)}`).join('  ')}`);
console.log(`pierwszy gracz trafia we własne przyszłe ciało: ${share(firstNext, firstHits)} (na oślep byłoby ${share(1, players - 1)})`);
console.log(`punkty zwycięzcy / ostatniego: ${(winnerPoints / games).toFixed(1)} / ${(lastPoints / games).toFixed(1)}`);
console.log(`lider przed ostatnią turą przegrywa: ${share(leaderLost, games)}, wspólne pierwsze miejsce: ${share(shared, games)}`);
console.log(`wygrane według numeru gracza: ${wins.map((w) => share(w, games)).join(' ')}`);
console.log(`pierwszy gracz: wygrywa ${share(wins[0]!, games)}, średnie miejsce ${(firstPlaces / games).toFixed(1)}`);

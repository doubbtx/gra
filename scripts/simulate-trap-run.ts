// Rozgrywa Tor pułapek samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-trap-run.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first beat skacze bez przerwy w rytmie, a hold trzyma spację. Żadne z nich nie powinno wyraźnie wygrywać.
// --first picker niesie na metę każdy nabój, sniper z każdego strzela, plain w ogóle ich nie podnosi, a brave w wieży nigdy nie kuca.
import { parseArgs } from 'node:util';
import { BOT_SKILLS, type Difficulty } from '../src/trap-run/data/bots.ts';
import { roundsFor, TICKS_PER_SECOND, TRAP_KINDS } from '../src/trap-run/data/rules.ts';
import { botInput, createBot, type BotSkill } from '../src/trap-run/sim/bots.ts';
import { nextTrack, trackOf } from '../src/trap-run/sim/build.ts';
import { airTime, createRun, results, step } from '../src/trap-run/sim/race.ts';
import { gapAt } from '../src/trap-run/sim/track.ts';
import type { Input, RunState, Track } from '../src/trap-run/sim/types.ts';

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
const firstSkill = values.first ?? values.skill;
/** `beat` skacze bez przerwy i prawie zawsze trafia w rytm, `hold` po prostu trzyma spację. Poza tym grają jak zwykły bot. */
const HOPPERS = ['beat', 'hold'];
/** `picker` idzie po każdy nabój i niesie go na metę, `sniper` strzela z każdego, `plain` naboi nie podnosi, a `brave` w wieży nigdy nie kuca. */
const HABITS: Record<string, Partial<BotSkill>> = { picker: { greed: 1, snipe: 0 }, sniper: { greed: 1, snipe: 1 }, plain: { greed: 0 }, brave: { nerves: 0 } };
for (const name of [values.skill, firstSkill]) if (!(name in BOT_SKILLS) && !HOPPERS.includes(name) && !(name in HABITS)) throw new Error(`Nieznany poziom: ${name}`);
const skillOf = (name: string): BotSkill => ({ ...BOT_SKILLS[name in BOT_SKILLS ? (name as Difficulty) : 'normal'], ...HABITS[name] });

/** Dokłada skakanie tam, gdzie bot biegnie równym torem prosto przed siebie. */
function hopping(input: Input, state: RunState, id: number, track: Track): Input {
  const me = state.players[id]!;
  if (me.place !== 'track' || input.moveX < 0.8 || track.gaps.some((g) => g.stones.length && me.x > g.col * track.cell - 330 && me.x < (g.col + g.cols) * track.cell)) return input;
  if (firstSkill === 'hold') return { ...input, jump: true };
  // Co piąte naciśnięcie przychodzi za wcześnie.
  const good = (me.landedAt * 7) % 5;
  return { ...input, jump: me.z <= 0 ? !me.held : airTime(me) <= (good ? 4 : 9) };
}

const zeros = (n: number) => new Array<number>(n).fill(0);
const wins = zeros(players);
// Każda gra ma inny tor, więc liczymy według rodzaju pułapki i rodzaju dziury.
const sites = TRAP_KINDS.map((kind) => ({ name: kind as string, stood: 0, fired: 0, caught: 0 }));
const holes: Record<string, number> = { rów: 0, klocki: 0, belki: 0, most: 0, rowy: 0 };
/** Losowy tor bywa łatwiejszy i trudniejszy. Tu widać, jak bardzo. */
const perTrack: number[] = [];
const sum = { ticks: 0, longest: 0, finished: 0, ditch: 0, slip: 0, shoved: 0, pushedIn: 0, thrownTower: 0, thrownRunner: 0, ownFall: 0, held: 0, first: 0, storms: 0, winner: 0, last: 0, places: 0, never: 0, runs: 0, jumps: 0, beats: 0, picked: 0, dropped: 0, stolen: 0, delivered: 0, kneeled: 0, shots: 0, downed: 0, downedRuns: 0, near: 0 };
const from = { meta: 0, wieża: 0, pchnięcia: 0, zrzucenia: 0, obrona: 0, naboje: 0, strzały: 0 };

for (let g = 0; g < games; g++) {
  let track = trackOf(seed + g * 7919);
  const site = (id: number) => sites[TRAP_KINDS.indexOf(track.traps[id]!.kind)]!;
  const state = createRun(track, players, seed + g * 7919);
  const minds = state.players.map((p) => createBot(skillOf(p.id === 0 ? firstSkill : values.skill), seed + g * 104729 + p.id * 31));
  let startedAt = 0;
  let hit = new Set<number>();
  let arrived = 0;
  let hitRun = false;
  while (state.phase !== 'over') {
    const before = state.players.map((p) => p.points);
    track = trackOf(state.track);
    step(state, minds.map((mind, id) => {
      const input = botInput(mind, state, id, track);
      return id === 0 && HOPPERS.includes(firstSkill) ? hopping(input, state, id, track) : input;
    }), track, nextTrack);
    const gained = state.players.reduce((all, p, i) => all + p.points - before[i]!, 0);
    let special = 0;
    for (const e of state.events) {
      if (e.type === 'go') {
        startedAt = state.tick;
        hit = new Set();
        arrived = 0;
        hitRun = false;
        for (const t of track.traps) sites[TRAP_KINDS.indexOf(t.kind)]!.stood++;
      }
      if (e.type === 'fired') site(e.trap).fired++;
      if (e.type === 'caught') {
        site(e.trap).caught++;
        hit.add(e.victim);
        const tower = e.points + (state.players.filter((p) => p.side === 'tower').length - 1);
        from.wieża += tower;
        special += tower;
      }
      if (e.type === 'ditch') {
        sum.ditch++;
        const gap = gapAt(track, state.players[e.player]!.x);
        holes[!gap?.stones.length ? 'rów' : gap.cols === 3 ? 'most' : gap.cols === 7 ? 'klocki' : gap.hop ? 'rowy' : 'belki']!++;
      }
      if (e.type === 'slip') sum.slip++;
      if (e.type === 'picked') sum.picked++;
      if (e.type === 'lost') e.thief < 0 ? sum.dropped++ : sum.stolen++;
      if (e.type === 'kneel') sum.kneeled++;
      if (e.type === 'shot') sum.shots++;
      if (e.type === 'delivered') {
        sum.delivered++;
        from.naboje += e.points;
        special += e.points;
      }
      if (e.type === 'downed') {
        sum.downed++;
        if (!hitRun) sum.downedRuns++;
        hitRun = true;
        from.strzały += e.points;
        special += e.points;
      }
      if (e.type === 'jump') e.flow ? sum.beats++ : sum.jumps++;
      if (e.type === 'shoved') sum.shoved++;
      if (e.type === 'pushedIn') {
        sum.pushedIn++;
        from.pchnięcia += e.points;
        special += e.points;
      }
      if (e.type === 'thrown') {
        if (e.player < 0) sum.ownFall++;
        else state.players[e.victim]!.side === 'tower' ? sum.thrownTower++ : sum.thrownRunner++;
        from.zrzucenia += e.points;
        special += e.points;
      }
      if (e.type === 'finish') {
        sum.finished++;
        arrived++;
      }
      if (e.type === 'storm') {
        sum.storms++;
        sum.first += state.tick - startedAt;
      }
      if (e.type === 'held') {
        sum.held++;
        const held = e.points * state.players.filter((p) => p.side === 'tower' && p.place === 'tower').length;
        from.obrona += held;
        special += held;
      }
      if (e.type === 'raceOver') {
        from.meta += gained - special;
        const runners = state.players.filter((p) => p.side === 'runner');
        sum.runs += runners.length;
        perTrack.push(arrived / runners.length);
        sum.never += runners.filter((p) => !hit.has(p.id)).length;
      }
    }
  }
  const { places } = results(state);
  const winners = places.flatMap((place, id) => (place === 1 ? [id] : []));
  for (const id of winners) wins[id]! += 1 / winners.length;
  const sorted = state.players.map((p) => p.points).sort((a, b) => b - a);
  sum.winner += sorted[0]!;
  sum.last += sorted.at(-1)!;
  sum.places += places[0]!;
  sum.ticks += state.tick;
  sum.longest = Math.max(sum.longest, state.tick);
}

const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const seconds = (t: number) => (t / TICKS_PER_SECOND).toFixed(1);
const races = games * roundsFor(players);
const each = (n: number) => (n / races).toFixed(2);
const points = Object.values(from).reduce((a, b) => a + b, 0);
console.log(`${games} gier, ${players} graczy, ${roundsFor(players)} biegi, poziom ${values.skill}, pierwszy gracz ${firstSkill}`);
console.log(`długość gry:            średnio ${seconds(sum.ticks / games)} s, najdłuższa ${seconds(sum.longest)} s; pierwszy na mecie po ${seconds(sum.first / Math.max(1, sum.storms))} s`);
console.log(`biegnący:               dobiega ${share(sum.finished, sum.runs)}, ani razu niezłapany ${share(sum.never, sum.runs)}, wieża obroniona ${share(sum.held, races)}`);
console.log(`złapani na odpalenie:   ${sites.map((s) => `${s.name} ${(s.caught / Math.max(1, s.fired)).toFixed(2)} (${share(s.fired, s.stood)})`).join('  ')}`);
console.log(`skoki na bieg:          zwykłe ${each(sum.jumps)}, w rytmie ${each(sum.beats)}`);
console.log(`na bieg:                złapani ${each(sites.reduce((a, s) => a + s.caught, 0))}, sami w dół ${each(sum.ditch)}, poślizgi ${each(sum.slip)}, pchnięcia ${each(sum.shoved)}, wepchnięci ${each(sum.pushedIn)}`);
console.log(`sami w dół, na bieg:    ${Object.entries(holes).map(([name, n]) => `${name} ${each(n)}`).join(', ')}`);
const spread = perTrack.sort((a, b) => a - b);
const at = (part: number) => `${(100 * spread[Math.floor(part * (spread.length - 1))]!).toFixed(0)}%`;
console.log(`dobiega według biegu:   najtrudniejszy ${at(0)}, co dziesiąty ${at(0.1)}, środkowy ${at(0.5)}, najłatwiejszy ${at(1)}`);
console.log(`na wieży, na bieg:      zrzuceni sterujący ${each(sum.thrownTower)}, biegnący ${each(sum.thrownRunner)}, sami spadli ${each(sum.ownFall)}`);
console.log(`naboje, na bieg:        znalezione ${each(sum.picked)}, zgubione ${each(sum.dropped)}, zabrane ${each(sum.stolen)}, na mecie ${each(sum.delivered)}; przy karabinie ${each(sum.kneeled)}, strzały ${each(sum.shots)}, trafienia ${each(sum.downed)} (w ${share(sum.downedRuns, races)} biegów)`);
console.log(`punkty:                 ${Object.entries(from).map(([name, n]) => `${name} ${share(n, points)}`).join(', ')}; zwycięzca ${(sum.winner / games).toFixed(1)}, ostatni ${(sum.last / games).toFixed(1)}`);
console.log(`wygrane według numeru:  ${wins.map((w) => share(w, games)).join(' ')}`);
console.log(`pierwszy gracz:         wygrywa ${share(wins[0]!, games)}, średnie miejsce ${(sum.places / games).toFixed(1)}`);

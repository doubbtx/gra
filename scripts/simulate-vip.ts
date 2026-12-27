// Rozgrywa VIP-a samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-vip.ts --games 300 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first runner: w ataku zawsze biega. lazy: w obronie stoi przy ministrze i nie skacze. mad: w obronie skacze na każdego, kto jest blisko.
// peaceful: w ataku nie rzuca. sly: ciągle podrzuca torty. idle: nie robi nic. same: nigdy się nie przebiera. deaf: w obronie nie czyta listu gończego.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/vip/data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../src/vip/data/rules.ts';
import { botInput, createBot, peopleNow, type BotSkill } from '../src/vip/sim/bots.ts';
import { dist } from '../src/vip/sim/crowd.ts';
import type { Input } from '../src/vip/sim/types.ts';
import { isChanged, createVip, IDLE_INPUT, placesOf, step } from '../src/vip/sim/vip.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '300' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const odd: Record<string, BotSkill> = { runner: { ...others, calm: 0 }, lazy: others, mad: others, peaceful: others, sly: { ...others, sly: 1 }, idle: others, same: others, deaf: others };
const best = BOT_SKILLS[first as Difficulty] ?? odd[first];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, ticks, winner, last, shared, clean, enough, walks] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
const count: Record<string, number> = {};
const from = { guard: 0, attack: 0, mineGuard: 0, mineAttack: 0 };
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createVip(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  while (state.phase !== 'over') {
    const twist = (input: Input): Input => {
      const p = state.players[0]!;
      if (first === 'idle') return IDLE_INPUT;
      if (state.phase !== 'play') return input;
      if (first === 'lazy' && p.guard) return { ...input, act: false };
      if (first === 'same') return { ...input, dress: false };
      if (first === 'peaceful' && !p.guard) return { ...input, act: false };
      if (first === 'mad' && p.guard) {
        const near = peopleNow(state).find((o) => dist(o.x, o.y, p.x, p.y) < 2.5);
        return near ? { ...input, x: near.x, y: near.y, act: !p.held } : input;
      }
      return input;
    };
    if (first === 'deaf') minds[0]!.skill = state.players[0]!.guard ? { ...others, read: 0 } : others;
    const listed = state.players.map((p) => p.hunt >= 0 && state.players[p.hunt]!.known >= 2 && !isChanged(state.players[p.hunt]!) ? p.hunt : -1);
    step(state, minds.map((mind, id) => (id ? botInput(mind, state, id) : twist(botInput(mind, state, id)))));
    for (const e of state.events) {
      count[e.type] = (count[e.type] ?? 0) + 1;
      if ('player' in e && e.player === 0) count[`my-${e.type}`] = (count[`my-${e.type}`] ?? 0) + 1;
      if (e.type === 'caught' && listed[e.player] === e.whom) count.listed = (count.listed ?? 0) + 1;
      if (e.type === 'caught' && e.whom === 0) count['my-jail'] = (count['my-jail'] ?? 0) + 1;
      if (e.type === 'saved' && e.by === 0) count['my-save'] = (count['my-save'] ?? 0) + 1;
      if (e.type === 'wrong' && e.by >= 0) count.fooled = (count.fooled ?? 0) + 1;
      if (e.type === 'miss' && e.who >= 0) count.crowd = (count.crowd ?? 0) + 1;
      if (e.type === 'ribbon' && e.clean) clean++;
      if (e.type === 'enough') enough++;
      if (e.type === 'tally') state.players.forEach((p, i) => {
        from[p.guard ? 'guard' : 'attack'] += p.gained;
        if (!i) from[p.guard ? 'mineGuard' : 'mineAttack'] += p.gained;
      });
    }
    if (state.phase === 'play') walks++;
  }
  const places = placesOf(state);
  const top = places.filter((x) => x === 1).length;
  wins += places[0] === 1 ? 1 / top : 0;
  shared += Number(top > 1);
  place += places[0]!;
  ticks += state.tick;
  const points = state.players.map((p) => p.points).sort((a, b) => b - a);
  winner += points[0]!;
  last += points.at(-1)!;
}
const pct = (x: number, all: number) => `${Math.round((x / all) * 100)}%`;
const rounds = games * RULES.rounds;
const per = (key: string) => ((count[key] ?? 0) / rounds).toFixed(2);
console.log(`${games} partii, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}`);
console.log(`pierwszy gracz: wygrywa ${pct(wins, games)} (po równo ${pct(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty w obronie ${(from.mineGuard / games).toFixed(1)}, w ataku ${(from.mineAttack / games).toFixed(1)}`);
const my = (key: string) => ((count[`my-${key}`] ?? 0) / games).toFixed(2);
console.log(`pierwszy gracz na partię: w ataku tortów w ręce ${my('raise')}, rzutów ${my('throw')}, w twarz ${my('splat')}, zasłoniętych ${my('saved')}, w tłum albo obok ${my('miss')}, podrzuconych ${my('plant')}, wpadek ${my('jail')}; w obronie skoków ${my('lunge')}, złapanych ${my('caught')}, na garnitur ${my('save')}, skarg ${my('wrong')}`);
console.log(`trwa ${(ticks / games / TICKS_PER_SECOND).toFixed(0)} s, spacer ${(walks / rounds / TICKS_PER_SECOND).toFixed(0)} s, zwycięzca ma ${(winner / games).toFixed(1)}, ostatni ${(last / games).toFixed(1)}, remis na szczycie ${pct(shared, games)}`);
console.log(`na rundę: tortów w ręce ${per('raise')}, rzutów ${per('throw')}, w twarz ${per('splat')}, na garnitur ${per('saved')}, w tłum ${per('crowd')}, obok ${(((count.miss ?? 0) - (count.crowd ?? 0)) / rounds).toFixed(2)}, schowanych ${per('hide')}, podrzuconych ${per('plant')}, dobranych ${per('refill')}`);
console.log(`obstawa: skoków ${per('lunge')}, złapanych ${per('caught')}, skarg ${per('wrong')} (w tym nabranych ${per('fooled')}), wskazań ${per('mark')}, przebrań ${per('dressed')}, złapanych z listu ${per('listed')}`);
console.log(`minister czysty ${pct(clean, rounds)}, ma dość ${pct(enough, rounds)}, punkty na osobę i rundę: obrona ${(from.guard / rounds / (players / 2)).toFixed(2)}, atak ${(from.attack / rounds / (players / 2)).toFixed(2)}`);

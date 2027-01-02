// Rozgrywa Zamach na ministra samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-vip.ts --games 300 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first runner: w ataku zawsze biega. lazy: w obronie stoi przy ministrze i nic nie robi. mad: w garniturze skacze na każdego, kto jest blisko.
// peaceful: w ataku nie strzela i nie odpala. idle: nie robi nic. hasty: strzela z okna i z dachu bez mierzenia.
// --role window (albo bomb, gun, roof, suit, plain): pierwszy gracz zawsze wybiera tę rolę. Po drugiej stronie gra zwyczajnie.
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/bots.ts';
import { BOT_SKILLS } from '../src/vip/data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../src/vip/data/rules.ts';
import { streetOf, windowSpot } from '../src/vip/data/square.ts';
import { botInput, createBot, peopleNow, type BotSkill } from '../src/vip/sim/bots.ts';
import { dist } from '../src/vip/sim/crowd.ts';
import type { Input, Role } from '../src/vip/sim/types.ts';
import { createVip, IDLE_INPUT, livesOf, placesOf, step } from '../src/vip/sim/vip.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '300' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, role: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const role = values.role as Role | undefined;
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const others = BOT_SKILLS[values.skill as Difficulty];
const ROLES: readonly Role[] = ['window', 'bomb', 'gun', 'roof', 'suit', 'plain'];
const odd: Record<string, BotSkill> = { runner: { ...others, calm: 0 }, ...Object.fromEntries(['lazy', 'mad', 'peaceful', 'idle', 'hasty'].map((name) => [name, others])) };
const best = BOT_SKILLS[first as Difficulty] ?? odd[first];
if (!others || !best || (role && !ROLES.includes(role))) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

let [wins, place, ticks, winner, last, shared, clean, enough, walks, hits, alone] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const count: Record<string, number> = {};
const from = { guard: 0, attack: 0, mineGuard: 0, mineAttack: 0 };
const byRole = Object.fromEntries(ROLES.map((r) => [r, { times: 0, points: 0, hits: 0, caught: 0 }])) as Record<Role, { times: number; points: number; hits: number; caught: number }>;
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createVip(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  while (state.phase !== 'over') {
    const twist = (input: Input): Input => {
      const p = state.players[0]!;
      if (first === 'idle') return IDLE_INPUT;
      if (state.phase === 'plan' && role && p.guard === ['roof', 'suit', 'plain'].includes(role) && (input.act || input.trick)) {
        const window = windowSpot(streetOf(state), (g * 5 + state.round) % streetOf(state).windows.length);
        if (role === 'window') return { ...input, ...window, act: true };
        if (role === 'roof') return { ...input, y: g % 2 ? 15 : -15, x: 0, z: 10, act: true };
        const [x, y] = input.z > 2 ? [p.x, p.y] : [input.x, input.y];
        const left = role === 'gun' || role === 'suit';
        return { ...input, x, y, z: 0, act: left, trick: !left };
      }
      if (state.phase !== 'play') return input;
      if (first === 'lazy' && p.guard) return { ...input, act: false, trick: false, use: false };
      if (first === 'peaceful' && !p.guard) return { ...input, act: false };
      if (first === 'hasty' && p.scopeAt >= 0 && state.tick >= p.readyAt) return { ...input, act: !p.held };
      if (first === 'mad' && p.guard && p.role === 'suit') {
        const near = peopleNow(state).find((o) => dist(o.x, o.y, p.x, p.y) < 2.5);
        return near ? { ...input, x: near.x, y: near.y, act: !p.held } : input;
      }
      return input;
    };
    step(state, minds.map((mind, id) => (id ? botInput(mind, state, id) : twist(botInput(mind, state, id)))));
    for (const e of state.events) {
      count[e.type] = (count[e.type] ?? 0) + 1;
      if ('player' in e && e.player === 0) count[`my-${e.type}`] = (count[`my-${e.type}`] ?? 0) + 1;
      if (e.type === 'caught' && e.whom === 0) count['my-jail'] = (count['my-jail'] ?? 0) + 1;
      if (e.type === 'hit') byRole[state.players[e.player]!.role].hits++;
      if (e.type === 'killed') count[state.players[e.player]!.guard ? 'foeShot' : 'guardShot'] = (count[state.players[e.player]!.guard ? 'foeShot' : 'guardShot'] ?? 0) + 1;
      if (e.type === 'caught') byRole[state.players[e.whom]!.role].caught++;
      if (e.type === 'carried' && e.by >= 0) count.defused = (count.defused ?? 0) + 1;
      if (e.type === 'ribbon' && e.clean) clean++;
      if (e.type === 'enough') enough++;
      if (e.type === 'tally') {
        hits += state.minister.hits;
        alone += Number(state.minister.hits >= livesOf(state));
        state.players.forEach((p, i) => {
          from[p.guard ? 'guard' : 'attack'] += p.gained;
          byRole[p.role].times++;
          byRole[p.role].points += p.gained;
          if (!i) from[p.guard ? 'mineGuard' : 'mineAttack'] += p.gained;
        });
      }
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
console.log(`${games} partii, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}${role ? `, zawsze ${role}` : ''}`);
console.log(`pierwszy gracz: wygrywa ${pct(wins, games)} (po równo ${pct(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty w obronie ${(from.mineGuard / games).toFixed(1)}, w ataku ${(from.mineAttack / games).toFixed(1)}`);
const my = (key: string) => ((count[`my-${key}`] ?? 0) / games).toFixed(2);
console.log(`pierwszy gracz na partię: strzałów ${my('shot')}, odpaleń ${my('fire')}, trafień w ministra ${my('hit')}, wpadek ${my('jail')}, złapanych ${my('caught')}, zastrzelonych ${my('killed')}, cywilów ${my('civil')}, skarg ${my('wrong')}, wyniesionych ${my('carried')}`);
console.log(`trwa ${(ticks / games / TICKS_PER_SECOND).toFixed(0)} s, spacer ${(walks / rounds / TICKS_PER_SECOND).toFixed(0)} s, zwycięzca ma ${(winner / games).toFixed(1)}, ostatni ${(last / games).toFixed(1)}, remis na szczycie ${pct(shared, games)}`);
console.log(`na rundę: trafień w ministra ${(hits / rounds).toFixed(2)}, strzałów ${per('shot')}, odpaleń ${per('fire')}, osłon ${per('saved')}, cywilów od kul ${per('civil')}, obstawy od kul ${per('guardShot')}`);
console.log(`obstawa na rundę: złapanych ${per('caught')}, zastrzelonych ${per('foeShot')}, bomb wyniesionych ${per('defused')}, tortów sprawdzonych ${per('carried')}, skoków ${per('lunge')}, skarg ${per('wrong')}, kontroli ${per('check')}, na ziemię ${per('push')}, schodów ${per('stairs')}`);
console.log(`minister cały ${pct(clean, rounds)}, ma dość ${pct(enough, rounds)}, punkty na osobę i rundę: obrona ${(from.guard / rounds / (players / 2)).toFixed(2)}, atak ${(from.attack / rounds / (players / 2)).toFixed(2)}`);
console.log(ROLES.map((r) => `${r}: ${(byRole[r].points / Math.max(1, byRole[r].times)).toFixed(2)} pkt${byRole[r].hits || byRole[r].caught ? `, trafień ${(byRole[r].hits / Math.max(1, byRole[r].times)).toFixed(2)}, wpadek ${(byRole[r].caught / Math.max(1, byRole[r].times)).toFixed(2)}` : ''}`).join('; '));

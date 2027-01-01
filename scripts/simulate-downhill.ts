// Rozgrywa Na pełnej petardzie samymi botami bez przeglądarki i wypisuje, jak wygląda.
// Użycie: node scripts/simulate-downhill.ts --games 200 --players 8 --skill normal --seed 1
// Z --first hard pierwszy gracz jest lepszy od reszty. Tak mierzymy, ile znaczą umiejętności.
// --first idle nic nie robi, driver tylko jedzie, hopper skacze bez przerwy, hasty od razu odpala petardę, a slider jeździ na hełmie.
import { parseArgs } from 'node:util';
import { BOT_SKILLS } from '../src/downhill/data/bots.ts';
import { CARTS, RULES } from '../src/downhill/data/rules.ts';
import { botInput, createBot } from '../src/downhill/sim/bots.ts';
import { createDownhill, placesOf, ranking, step, trackIn } from '../src/downhill/sim/downhill.ts';

const { values } = parseArgs({
  options: { games: { type: 'string', default: '200' }, players: { type: 'string', default: '8' }, skill: { type: 'string', default: 'normal' }, first: { type: 'string' }, seed: { type: 'string', default: '1' } },
});
const games = Number(values.games);
const players = Number(values.players);
const first = values.first ?? values.skill;
const [others, best] = [BOT_SKILLS[values.skill as 'hard'], BOT_SKILLS[first as 'hard']];
if (!others || !best) throw new Error(`Nieznany poziom: ${values.skill} albo ${first}`);

const count: Record<string, number> = {};
const add = (key: string, by = 1) => void (count[key] = (count[key] ?? 0) + by);
let [wins, place, own, rest, ticks, unfinished, late, races, switches, samples, spread] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const firstAt: number[] = [], lastAt: number[] = [], trouble: Record<string, number> = {}, seen: Record<string, number> = {};
const time: Record<string, number> = {};
const byKind = CARTS.map(() => [0, 0]);
for (let g = 0; g < games; g++) {
  const seed = Number(values.seed) + g * 7919;
  const state = createDownhill(players, seed);
  const minds = state.players.map((_, id) => createBot(id ? others : best, seed + id * 31 + 5));
  let [go, leader, after] = [0, -1, -1];
  let started: number[] = [];
  while (state.phase !== 'over') {
    step(state, minds.map((mind, id) => botInput(mind, state, id)));
    if (state.phase === 'race') {
      const order = ranking(state);
      if (order[0] !== leader && state.tick - go > 300) switches++;
      leader = order[0]!;
      for (const p of state.players) if (!p.place) time[p.how] = (time[p.how] ?? 0) + 1;
      if (state.tick % 30 === 0) [spread, samples] = [spread + state.players[order[0]!]!.y - state.players[order[Math.floor(players / 2)]!]!.y, samples + 1];
    }
    for (const e of state.events) {
      if (e.type === 'go') {
        [go, leader] = [state.tick, -1];
        started = state.players.map((p) => state.carts[p.cart]!.kind);
        for (const part of trackIn(state).parts) seen[part.key] = (seen[part.key] ?? 0) + players;
      }
      if (state.phase === 'race' || e.type === 'score') add(e.type === 'seat' ? `seat ${e.how}` : e.type === 'hit' ? `hit ${e.what}` : e.type === 'wreck' ? `wreck ${e.why}${e.player < 0 ? ' pusty' : ''}` : e.type === 'down' ? `down ${e.why}` : e.type);
      if (e.type === 'leap' && e.aim >= 0 && e.on >= 0) add('atak');
      if (e.type === 'bar' || e.type === 'wreck' || e.type === 'down') {
        const y = e.player >= 0 ? state.players[e.player]!.y : -1;
        const part = trackIn(state).parts.find((it) => y >= it.from && y < it.to);
        if (part && (state.phase === 'race')) trouble[part.key] = (trouble[part.key] ?? 0) + 1;
      }
      if (e.type === 'home') (e.place === 1 ? firstAt : lastAt).push((state.tick - go) / 60);
      if (e.type === 'score') {
        races++;
        unfinished += state.players.filter((p) => !p.finishedAt).length;
        state.players.forEach((p, id) => {
          const row = byKind[started[id]!]!;
          row[0]! += p.gain;
          row[1]!++;
        });
        if (state.race === 0) after = placesOf(state).indexOf(1);
      }
    }
  }
  ticks += state.tick;
  const places = placesOf(state);
  const winners = places.flatMap((p, id) => (p === 1 ? [id] : []));
  if (winners.includes(0)) wins += 1 / winners.length;
  if (!winners.includes(after)) late++;
  place += places[0]!;
  state.players.forEach((p, id) => (id ? (rest += p.points) : (own += p.points)));
}
const share = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(0)}%`;
const mean = (list: readonly number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : NaN);
const each = (key: string) => ((count[key] ?? 0) / races / players).toFixed(2);
const whole = Object.values(time).reduce((a, b) => a + b, 0);
console.log(`${games} gier, ${players} graczy, poziom ${values.skill}, pierwszy gracz ${first}, partia trwa ${(ticks / games / 60).toFixed(0)} s, biegi ${RULES.races}`);
console.log(`pierwszy gracz: wygrywa ${share(wins, games)} (po równo ${share(1, players)}), średnie miejsce ${(place / games).toFixed(2)}, punkty ${(own / games).toFixed(1)} (reszta ${(rest / games / (players - 1)).toFixed(1)}), drugi bieg zmienia prowadzącego ${share(late, games)}`);
console.log(`meta: pierwszy po ${mean(firstAt).toFixed(0)} s, reszta po ${mean(lastAt).toFixed(0)} s, nie dojechało ${share(unfinished, races * players)}; zmian prowadzącego na bieg ${(switches / races).toFixed(1)}, środek stawki ${(spread / samples).toFixed(0)} m za pierwszym`);
console.log(`czas: ${Object.entries(time).map(([k, v]) => `${k} ${share(v, whole)}`).join(', ')}`);
console.log(`na osobę i bieg: ${Object.keys(count).filter((k) => !['home', 'score', 'go', 'beep', 'grid'].includes(k)).sort().map((k) => `${k} ${each(k)}`).join(', ')}`);
console.log(`kłopoty na przejazd: ${Object.keys(seen).map((k) => `${k} ${((trouble[k] ?? 0) / seen[k]!).toFixed(2)}`).join(', ')}`);
console.log(`wózek na starcie, średnie punkty: ${byKind.map(([sum, n], i) => `${CARTS[i]!.key} ${(sum! / Math.max(1, n!)).toFixed(2)}`).join(', ')}`);

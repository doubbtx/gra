import type { Rules } from '../../net/rules.ts';
import { nextRandom } from '../../sim/rng.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { COURSES, CROWD, placeOf } from '../data/track.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createRally, IDLE_INPUT, placesOf, step } from './race.ts';
import { trackOf } from './track.ts';
import type { Input, RallyState } from './types.ts';

/** Trasa na ten wyścig. Sąsiednie ziarna dają różne trasy, a stan pamięta tylko jej numer. */
export function courseOf(seed: number, players: number): number {
  const holder = { rng: (seed ^ 0x5bd1e995) | 0 };
  for (let i = 0; i < 3; i++) nextRandom(holder);
  return Math.floor(nextRandom(holder) * COURSES.length) + (players >= CROWD ? COURSES.length : 0);
}

/** Własny sprzęt i własne wpadki słychać od razu. */
const OWN = new Set(['ready', 'shot', 'rocket', 'hook', 'soup', 'potato', 'cannon', 'mortar', 'drift', 'mult', 'bank', 'jump', 'land', 'crash', 'spin', 'fall', 'back']);

/** Rajd dla sieci. */
export const RALLY: Rules<RallyState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { steer: { scale: 100, limit: 100 }, gas: { scale: 100, limit: 100 }, hand: 'held', use: 'press', aimX: { scale: 10, limit: 800, with: 'use' }, aimY: { scale: 10, limit: 800, with: 'use' }, pick: { scale: 1, limit: 100 } },
  create: (players, seed) => createRally(trackOf(courseOf(seed, players)), players, seed, courseOf(seed, players)),
  fresh: { key: 'rally', memory: 2, topics: ({ course }) => [placeOf(course)] },
  step: (state, inputs) => step(state, inputs, trackOf(state.course)),
  outfit: (state, player) => void (state.racers[player]!.plated = true),
  startedAt: (state) => (state.phase === 'garage' || state.phase === 'countdown' ? Infinity : state.startedAt),
  places: placesOf,
  tally: (state) => state.racers.map((r) => ({ hits: r.hits, falls: r.struck })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: (mind, state, player) => botInput(mind, state, player, trackOf(state.course)),
  mine: (e, _, player) => 'player' in e && e.player === player && (OWN.has(e.type) || (e.type === 'lost' && e.by === player)),
  view: (ahead, sure) => ({
    ...ahead,
    // Metę, trafienia, urwane koła, wraki i zapisane punkty ogłasza serwer.
    racers: ahead.racers.map((r, i) => {
      const { finishedAt, hits, struck, score, health, part, chips, wreckedAt, wreckX, wreckY } = sure.racers[i]!;
      return { ...r, finishedAt, hits, struck, score, health, part, chips, wreckedAt, wreckX, wreckY };
    }),
  }),
  movers: (state) => state.racers,
};

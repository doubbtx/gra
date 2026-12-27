import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createCorporal, IDLE_INPUT, placesOf, step } from './corporal.ts';
import type { CorporalState, Input } from './types.ts';

const MINE: ReadonlySet<string> = new Set(['shove', 'swing', 'clang']);

/** „Kapral patrzy” dla sieci. */
export const CORPORAL: Rules<CorporalState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { x: { scale: 100, limit: 100 }, y: { scale: 100, limit: 100 }, sneak: 'held', act: 'press' },
  create: createCorporal,
  step,
  outfit: (state, player) => void (state.players[player]!.felt = true),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.shoves, falls: p.caught })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => 'player' in e && e.player === player && MINE.has(e.type),
  // Kto wpadł i ile ma skrzynek, mówi serwer. Ruch i kapral są przewidziane, bo na niego trzeba reagować od razu.
  view: (ahead, sure) => ({
    ...ahead,
    loose: sure.loose,
    buckets: ahead.buckets.map((b) => ({ ...b })),
    players: ahead.players.map((p, i) => {
      const { crates, points, delivered, caught, caughtAt, freeAt, tips } = sure.players[i]!;
      return { ...p, crates, points, delivered, caught, caughtAt, freeAt, tips };
    }),
  }),
  movers: (state) => [...state.players, ...state.buckets],
};

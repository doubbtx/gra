import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { type BotMind, botInput, createBot } from './bots.ts';
import { createCyrk, IDLE_INPUT, placesOf, step } from './cyrk.ts';
import type { CyrkState, Input } from './types.ts';

/** Cyrk garnizonowy dla sieci. */
export const CYRK: Rules<CyrkState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { throw: 'press' },
  create: createCyrk,
  step,
  outfit: (state, player) => void (state.players[player]!.gear = true),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.split + p.treats, falls: p.ouch })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => e.type === 'toss' && e.player === player,
  // Własny nóż leci od razu, ale co z tego wyszło, mówi serwer, bo ktoś mógł rzucić tick wcześniej.
  view: (ahead, sure) => ({
    ...ahead,
    phase: sure.phase,
    players: ahead.players.map((p, i) => {
      const { points, round, stuck, close, clashed, split, lost, ouch, best, treats } = sure.players[i]!;
      return { ...p, points, round, stuck, close, clashed, split, lost, ouch, best, treats };
    }),
  }),
  movers: () => [],
};

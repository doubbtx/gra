import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { type BotMind, botInput, createBot } from './bots.ts';
import { createPalki, IDLE_INPUT, placesOf, step } from './palki.ts';
import type { Input, PalkiState } from './types.ts';

/** Łap pałki dla sieci. */
export const PALKI: Rules<PalkiState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { grab: 'press', hook: { scale: 1, limit: RULES.hooks - 1, with: 'grab' } },
  create: createPalki,
  step,
  outfit: (state, player) => void (state.players[player]!.gear = true),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.caught, falls: p.booms })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => e.type === 'reach' && e.player === player,
  // Ręka rusza od razu, ale co złapała i kto był pierwszy do złotej, mówi serwer.
  view: (ahead, sure) => ({
    ...ahead,
    phase: sure.phase,
    goldBy: sure.goldBy,
    players: ahead.players.map((p, i) => {
      const { points, round, fates, worth, caught, high, gold, full, empty, booms, fastest } = sure.players[i]!;
      return { ...p, points, round, fates, worth, caught, high, gold, full, empty, booms, fastest };
    }),
  }),
  movers: () => [],
};

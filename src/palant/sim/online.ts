import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { type BotMind, botInput, createBot } from './bots.ts';
import { createPalant, IDLE_INPUT, placesOf, step } from './palant.ts';
import type { Input, PalantState } from './types.ts';

/** Palant dla sieci. */
export const PALANT: Rules<PalantState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { hit: 'press', tap: 'press', aim: { scale: 1, limit: RULES.maxPlayers, with: 'hit' } },
  create: createPalant,
  step,
  outfit: (state, player) => void (state.players[player]!.gear = true),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.kills, falls: p.falls })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => (e.type === 'hit' || e.type === 'tap' || e.type === 'whiff') && e.player === player,
  // Własne odbicie widać od razu. Cudze życia i powroty dopiero od serwera, bo ktoś mógł jeszcze zdążyć odbić.
  view: (ahead, sure) => ({
    ...ahead,
    phase: sure.phase,
    players: ahead.players.map((p, i) => {
      const { lives, outAt, downUntil, kills, falls, back, points } = sure.players[i]!;
      return { ...p, lives, outAt, downUntil, kills, falls, back, points };
    }),
  }),
  movers: () => [],
};

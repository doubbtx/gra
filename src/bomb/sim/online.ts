import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { createBombs, IDLE_INPUT, placesOf, step } from './bomb.ts';
import { type BotMind, botInput, createBot } from './bots.ts';
import type { BombState, Input } from './types.ts';

/** Rozbrajanie bomby dla sieci. */
export const BOMB: Rules<BombState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    page: { scale: 1, limit: 30 },
    side: { scale: 1, limit: 3 },
    act: 'press',
    part: { scale: 1, limit: 3, with: 'act' },
    value: { scale: 1, limit: 20, with: 'act' },
    bomb: { scale: 1, limit: 99, with: 'act' },
    prank: 'press',
    what: { scale: 1, limit: 2, with: 'prank' },
    whom: { scale: 1, limit: RULES.maxPlayers, with: 'prank' },
  },
  create: createBombs,
  step,
  outfit: (state, player) => void (state.players[player]!.gear = true),
  sicken: (state, player, soups) => void (state.players[player]!.wait = RULES.sick * soups),
  startedAt: () => 0,
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.hits, falls: p.falls })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => (e.type === 'cut' || e.type === 'press' || e.type === 'safe' || e.type === 'wrong') && e.player === player,
  // Własną bombę widać od razu, a punkty i psikusy dopiero od serwera.
  view: (ahead, sure) =>
    ahead.phase !== sure.phase
      ? sure
      : { ...ahead, players: ahead.players.map((p, i) => ({ ...p, points: sure.players[i]!.points, charges: Math.min(p.charges, sure.players[i]!.charges) })) },
  movers: () => [],
};

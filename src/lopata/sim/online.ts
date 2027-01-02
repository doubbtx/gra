import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { type BotMind, botInput, createBot } from './bots.ts';
import { createLopata, IDLE_INPUT, placesOf, step } from './lopata.ts';
import type { Input, LopataState } from './types.ts';

/** Łopatą w łeb dla sieci. */
export const LOPATA: Rules<LopataState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { up: 'held', hit: 'press', aim: { scale: 1, limit: 15, with: 'hit' }, decoy: 'press' },
  create: createLopata,
  step,
  outfit: (state, player) => void (state.players[player]!.helmet = true),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.hits, falls: p.bonked })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => (e.type === 'swing' || e.type === 'decoy') && e.player === player,
  // Głowa i łopata ruszają od razu, ale kto oberwał i ile to dało, mówi dopiero serwer.
  view: (ahead, sure) => ({
    ...ahead,
    phase: sure.phase,
    players: ahead.players.map((p, i) => {
      const { points, hits, bonked, fooled, best, helmet, stunUntil } = sure.players[i]!;
      // Oberwanie, którego serwer nie potwierdził, jeszcze się nie stało.
      const hurt = p.stunUntil > stunUntil ? { pot: sure.players[i]!.pot, ripe: sure.players[i]!.ripe, out: sure.players[i]!.out } : {};
      return { ...p, ...hurt, points, hits, bonked, fooled, best, helmet, stunUntil };
    }),
  }),
  movers: () => [],
};

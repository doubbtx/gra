import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { type BotMind, botInput, createBot } from './bots.ts';
import { createSzlaban, IDLE_INPUT, placesOf, step } from './szlaban.ts';
import type { Input, SzlabanState } from './types.ts';

/** Szlaban dla sieci. */
export const SZLABAN: Rules<SzlabanState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { jump: 'press', duck: 'held' },
  create: createSzlaban,
  step,
  outfit: (state, player) => void (state.players[player]!.helmet = true),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.cranked, falls: state.round + 1 - p.rounds })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => (e.type === 'jump' || e.type === 'land' || e.type === 'pass') && e.player === player,
  // Kto odpadł, mówi dopiero serwer, bo cudzy skok mógł jeszcze nie dojść. Własny skok widać od razu.
  view: (ahead, sure) => ({
    ...ahead,
    phase: sure.phase,
    players: ahead.players.map((p, i) => {
      const { in: still, outAt, points, gain, rounds, cranked, helmet } = sure.players[i]!;
      return { ...p, in: still, outAt, points, gain, rounds, cranked, helmet };
    }),
  }),
  movers: () => [],
};

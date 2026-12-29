import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { type BotMind, botInput, createBot } from './bots.ts';
import { createNail, IDLE_INPUT, placesOf, step } from './nail.ts';
import type { Input, NailState } from './types.ts';

/** Ostatni gwóźdź dla sieci. */
export const NAIL: Rules<NailState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { hit: 'press', side: { scale: 1, limit: 1, with: 'hit' }, ms: { scale: 1, limit: 20_000, with: 'hit' }, fist: 'press', pick: 'press', whom: { scale: 1, limit: RULES.maxPlayers, with: 'pick' } },
  create: createNail,
  step,
  outfit: (state, player) => void Object.assign(state.players[player]!, { thimble: true, fists: RULES.fist.each - 1 }),
  sicken: (state, player, soups) => void Object.assign(state.players[player]!, { sick: soups - 1, done: 4 }),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.firsts, falls: p.falls })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => (e.type === 'strike' || e.type === 'fingers' || e.type === 'bounce' || e.type === 'screw' || e.type === 'in' || e.type === 'fist') && e.player === player,
  // Własne uderzenie widać od razu, a miejsca i punkty dopiero od serwera, bo ktoś mógł być szybszy.
  view: (ahead, sure) => ({
    ...ahead,
    players: ahead.players.map((p, i) => {
      const { points, firsts, place, gain, picks } = sure.players[i]!;
      return { ...p, points, firsts, place, gain, picks: p.picks && picks };
    }),
  }),
  movers: () => [],
};

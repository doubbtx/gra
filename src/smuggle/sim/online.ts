import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createSmuggle, IDLE_INPUT, NOBODY, placesOf, step } from './smuggle.ts';
import type { Input, SmuggleState } from './types.ts';

const sent = (limit: number, by: string) => ({ scale: 1, limit, with: by }) as const;

/** Przemyt dla sieci. */
export const SMUGGLE: Rules<SmuggleState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { turn: { scale: 1, limit: RULES.rounds }, item: sent(2, 'pack'), pack: 'press', whom: sent(NOBODY, 'open'), open: 'press', nose: sent(NOBODY, 'sniff'), sniff: 'press' },
  create: createSmuggle,
  step,
  outfit: (state, player) => {
    state.players[player]!.lined = true;
  },
  sicken: (state, player, soups) => {
    state.players[player]!.sick = soups;
  },
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.found + p.smuggled, falls: p.fooled })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => (e.type === 'packed' || e.type === 'chosen' || e.type === 'dog') && e.player === player,
  // Własny wybór widać od razu, a pieniądze liczy serwer.
  view: (ahead, sure) =>
    ahead.phase !== sure.phase || ahead.round !== sure.round
      ? sure
      : {
          ...ahead,
          phaseEndsAt: sure.phaseEndsAt,
          players: ahead.players.map((p, i) => {
            const { gained, money, history, found, fooled, smuggled } = sure.players[i]!;
            return { ...p, gained, money, history, found, fooled, smuggled };
          }),
        },
  movers: () => [],
};

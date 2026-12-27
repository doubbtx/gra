import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createEnigma, IDLE_INPUT, MAX_VALUE, placesOf, step } from './enigma.ts';
import type { EnigmaState, Input } from './types.ts';

/** Enigma dla sieci. */
export const ENIGMA: Rules<EnigmaState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { turn: { scale: 1, limit: RULES.ciphers.length, with: 'send' }, value: { scale: 1, limit: MAX_VALUE, with: 'send' }, send: 'press' },
  create: createEnigma,
  step,
  outfit: (state, player) => {
    state.players[player]!.tipped = true;
  },
  startedAt: () => RULES.countdownTicks + RULES.readyTicks,
  sicken: (state, player, soups) => {
    state.players[player]!.sick = soups;
  },
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.solved + p.fooled, falls: p.duped })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => e.type === 'try' && e.player === player,
  // Własny meldunek widać od razu. Kto był pierwszy i ile to daje, mówi serwer.
  view: (ahead, sure) =>
    ahead.phase !== sure.phase || ahead.round !== sure.round
      ? sure
      : {
          ...ahead,
          phaseEndsAt: sure.phaseEndsAt,
          players: ahead.players.map((p, i) => {
            const { cracked, gained, points, solved, fooled, duped } = sure.players[i]!;
            return { ...p, cracked, gained, points, solved, fooled, duped };
          }),
        },
  movers: () => [],
};

import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createPortrait, givePhoto, IDLE_INPUT, placesOf, step } from './portrait.ts';
import type { Input, PortraitState } from './types.ts';

/** Portret pamięciowy dla sieci. */
export const PORTRAIT: Rules<PortraitState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { slot: { scale: 1, limit: 16, with: 'set' }, pick: { scale: 1, limit: 16, with: 'set' }, set: 'press', done: 'press', whom: { scale: 1, limit: 16, with: 'swap' }, swap: 'press' },
  create: createPortrait,
  step,
  // Kto zjadł grochówkę, ten stoi, gdy inni zaczynają składać, a nie wtedy, gdy wszyscy tylko patrzą.
  startedAt: () => RULES.countdownTicks + RULES.readyTicks + RULES.rounds[0]!.showTicks,
  outfit: givePhoto,
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.hits, falls: p.swapped })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: (mind, state, player) => botInput(mind, state, player),
  mine: (e, _state, player) => (e.type === 'pick' || e.type === 'done') && e.player === player,
  // Własny portret układa się od razu, a kto oddał i ile ma punktów, mówi serwer.
  // Na przełomie rund przewidywanie ma już następnego szpiega, więc pokazujemy to, co potwierdzone.
  view: (ahead, sure) =>
    ahead.phase !== sure.phase || ahead.round !== sure.round
      ? sure
      : {
          ...ahead,
          players: ahead.players.map((p, i) => {
            const { points, right, bonus, gained, hits, full, swapped } = sure.players[i]!;
            return { ...p, points, right, bonus, gained, hits, full, swapped };
          }),
        },
  movers: () => [],
};

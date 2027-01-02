import { copy, type Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { type BotMind, botInput, createBot } from './bots.ts';
import { createOlimpiada, IDLE_INPUT, placesOf, sportOf, step } from './olimpiada.ts';
import type { Input, OlimpiadaState } from './types.ts';

/** Olimpiada dla sieci. */
export const OLIMPIADA: Rules<OlimpiadaState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    left: 'press', right: 'press', up: 'press', act: 'press', lower: 'press', higher: 'press', holdUp: 'held', holdDown: 'held', hold: 'held',
    spot: { scale: 1, limit: 9, with: 'act' }, aim: { scale: 1000, limit: 1000 },
  },
  create: createOlimpiada,
  step,
  outfit: (state, player) => void (state.players[player]!.gear = true),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.medals[0] + p.medals[1] + p.medals[2], falls: p.slips })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => e.type === 'press' && e.player === player,
  // Nikt nikomu nie przeszkadza, więc własny start liczy się od razu. Punkty, medale i to, kto był najszybszy, mówi serwer.
  view(ahead, sure) {
    if (ahead.round !== sure.round || ahead.phase !== sure.phase) return copy(sure);
    return {
      ...ahead,
      players: ahead.players.map((p, i) => {
        const { points, gain, medals, marks, places, slips } = sure.players[i]!;
        const body = { ...p.body };
        if (sportOf(sure) === 'fence') body.a = sure.players[i]!.body.a;
        return { points, gain, medals, marks, places, slips, body, gear: p.gear };
      }),
    };
  },
  movers: () => [],
};

import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { type BotMind, botInput, createBot } from './bots.ts';
import { createHandcar, IDLE_INPUT, placesOf, step } from './handcar.ts';
import type { HandcarState, Input } from './types.ts';

/** Drezyna dla sieci. */
export const HANDCAR: Rules<HandcarState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { act: 'press', gap: { scale: 1, limit: 100_000, with: 'act' }, brake: 'held', left: 'press', right: 'press', own: 'press' },
  create: createHandcar,
  step,
  outfit: (state, player) => void (state.players[player]!.grease = true),
  sicken: (state, player, soups) => void (state.players[player]!.sick = soups),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.kills, falls: p.caught })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => (e.type === 'stroke' && e.player === player) || (e.type === 'throw' && e.by === player),
  // Jazda i własna pompa są przewidziane, a kogo zgarnęło, czyja zwrotnica jest przestawiona i kto ma ile punktów, mówi serwer.
  view: (ahead, sure) =>
    ahead.round !== sure.round || ahead.phase !== sure.phase || ahead.catches !== sure.catches
      ? { ...sure, train: { ...sure.train }, players: sure.players.map((p) => ({ ...p })) }
      : {
          ...ahead,
          train: { ...ahead.train },
          players: ahead.players.map((p, i) => {
            const { points, gain, kills, rank, by } = sure.players[i]!;
            return { ...p, points, gain, kills, rank, by };
          }),
        },
  movers: (state) => [...state.players, state.train],
};

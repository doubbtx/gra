import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { type BotMind, botInput, createBot } from './bots.ts';
import { createSubmarine, IDLE_INPUT, placesOf, step } from './submarine.ts';
import type { Input, SubmarineState } from './types.ts';

const MINE: ReadonlySet<string> = new Set(['stroke', 'patch', 'tight', 'shut', 'jam']);

/** Okręt podwodny dla sieci. */
export const SUBMARINE: Rules<SubmarineState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { move: { scale: 1, limit: 1 }, act: 'press', hold: 'held', gap: { scale: 1, limit: 100_000, with: 'act' } },
  create: createSubmarine,
  step,
  outfit: (state, player) => void (state.players[player]!.oil = true),
  sicken: (state, player, soups) => void (state.players[player]!.sick = soups),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.kills, falls: p.sunk })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => 'player' in e && e.player === player && MINE.has(e.type),
  // Ruch i własna pompa są przewidziane, a kto ile ma wody i kto już wyleciał, mówi serwer.
  view: (ahead, sure) =>
    ahead.round !== sure.round || ahead.phase !== sure.phase || ahead.order.length !== sure.order.length
      ? { ...sure, players: sure.players.map((p) => ({ ...p })) }
      : {
          ...ahead,
          players: ahead.players.map((p, i) => {
            const { water, points, gain, kills, rank, by } = sure.players[i]!;
            return { ...p, water, points, gain, kills, rank, by };
          }),
        },
  movers: (state) => state.players,
};

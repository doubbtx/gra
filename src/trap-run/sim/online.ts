import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { WINTER_RANGE } from '../data/track.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createRun, IDLE_INPUT, results, step } from './race.ts';
import { buildWay } from './track.ts';
import type { Input, RunState } from './types.ts';

const way = buildWay(WINTER_RANGE);

/** Tor pułapek dla sieci. */
export const TRAP_RUN: Rules<RunState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { moveX: { scale: 100, limit: 100 }, moveY: { scale: 100, limit: 100 }, jump: 'held', shove: 'press', col: { scale: 1, limit: 100, with: 'place' }, row: { scale: 1, limit: 100, with: 'place' }, place: 'press' },
  create: (players, seed) => createRun(WINTER_RANGE, players, seed),
  step: (state, inputs) => step(state, inputs, WINTER_RANGE),
  places: (state) => results(state).places,
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: (mind, state, player) => botInput(mind, state, player, WINTER_RANGE, way),
  mine: (e, _state, player) => (e.type === 'jump' || e.type === 'shove' || e.type === 'refused') && e.player === player,
  view: (ahead, sure) => ({
    ...ahead,
    round: sure.round,
    traps: sure.traps,
    players: ahead.players.map((p, i) => {
      const { finishedAt, points, places, victims, caught } = sure.players[i]!;
      return { ...p, finishedAt, points, places, victims, caught };
    }),
  }),
  movers: (state) => state.players,
};

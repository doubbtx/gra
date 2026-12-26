import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { BALLROOM } from '../data/hall.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createBrawl, IDLE_INPUT, results, step } from './brawl.ts';
import type { Input, SwapState } from './types.ts';

/** Zamiana dla sieci. */
export const SWAP: Rules<SwapState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    moveX: { scale: 100, limit: 100 }, moveY: { scale: 100, limit: 100 },
    lookX: { scale: 10000, limit: 10000 }, lookY: { scale: 10000, limit: 10000 },
    hit: 'held', dash: 'held',
  },
  create: (players, seed) => createBrawl(BALLROOM, players, seed),
  step: (state, inputs) => step(state, inputs, BALLROOM),
  places: (state) => results(state).places,
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: (mind, state, player) => botInput(mind, state, player, BALLROOM),
  mine: (e, state, player) => (e.type === 'swing' || e.type === 'dash' || e.type === 'throw' || e.type === 'lift') && e.body === state.players[player]!.body,
  view: (ahead, sure) => ({
    ...ahead,
    turn: sure.turn,
    players: sure.players,
    chairs: ahead.chairs.map((c) => ({ ...c })),
    bodies: ahead.bodies.map((b, i) => ({ ...b, health: sure.bodies[i]!.health, downUntil: sure.bodies[i]!.downUntil })),
  }),
  movers: (state) => [...state.bodies, ...state.chairs],
};

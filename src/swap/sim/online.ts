import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { BALLROOM } from '../data/hall.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createBrawl, IDLE_INPUT, results, step } from './brawl.ts';
import type { GameEvent, Input, SwapState } from './types.ts';

/** Skutki własnych klawiszy, które widać i słychać od razu. */
const MINE = new Set<GameEvent['type']>(['swing', 'dash', 'reach', 'throw', 'lift', 'hurl']);

/** Zamiana dla sieci. */
export const SWAP: Rules<SwapState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    moveX: { scale: 100, limit: 100 }, moveY: { scale: 100, limit: 100 },
    lookX: { scale: 10000, limit: 10000 }, lookY: { scale: 10000, limit: 10000 },
    hit: 'held', grab: 'held', dash: 'held',
  },
  create: (players, seed) => createBrawl(BALLROOM, players, seed),
  step: (state, inputs) => step(state, inputs, BALLROOM),
  outfit: (state, player) => void (state.players[player]!.brass = true),
  places: (state) => results(state).places,
  tally: (state) => state.players.map((p) => ({ hits: p.knockouts, falls: p.downs })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: (mind, state, player) => botInput(mind, state, player, BALLROOM),
  // Własny celny cios też czuć od razu. Czekanie na serwer zabrałoby mu cały ciężar.
  mine: (e, state, player) => (e.type === 'hit' ? e.player === player && (e.how === 'jab' || e.how === 'strong') : MINE.has(e.type) && 'body' in e && e.body === state.players[player]!.body),
  view: (ahead, sure) => ({
    ...ahead,
    turn: sure.turn,
    players: sure.players,
    items: ahead.items.map((item) => ({ ...item })),
    bodies: ahead.bodies.map((b, i) => ({ ...b, health: sure.bodies[i]!.health, downUntil: sure.bodies[i]!.downUntil })),
  }),
  movers: (state) => [...state.bodies, ...state.items],
};

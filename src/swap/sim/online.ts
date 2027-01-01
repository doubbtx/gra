import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { HALLS } from '../data/hall.ts';
import { WEAPONS } from '../data/weapons.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createBrawl, hallOf, IDLE_INPUT, results, step } from './brawl.ts';
import type { GameEvent, Input, SwapState } from './types.ts';

/** Skutki własnych klawiszy, które widać i słychać od razu. */
const MINE = new Set<GameEvent['type']>(['swing', 'strike', 'dash', 'toss']);

/** Zamiana dla sieci. */
export const SWAP: Rules<SwapState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    moveX: { scale: 100, limit: 100 }, moveY: { scale: 100, limit: 100 },
    lookX: { scale: 10000, limit: 10000 }, lookY: { scale: 10000, limit: 10000 },
    hit: 'held', hat: 'held', dash: 'held', pick: { scale: 1, limit: WEAPONS.length - 1 },
  },
  create: (players, seed) => createBrawl(HALLS[hallOf(seed, players)]!, players, seed),
  fresh: { key: 'swap', memory: 1, topics: ({ hall }) => [hall] },
  step: (state, inputs) => step(state, inputs, HALLS[state.hall]!),
  outfit: (state, player) => void (state.players[player]!.twin = true),
  startedAt: (state) => (state.phase === 'choose' || state.phase === 'countdown' ? Infinity : state.startedAt),
  places: (state) => results(state).places,
  tally: (state) => state.players.map((p) => ({ hits: p.points, falls: p.downs })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: (mind, state, player) => botInput(mind, state, player, HALLS[state.hall]!),
  // Własny celny cios też czuć od razu. Czekanie na serwer zabrałoby mu cały ciężar.
  mine: (e, state, player) => (e.type === 'hit' ? e.player === player && WEAPONS[e.weapon]!.shape !== 'shot' : MINE.has(e.type) && 'body' in e && e.body === state.players[player]!.body),
  view: (ahead, sure) => ({
    ...ahead,
    players: sure.players,
    corks: ahead.corks.map((cork) => ({ ...cork })),
    // Kto w kogo wskoczył, mówi serwer. Do tego czasu czapka, która według nas już doleciała, wisi przy trafionym.
    hats: ahead.hats.map((hat, i) => {
      const { body } = ahead.players[i]!;
      if (body === sure.players[i]!.body) return { ...hat };
      const { x, y } = ahead.bodies[body]!;
      return { ...hat, mode: 'fly' as const, x, y };
    }),
    bodies: ahead.bodies.map((b, i) => ({ ...b, health: sure.bodies[i]!.health, downUntil: sure.bodies[i]!.downUntil })),
  }),
  movers: (state) => [...state.bodies, ...state.hats, ...state.corks],
};

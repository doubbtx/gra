import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createCrew, IDLE_INPUT, placesOf, seatOf, step } from './crew.ts';
import type { CrewState, GameEvent, Input } from './types.ts';

/** Skutki własnych klawiszy: każdy widzi od razu to, co robi z własnego miejsca. */
const DRIVER = new Set<GameEvent['type']>(['boost', 'crash', 'bump']);
const GUNNER = new Set<GameEvent['type']>(['shot', 'click', 'drop', 'loaded']);

/** Załoga dla sieci. */
export const CREW: Rules<CrewState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    left: { scale: 100, limit: 100 }, right: { scale: 100, limit: 100 }, boost: 'held',
    lookX: { scale: 10000, limit: 10000 }, lookY: { scale: 10000, limit: 10000 }, lift: { scale: 1000, limit: 1000 }, fire: 'held',
    w: 'press', a: 'press', s: 'press', d: 'press',
  },
  create: createCrew,
  step,
  outfit: (state, player) => void (state.players[player]!.loader = true),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.hits, falls: p.downs })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine(e, state, player) {
    const { tank, role } = seatOf(state, player);
    return 'tank' in e && e.tank === tank && (role === 'driver' ? DRIVER : GUNNER).has(e.type);
  },
  view: (ahead, sure) => ({
    ...ahead,
    // Trafienia, rozbite czołgi i punkty ogłasza serwer.
    players: sure.players,
    tanks: ahead.tanks.map((t, i) => {
      const { health, downUntil, safeUntil } = sure.tanks[i]!;
      return ahead.round === sure.round ? { ...t, health, downUntil, safeUntil } : { ...t };
    }),
  }),
  movers: (state) => state.tanks,
};

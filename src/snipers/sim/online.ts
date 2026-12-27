import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createSnipers, IDLE_INPUT, placesOf, step } from './snipers.ts';
import type { Input, SniperState } from './types.ts';

/** Zawody snajperskie dla sieci. */
export const SNIPERS: Rules<SniperState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { x: { scale: 100000, limit: 30000, with: 'fire' }, z: { scale: 100000, limit: 14000, with: 'fire' }, hold: 'held', fire: 'press' },
  create: createSnipers,
  fresh: { key: 'snipers', memory: 2, topics: ({ guns }) => guns.map(({ gun }) => gun) },
  step,
  outfit: (state, player) => void (state.players[player]!.gauge = true),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.hits, falls: p.spited })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: (mind, state, player) => botInput(mind, state, player),
  mine: (e, _state, player) => (e.type === 'shot' || e.type === 'hold') && e.player === player,
  // Cele stoją tak, jak widzi je serwer, żeby padały razem z dźwiękiem. Wózki i złoty krasnal są już tam, gdzie doleci pocisk.
  view: (ahead, sure) => ({
    ...ahead,
    smoke: sure.smoke,
    cows: sure.cows,
    targets: sure.targets.map((t, i) => ({ ...t, x: t.vx && ahead.targets[i]!.upAt === t.upAt ? ahead.targets[i]!.x : t.x })),
    players: ahead.players.map((p, i) => {
      const { points, hits, shots, farthest, spited } = sure.players[i]!;
      return { ...p, points, hits, shots, farthest, spited };
    }),
  }),
  movers: () => [],
};

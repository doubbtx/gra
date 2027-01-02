import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createPlanes, IDLE_INPUT, placesOf, step } from './planes.ts';
import type { Input, Player, PlanesState } from './types.ts';

const MINE: ReadonlySet<string> = new Set(['shot', 'roll', 'drop', 'jam']);
/** Wysokość też się wygładza, więc udaje drugie miejsce na mapie. */
const heightOf = (p: Player) => ({ get x() { return p.z; }, set x(z: number) { p.z = z; }, y: 0 });

/** Dwupłatowce dla sieci. */
export const PLANES: Rules<PlanesState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { x: { scale: 1000, limit: 1000 }, y: { scale: 1000, limit: 1000 }, z: { scale: 1000, limit: 1000 }, gas: { scale: 1, limit: 1 }, fire: 'held', roll: 'press', drop: 'press' },
  create: createPlanes,
  step,
  outfit: (state, player) => void (state.players[player]!.cooler = true),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.downs + p.rams, falls: p.falls })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => 'player' in e && e.player === player && MINE.has(e.type),
  // Ruch bierze się z tego, co przewidziane, a to, kto komu co urwał i kto spada, mówi serwer.
  view: (ahead, sure) => ({
    ...ahead,
    flour: [...sure.flour],
    players: ahead.players.map((p, i) => {
      const q = sure.players[i]!;
      if (p.plane !== q.plane) return { ...q };
      const { how, since, hp, bag, blind, by, byAt, fixed, points, downs, parts, rams, falls } = q;
      return { ...p, how, since, hp, bag, blind, by, byAt, fixed, points, downs, parts, rams, falls };
    }),
  }),
  movers: (state) => [...state.players, ...state.players.map(heightOf)],
};

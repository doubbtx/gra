import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import type { Input, SurvivorsState } from './types.ts';
import { createWatch, IDLE_INPUT, placesOf, step } from './watch.ts';

const slices = <T extends Record<string, number[]>>(lists: T): T => {
  const result: Record<string, number[]> = {};
  for (const key in lists) result[key] = lists[key]!.slice();
  return result as T;
};

/** Nocna warta dla sieci. */
export const SURVIVORS: Rules<SurvivorsState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { moveX: { scale: 100, limit: 100 }, moveY: { scale: 100, limit: 100 }, pick1: 'press', pick2: 'press', pick3: 'press' },
  create: createWatch,
  step,
  // Wrogów jest ponad sto, więc ich listy kopiuje się w całości, a nie liczba po liczbie.
  copy: (state) => ({
    ...state,
    players: state.players.map((p) => ({ ...p, gear: p.gear.slice(), offer: p.offer.slice() })),
    foes: slices(state.foes),
    tins: slices(state.tins),
    slippers: slices(state.slippers),
    events: [],
  }),
  places: placesOf,
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _, player) => (e.type === 'throw' || e.type === 'soup' || e.type === 'horn' || e.type === 'pick') && e.player === player,
  view: (ahead, sure) => ({
    ...ahead,
    players: ahead.players.map((p, i) => {
      const { health, points, collected, level, kills, falls, reports, safeUntil, beastUntil, offer, spent } = sure.players[i]!;
      // Karty znikają od razu po naciśnięciu, a pokazują się dopiero, gdy awans potwierdzi serwer.
      return { ...p, health, points, collected, level, kills, falls, reports, safeUntil, beastUntil, offer: p.spent === spent ? offer : [] };
    }),
  }),
  movers: (state) => state.players,
};

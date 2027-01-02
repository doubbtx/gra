import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import type { GameEvent, Input, WorkshopState } from './types.ts';
import { createWorkshop, IDLE_INPUT, placesOf, step } from './workshop.ts';

/** To, co zrobiły własne ręce. Kto kogo trafił i co komu ukradł, mówi serwer. */
const MINE = new Set<GameEvent['type']>(['pick', 'throw', 'fit', 'work', 'slip', 'tight', 'dig', 'pry', 'puff', 'swing', 'crank']);

/** Warsztat dla sieci. */
export const WORKSHOP: Rules<WorkshopState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    moveX: { scale: 100, limit: 100 }, moveY: { scale: 100, limit: 100 }, lookX: { scale: 1000, limit: 1000 }, lookY: { scale: 1000, limit: 1000 },
    target: { scale: 1, limit: 1e6, with: 'use' }, use: 'press', hold: 'held', swing: 'press', work: { scale: 1000, limit: 4000, with: 'use' },
  },
  create: createWorkshop,
  step,
  outfit: (state, player) => void (state.players[player]!.tape = true),
  sicken: (state, player, soups) => void (state.players[player]!.sick = soups),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.bonks + p.stolen + p.burst, falls: p.bonked })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: (mind, state, player) => {
    const input = botInput(mind, state, player);
    // Boty podają kierunek jako odległość do celu, a w sieci mieści się tylko sam kierunek.
    const long = Math.max(1, Math.sqrt(input.lookX * input.lookX + input.lookY * input.lookY));
    return { ...input, lookX: input.lookX / long, lookY: input.lookY / long };
  },
  mine: (e, _state, player) => MINE.has(e.type) && 'player' in e && e.player === player,
  view: (ahead, sure) =>
    ahead.round !== sure.round || ahead.phase !== sure.phase
      ? { ...sure, players: sure.players.map((p) => ({ ...p })) }
      : {
          ...ahead,
          players: ahead.players.map((p, i) => {
            const { points, gained, tight, engines, stolen, burst, robbed, bonks, bonked, stunUntil, mercyUntil } = sure.players[i]!;
            return { ...p, points, gained, tight, engines, stolen, burst, robbed, bonks, bonked, stunUntil, mercyUntil };
          }),
          cars: ahead.cars.map((car, i) => ({ ...car, goneAt: sure.cars[i]!.goneAt, place: sure.cars[i]!.place })),
        },
  movers: (state) => state.players,
};

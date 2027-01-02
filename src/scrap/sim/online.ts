import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createScrap, IDLE_INPUT, placesOf, step } from './scrap.ts';
import type { Input, ScrapState } from './types.ts';

const unit = { scale: 1000, limit: 1000 };
const pedal = { scale: 100, limit: 100 };

/** Wojna złomów dla sieci. */
export const SCRAP: Rules<ScrapState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { gas: pedal, steer: pedal, x: unit, y: unit, roof: 'held', front: 'held', rear: 'press', pick: { scale: 1, limit: 18 }, done: 'press' },
  create: createScrap,
  step,
  outfit: (state, player) => void (state.players[player]!.kit = true),
  startedAt: (state) => state.startedAt,
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.wrecks, falls: p.falls })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => (e.type === 'fire' || e.type === 'rear' || e.type === 'drop' || e.type === 'pick' || e.type === 'punch' || e.type === 'crank') && e.player === player,
  // Jazdę i składanie widać od razu, a życie, części i punkty mówi serwer.
  view: (ahead, sure) => ({
    ...ahead,
    spots: sure.spots,
    junk: sure.junk,
    machines: sure.machines,
    barrels: sure.barrels,
    players: ahead.players.map((p, i) => {
      const q = sure.players[i]!;
      if (p.how !== q.how) return { ...q };
      const { hp, parts, foe, points, wrecks, torn, survived, falls, dealt, crushed, tipped, stun, airAt, airUntil, airBy, hop, grab, gripped, blind, ball } = q;
      return { ...p, hp, parts, foe, points, wrecks, torn, survived, falls, dealt, crushed, tipped, stun, airAt, airUntil, airBy, hop, grab, gripped, blind, ball, stall: q.stall ? p.stall : 0 };
    }),
  }),
  movers: (state) => state.players,
};

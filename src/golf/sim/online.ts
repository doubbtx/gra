import type { Rules } from '../../net/rules.ts';
import { botInput, createBot } from './bots.ts';
import { createGolf, step, placesOf, IDLE, type Golf, type Input } from './golf.ts';
const axis = { scale: 1000, limit: 150000, with: 'fire' };
export const GOLF: Rules<Golf, Input, ReturnType<typeof createBot>> = {
  idle: IDLE,
  fields: { x: axis, y: axis, slope: { ...axis, limit: 3000 }, hold: 'held', fire: 'press' },
  create: createGolf,
  step,
  places: placesOf,
  createBot,
  think: botInput,
  outfit: (s, i) => {
    s.players[i]!.gear = true;
  },
  tally: (s) => s.players.map((p) => ({ hits: p.finished + p.flips, falls: p.falls })),
  mine: (e, s, i) => e.type === 'fire' && e.player === i && s.phase === 'play',
  view: (ahead, sure) => ({ ...ahead, players: ahead.players.map((p, i) => ({ ...p, points: sure.players[i]!.points })) }),
  movers: (s) => s.players,
};

import { BARRACKS_YARD } from '../data/arena.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import type { Rules } from '../net/rules.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createMatch, IDLE_INPUT, standings, step } from './match.ts';
import { buildGrid } from './navigation.ts';
import type { Input, MatchState } from './types.ts';

const grid = buildGrid(BARRACKS_YARD);

/** Jeden nabój dla sieci. */
export const ONE_BULLET: Rules<MatchState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    moveX: { scale: 100, limit: 100 }, moveY: { scale: 100, limit: 100 },
    lookX: { scale: 10000, limit: 10000, with: 'fire' }, lookY: { scale: 10000, limit: 10000, with: 'fire' }, slope: { scale: 10000, limit: 20000, with: 'fire' },
    fire: 'press', charge: 'press',
  },
  create: (players, seed) => createMatch(BARRACKS_YARD, players, seed),
  step: (state, inputs) => step(state, inputs, BARRACKS_YARD),
  // Drugi nabój leży w kieszeni, dopóki pierwszy jest w lufie.
  outfit(state, player) {
    state.players[player]!.spare = state.bullets.length;
    state.bullets.push({ ...state.bullets[player]!, id: state.bullets.length });
  },
  places(state) {
    const places: number[] = [];
    for (const row of standings(state)) places[row.player] = row.place;
    return places;
  },
  tally: (state) => state.players.map((p) => ({ hits: p.kills, falls: p.deaths, hats: p.deaths })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: (mind, state, player) => botInput(mind, state, player, grid),
  mine: (e, _state, player) => (e.type === 'shot' || e.type === 'click' || e.type === 'charge') && e.player === player,
  view: (ahead, sure) => ({
    ...ahead,
    hats: sure.hats,
    bullets: ahead.bullets.map((b) => ({ ...b })),
    players: ahead.players.map((p, i) => {
      const { alive, hats, kills, deaths, shots, x, y } = sure.players[i]!;
      return { ...p, alive, hats, kills, deaths, shots, ...(alive ? {} : { x, y }) };
    }),
  }),
  movers: (state) => [...state.players, ...state.bullets],
};

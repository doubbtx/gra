import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { nextTrack, trackOf } from './build.ts';
import { createRun, IDLE_INPUT, results, step } from './race.ts';
import type { Input, RunState } from './types.ts';

/** Tor pułapek dla sieci. */
export const TRAP_RUN: Rules<RunState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { moveX: { scale: 100, limit: 100 }, moveY: { scale: 100, limit: 100 }, jump: 'held', shove: 'press', target: { scale: 1, limit: 100, with: 'fire' }, fire: 'press' },
  create: (players, seed) => createRun(trackOf(seed), players, seed),
  step: (state, inputs) => step(state, inputs, trackOf(state.track), nextTrack),
  outfit: (state, player) => void (state.players[player]!.shod = true),
  places: (state) => results(state).places,
  tally: (state) => state.players.map((p) => ({ hits: p.victims + p.thrown, falls: p.caught })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: (mind, state, player) => botInput(mind, state, player, trackOf(state.track)),
  mine: (e, _state, player) => (e.type === 'jump' || e.type === 'shove' || e.type === 'refused' || e.type === 'kneel' || e.type === 'shot') && e.player === player,
  view: (ahead, sure) => ({
    ...ahead,
    round: sure.round,
    // Pułapki zostają z przewidywania: ostrzegają na długo przed tym, zanim zadziałają, więc własny klik widać od razu.
    players: ahead.players.map((p, i) => {
      const { points, places, victims, thrown, caught } = sure.players[i]!;
      return { ...p, points, places, victims, thrown, caught };
    }),
  }),
  movers: (state) => state.players,
};

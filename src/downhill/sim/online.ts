import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { type BotMind, botInput, createBot } from './bots.ts';
import { createDownhill, IDLE_INPUT, placesOf, step } from './downhill.ts';
import type { DownhillState, Input } from './types.ts';

const MINE: ReadonlySet<string> = new Set(['leap', 'fire', 'load', 'over', 'helmet']);

/** Na pełnej petardzie dla sieci. */
export const DOWNHILL: Rules<DownhillState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { move: { scale: 1, limit: 1 }, lean: { scale: 1, limit: 1 }, jump: 'press', fire: 'press' },
  create: createDownhill,
  step,
  outfit: (state, player) => void (state.players[player]!.spring = true),
  sicken: (state, player, soups) => void (state.players[player]!.sick = soups),
  startedAt: (state) => (state.race > 0 || state.phase === 'over' ? 0 : state.phase === 'grid' ? state.phaseEndsAt : RULES.grid),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.steals, falls: p.robbed + p.wrecks })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => 'player' in e && e.player === player && MINE.has(e.type),
  // Jazda i lot są przewidziane, a kto jest na mecie i kto komu zabrał fotel, mówi serwer.
  view: (ahead, sure) =>
    ahead.race !== sure.race || ahead.phase !== sure.phase
      ? { ...sure, carts: sure.carts.map((c) => ({ ...c })), players: sure.players.map((p) => ({ ...p })) }
      : {
          ...ahead,
          carts: ahead.carts.map((c) => ({ ...c })),
          players: ahead.players.map((p, i) => {
            const { place, gain, points, steals, robbed, wrecks } = sure.players[i]!;
            return { ...p, place, gain, points, steals, robbed, wrecks };
          }),
        },
  movers: (state) => [...state.players, ...state.carts],
};

import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { type BotMind, botInput, createBot } from './bots.ts';
import { createFog, IDLE_INPUT, placesOf, step } from './fog.ts';
import type { FogState, Input } from './types.ts';

const MINE: ReadonlySet<string> = new Set(['shot', 'flash', 'throw']);

/** Artyleria na ślepo dla sieci. */
export const FOG: Rules<FogState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    moveX: { scale: 100, limit: 100 }, moveY: { scale: 100, limit: 100 },
    // Cel idzie razem ze strzałem, żeby spóźniony strzał nie poleciał gdzie indziej.
    lookX: { scale: 50, limit: 5000, with: 'act' }, lookY: { scale: 50, limit: 5000, with: 'act' },
    act: 'press', trick: 'press', soft: 'held',
  },
  create: createFog,
  step,
  outfit: (state, player) => void (state.players[player]!.felt = true),
  // Trzy sekundy stania nic tu nie znaczą, więc po grochówce szeregowy krzywo przykręca koło i każdą rundę zaczyna się bez niego.
  sicken: (state, player, soups) => void Object.assign(state.players[player]!, { sick: soups, hp: state.players[player]!.hp - 1 }),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.kills, falls: p.downs })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => 'by' in e && e.by === player && MINE.has(e.type),
  // Jazda i własne strzały są przewidziane, a kto oberwał i kto ma ile punktów, mówi serwer.
  view: (ahead, sure) =>
    ahead.round !== sure.round || ahead.phase !== sure.phase
      ? { ...sure, players: sure.players.map((p) => ({ ...p })), cows: sure.cows.map((cow) => ({ ...cow })) }
      : {
          ...ahead,
          cows: ahead.cows.map((cow) => ({ ...cow })),
          players: ahead.players.map((p, i) => {
            const { points, gain, kills, grazes, hp, hurtAt, out, outAt, by, crates, flares } = sure.players[i]!;
            return { ...p, points, gain, kills, grazes, hp, hurtAt, out, outAt, by, crates, flares };
          }),
        },
  movers: (state) => [...state.players, ...state.cows],
};

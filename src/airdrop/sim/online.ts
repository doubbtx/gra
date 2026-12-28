import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { createAirdrop, IDLE_INPUT, placesOf, step } from './airdrop.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import type { AirdropState, Input } from './types.ts';

const MINE: ReadonlySet<string> = new Set(['kick', 'swing', 'grab']);

/** Desant dla sieci. */
export const AIRDROP: Rules<AirdropState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { x: { scale: 100, limit: 100 }, y: { scale: 100, limit: 100 }, dive: 'held', tug: 'held', open: 'press', kick: 'press' },
  create: createAirdrop,
  step,
  outfit: (state, player) => void (state.players[player]!.rated = true),
  sicken: (state, player, soups) => void (state.players[player]!.sick = soups),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.kicks + p.cords, falls: p.crashes + p.spited })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => 'player' in e && e.player === player && (MINE.has(e.type) || (e.type === 'open' && e.by < 0)),
  // Kto spada, a kto już stoi, mówi serwer. Reszta to ruch, więc bierze się go z tego, co przewidziane.
  view: (ahead, sure) =>
    ahead.jump !== sure.jump || ahead.phase !== sure.phase
      ? { ...sure, players: sure.players.map((p) => ({ ...p })) }
      : {
          ...ahead,
          cans: sure.cans,
          players: ahead.players.map((p, i) => {
            const { points, gained, loot, kicks, cords, crashes, geese, spited, crashed, inside } = sure.players[i]!;
            return { ...p, points, gained, loot, kicks, cords, crashes, geese, spited, crashed, inside };
          }),
        },
  movers: (state) => state.players,
};

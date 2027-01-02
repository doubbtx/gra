import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { DEEDS, RULES } from '../data/rules.ts';
import { createAuction, IDLE_INPUT, placesOf, step } from './auction.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import type { AuctionState, Input } from './types.ts';

const MINE: ReadonlySet<string> = new Set(['choose', 'bribe', 'ready', 'check', 'raise', 'duck', 'throw']);

/** Przetarg dla sieci. */
export const AUCTION: Rules<AuctionState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { act: 'press', what: { scale: 1, limit: DEEDS.length, with: 'act' }, which: { scale: 1, limit: 16, with: 'act' } },
  create: createAuction,
  step,
  outfit: (state, player) => void Object.assign(state.players[player]!, { stethoscope: true, boots: 0, left: RULES.looks + 1 }),
  sicken: (state, player, soups) => void (state.players[player]!.sick = soups),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.hits, falls: p.bruises })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => 'player' in e && e.player === player && MINE.has(e.type),
  // Własne kliknięcia i cena są przewidziane, a kto co kupił, co było w środku i ile ma pieniędzy, mówi serwer.
  view: (ahead, sure) =>
    ahead.phase !== sure.phase || ahead.round !== sure.round
      ? sure
      : {
          ...ahead,
          players: ahead.players.map((p, i) => {
            const { cash, goods, stock, sales, earned, hits, bruises, lies, points, dazedUntil } = sure.players[i]!;
            return { ...p, cash, goods, stock, sales, earned, hits, bruises, lies, points, dazedUntil };
          }),
        },
  movers: () => [],
};

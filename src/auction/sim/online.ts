import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { createAuction, IDLE_INPUT, placesOf, step } from './auction.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import type { AuctionState, Input } from './types.ts';

const MINE: ReadonlySet<string> = new Set(['up', 'duck', 'throw', 'whisper']);

/** Przetarg dla sieci. */
export const AUCTION: Rules<AuctionState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { hold: 'held', duck: 'press', act: 'press', aim: { scale: 1, limit: RULES.maxPlayers, with: 'act' }, claim: { scale: 1, limit: 3, with: 'act' } },
  create: createAuction,
  step,
  outfit: (state, player) => void Object.assign(state.players[player]!, { stethoscope: true, boots: RULES.boots - 1 }),
  sicken: (state, player, soups) => void (state.players[player]!.sick = soups),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.hits, falls: p.bruises })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => 'player' in e && e.player === player && (MINE.has(e.type) || (e.type === 'down' && !e.hit)),
  // Cena i własna tabliczka są przewidziane, a kto kupił i ile ma pieniędzy, mówi serwer.
  view: (ahead, sure) =>
    ahead.phase !== sure.phase || ahead.crate !== sure.crate
      ? sure
      : {
          ...ahead,
          sale: sure.sale,
          players: ahead.players.map((p, i) => {
            const { cash, goods, won, cuts, hits, bruises, lies, points } = sure.players[i]!;
            return { ...p, cash, goods, won, cuts, hits, bruises, lies, points };
          }),
        },
  movers: () => [],
};

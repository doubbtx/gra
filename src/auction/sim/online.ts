import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { DEEDS, RULES } from '../data/rules.ts';
import { createAuction, IDLE_INPUT, placesOf, step } from './auction.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import type { AuctionState, Input } from './types.ts';

const MINE: ReadonlySet<string> = new Set(['put', 'take', 'ready', 'duck', 'throw']);

/** Przetarg dla sieci. */
export const AUCTION: Rules<AuctionState, Input, BotMind> = {
  idle: IDLE_INPUT,
  // `which` to najczęściej oferta w pięćdziesiątkach, więc mieści się do 12 500 zł.
  fields: { act: 'press', what: { scale: 1, limit: DEEDS.length, with: 'act' }, which: { scale: 1, limit: 250, with: 'act' } },
  create: createAuction,
  step,
  outfit: (state, player) => void Object.assign(state.players[player]!, { stethoscope: true, boots: 0 }),
  sicken: (state, player, soups) => void (state.players[player]!.sick = soups * RULES.sickLots),
  places: placesOf,
  // Na medale liczy się but w głowę i skrzynia, na której ktoś stracił: trafił sprzedawca, a oberwał kupiec.
  tally: (state) => {
    const bad = state.sales.filter((sale) => sale.buyer >= 0 && sale.worth < sale.price);
    return state.players.map((p, id) => ({ hits: p.hits + bad.filter((sale) => sale.owners.includes(id)).length, falls: p.bruises + bad.filter((sale) => sale.buyer === id).length }));
  },
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => 'player' in e && e.player === player && MINE.has(e.type),
  // Własne pakowanie, unik i but widać od razu. Cenę i to, kto prowadzi, mówi serwer, bo ktoś mógł podbić chwilę wcześniej.
  view: (ahead, sure) =>
    ahead.phase !== sure.phase || ahead.round !== sure.round || ahead.lot !== sure.lot
      ? sure
      : {
          ...ahead,
          price: sure.price,
          leader: sure.leader,
          seen: sure.seen,
          phaseEndsAt: sure.phaseEndsAt,
          sales: sure.sales,
          players: ahead.players.map((p, i) => {
            const { cash, earned, gained, scrapped, dumped, hits, bruises, dazedUntil } = sure.players[i]!;
            return { ...p, cash, earned, gained, scrapped, dumped, hits, bruises, dazedUntil };
          }),
        },
  movers: () => [],
};

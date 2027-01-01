import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createJunk, IDLE_INPUT, placesOf, seeks, step } from './junk.ts';
import type { Input, JunkState } from './types.ts';

const MINE: ReadonlySet<string> = new Set(['shot', 'change']);

/** Chowany w graty dla sieci. */
export const JUNK: Rules<JunkState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    moveX: { scale: 100, limit: 100 }, moveY: { scale: 100, limit: 100 },
    // Cel idzie razem ze strzałem, żeby spóźniony strzał nie poleciał gdzie indziej.
    lookX: { scale: 5000, limit: 5000, with: 'act' }, lookY: { scale: 5000, limit: 5000, with: 'act' }, tilt: { scale: 2000, limit: 6000, with: 'act' },
    act: 'press', sing: 'press',
  },
  create: createJunk,
  step,
  outfit: (state, player) => void (state.players[player]!.socks = true),
  // Schowany traci początek chowania, a kto szuka w pierwszej rundzie, ten stoi chwilę w drzwiach.
  startedAt: () => 0,
  sicken: (state, player, soups) => void (seeks(state, player) && (state.players[player]!.sick = soups)),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.finds, falls: p.caught })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => 'player' in e && e.player === player && MINE.has(e.type),
  // Kto wpadł, który grat się rozpadł, kto co niesie i ile jest punktów, mówi serwer. Ruch i własne przebranie są przewidziane.
  view: (ahead, sure) => ({
    ...ahead,
    gone: sure.gone,
    loot: sure.loot,
    phaseEndsAt: ahead.phase === sure.phase ? sure.phaseEndsAt : ahead.phaseEndsAt,
    players: ahead.players.map((p, i) => {
      const { kind, foundAt, points, gained, finds, caught, stole, cheek, loot } = sure.players[i]!;
      // Kto wpadł dopiero w przewidywaniu, ten do wieści z serwera dalej jest gratem.
      const own = ahead.round !== sure.round ? { kind: p.kind, foundAt: p.foundAt } : { kind: foundAt >= 0 || p.kind < 0 ? kind : p.kind, foundAt };
      return { ...p, ...own, loot, points, gained, finds, caught, stole, cheek };
    }),
  }),
  movers: (state) => state.players,
};

import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { type BotMind, botInput, createBot } from './bots.ts';
import { createPoczta, IDLE_INPUT, placesOf, step } from './poczta.ts';
import type { Input, PocztaState } from './types.ts';

/** Numery paczek idą w rozkazie tylko razem z kliknięciem, żeby nie słać ich przy każdym ruchu myszy. */
const PACK = { scale: 1, limit: 4095 } as const;

/** Poczta wojskowa dla sieci. */
export const POCZTA: Rules<PocztaState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { grab: 'press', pick: { ...PACK, with: 'grab' }, stamp: 'press', mark: { ...PACK, with: 'stamp' } },
  create: createPoczta,
  step,
  outfit: (state, player) => void (state.players[player]!.gear = true),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.fooled, falls: p.bad })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => e.type === 'reach' && e.player === player,
  // Własna łapa rusza od razu, ale kto był pierwszy i co było w środku, mówi dopiero serwer.
  view: (ahead, sure) => ({
    ...ahead,
    phase: sure.phase,
    players: ahead.players.map((p, i) => {
      const { points, run, runUntil, good, bad, dark, fooled, best, late } = sure.players[i]!;
      return { ...p, points, run, runUntil, good, bad, dark, fooled, best, late };
    }),
  }),
  movers: () => [],
};

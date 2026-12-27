import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import type { GameEvent, Input, VipState } from './types.ts';
import { createVip, IDLE_INPUT, placesOf, step } from './vip.ts';

/** To, co zrobiły własne ręce. Kto oberwał, mówi serwer. */
const MINE = new Set<GameEvent['type']>(['raise', 'hide', 'throw', 'lunge', 'mark', 'placed', 'dress', 'alone']);

/** VIP dla sieci. */
export const VIP: Rules<VipState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    moveX: { scale: 100, limit: 100 }, moveY: { scale: 100, limit: 100 }, x: { scale: 100, limit: 4000 }, y: { scale: 100, limit: 4000 },
    run: 'held', act: 'held', trick: 'held', dress: 'held',
  },
  create: createVip,
  step,
  outfit: (state, player) => void (state.players[player]!.fizz = true),
  sicken: (state, player, soups) => void (state.players[player]!.sick = soups),
  startedAt: () => RULES.countdownTicks + RULES.planTicks,
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.splats + p.caught + p.saved, falls: p.jailed })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => MINE.has(e.type) && 'player' in e && e.player === player,
  view: (ahead, sure) =>
    ahead.round !== sure.round || ahead.phase !== sure.phase
      ? { ...sure, players: sure.players.map((p) => ({ ...p })) }
      : {
          ...ahead,
          minister: { ...ahead.minister, splats: sure.minister.splats, dirtyAt: sure.minister.dirtyAt },
          bystanders: sure.bystanders,
          players: ahead.players.map((p, i) => {
            const { points, gained, splats, caught, saved, fooled, wrong, jailed, jailUntil, sorryUntil, dirtyAt, look, seen, known, hunt } = sure.players[i]!;
            return { ...p, points, gained, splats, caught, saved, fooled, wrong, jailed, jailUntil, sorryUntil, dirtyAt, look, seen, known, hunt };
          }),
        },
  movers: (state) => state.players,
};

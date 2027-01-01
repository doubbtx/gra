import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { planOf, RULES } from '../data/rules.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import type { GameEvent, Input, VipState } from './types.ts';
import { createVip, IDLE_INPUT, placesOf, step } from './vip.ts';

/** To, co zrobiły własne ręce. Kto oberwał, mówi serwer. */
const MINE = new Set<GameEvent['type']>(['scope', 'raise', 'hide', 'shot', 'fire', 'drop', 'pick', 'lunge', 'push', 'check', 'stairs', 'mark', 'placed']);

/** Zamach dla sieci. */
export const VIP: Rules<VipState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    moveX: { scale: 100, limit: 100 }, moveY: { scale: 100, limit: 100 },
    x: { scale: 100, limit: 9000 }, y: { scale: 100, limit: 9000 }, z: { scale: 100, limit: 9000 },
    run: 'held', act: 'held', trick: 'held', use: 'held',
  },
  create: createVip,
  step,
  outfit: (state, player) => void (state.players[player]!.fizz = true),
  sicken: (state, player, soups) => void (state.players[player]!.sick = soups),
  startedAt: () => RULES.countdownTicks + planOf(0),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.hits + p.caught + p.saved + p.bombs, falls: p.jailed })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => MINE.has(e.type) && 'player' in e && e.player === player,
  view: (ahead, sure) =>
    ahead.round !== sure.round || ahead.phase !== sure.phase
      ? { ...sure, players: sure.players.map((p) => ({ ...p })) }
      : {
          ...ahead,
          minister: { ...ahead.minister, hits: sure.minister.hits, hitAt: sure.minister.hitAt, downAt: sure.minister.downAt },
          bystanders: sure.bystanders,
          players: ahead.players.map((p, i) => {
            const { points, gained, hits, caught, saved, bombs, wrong, jailed, jailUntil, shot, sorryUntil, downAt, look, known, hunt } = sure.players[i]!;
            return { ...p, points, gained, hits, caught, saved, bombs, wrong, jailed, jailUntil, shot, sorryUntil, downAt, look, known, hunt };
          }),
        },
  movers: (state) => state.players,
};

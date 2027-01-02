import { copy, type Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { type BotMind, botInput, createBot } from './bots.ts';
import { createFog, IDLE_INPUT, placesOf, step } from './fog.ts';
import type { FogState, Input } from './types.ts';

const MINE: ReadonlySet<string> = new Set(['shot', 'flash', 'throw', 'push', 'stop']);

/** Artyleria na ślepo dla sieci. */
export const FOG: Rules<FogState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    moveX: { scale: 100, limit: 100 }, moveY: { scale: 100, limit: 100 },
    dirX: { scale: 1000, limit: 1000 }, dirY: { scale: 1000, limit: 1000 }, reach: { scale: 100, limit: 3000 },
    act: 'press', trick: 'press', soft: 'held',
  },
  create: createFog,
  step,
  outfit: (state, player) => void (state.players[player]!.felt = true),
  // Przez pierwsze siedem sekund i tak nikt nie strzela, więc trzy sekundy stania nic tu nie znaczą. Po grochówce pcha się wolniej, do końca partii.
  sicken: (state, player, soups) => void (state.players[player]!.sick = soups),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.kills, falls: p.downs })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => 'by' in e && e.by === player && MINE.has(e.type),
  // Mapa i akta nie zmieniają się w miejscu, więc nie trzeba ich przepisywać kilkadziesiąt razy na sekundę.
  copy: (state) => {
    const { spots, marks, shots, steps, lures } = state;
    return { ...copy({ ...state, spots: [], marks: [], shots: [], steps: [], lures: [] }), spots, marks, shots, steps, lures };
  },
  // Własne korby, pchanie i strzał są przewidziane, a kto oberwał i ile to dało, mówi serwer.
  view: (ahead, sure) =>
    ahead.phase !== sure.phase
      ? { ...sure, players: sure.players.map((p) => ({ ...p })) }
      : {
          ...ahead,
          shots: sure.shots,
          steps: sure.steps,
          lures: sure.lures,
          players: ahead.players.map((p, i) => {
            const { points, kills, downs, fooled, sneezes } = sure.players[i]!;
            return { ...p, points, kills, downs, fooled, sneezes };
          }),
        },
  movers: (state) => state.players,
};

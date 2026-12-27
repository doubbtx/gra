import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { CASE, RULES, TURNS } from '../data/rules.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createSmuggle, IDLE_INPUT, placesOf, SLOTS, step } from './smuggle.ts';
import type { Input, SmuggleState } from './types.ts';

const upTo = (limit: number) => ({ scale: 1, limit }) as const;
/** Pakowań i walizek w całej partii jest najwyżej tyle. */
const SHOWS = RULES.rounds * 9;

/** Przemyt dla sieci. */
export const SMUGGLE: Rules<SmuggleState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { turn: upTo(SHOWS), slot: upTo(SLOTS), x: upTo(CASE.w), y: upTo(CASE.h), angle: upTo(TURNS), inside: 'held', place: 'held', ready: 'press', show: { ...upTo(SHOWS), with: 'hit' }, hit: 'press' },
  create: createSmuggle,
  step,
  outfit: (state, player) => {
    state.players[player]!.lined = true;
  },
  sicken: (state, player, soups) => {
    state.players[player]!.sick = soups;
  },
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.found + p.runs, falls: p.fooled })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => (e.type === 'put' || e.type === 'ready' || e.type === 'kick') && e.player === player,
  // Własną walizkę widać od razu, a kto był pierwszy i ile zarobił, mówi serwer.
  view: (ahead, sure) =>
    ahead.phase !== sure.phase || ahead.round !== sure.round || ahead.at !== sure.at
      ? sure
      : {
          ...ahead,
          phaseAt: sure.phaseAt,
          phaseEndsAt: sure.phaseEndsAt,
          players: ahead.players.map((p, i) => ({ ...sure.players[i]!, places: p.places, ready: p.ready })),
        },
  movers: () => [],
};

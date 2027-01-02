import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createLiar, IDLE_INPUT, placesOf, step } from './liar.ts';
import type { Input, LiarState } from './types.ts';

/** Kłamca dla sieci. */
export const LIAR: Rules<LiarState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { touch: { scale: 1, limit: 31, with: 'lay' }, over: { scale: 1, limit: RULES.hand }, lay: 'press', call: 'press', kick: 'press', whom: { scale: 1, limit: RULES.maxPlayers, with: 'kick' } },
  create: createLiar,
  step,
  outfit: (state, player) => void Object.assign(state.players[player]!, { ace: true, kicks: RULES.kick.each + 1 }),
  sicken: (state, player, soups) => void (state.players[player]!.sick = soups),
  // Koniec fazy to tu koniec całej partii, więc początek trzeba podać osobno.
  startedAt: () => RULES.dealTicks,
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.hits, falls: p.pulls })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => e.type === 'touch' && e.player === player,
  // Od razu widać tylko własne karty w palcach. Kto był pierwszy i co leży na stole, mówi serwer.
  view: (ahead, sure) => ({ ...sure, players: sure.players.map((p, i) => ({ ...p, touch: ahead.players[i]!.touch & sureMask(p.hand), over: ahead.players[i]!.over })) }),
  movers: () => [],
};

const sureMask = (hand: readonly number[]): number => hand.reduce((sum, card, slot) => (card >= 0 ? sum | (1 << slot) : sum), 0);

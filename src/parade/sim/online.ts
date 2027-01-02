import { type Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES, recruitsFor } from '../data/rules.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createParade, IDLE_INPUT, kindsOf, results, skipped, step } from './parade.ts';
import type { Input, ParadeState } from './types.ts';

/** Defilada dla sieci. */
export const PARADE: Rules<ParadeState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { pose: { scale: 1, limit: 4 }, aim: { scale: 1, limit: recruitsFor(RULES.maxPlayers), with: 'point' }, point: 'press', chalk: { scale: 1, limit: 4, with: 'write' }, write: 'press' },
  create: (players, seed) => createParade(players, seed, kindsOf(seed)),
  // W następnej partii brakuje innej defilady niż w dwóch ostatnich.
  fresh: { key: 'parade', memory: 2, topics: (state) => [skipped(state)] },
  step,
  outfit: (state, player) => void (state.players[player]!.excused = true),
  places: (state) => results(state).places,
  tally: (state) => state.players.map((p) => ({ hits: p.catches, falls: p.caught })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: (mind, state, player) => botInput(mind, state, { player, seat: state.hidden.seats[player]! }),
  // Tablica jest już ze stanu przewidzianego, więc jej dźwięk nie czeka na serwer.
  mine: (e) => e.type === 'order',
  // Cała kolumna jest ze stanu potwierdzonego. Prawdziwych rekrutów dałoby się pokazać wcześniej,
  // ale wtedy ruszaliby się gładko, a gracze z poślizgiem i od razu byłoby widać, kto jest kim.
  view: (ahead, sure) => ({ ...ahead, recruits: sure.recruits, players: sure.players, hidden: sure.hidden }),
  movers: () => [],
};

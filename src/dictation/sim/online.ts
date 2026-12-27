import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createDictation, IDLE_INPUT, MAX_CHUNK, MAX_SUM, PAGES_APART, placesOf, step } from './dictation.ts';
import type { DictationState, Input } from './types.ts';

const small = { scale: 1, limit: 16, with: 'send' } as const;

/** Dyktando dla sieci. */
export const DICTATION: Rules<DictationState, Input, BotMind> = {
  idle: IDLE_INPUT,
  // Spóźniony Enter niesie ze sobą cały swój rozkaz, więc nie gubi ostatniej litery.
  fields: { sheet: small, slot: small, letters: { scale: 1, limit: MAX_CHUNK, with: 'send' }, send: 'press', sum: { scale: 1, limit: MAX_SUM, with: 'send' }, whom: { scale: 1, limit: 16, with: 'toss' }, toss: 'press' },
  create: createDictation,
  fresh: { key: 'dictation', memory: (PAGES_APART - 1) * RULES.tasks.length, topics: (state) => state.words },
  step,
  // Kto zjadł grochówkę, ten stoi, gdy inni już piszą.
  startedAt: () => RULES.countdownTicks + RULES.readyTicks,
  outfit: (state, player) => {
    state.players[player]!.crib = true;
  },
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.hits, falls: p.jams })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: (mind, state, player) => botInput(mind, state, player),
  mine: (e, _state, player) => (e.type === 'right' || e.type === 'wrong' || e.type === 'fixed') && e.player === player,
  // Własna maszyna działa od razu. Kto był pierwszy, ile ma punktów i kleksów, mówi serwer.
  view: (ahead, sure) =>
    ahead.phase !== sure.phase || ahead.round !== sure.round
      ? sure
      : {
          ...ahead,
          phaseEndsAt: sure.phaseEndsAt,
          players: ahead.players.map((p, i) => {
            const { gained, points, ink, blotUntil, blotBy, blots, hits, blotted } = sure.players[i]!;
            return { ...p, gained, points, ink, blotUntil, blotBy, blots, hits, blotted };
          }),
        },
  movers: () => [],
};

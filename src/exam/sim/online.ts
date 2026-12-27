import { MAX_CHUNK, MAX_SUM } from '../../dictation/sim/dictation.ts';
import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createExam, IDLE_INPUT, MAX_VALUE, placesOf, step } from './exam.ts';
import type { ExamState, Input } from './types.ts';

const sent = (limit: number) => ({ scale: 1, limit, with: 'send' }) as const;

/** Egzamin dla sieci. */
export const EXAM: Rules<ExamState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { turn: sent(32), value: sent(MAX_VALUE), send: 'press', slot: sent(16), letters: sent(MAX_CHUNK), sum: sent(MAX_SUM), show: { scale: 1, limit: 4, with: 'hold' }, hold: 'press' },
  create: createExam,
  fresh: { key: 'exam', memory: 12 * RULES.tasks.length, topics: ({ asked }) => asked.map((id, i) => id + 1000 * ['choice', 'number', 'lie'].indexOf(RULES.tasks[i]!.kind)) },
  step,
  startedAt: () => RULES.countdownTicks + RULES.readyTicks,
  outfit: (state, player) => {
    state.players[player]!.gift = true;
  },
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.hits, falls: p.misses })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => (e.type === 'done' || e.type === 'card' || e.type === 'truth') && e.player === player,
  // Własna odpowiedź zapala się od razu, a punkty i cudze kartki mówi serwer.
  view: (ahead, sure) =>
    ahead.phase !== sure.phase || ahead.round !== sure.round
      ? sure
      : {
          ...ahead,
          phaseEndsAt: sure.phaseEndsAt,
          players: ahead.players.map((p, i) => {
            const { gained, points, good, hits, misses, fooled } = sure.players[i]!;
            return { ...p, gained, points, good, hits, misses, fooled };
          }),
        },
  movers: () => [],
};

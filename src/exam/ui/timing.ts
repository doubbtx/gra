import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { isOpen, taskOf } from '../sim/exam.ts';
import type { ExamState } from '../sim/types.ts';

/** Czas tej fazy, również po pauzie albo po powrocie do pokoju. Samo osiągnięcie połowy
 * odpowiedzi nie oznacza skrócenia, jeśli i tak zostało już mniej czasu. */
export function timing(state: ExamState) {
  if (!isOpen(state)) return null;
  const full = state.phase === 'vote' ? RULES.voteTicks : RULES.askTicks[taskOf(state).kind];
  const left = Math.max(0, state.phaseEndsAt - state.tick);
  return {
    seconds: Math.ceil(left / TICKS_PER_SECOND),
    fraction: Math.min(1, left / full),
    shortened: state.phaseEndsAt < state.phaseAt + full,
    done: state.players.reduce((sum, p) => sum + Number(p.doneAt >= 0), 0),
  };
}

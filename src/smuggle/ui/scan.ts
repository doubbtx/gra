import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { canCheck, canKick, ownerOf } from '../sim/smuggle.ts';
import type { SmuggleState } from '../sim/types.ts';

/** Przycisk i pasek rentgena mierzą to samo okno decyzji. Kopnięcie działa też podczas odjazdu. */
export function scanAction(state: SmuggleState, human: number, alpha = 0) {
  const check = canCheck(state, human);
  if (!check && !canKick(state, human)) {
    const action = ownerOf(state) === human ? 'kicked' : state.players[human]!.checks ? 'leaving' : 'empty';
    return { action, tenths: 0, fraction: -1 };
  }
  const end = state.phaseEndsAt - (check ? RULES.leaveTicks : 0);
  const left = end - state.tick;
  return {
    action: check ? 'check' : 'kick',
    tenths: Math.ceil((10 * left) / TICKS_PER_SECOND),
    fraction: Math.max(0, left - alpha) / Math.max(1, end - state.phaseAt),
  };
}

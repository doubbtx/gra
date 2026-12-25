import { nextRandom } from '../../sim/rng.ts';
import type { MinigameResult } from './types.ts';

/**
 * Wynik bez grania. Losuje kolejność, w której siła gracza to jego szansa na każde kolejne miejsce:
 * kto ma siłę 2, wygrywa dwa razy częściej niż ktoś z siłą 1, a kto ma siłę 0, jest ostatni.
 */
export function randomResult(random: { rng: number }, strengths: readonly number[]): MinigameResult {
  const places = strengths.map(() => 0);
  let left = strengths.map((strength, id) => ({ id, strength }));
  for (let place = 1; left.length; place++) {
    let at = nextRandom(random) * left.reduce((sum, p) => sum + p.strength, 0);
    const winner = left.find((p) => (at -= p.strength) < 0) ?? left[left.length - 1]!;
    places[winner.id] = place;
    left = left.filter((p) => p !== winner);
  }
  return { places };
}

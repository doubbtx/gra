import { nextRandom } from '../../sim/rng.ts';
import { PLACES, TICKS_PER_SECOND } from '../data/rules.ts';
import { canTry, cipherOf, compare, IDLE_INPUT, packed, turnOf } from './enigma.ts';
import type { EnigmaState, Input, Report } from './types.ts';

type Range = readonly [min: number, max: number];
export type BotSkill = { first: Range; think: Range; reads: number; looks: number; tweaks: number; lie: number };
export type BotMind = { skill: BotSkill; rng: number; key: string; at: number };

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed | 0, key: '', at: 0 });

const below = (mind: BotMind, count: number): number => Math.min(count - 1, Math.floor(nextRandom(mind) * count));

type Clue = { keys: number[]; said: Report; weight: number };
/** Własnym próbom bot wierzy, a z cudzych pamięta tylko kilka ostatnich i nie ufa im do końca. */
function cluesOf(mind: BotMind, state: EnigmaState, id: number): Clue[] {
  const own = state.players[id]!.tries.map((t) => ({ keys: t.keys, said: t.truth, weight: 4 }));
  const others = state.players
    .flatMap((p, other) => (other === id ? [] : p.cracked ? p.tries.slice(0, -1) : p.tries))
    .sort((a, b) => b.at - a.at)
    .slice(0, mind.skill.reads)
    .map((t) => ({ keys: t.keys, said: t.shown, weight: 1 }));
  return [...own, ...others];
}

/** Układa próbę, która najlepiej zgadza się z tym, co bot pamięta: kilka strzałów, a potem poprawki najlepszego. */
export function guess(mind: BotMind, state: EnigmaState, id: number): number[] {
  const { keys, repeats } = cipherOf(state);
  const { tip } = state.players[id]!;
  const clues = cluesOf(mind, state, id);
  const cost = (code: readonly number[]): number => {
    let sum = tip >= 0 && code.includes(tip) ? 6 : 0;
    for (const { keys: tried, said, weight } of clues) {
      const { good, placed } = compare(tried, code);
      sum += (Math.abs(good - said.good) + Math.abs(placed - said.placed)) * weight;
    }
    return sum;
  };
  const fresh = (): number[] => {
    const code: number[] = [];
    while (code.length < PLACES) {
      const key = below(mind, keys);
      if (repeats || !code.includes(key)) code.push(key);
    }
    return code;
  };
  let best = fresh();
  let least = cost(best);
  const consider = (code: number[]): void => {
    const price = cost(code);
    if (price <= least) [best, least] = [code, price];
  };
  for (let i = 1; i < mind.skill.looks && least > 0; i++) consider(fresh());
  for (let i = 0; i < mind.skill.tweaks && least > 0; i++) {
    const code = [...best];
    const at = below(mind, PLACES);
    const key = below(mind, keys);
    const other = code.indexOf(key);
    // Podmienia jeden znak, a gdy taki już jest i nie może się powtórzyć, zamienia je miejscami.
    if (other >= 0 && (!repeats || nextRandom(mind) < 0.5)) code[other] = code[at]!;
    code[at] = key;
    consider(code);
  }
  return best;
}

export function botInput(mind: BotMind, state: EnigmaState, id: number): Input {
  const p = state.players[id]!;
  if (state.phase !== 'crack' || !p.left || p.cracked) return IDLE_INPUT;
  const key = `${state.round}/${p.tries.length}`;
  if (mind.key !== key) {
    mind.key = key;
    const [min, max] = p.tries.length ? mind.skill.think : mind.skill.first;
    mind.at = state.tick + Math.floor((min + nextRandom(mind) * (max - min)) * TICKS_PER_SECOND);
  }
  if (state.tick < mind.at || !canTry(state, p)) return IDLE_INPUT;
  return { turn: turnOf(state), value: packed(guess(mind, state, id), p.fakes > 0 && nextRandom(mind) < mind.skill.lie), send: true };
}

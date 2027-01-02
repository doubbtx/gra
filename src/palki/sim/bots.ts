import { nextRandom } from '../../sim/rng.ts';
import type { BotSkill } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { has, IDLE_INPUT, isBomb } from './palki.ts';
import type { Input, PalkiState } from './types.ts';

export type BotMind = {
  rng: number;
  skill: BotSkill;
  /** Po co już się wybrał: hak i kiedy tam będzie, po kolei. */
  plans: { hook: number; at: number }[];
  /** Gdzie jest dłoń. */
  hand: number;
  /** Ostatni tick, w którym patrzył na łuk. */
  seen: number;
};
export const createBot = (skill: BotSkill, seed: number): BotMind => ({ rng: seed | 0, skill, plans: [], hand: RULES.hooks / 2, seen: -1 });

export function botInput(mind: BotMind, state: PalkiState, id: number): Input {
  const { skill } = mind;
  const p = state.players[id]!;
  if (state.phase !== 'play' || skill.style === 'idle') {
    mind.plans = [];
    mind.seen = state.tick;
    return IDLE_INPUT;
  }
  if (skill.style === 'masher') return { grab: state.tick >= p.lockUntil, hook: Math.min(RULES.hooks - 1, Math.floor(nextRandom(mind) * RULES.hooks)) };
  // Widzi tylko to, co już się ruszyło.
  const plan = (hook: number, at: number) => {
    const [from, to] = skill.hand;
    const slip = nextRandom(mind) < skill.slip ? (nextRandom(mind) < 0.5 ? -1 : 1) : 0;
    const due = at + from + Math.floor((nextRandom(mind) + nextRandom(mind)) * 0.5 * (to - from)) + Math.abs(hook - mind.hand) * skill.way;
    const busy = mind.plans.at(-1)?.at ?? 0;
    mind.hand = hook;
    mind.plans.push({ hook: Math.max(0, Math.min(RULES.hooks - 1, hook + slip)), at: Math.max(Math.round(due), busy + 11) });
  };
  for (const item of state.items) {
    if (item.at <= mind.seen || item.at > state.tick || !has(p, item)) continue;
    if (!isBomb(item.kind) || nextRandom(mind) < skill.fooled) plan(item.hook, item.at);
  }
  for (const twitch of state.twitches) if (twitch.at > mind.seen && twitch.at <= state.tick && nextRandom(mind) < skill.jumpy) plan(twitch.hook, twitch.at);
  mind.seen = state.tick;
  const next = mind.plans[0];
  if (!next || state.tick < next.at) return IDLE_INPUT;
  mind.plans.shift();
  return { grab: true, hook: next.hook };
}

import { nextRandom } from '../../sim/rng.ts';
import { answerOf, canHand, IDLE_INPUT } from './portrait.ts';
import type { Input, PortraitState } from './types.ts';

export type BotSkill = {
  /** Tyle rzeczy zapamiętuje z jednego szpiega. */
  memory: number;
  /** Ile ticków zajmuje wybranie jednej rzeczy i sprawdzenie całości przed oddaniem: od, do. */
  pick: readonly [number, number];
  check: readonly [number, number];
};

export type BotMind = {
  skill: BotSkill;
  rng: number;
  round: number;
  /** Co chce położyć w każdej szufladzie. */
  plan: number[];
  /** Kiedy następny ruch. */
  next: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed | 0, round: -1, plan: [], next: 0 });

const between = (mind: BotMind, [from, to]: readonly [number, number]): number => Math.round(from + nextRandom(mind) * (to - from));

/** Tu bot zagląda w odpowiedź, ale tylko tyle razy, na ile pozwala mu pamięć. */
function remember(mind: BotMind, state: PortraitState): void {
  mind.round = state.round;
  const known = Math.min(0.97, mind.skill.memory / (state.parts.length * (state.spies.length > 1 ? 1.5 : 1)));
  mind.plan = state.drawers.map((drawer, slot) => (nextRandom(mind) < known ? answerOf(state, slot) : Math.floor(nextRandom(mind) * drawer.length)));
  mind.next = state.tick + between(mind, [40, 100]);
}

export function botInput(mind: BotMind, state: PortraitState, player: number): Input {
  if (state.phase !== 'build') return IDLE_INPUT;
  if (mind.round !== state.round) remember(mind, state);
  const { skill } = mind;
  const me = state.players[player]!;
  // Rzecz z niewyraźnego zdjęcia jest dobra i nie da się jej ruszyć.
  if (me.given >= 0) mind.plan[me.given] = me.picks[me.given]!;
  if (state.tick < mind.next || me.doneAt >= 0) return IDLE_INPUT;

  const slot = me.picks.findIndex((pick, i) => pick !== mind.plan[i]);
  if (slot >= 0) {
    const pick = mind.plan[slot]!;
    const left = me.picks.some((other, i) => i !== slot && other !== mind.plan[i]);
    mind.next = state.tick + between(mind, left ? skill.pick : skill.check);
    return { ...IDLE_INPUT, set: true, slot, pick };
  }
  if (!canHand(state, me)) return IDLE_INPUT;
  return { ...IDLE_INPUT, done: true };
}

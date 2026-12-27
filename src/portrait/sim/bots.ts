import { nextRandom } from '../../sim/rng.ts';
import { answerOf, canHand, IDLE_INPUT, openSlots } from './portrait.ts';
import type { Input, PortraitState } from './types.ts';

export type BotSkill = {
  /** Tyle rzeczy zapamiętuje z jednego szpiega. */
  memory: number;
  /** Ile ticków zajmuje wybranie jednej rzeczy i sprawdzenie całości przed oddaniem: od, do. */
  pick: readonly [number, number];
  check: readonly [number, number];
  /** Jak często zauważa podmianę. */
  notice: number;
  /** Jak często podmienia prowadzącemu, a nie komukolwiek. */
  aim: number;
};

export type BotMind = {
  skill: BotSkill;
  rng: number;
  round: number;
  /** Co chce położyć w każdej szufladzie i co widział na portrecie ostatnio. */
  plan: number[];
  seen: number[];
  /** Kiedy następny ruch. */
  next: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed | 0, round: -1, plan: [], seen: [], next: 0 });

const between = (mind: BotMind, [from, to]: readonly [number, number]): number => Math.round(from + nextRandom(mind) * (to - from));

/** Tu bot zagląda w odpowiedź, ale tylko tyle razy, na ile pozwala mu pamięć. */
function remember(mind: BotMind, state: PortraitState): void {
  mind.round = state.round;
  const known = Math.min(0.97, mind.skill.memory / (state.parts.length * (state.spies.length > 1 ? 1.5 : 1)));
  mind.plan = state.drawers.map((drawer, slot) => (nextRandom(mind) < known ? answerOf(state, slot) : Math.floor(nextRandom(mind) * drawer.length)));
  mind.seen = state.parts.map(() => -1);
  mind.next = state.tick + between(mind, [40, 100]);
}

export function botInput(mind: BotMind, state: PortraitState, player: number): Input {
  if (state.phase !== 'build') return IDLE_INPUT;
  if (mind.round !== state.round) remember(mind, state);
  const { skill } = mind;
  const me = state.players[player]!;
  me.picks.forEach((pick, slot) => {
    if (pick === mind.seen[slot]) return;
    // Rzecz z niewyraźnego zdjęcia jest dobra. Każda inna zmiana to czyjaś podmiana: albo ją widzi, albo bierze za swoje.
    if (slot === me.given) mind.plan[slot] = pick;
    else if (mind.seen[slot]! >= 0) {
      if (nextRandom(mind) >= skill.notice) mind.plan[slot] = pick;
      mind.next = Math.max(mind.next, state.tick + between(mind, [30, 80]));
    }
    mind.seen[slot] = pick;
  });
  if (state.tick < mind.next) return IDLE_INPUT;

  if (me.doneAt >= 0) {
    if (!me.swap) return IDLE_INPUT;
    mind.next = state.tick + 20;
    const open = state.players.flatMap((_, id) => (id !== player && openSlots(state, id).length ? [id] : []));
    if (!open.length) return IDLE_INPUT;
    const leader = open.reduce((best, id) => (state.players[id]!.points > state.players[best]!.points ? id : best));
    return { ...IDLE_INPUT, swap: true, whom: nextRandom(mind) < skill.aim ? leader : open[Math.floor(nextRandom(mind) * open.length)]! };
  }

  const slot = me.picks.findIndex((pick, i) => pick !== mind.plan[i]);
  if (slot >= 0) {
    const pick = mind.plan[slot]!;
    mind.seen[slot] = pick;
    const left = me.picks.some((other, i) => i !== slot && other !== mind.plan[i]);
    mind.next = state.tick + between(mind, left ? skill.pick : skill.check);
    return { ...IDLE_INPUT, set: true, slot, pick };
  }
  if (!canHand(state, me)) return IDLE_INPUT;
  // Chwila, zanim wybierze, komu coś podmieni.
  mind.next = state.tick + between(mind, [30, 90]);
  return { ...IDLE_INPUT, done: true };
}

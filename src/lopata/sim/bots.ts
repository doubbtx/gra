import { nextRandom } from '../../sim/rng.ts';
import type { BotSkill } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { canDecoy, canSwing, hasDecoy, IDLE_INPUT, isOpen, isOut, isStunned } from './lopata.ts';
import type { Input, LopataState } from './types.ts';

export type BotMind = {
  rng: number;
  skill: BotSkill;
  up: boolean;
  /** Przy jakiej puli się schowa i kiedy znowu wyjrzy. */
  goal: number;
  next: number;
  /** Kiedy zauważy łopatę, która nad nim wisi. Liczone raz na każdą. */
  seen: number;
  notice: number;
  /** Kogo właśnie bierze na cel, kiedy kliknie i komu uwierzył, że to nie hełm. */
  prey: number;
  when: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ rng: seed, skill, up: false, goal: 0, next: 0, seen: -1, notice: 0, prey: -1, when: 0 });

const between = (mind: BotMind, [a, b]: readonly [number, number]) => a + nextRandom(mind) * (b - a);

export function botInput(mind: BotMind, state: LopataState, id: number): Input {
  const { skill } = mind;
  const p = state.players[id]!;
  if (skill.way === 'idle' || state.phase !== 'play') return IDLE_INPUT;
  if (isStunned(state, p) || isOpen(state, p)) {
    Object.assign(mind, { up: false, prey: -1, next: Math.max(mind.next, state.tick + 6 + Math.round(nextRandom(mind) * 24)) });
    return IDLE_INPUT;
  }
  if (skill.way === 'basher') {
    if (state.tick < mind.next) return IDLE_INPUT;
    return { ...IDLE_INPUT, hit: true, aim: (id + 1 + Math.floor(nextRandom(mind) * (state.players.length - 1))) % state.players.length };
  }

  // Łopata nad głową: zauważa ją po chwili, a czasem wcale.
  const above = state.players.filter((q) => q.target === id);
  const danger = above.length ? above.reduce((a, b) => (b.swingAt < a.swingAt ? b : a)) : null;
  if (danger && mind.seen !== danger.swingAt) {
    mind.seen = danger.swingAt;
    mind.notice = danger.swingAt + (nextRandom(mind) < skill.blind ? 999 : Math.round(between(mind, skill.react)));
  }
  if (danger && state.tick >= mind.notice) {
    mind.up = false;
    mind.next = Math.max(mind.next, ...above.map((q) => q.landAt + 2));
  }

  // Ktoś do przywalenia: im większa pula, tym chętniej. Kto stoi po pudle, ten się nie schowa.
  if (mind.prey >= 0 && state.tick >= mind.when) {
    const aim = mind.prey;
    const q = state.players[aim]!;
    mind.prey = -1;
    if (canSwing(state, p) && (isOut(q) || hasDecoy(state, q))) {
      mind.up = false;
      return { ...IDLE_INPUT, hit: true, aim };
    }
  }
  if (mind.prey < 0 && nextRandom(mind) < (skill.hunt * 2) / 60 && p.pot <= mind.goal * 0.6) {
    let [best, most] = [-1, 0];
    state.players.forEach((q, i) => {
      if (i === id) return;
      const stuck = state.tick < q.openUntil && q.openUntil - state.tick > RULES.swing.fly + 9;
      const bait = hasDecoy(state, q) && state.tick - q.decoyAt > 30 && nextRandom(mind) < skill.fooled * 0.5;
      const value = stuck ? 12 : bait ? 11 : isOut(q) && q.pot >= skill.worth ? q.pot : 0;
      const wish = value * (0.6 + nextRandom(mind) * 0.8);
      if (wish > most) [best, most] = [i, wish];
    });
    if (best >= 0) Object.assign(mind, { prey: best, when: state.tick + 5 + Math.round(nextRandom(mind) * 9) });
  }
  if (canDecoy(state, p) && nextRandom(mind) < (skill.decoy * 0.5) / 60) {
    mind.next = Math.max(mind.next, state.tick + RULES.decoy.lasts);
    return { ...IDLE_INPUT, decoy: true };
  }

  if (!mind.up && state.tick >= mind.next && !hasDecoy(state, p)) Object.assign(mind, { up: true, goal: between(mind, skill.goal) });
  if (mind.up && p.pot >= mind.goal) Object.assign(mind, { up: false, next: state.tick + Math.round(between(mind, skill.rest)) });
  return { ...IDLE_INPUT, up: mind.up };
}

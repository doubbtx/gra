import { nextRandom } from '../../sim/rng.ts';
import type { BotSkill } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { arrives, canCrank, IDLE_INPUT, isAir, periodOf } from './szlaban.ts';
import type { Arm, Input, SzlabanState } from './types.ts';

/** Zamiar na jedno przejście ramienia: o ile się pomyli, czy myli wysokość i czy czeka do ostatniej chwili. */
type Plan = { off: number; wrong: boolean; dare: boolean; near: boolean };
export type BotMind = {
  rng: number;
  skill: BotSkill;
  plans: Plan[];
  crankAt: number;
  duckUntil: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ rng: seed, skill, plans: [], crankAt: 0, duckUntil: 0 });

const wobble = (mind: BotMind): number => (nextRandom(mind) + nextRandom(mind) + nextRandom(mind)) / 1.5 - 1;
/** Na tyle ticków przed szlabanem bot chce skoczyć i kucnąć, gdy się nie popisuje. */
const LEAD = { jump: 17, duck: 19 };

export function botInput(mind: BotMind, state: SzlabanState, id: number): Input {
  const { skill } = mind;
  const p = state.players[id]!;
  if (skill.way === 'idle' || state.phase !== 'play') return IDLE_INPUT;
  if (!p.in) return crank(mind, state, id);
  if (skill.way === 'hopper') return { jump: !isAir(state, p), duck: false };
  if (skill.way === 'ducker') return { jump: false, duck: true };

  let jump = false;
  let duck = state.tick < mind.duckUntil;
  // Po zawróceniu oś dopiero się rozpędza, a po szarpnięciu leci szybciej.
  const pull = state.power * state.way;
  const slow = pull < 1 ? ((1 - pull) * (1 - pull)) / (2 * (state.tick - state.phaseAt < RULES.start.lasts ? RULES.start.ease : RULES.ease)) : 0;
  const waits = state.arms.map((arm) => (state.tick + 1 < arm.from - 20 ? 9999 : arrives(state, arm, id) / Math.max(1, pull) + slow - 1));
  for (const arm of state.arms) {
    const wait = waits[arm.id]!;
    const plan = (mind.plans[arm.id] ??= { off: 0, wrong: false, dare: false, near: false });
    if (wait > 60) plan.near = false;
    else if (!plan.near) {
      // Im ciaśniej między ramionami, tym łatwiej się pomylić.
      const rush = waits.reduce((n, w, other) => n + (other !== arm.id && Math.abs(w - wait) < 46 ? 1 - Math.abs(w - wait) / 46 : 0), 0);
      const fast = Math.max(0, (240 - periodOf(state)) / 55);
      Object.assign(plan, { near: true, off: wobble(mind) * skill.spread * (0.62 + rush * 0.3 + fast * 0.24), wrong: nextRandom(mind) < skill.slip * (0.5 + rush * 6 + fast), dare: nextRandom(mind) < skill.dare });
    }
    const low = lowThen(mind, state, arm, wait) !== plan.wrong;
    if (low) {
      const lead = (plan.dare ? 9 : LEAD.jump) + plan.off * (plan.dare ? 0.75 : 1);
      if (wait <= lead && wait > 1) jump = true;
    } else {
      const lead = (plan.dare ? 8 : LEAD.duck) + plan.off * (plan.dare ? 0.75 : 1);
      if (wait <= lead) {
        // Nie ściąga się na ziemię, dopóki leci nad niskim.
        const over = state.arms.some((other) => other !== arm && other.low && waits[other.id]! < wait && isAir(state, p));
        if (!over) {
          duck = true;
          mind.duckUntil = Math.max(mind.duckUntil, state.tick + Math.ceil(wait) + 3);
        }
      }
    }
  }
  return { jump: jump && !duck, duck };
}

/** Czy ramię będzie niskie, gdy dojdzie. Zapowiedź bot zauważa dopiero po chwili na reakcję. */
function lowThen(mind: BotMind, state: SzlabanState, arm: Arm, wait: number): boolean {
  if (!arm.swapAt) return arm.low;
  const noticed = state.tick - (arm.swapAt - RULES.trick.warn) >= mind.skill.react;
  return noticed && state.tick + wait >= arm.swapAt ? !arm.low : arm.low;
}

function crank(mind: BotMind, state: SzlabanState, id: number): Input {
  if (!canCrank(state, id)) return { jump: false, duck: false };
  if (!mind.crankAt) mind.crankAt = state.tick + Math.floor(nextRandom(mind) * 150);
  if (state.tick < mind.crankAt) return IDLE_INPUT;
  mind.crankAt = 0;
  return nextRandom(mind) < 0.5 ? { jump: true, duck: false } : { jump: false, duck: true };
}

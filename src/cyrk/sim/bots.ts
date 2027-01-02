import { nextRandom } from '../../sim/rng.ts';
import type { BotSkill } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { apart, IDLE_INPUT, margin, outcome, underAim } from './cyrk.ts';
import type { CyrkState, Input, Wheel } from './types.ts';

export type BotMind = {
  rng: number;
  skill: BotSkill;
  /** Miejsce na kole, w które celuje, -1 gdy jeszcze nie wybrał, i o ile stopni się pomyli. */
  aim: number;
  slip: number;
  /** Kiedy znowu wybiera i kiedy uznaje, że już nie warto czekać. */
  thinkAt: number;
  giveUp: number;
  /** Ile noży siedziało w kole, gdy ostatnio na nie patrzył. */
  knives: number;
  phaseAt: number;
};
export const createBot = (skill: BotSkill, seed: number): BotMind => ({ rng: seed | 0, skill, aim: -1, slip: 0, thinkAt: 0, giveUp: 0, knives: 0, phaseAt: -1 });

const wobble = (mind: BotMind): number => nextRandom(mind) + nextRandom(mind) + nextRandom(mind) - 1.5;
/** Ręka myli się mniej więcej tak: mało zwykle, a czasem dużo. */
const MISSES = [[-1, 0.15], [-0.5, 0.22], [0, 0.26], [0.5, 0.22], [1, 0.15]] as const;
const GRID = 2;

/** Ile średnio da rzut w to miejsce, gdy ręka myli się o tyle stopni. */
function worth(state: CyrkState, wheel: Wheel, player: number, at: number, slip: number): number {
  return MISSES.reduce((sum, [off, often]) => sum + often * outcome(state, wheel, player, at + off * slip).points, 0);
}

export function botInput(mind: BotMind, state: CyrkState, id: number): Input {
  const { skill } = mind;
  const p = state.players[id]!;
  if (state.phase !== 'throw' || skill.way === 'idle' || !p.left) return IDLE_INPUT;
  if (mind.phaseAt !== state.phaseAt) Object.assign(mind, { phaseAt: state.phaseAt, aim: -1, thinkAt: state.tick + Math.floor(nextRandom(mind) * skill.think) });
  if (skill.way === 'masher') return { throw: state.tick >= p.readyAt };
  const wheel = state.wheels[p.wheel]!;
  const left = state.phaseEndsAt - state.tick;
  if (skill.way === 'waiter' && left > RULES.throwTicks * 0.45) return IDLE_INPUT;
  if (state.tick < mind.thinkAt || state.tick < p.readyAt) return IDLE_INPUT;
  const now = underAim(wheel);
  const pace = Math.max(0.3, Math.abs(wheel.speed));
  // Ktoś mógł właśnie zająć to miejsce.
  const taken = mind.aim >= 0 && wheel.knives.length !== mind.knives && nextRandom(mind) < skill.notice && outcome(state, wheel, id, mind.aim).what === 'clash';
  mind.knives = wheel.knives.length;
  if (mind.aim < 0 || taken || state.tick >= mind.giveUp) {
    const slip = skill.slip * pace;
    const share = left / Math.max(1, p.left);
    // Pod celownik zjeżdżają miejsca w stronę przeciwną do obrotu.
    const way = wheel.speed > 0 ? -1 : 1;
    let [best, top] = [now, -99];
    for (let ahead = 10; ahead < 360; ahead += GRID) {
      const at = now + way * ahead;
      const wait = ahead / pace;
      if (wait > Math.max(40, share * 1.15)) break;
      const edge = margin(at).far;
      let value = worth(state, wheel, id, at, slip) - wait * 0.006;
      if (skill.way === 'safe') value = edge - wait * 0.02;
      if (skill.way === 'greedy') value = (edge > 0 && edge < 2 ? 5 : 0) - wait * 0.006;
      if (value > top) [top, best] = [value, at];
    }
    Object.assign(mind, { aim: ((best % 360) + 360) % 360, slip: wobble(mind) * 1.33 * skill.slip, giveUp: state.tick + Math.max(60, share * 1.5) });
  }
  // Ręka spóźnia się albo spieszy o tyle samo ticków, więc przy szybkim kole myli się bardziej.
  const goal = mind.aim - mind.slip * wheel.speed;
  const before = apart(goal, underAim({ angle: wheel.angle }));
  const after = apart(goal, underAim({ angle: wheel.angle + wheel.speed }));
  if (Math.abs(before) > 30 || (before > 0) === (after > 0)) return IDLE_INPUT;
  Object.assign(mind, { aim: -1, thinkAt: state.tick + RULES.again + Math.floor((0.5 + nextRandom(mind)) * skill.think) });
  return { throw: true };
}

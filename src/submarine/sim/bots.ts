import { nextRandom } from '../../sim/rng.ts';
import type { BotSkill } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { beatOf, beside, IDLE_INPUT, inRhythm, isLoose, openHoles, targetOf, under } from './submarine.ts';
import type { Input, Player, SubmarineState, Target } from './types.ts';

export type BotMind = {
  rng: number;
  skill: BotSkill;
  /** Dokąd idzie i do kiedy nie zmienia zdania. */
  goal: Target | null;
  until: number;
  /** Tick następnego ruchu pompą i ostatni, do którego go policzono. */
  strokeAt: number;
  after: number;
  /** Czyj zawór już widział i czy go zauważył. */
  seen: number;
  /** Nad kim wierci. */
  prey: number;
  spot: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ rng: seed, skill, goal: null, until: 0, strokeAt: 0, after: -1, seen: 0, prey: -1, spot: 0 });

const wobble = (mind: BotMind): number => (nextRandom(mind) + nextRandom(mind) + nextRandom(mind)) / 1.5 - 1;
const at = (goal: Target): number => (goal.kind === 'pump' ? RULES.pumps[goal.side]! : goal.kind === 'valve' ? RULES.valve : RULES.spots[goal.spot]!);

/** Ile warto teraz zrobić każdą z rzeczy. */
function pick(mind: BotMind, state: SubmarineState, id: number): Target | null {
  const { skill } = mind;
  const p = state.players[id]!;
  let best: Target | null = null;
  let worth = 0;
  const offer = (goal: Target, value: number) => {
    const score = value - Math.abs(at(goal) - p.x) * 0.11 + wobble(mind) * 0.12;
    if (score > worth) [worth, best] = [score, goal];
  };
  if (skill.way !== 'pumper') {
    const open = openHoles(p);
    p.holes.forEach((h, spot) => {
      if (h.state === 1) offer({ kind: 'hole', spot }, 0.85 + open * 0.2);
      else if (isLoose(h, state.tick)) offer({ kind: 'loose', spot }, 0.95);
    });
  }
  if (skill.way === 'patcher') return best;
  for (const side of skill.way === 'pumper' ? [1] : [0, 1]) {
    const unit = p.pumps[side]!;
    const rival = state.players[beside(state, id, side)];
    if (!rival || unit.jam > state.tick || p.water < 0.04 || (skill.careful && unit.heat > (mind.goal?.kind === 'pump' ? 0.9 : 0.5))) continue;
    if (rival.shutUntil > state.tick && mind.seen > 0) continue;
    offer({ kind: 'pump', side }, skill.pump + p.water * 0.75 + rival.water * 0.55);
  }
  if (!skill.way && state.tick >= p.valveAt && attacked(state, id) && nextRandom(mind) < skill.valve) offer({ kind: 'valve' }, 1.75);
  return best;
}

/** Czy któryś sąsiad właśnie porządnie pompuje do gracza. */
const attacked = (state: SubmarineState, id: number): boolean =>
  [0, 1].some((side) => {
    const rival = state.players[beside(state, id, side)];
    return !!rival && rival.combo >= 2 && state.tick - rival.strokeAt < 40 && rival.side === 1 - side && rival.water > 0.1;
  });

export function botInput(mind: BotMind, state: SubmarineState, id: number): Input {
  const { skill } = mind;
  const p = state.players[id]!;
  if (skill.way === 'idle' || state.phase !== 'flood') return IDLE_INPUT;
  if (p.out) return drift(mind, state, id);
  const here = targetOf(state, id);
  if (skill.way === 'masher') return { move: state.tick % 180 < 24 ? (state.tick % 360 < 180 ? 1 : -1) : 0, act: state.tick % 7 === 0, hold: true, gap: state.tick - p.strokeAt };
  // Wiertło nad głową: stuknąć, zanim przebije.
  if (here?.kind === 'drill' && state.tick % 20 === 0 && nextRandom(mind) < skill.bonk) return { ...IDLE_INPUT, act: true };
  // Zakręcony zawór sąsiada widać, ale trzeba na niego spojrzeć.
  const shut = [0, 1].some((side) => (state.players[beside(state, id, side)]?.shutUntil ?? 0) > state.tick);
  if (!shut) mind.seen = 0;
  else if (!mind.seen) {
    mind.seen = nextRandom(mind) < skill.wary ? 1 : -1;
    if (mind.seen > 0) mind.until = Math.min(mind.until, state.tick + 10);
  }
  const done = mind.goal && ((mind.goal.kind === 'hole' && p.holes[mind.goal.spot]!.state !== 1) || (mind.goal.kind === 'loose' && !isLoose(p.holes[mind.goal.spot]!, state.tick)) || (mind.goal.kind === 'pump' && p.pumps[mind.goal.side]!.jam > state.tick) || (mind.goal.kind === 'valve' && state.tick < p.valveAt));
  if (done) [mind.goal, mind.until] = [null, Math.min(mind.until, state.tick + Math.round(skill.slow * 0.4))];
  if (state.tick >= mind.until) {
    mind.goal = pick(mind, state, id);
    mind.until = state.tick + Math.round(skill.slow * (0.7 + nextRandom(mind) * 0.6));
  }
  const { goal } = mind;
  if (!goal) return IDLE_INPUT;
  // Puszcza klawisz wcześniej, bo jeszcze się ślizgnie.
  const grip = p.oil ? RULES.oil.grip : RULES.grip;
  const way = at(goal) - p.x - (p.vx * (1 - grip)) / grip;
  if (Math.abs(way) > 0.16) return { ...IDLE_INPUT, move: way > 0 ? 1 : -1 };
  if (goal.kind === 'hole' || goal.kind === 'loose') return { ...IDLE_INPUT, hold: true };
  if (goal.kind === 'valve') return { ...IDLE_INPUT, act: true };
  return goal.kind === 'pump' ? pull(mind, state, p, goal.side) : IDLE_INPUT;
}

/** Pompuje w rytm, z pomyłką taką, jaką ma ręka. */
function pull(mind: BotMind, state: SubmarineState, p: Player, side: number): Input {
  const gap = state.tick + 1 - p.strokeAt;
  if (!inRhythm(p, side, state.tick)) return { ...IDLE_INPUT, act: true, gap };
  if (mind.after !== p.strokeAt) {
    mind.after = p.strokeAt;
    mind.strokeAt = p.strokeAt + Math.round(beatOf(p) + wobble(mind) * mind.skill.feel * 1.9);
  }
  return state.tick + 1 >= mind.strokeAt ? { ...IDLE_INPUT, act: true, gap } : IDLE_INPUT;
}

/** Po utonięciu płynie nad tego, kto prowadzi, i wierci tam, gdzie nikt nie stoi. */
function drift(mind: BotMind, state: SubmarineState, id: number): Input {
  const p = state.players[id]!;
  const { order, players } = state;
  if (mind.skill.way === 'masher') return { ...IDLE_INPUT, hold: true };
  const { on, spot } = under(state, p);
  if (!order.includes(mind.prey) || state.tick >= mind.until || players[mind.prey]!.holes[mind.spot]!.state === 1) {
    mind.until = state.tick + 240;
    const best = Math.max(...order.map((other) => players[other]!.points));
    const list = order.filter((other) => players[other]!.points === best || nextRandom(mind) < 0.35);
    mind.prey = list[Math.floor(nextRandom(mind) * list.length)] ?? order[0]!;
    const free = players[mind.prey]!.holes.flatMap((h, i) => (h.state === 1 ? [] : [i]));
    mind.spot = free[Math.floor(nextRandom(mind) * free.length)] ?? 0;
  }
  if (on === mind.prey && spot === mind.spot) return { ...IDLE_INPUT, hold: true };
  const around = order.length * RULES.room;
  const way = (order.indexOf(mind.prey) * RULES.room + RULES.spots[mind.spot]! - p.x + around * 1.5) % around - around / 2;
  return { ...IDLE_INPUT, move: way > 0 ? 1 : -1 };
}

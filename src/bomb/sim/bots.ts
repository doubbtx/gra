import { nextRandom } from '../../sim/rng.ts';
import { type BotSkill, HABITS, WORK } from '../data/bots.ts';
import { PRANKS, SIDES } from '../data/rules.ts';
import { bombAt, canPrank, IDLE_INPUT, isBusy, secondsOf } from './bomb.ts';
import { answerTo, pageNumber } from './make.ts';
import type { BombState, Input, Part } from './types.ts';

export type BotMind = {
  rng: number;
  skill: BotSkill;
  /** Strony, które już zna. */
  known: number[];
  /** Klapka, przy której siedzi, ile jeszcze mu zostało i czy się pomyli. */
  plan: { bomb: number; side: number; page: number; left: number; slip: boolean } | null;
  prankAt: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ rng: seed, skill, known: [], plan: null, prankAt: 0 });

const random = (mind: BotMind): number => nextRandom(mind);
const pick = (mind: BotMind, n: number): number => Math.floor(random(mind) * n);

/** Byle jaka próba na tej klapce, ale nie ta dobra. */
function blunder(mind: BotMind, part: Part, good: number): number {
  const [low, many] = part.kind === 'wires' ? [0, part.wires.length] : part.kind === 'levers' ? [1, 14] : part.kind === 'crank' ? [-7, 15] : part.kind === 'signs' ? [0, 4] : [0, 10];
  const value = low + pick(mind, many);
  return value === good ? low + ((value - low + 1) % many) : value;
}

export function botInput(mind: BotMind, state: BombState, id: number): Input {
  const { skill } = mind;
  if (skill.way === 'idle' || !isBusy(state, id)) {
    mind.plan = null;
    return IDLE_INPUT;
  }
  const p = state.players[id]!;
  const input = { ...IDLE_INPUT, bomb: p.bomb };
  const bomb = bombAt(state, id);
  if (skill.pranks !== 'nobody' && p.charges && state.tick >= mind.prankAt) {
    mind.prankAt = state.tick + 60 + pick(mind, 200);
    const open = state.players.map((_, other) => other).filter((other) => canPrank(state, id, other));
    const best = Math.max(...open.map((other) => state.players[other]!.points));
    const aims = skill.pranks === 'leader' ? open.filter((other) => state.players[other]!.points === best) : open;
    if (aims.length) Object.assign(input, { prank: true, whom: aims[pick(mind, aims.length)]!, what: skill.only ?? pick(mind, PRANKS.length) });
  }
  let { plan } = mind;
  if (!plan || plan.bomb !== p.bomb || p.solved & (1 << plan.side)) {
    const open = Array.from({ length: SIDES }, (_, side) => side).filter((side) => bomb.sides[side] && !(p.solved & (1 << side)));
    const side = open[pick(mind, open.length)]!;
    const { kind } = bomb.sides[side]!;
    const page = pageNumber(state.seed, kind, bomb.box.model);
    const { read, hands } = WORK[kind];
    const reading = mind.known.includes(page) ? read * HABITS.known : read + HABITS.search;
    plan = mind.plan = { bomb: p.bomb, side, page, left: Math.floor((reading * (0.7 + random(mind) * 0.6) + hands) * skill.pace), slip: random(mind) < skill.slips };
    mind.known.push(page);
  }
  Object.assign(input, { page: plan.page, side: plan.side, part: plan.side });
  if (state.tick < p.lock) return input;
  if (state.tick < p.darkUntil && state.tick % HABITS.dark) return input;
  // Bez strony ani rusz, chyba że właśnie skończył ją czytać.
  if (p.torn === plan.page && plan.left > 90) return input;
  if (plan.left-- > 0) return input;
  const part = bomb.sides[plan.side]!;
  const answer = answerTo(state.seed, bomb.box, part);
  const good = Array.isArray(answer) ? answer[p.pressed]! : answer;
  const rush = skill.way === 'rush';
  const slip = rush || plan.slip;
  // Kto klika byle co, czasem trafi. Kabli już przeciętych drugi raz nie tnie.
  const loose = part.kind === 'wires' ? part.wires.map((_, i) => i).filter((i) => !(p.cut & (1 << i))) : [];
  const value = rush ? (loose.length ? loose[pick(mind, loose.length)]! : blunder(mind, part, -99)) : slip ? blunder(mind, part, good) : good;
  // Guzik puszcza się dopiero, gdy na budziku jest ta cyfra.
  if (part.kind === 'button' && !slip && secondsOf(p.fuse) % 10 !== good) return input;
  plan.left = part.kind === 'signs' ? Math.floor(28 * Math.min(1, skill.pace)) : 0;
  // Po pomyłce czyta jeszcze raz, już uważniej.
  if (slip && !rush) Object.assign(plan, { slip: random(mind) < skill.slips / 2, left: Math.floor(WORK[part.kind].read * 0.7 * skill.pace) });
  return Object.assign(input, { act: true, value });
}

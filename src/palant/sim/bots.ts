import { nextRandom } from '../../sim/rng.ts';
import type { BotSkill } from '../data/bots.ts';
import { canThrow, IDLE_INPUT, isIn, living, nextBall } from './palant.ts';
import type { Ball, Input, PalantState } from './types.ts';

export type BotMind = {
  rng: number;
  skill: BotSkill;
  /** Lot, na który już się przygotował, i co zrobi. */
  ball: number;
  from: number;
  when: number;
  tap: boolean;
  aim: number;
  throwAt: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ rng: seed, skill, ball: -1, from: -1, when: 0, tap: false, aim: -1, throwAt: 0 });

const wobble = (mind: BotMind): number => (nextRandom(mind) + nextRandom(mind) + nextRandom(mind)) / 1.5 - 1;

export function botInput(mind: BotMind, state: PalantState, id: number): Input {
  const { skill } = mind;
  const p = state.players[id]!;
  const now = state.tick + 1;
  if (skill.way === 'idle' || state.phase !== 'play') return IDLE_INPUT;
  if (!isIn(p)) {
    if (!canThrow(state, id)) return IDLE_INPUT;
    // Rzucają nie równo, tylko co kawałek.
    if (!mind.throwAt) mind.throwAt = now + Math.floor(nextRandom(mind) * 150);
    if (now < mind.throwAt) return IDLE_INPUT;
    mind.throwAt = 0;
    return { hit: true, tap: false, aim: whom(mind, state, id) };
  }
  if (skill.way === 'masher') return { hit: state.tick % 6 === 0, tap: false, aim: (id + 1) % state.players.length };
  const ball = nextBall(state, id);
  if (!ball) return { ...IDLE_INPUT, aim: mind.aim };
  if (ball.id !== mind.ball || ball.at !== mind.from) plan(mind, state, id, ball);
  const press = now === mind.when && now >= p.lockUntil;
  return { hit: press && !mind.tap, tap: press && mind.tap, aim: mind.aim };
}

function plan(mind: BotMind, state: PalantState, id: number, ball: Ball): void {
  const { skill } = mind;
  const long = ball.land - ball.at;
  // Przy szybkim granacie ręka się spieszy.
  const rush = 1 + Math.max(0, (64 - long) / 34) * 0.55;
  const noticed = ball.at + skill.react;
  Object.assign(mind, {
    ball: ball.id, from: ball.at, aim: whom(mind, state, id), tap: !ball.tapped && nextRandom(mind) < skill.tap,
    when: skill.way === 'early' ? noticed : Math.max(noticed, ball.land + Math.round(wobble(mind) * skill.spread * rush)),
  });
}

/** Komu posłać granat: temu, kto i tak ma już jeden na głowie, temu z kompletem żyć albo komukolwiek. */
function whom(mind: BotMind, state: PalantState, id: number): number {
  const others = living(state).filter((who) => who !== id);
  if (!others.length) return -1;
  if (nextRandom(mind) < mind.skill.smart) {
    const busy = others.filter((who) => state.balls.some((ball) => ball.to === who));
    const most = Math.max(...others.map((who) => state.players[who]!.lives));
    const list = busy.length ? busy : others.filter((who) => state.players[who]!.lives === most);
    return list[Math.floor(nextRandom(mind) * list.length)]!;
  }
  return others[Math.floor(nextRandom(mind) * others.length)]!;
}


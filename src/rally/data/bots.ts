import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

export type { Difficulty };

export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { gas: 0.93, line: 0.25, nerve: 0.8, wander: 1.7, care: 0.25, slide: 0.45, slip: 0.2, react: 12, aim: 0.3, trigger: 0.012 },
  normal: { gas: 0.97, line: 0.55, nerve: 0.88, wander: 1, care: 0.5, slide: 0.88, slip: 0.12, react: 8, aim: 0.16, trigger: 0.03 },
  hard: { gas: 1, line: 0.92, nerve: 0.97, wander: 0.2, care: 0.95, slide: 0.98, slip: 0.07, react: 7, aim: 0.04, trigger: 0.15 },
};

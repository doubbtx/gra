import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

export type { Difficulty };

export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { gas: 0.93, line: 0.25, nerve: 0.8, wander: 1.7, care: 0.25, trigger: 0.012 },
  normal: { gas: 0.96, line: 0.55, nerve: 0.88, wander: 1, care: 0.5, trigger: 0.03 },
  hard: { gas: 1, line: 1, nerve: 0.97, wander: 0.25, care: 0.95, trigger: 0.15 },
};

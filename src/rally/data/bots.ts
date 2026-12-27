import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

export type { Difficulty };

export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { gas: 0.9, line: 0.25, nerve: 0.78, wander: 1.7, care: 0.25, slide: 0.45, deep: 0.36, slip: 0.14, react: 13, aim: 0.3, trigger: 0.008, guess: 9 },
  normal: { gas: 0.96, line: 0.5, nerve: 0.88, wander: 1.2, care: 0.5, slide: 0.76, deep: 0.43, slip: 0.1, react: 10, aim: 0.17, trigger: 0.02, guess: 6 },
  hard: { gas: 1, line: 0.92, nerve: 0.97, wander: 0.2, care: 0.95, slide: 1, deep: 0.62, slip: 0.03, react: 5, aim: 0.04, trigger: 0.15, guess: 3, brink: true },
};

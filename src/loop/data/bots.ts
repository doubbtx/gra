import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

export type { Difficulty };

export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { thinkTicks: 34, noise: 1.1, memory: 0.2, hunt: 0.4, foresight: 20, shoveChance: 0.05 },
  normal: { thinkTicks: 20, noise: 0.7, memory: 0.6, hunt: 0.8, foresight: 50, shoveChance: 0.12 },
  hard: { thinkTicks: 8, noise: 0.15, memory: 1, hunt: 1.3, foresight: 90, shoveChance: 0.4 },
};

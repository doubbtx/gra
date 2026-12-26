import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

export type { Difficulty };

export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { thinkTicks: 38, noise: 2, memory: 0.05, hunt: 0.4, foresight: 12, shoveChance: 0.03, throwChance: 0.08, raid: 0.4 },
  normal: { thinkTicks: 26, noise: 1.4, memory: 0.2, hunt: 0.8, foresight: 25, shoveChance: 0.07, throwChance: 0.2, raid: 0.7 },
  hard: { thinkTicks: 8, noise: 0.15, memory: 1, hunt: 0.6, foresight: 90, shoveChance: 0.4, throwChance: 0.3, raid: 1 },
};

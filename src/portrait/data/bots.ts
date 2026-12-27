import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { memory: 3.4, pick: [80, 150], check: [60, 150], notice: 0.45, aim: 0.3 },
  normal: { memory: 4.3, pick: [60, 120], check: [40, 120], notice: 0.65, aim: 0.6 },
  hard: { memory: 5.1, pick: [48, 105], check: [30, 95], notice: 0.8, aim: 0.85 },
};

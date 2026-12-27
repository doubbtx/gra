import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { listen: [80, 170], pace: [14, 29], doubt: 0.45, check: [25, 105], slip: { easy: 0.2, medium: 0.34, hard: 0.5, sentence: 0.56 }, fix: 0.55, smudge: 0.4, aim: 0.3 },
  normal: { listen: [75, 160], pace: [12, 26], doubt: 0.38, check: [20, 90], slip: { easy: 0.14, medium: 0.26, hard: 0.42, sentence: 0.48 }, fix: 0.65, smudge: 0.3, aim: 0.55 },
  hard: { listen: [72, 150], pace: [11, 23], doubt: 0.32, check: [18, 80], slip: { easy: 0.07, medium: 0.14, hard: 0.25, sentence: 0.3 }, fix: 0.8, smudge: 0.2, aim: 0.8 },
};

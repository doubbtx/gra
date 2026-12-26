import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/** Boty różnią się tym, jak często się rozglądają, jak daleko widzą zagrożenie i jak dobrze wybierają karty. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { thinkEvery: 40, sight: 130, fear: 1, noise: 3, wise: 0, pickFrom: 80, pickTo: 220 },
  normal: { thinkEvery: 22, sight: 95, fear: 0.6, noise: 1.3, wise: 0.5, pickFrom: 45, pickTo: 120 },
  hard: { thinkEvery: 10, sight: 90, fear: 0.5, noise: 0.4, wise: 0.95, pickFrom: 22, pickTo: 55 },
};

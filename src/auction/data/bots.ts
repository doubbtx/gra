import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  // Kto widzi, że mało kto trzyma, myśli: „okazja”. Dopiero komandos pyta, dlaczego puścili.
  easy: { clue: 0.7, blur: 0.6, shade: 1, read: 0, dodge: 0.2, throws: 0.25, trust: 0.7, push: 0 },
  normal: { clue: 1, blur: 0.26, shade: 0.79, read: 0, dodge: 0.45, throws: 0.45, trust: 0.5, push: 0.1 },
  hard: { clue: 1, blur: 0.06, shade: 0.84, read: 1, dodge: 0.7, throws: 0.7, trust: 0.4, push: 0.5 },
};

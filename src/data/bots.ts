import type { BotSkill } from '../sim/bots.ts';

export type Difficulty = 'easy' | 'normal' | 'hard';

/** Boty różnią się tylko refleksem i celnością. Zasady gry mają takie same jak człowiek. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { reactionTicks: 105, aimError: 0.42, dodgeChance: 0.12, chargeChance: 0.05, turnRate: 0.09, range: 420 },
  normal: { reactionTicks: 70, aimError: 0.28, dodgeChance: 0.35, chargeChance: 0.14, turnRate: 0.14, range: 520 },
  hard: { reactionTicks: 34, aimError: 0.12, dodgeChance: 0.6, chargeChance: 0.3, turnRate: 0.24, range: 700 },
};

import type { BotSkill } from '../sim/bots.ts';

export type Difficulty = 'easy' | 'normal' | 'hard';

/** Boty różnią się tylko refleksem i celnością. Zasady gry mają takie same jak człowiek. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { reactionTicks: 75, aimError: 0.42, dodgeChance: 0.12, turnRate: 0.09, range: 460 },
  normal: { reactionTicks: 48, aimError: 0.28, dodgeChance: 0.35, turnRate: 0.14, range: 600 },
  hard: { reactionTicks: 20, aimError: 0.1, dodgeChance: 0.6, turnRate: 0.24, range: 780 },
};

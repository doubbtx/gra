import type { BotSkill } from '../sim/bots.ts';

export type Difficulty = 'easy' | 'normal' | 'hard';

/** Boty różnią się tym, jak szybko zauważą ostrzeżenie, jak skaczą i jak celnie odpalają. Zasady mają takie same jak człowiek. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { thinkTicks: 24, notice: 0.55, reactTicks: 26, sight: 230, jumpError: 90, shoveChance: 0.01, waitTicks: 200, aimError: 190 },
  normal: { thinkTicks: 15, notice: 0.78, reactTicks: 18, sight: 280, jumpError: 62, shoveChance: 0.02, waitTicks: 90, aimError: 120 },
  hard: { thinkTicks: 6, notice: 0.97, reactTicks: 11, sight: 360, jumpError: 32, shoveChance: 0.05, waitTicks: 40, aimError: 55 },
};

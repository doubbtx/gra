import type { BotSkill } from '../sim/bots.ts';

export type Difficulty = 'easy' | 'normal' | 'hard';

/** Boty różnią się tylko tym, co zauważą, i jak dobrze skaczą. Zasady mają takie same jak człowiek. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { thinkTicks: 26, notice: 0.55, sight: 210, jumpError: 95, shoveChance: 0.01, buildTries: 2 },
  normal: { thinkTicks: 16, notice: 0.76, sight: 270, jumpError: 68, shoveChance: 0.02, buildTries: 5 },
  hard: { thinkTicks: 6, notice: 0.97, sight: 360, jumpError: 34, shoveChance: 0.05, buildTries: 16 },
};

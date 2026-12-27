import type { BotSkill } from '../sim/bots.ts';

export type Difficulty = 'easy' | 'normal' | 'hard';

/** Boty różnią się tym, jak szybko zauważą ostrzeżenie, jak skaczą i jak celnie odpalają. Zasady mają takie same jak człowiek. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { thinkTicks: 20, notice: 0.55, reactTicks: 24, sight: 44, rhythm: 0, jumpError: 12, hopError: 64, bait: 0.1, shoveChance: 0.012, aimError: 34, patience: 0.8, waitTicks: 100, greed: 0.15, snipe: 0.5, aimDrift: 60, nerves: 0.5 },
  normal: { thinkTicks: 13, notice: 0.78, reactTicks: 17, sight: 52, rhythm: 0.25, jumpError: 9, hopError: 53, bait: 0.2, shoveChance: 0.03, aimError: 20, patience: 1.2, waitTicks: 45, greed: 0.3, snipe: 0.6, aimDrift: 45, nerves: 0.6 },
  hard: { thinkTicks: 6, notice: 0.97, reactTicks: 11, sight: 60, rhythm: 0.6, jumpError: 5, hopError: 38, bait: 0.25, shoveChance: 0.08, aimError: 9, patience: 1.4, waitTicks: 8, greed: 0.35, snipe: 0.6, aimDrift: 28, nerves: 0.7 },
};

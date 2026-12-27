import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/**
 * `eye` mówi, jak dobrze bot odróżnia butelkę od kręgla, `noise`, jak bardzo się myli, `tries`, ile razy przymierza się do schowania butelki,
 * `greed`, ile spodziewanych złotych wystarczy mu do kontroli, a `react`, po ilu tickach od pełnego obrazu wciska: od pewnego przypadku do wątpliwego.
 */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { eye: 0.15, noise: 0.45, tries: 2, greed: 6, react: [110, 230], pace: [70, 130] },
  normal: { eye: 0.5, noise: 0.18, tries: 10, greed: 6, react: [60, 190], pace: [45, 100] },
  hard: { eye: 0.9, noise: 0.08, tries: 50, greed: 3, react: [28, 130], pace: [30, 70] },
};

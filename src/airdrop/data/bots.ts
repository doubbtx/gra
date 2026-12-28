import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/** Boty różnią się tym, jak nisko czekają, jak bardzo mylą się co do wysokości, jak celują w puszki i w koło, czy widzą gęsi i jak szybko odganiają się od rywali. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { low: 108, spread: 84, blur: 0.14, steer: 0.55, fight: 0.002, react: 70, rush: 0.15, wary: 0.35 },
  normal: { low: 76, spread: 64, blur: 0.1, steer: 0.75, fight: 0.004, react: 48, rush: 0.35, wary: 0.6 },
  hard: { low: 62, spread: 28, blur: 0.06, steer: 0.95, fight: 0.006, react: 34, rush: 0.45, wary: 0.85 },
};

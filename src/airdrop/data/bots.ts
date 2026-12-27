import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/** Boty różnią się tym, jak nisko czekają, jak bardzo mylą się co do wysokości, jak celują w puszki i w koło i jak szybko odganiają się od rywali. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { low: 118, spread: 92, blur: 0.14, steer: 0.55, fight: 0.002, react: 70, rush: 0.15 },
  normal: { low: 85, spread: 80, blur: 0.1, steer: 0.75, fight: 0.004, react: 48, rush: 0.35 },
  hard: { low: 72, spread: 34, blur: 0.06, steer: 0.95, fight: 0.006, react: 34, rush: 0.45 },
};

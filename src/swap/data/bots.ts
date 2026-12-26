import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/** Boty różnią się refleksem, celnością i tym, czy myślą o zamianie. Zasady mają takie same jak człowiek. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { thinkTicks: 40, lostTicks: 60, aimError: 0.6, dodgeChance: 0.08, eagerness: 0.35, foresight: 0.1 },
  normal: { thinkTicks: 26, lostTicks: 36, aimError: 0.38, dodgeChance: 0.25, eagerness: 0.6, foresight: 0.7 },
  hard: { thinkTicks: 9, lostTicks: 10, aimError: 0.16, dodgeChance: 0.65, eagerness: 0.95, foresight: 0.9 },
};

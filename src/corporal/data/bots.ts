import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/** Boty różnią się refleksem i tym, jak bardzo ryzykują. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { react: 24, shaky: 14, bold: 1.35, load: 1, fight: 0.01, prank: 0, hide: 0, dodge: 0 },
  normal: { react: 20, shaky: 12, bold: 1.05, load: 2, fight: 0.015, prank: 0.005, hide: 0.3, dodge: 0.4 },
  hard: { react: 14, shaky: 5, bold: 1, load: 3, fight: 0.14, prank: 0.03, hide: 0.9, dodge: 0.9 },
};

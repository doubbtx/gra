import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/** Boty różnią się tym, jak dobrze pamiętają magazyn i słyszą, i jak mądrze się chowają. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { turn: 0.07, shaky: 0.4, memory: 0.12, ears: 2.4, sure: 1.7, hide: 0.2, cheek: 0.004, snitch: 0.4 },
  normal: { turn: 0.1, shaky: 0.28, memory: 0.3, ears: 1.7, sure: 1.6, hide: 0.55, cheek: 0.012, snitch: 0.5 },
  hard: { turn: 0.15, shaky: 0.14, memory: 0.55, ears: 1, sure: 1.6, hide: 0.95, cheek: 0.03, snitch: 0.55 },
};

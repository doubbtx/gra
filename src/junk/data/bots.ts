import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/** Boty różnią się tym, jak dobrze widzą i słyszą, gdy szukają, i jak ostrożnie kradną. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { turn: 0.07, shaky: 0.4, memory: 0.06, ears: 2.6, sure: 2.7, hide: 0.2, wary: 0.35, cheek: 0.002, kick: 0.002 },
  normal: { turn: 0.1, shaky: 0.28, memory: 0.12, ears: 1.9, sure: 2.5, hide: 0.55, wary: 0.65, cheek: 0.006, kick: 0.004 },
  hard: { turn: 0.15, shaky: 0.14, memory: 0.24, ears: 1.1, sure: 2.3, hide: 0.95, wary: 0.95, cheek: 0.02, kick: 0.008 },
};

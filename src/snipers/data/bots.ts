import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/** Boty różnią się tym, jak dobrze czytają wiatr i odległość, jak pewną mają rękę i jak szybko celują. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { hand: 1.5, wind: 0.7, range: 0.08, travel: 78, settle: 52, learn: 0.75, spite: 0.12, patience: 0.4 },
  normal: { hand: 0.95, wind: 0.48, range: 0.05, travel: 58, settle: 38, learn: 0.55, spite: 0.25, patience: 0.75 },
  hard: { hand: 0.84, wind: 0.42, range: 0.044, travel: 52, settle: 35, learn: 0.48, spite: 0.3, patience: 0.9 },
};

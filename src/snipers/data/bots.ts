import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/** Boty różnią się tym, jak dobrze czytają wiatr i odległość, jak pewną mają rękę, jak szybko celują i po ilu strzałach znają nową broń. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { hand: 1.5, wind: 0.7, range: 0.08, feel: 0.5, travel: 78, settle: 52, learn: 0.75, spite: 0.12, patience: 0.4 },
  normal: { hand: 0.95, wind: 0.48, range: 0.05, feel: 0.35, travel: 58, settle: 38, learn: 0.55, spite: 0.25, patience: 0.75 },
  hard: { hand: 0.87, wind: 0.44, range: 0.046, feel: 0.32, travel: 53, settle: 36, learn: 0.51, spite: 0.3, patience: 0.9 },
};

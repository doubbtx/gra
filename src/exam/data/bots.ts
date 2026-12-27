import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { know: 0.34, truth: 0.13, spread: 0.3, read: [150, 420], write: [480, 1300], guess: 0.7, trust: 0.45, card: 0.45, honest: 0.55 },
  normal: { know: 0.48, truth: 0.22, spread: 0.22, read: [140, 380], write: [420, 1150], guess: 0.65, trust: 0.4, card: 0.55, honest: 0.55 },
  hard: { know: 0.78, truth: 0.52, spread: 0.09, read: [130, 330], write: [360, 1000], guess: 0.6, trust: 0.4, card: 0.7, honest: 0.55 },
};

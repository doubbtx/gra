import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { noise: 0.24, range: 15, react: [34, 84], key: [26, 46], lead: 0.2, think: 40, halt: 0.25, ram: 0.35 },
  normal: { noise: 0.16, range: 11, react: [16, 44], key: [17, 32], lead: 0.55, think: 28, halt: 0.55, ram: 0.6 },
  hard: { noise: 0.02, range: 1.6, react: [4, 14], key: [11, 17], lead: 1, think: 16, halt: 0.95, ram: 0.9 },
};
/** Rekrut na wolnym miejscu. Stara się, ale to jego trzeci dzień. */
export const RECRUIT: BotSkill = { ...BOT_SKILLS.normal, noise: 0.18, range: 12 };

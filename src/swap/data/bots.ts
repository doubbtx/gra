import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/** Boty różnią się refleksem, celnością i tym, czy myślą o zamianie. Zasady mają takie same jak człowiek. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { thinkTicks: 40, lostTicks: 60, aimError: 0.55, dodgeChance: 0.08, eagerness: 0.4, foresight: 0.1, grabbing: 0.12, mashing: 3 },
  normal: { thinkTicks: 26, lostTicks: 40, aimError: 0.385, dodgeChance: 0.21, eagerness: 0.62, foresight: 0.7, grabbing: 0.25, mashing: 4.5 },
  hard: { thinkTicks: 7, lostTicks: 8, aimError: 0.08, dodgeChance: 0.8, eagerness: 1, foresight: 1, grabbing: 0.3, mashing: 8 },
};

/** Tylko do pomiarów: rusza się jak zwykły bot, ale bije najbliższego i nie patrzy na zamianę. Ma wyraźnie przegrywać. */
export const BRUTE: BotSkill = { ...BOT_SKILLS.normal, foresight: 0, brute: true };

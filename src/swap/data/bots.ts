import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/** Boty różnią się refleksem, celnością i tym, czy rzucają czapką z głową. Zasady mają takie same jak człowiek. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { thinkTicks: 40, lostTicks: 60, aimError: 0.45, dodgeChance: 0.08, eagerness: 0.4, foresight: 0.15, hats: true },
  normal: { thinkTicks: 26, lostTicks: 38, aimError: 0.24, dodgeChance: 0.21, eagerness: 0.62, foresight: 0.6, hats: true },
  hard: { thinkTicks: 8, lostTicks: 8, aimError: 0.06, dodgeChance: 0.75, eagerness: 1, foresight: 1, hats: true },
};

/** Tylko do pomiarów: zwykły bot, który nigdy nie rzuca czapką. Ma wyraźnie przegrywać, bo inaczej zamiana nic nie znaczy. */
export const STAYER: BotSkill = { ...BOT_SKILLS.normal, hats: false };
/** To samo dla dobrego gracza: mówi, ile traci ktoś, kto umie wszystko oprócz rzucania. */
export const HARD_STAYER: BotSkill = { ...BOT_SKILLS.hard, hats: false };

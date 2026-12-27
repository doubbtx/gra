import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/**
 * `pace` to sekundy między ruchami, `slip` szansa na pomyłkę przy każdym z nich, `memory` szansa, że bot pamięta, co jest pod plamą,
 * `hands` pewność ręki przy mocowaniu, `trigger` sekundy namysłu przed strzałem, a `wary` szansa, że zauważy celującego.
 */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { pace: [0.8, 1.7], slip: 0.16, memory: 0.5, hands: 0.45, trigger: [0.8, 2.4], wary: 0.35, slam: 0.4 },
  normal: { pace: [0.55, 1.25], slip: 0.09, memory: 0.72, hands: 0.7, trigger: [0.5, 1.8], wary: 0.55, slam: 0.7 },
  hard: { pace: [0.44, 0.97], slip: 0.055, memory: 0.9, hands: 0.82, trigger: [0.35, 1.4], wary: 0.7, slam: 0.9 },
};

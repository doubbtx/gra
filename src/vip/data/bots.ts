import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/**
 * `calm` szansa, że bot w tłumie zachowuje się jak tłum, zamiast iść prosto do ministra, `aim` pewność ręki,
 * `react` sekundy od zauważenia do reakcji, `eyes` szansa, że w ogóle coś zauważy, `doubt` szansa, że weźmie niewinnego za zamachowca,
 * a `read`, jak często porównuje ludzi z listem gończym i słucha, kto idzie po schodach.
 */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { calm: 0.3, aim: 0.4, react: [0.9, 1.9], eyes: 0.45, doubt: 0.5, read: 0.25 },
  normal: { calm: 0.6, aim: 0.62, react: [0.55, 1.3], eyes: 0.66, doubt: 0.3, read: 0.5 },
  hard: { calm: 0.9, aim: 0.93, react: [0.25, 0.7], eyes: 0.95, doubt: 0.06, read: 0.9 },
};

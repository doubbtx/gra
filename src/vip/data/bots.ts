import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/**
 * `calm` szansa, że bot w tłumie zachowuje się jak tłum, zamiast iść prosto do ministra, `aim` pewność ręki przy rzucie i skoku,
 * `react` sekundy od wyjęcia tortu do reakcji obstawy, `eyes` szansa, że w ogóle coś zauważy, `doubt` szansa, że weźmie niewinnego za zamachowca,
 * `sly` szansa, że podrzuci komuś tort, a `read`, jak często porównuje ludzi z listem gończym i pamięta, żeby samemu się przebrać.
 */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { calm: 0.3, aim: 0.45, react: [0.7, 1.4], eyes: 0.6, doubt: 0.5, sly: 0.1, read: 0.25 },
  normal: { calm: 0.6, aim: 0.65, react: [0.45, 1.1], eyes: 0.75, doubt: 0.3, sly: 0.3, read: 0.5 },
  hard: { calm: 0.9, aim: 0.93, react: [0.22, 0.6], eyes: 0.96, doubt: 0.06, sly: 0.2, read: 0.9 },
};

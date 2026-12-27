import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/** `noise` to błąd w złotych, `memory` mówi, jak bardzo bot wierzy w to, co kto woził wcześniej, `scale`, jak bardzo patrzy na wagę, a `habit`, jak mocno trzyma się swoich nawyków. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { noise: 45, memory: 0, scale: 0.1, habit: 1.3, pack: [70, 420], choose: [160, 640], dog: 0.1 },
  normal: { noise: 26, memory: 0.35, scale: 0.4, habit: 1, pack: [60, 360], choose: [150, 560], dog: 0.2 },
  hard: { noise: 2, memory: 1, scale: 1, habit: 0, pack: [60, 300], choose: [150, 480], dog: 0.5 },
};

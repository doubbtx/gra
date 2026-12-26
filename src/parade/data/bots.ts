import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/** Boty różnią się tym, jak równo maszerują, ile zauważają i jak długo czekają na pewność. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { reactFrom: 26, reactTo: 78, slip: 0.22, fooled: 0.5, notice: 0.2, mixup: 0.25, nerve: 0.9, aimTicks: 85 },
  normal: { reactFrom: 24, reactTo: 62, slip: 0.14, fooled: 0.32, notice: 0.36, mixup: 0.1, nerve: 1.3, aimTicks: 52 },
  hard: { reactFrom: 22, reactTo: 54, slip: 0.07, fooled: 0.16, notice: 0.48, mixup: 0.05, nerve: 1.5, aimTicks: 38 },
};

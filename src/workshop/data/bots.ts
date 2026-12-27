import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/**
 * `hands` jak szybko dokręca, `slips` szansa na zły ruch, `think` sekundy zastanowienia przed nową robotą, `eyes` jak dobrze ocenia, co jest najbliżej,
 * `care` szansa, że dokręci część od razu po włożeniu, `greed` jak chętnie kradnie, a `guard` szansa, że zauważy złodzieja przy swoim pojeździe.
 */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { hands: 0.4, slips: 0.4, think: [0.6, 1.6], eyes: 0.3, care: 0.4, greed: 0.5, guard: 0.3 },
  normal: { hands: 0.62, slips: 0.22, think: [0.3, 0.9], eyes: 0.65, care: 0.7, greed: 0.8, guard: 0.6 },
  hard: { hands: 0.8, slips: 0.1, think: [0.18, 0.55], eyes: 0.88, care: 0.9, greed: 1, guard: 0.9 },
};

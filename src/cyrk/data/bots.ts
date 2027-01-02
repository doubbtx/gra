import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** O ile ticków myli się przy rzucie. */
  slip: number;
  /** Ile ticków zastanawia się nad następnym nożem. */
  think: number;
  /** Jak często zauważa, że ktoś zajął mu miejsce. */
  notice: number;
  /** `idle` stoi, `masher` rzuca bez patrzenia, `safe` celuje jak najdalej od szeregowego, `greedy` zawsze tuż przy nim, a `waiter` czeka z rzutami na koniec. */
  way: 'play' | 'idle' | 'masher' | 'safe' | 'greedy' | 'waiter';
};
const play = (slip: number, think: number, notice: number): BotSkill => ({ slip, think, notice, way: 'play' });

export const BOT_SKILLS: Record<Difficulty | 'idle' | 'masher' | 'safe' | 'greedy' | 'waiter', BotSkill> = {
  easy: play(5, 70, 0.3),
  normal: play(3.4, 48, 0.6),
  hard: play(1.7, 30, 0.9),
  idle: { ...play(1, 1, 0), way: 'idle' },
  masher: { ...play(1, 1, 0), way: 'masher' },
  safe: { ...play(3.4, 48, 0.6), way: 'safe' },
  greedy: { ...play(3.4, 48, 0.6), way: 'greedy' },
  waiter: { ...play(3.4, 48, 0.6), way: 'waiter' },
};

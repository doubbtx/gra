import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** Rozrzut chwili skoku i kucnięcia, w tickach. */
  spread: number;
  /** Ile ticków mija, zanim zauważy zmianę. */
  react: number;
  /** Jak często pomyli skok z kucaniem, gdy ma dużo czasu. Im ciaśniej, tym częściej. */
  slip: number;
  /** Jak często czeka do ostatniej chwili po punkt. */
  dare: number;
  way?: 'idle' | 'hopper' | 'ducker';
};

export const BOT_SKILLS = {
  easy: { spread: 16, react: 24, slip: 0.012, dare: 0.05 },
  normal: { spread: 12, react: 20, slip: 0.004, dare: 0.12 },
  hard: { spread: 5.6, react: 11, slip: 0.0004, dare: 0.16 },
  /** Głupie strategie do pomiaru: nic, ciągłe skakanie, ciągłe kucanie, zawsze na styk i nigdy na styk. */
  idle: { spread: 0, react: 0, slip: 0, dare: 0, way: 'idle' },
  hopper: { spread: 0, react: 0, slip: 0, dare: 0, way: 'hopper' },
  ducker: { spread: 0, react: 0, slip: 0, dare: 0, way: 'ducker' },
  daring: { spread: 12, react: 20, slip: 0.004, dare: 1 },
  careful: { spread: 12, react: 20, slip: 0.004, dare: 0 },
} satisfies Record<Difficulty | 'idle' | 'hopper' | 'ducker' | 'daring' | 'careful', BotSkill>;

import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** Na ile metrów naprzód widzi drogę. */
  sight: number;
  /** Co ile ticków zmienia zdanie. */
  slow: number;
  /** O ile metrów mniej więcej myli się przy omijaniu. */
  miss: number;
  /** Jak często w ogóle zauważy szlaban, pociąg i dziurę. */
  wary: number;
  /** Jak chętnie skacze komuś w fotel, gdy mu się to opłaca. */
  greed: number;
  /** Jak często wyskoczy albo odbije, gdy ktoś leci na niego. */
  dodge: number;
  /** Jak dobrze wybiera chwilę na petardę i skrót. */
  plan: number;
  /** Głupie strategie: nic nie robi, tylko jedzie, skacze bez przerwy, wali petardę od razu, jeździ na hełmie. */
  way?: 'idle' | 'driver' | 'hopper' | 'hasty' | 'slider';
};

const EVEN = { sight: 34, slow: 14, miss: 0.5, wary: 0.8, greed: 0.35, dodge: 0.35, plan: 0.55 };
export const BOT_SKILLS: Record<Difficulty | 'idle' | 'driver' | 'hopper' | 'hasty' | 'slider', BotSkill> = {
  easy: { sight: 22, slow: 22, miss: 1, wary: 0.55, greed: 0.2, dodge: 0.12, plan: 0.25 },
  normal: EVEN,
  hard: { sight: 48, slow: 8, miss: 0.2, wary: 0.95, greed: 0.6, dodge: 0.65, plan: 0.9 },
  idle: { ...EVEN, way: 'idle' },
  driver: { ...EVEN, greed: 0, dodge: 0, way: 'driver' },
  hopper: { ...EVEN, greed: 1, way: 'hopper' },
  hasty: { ...EVEN, way: 'hasty' },
  slider: { ...EVEN, way: 'slider' },
};

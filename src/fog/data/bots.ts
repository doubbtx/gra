import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** Po ilu tickach od huku bierze się do celowania i o ile sekund myli się, licząc do huku. */
  slow: number;
  count: number;
  /** Jak często zakłada, że tamten po strzale uciekł na sąsiednie stanowisko. */
  guess: number;
  /** Jak często ucieka po własnym strzale i przed gwizdem. */
  scoot: number;
  dodge: number;
  quiet: number;
  trick: number;
  /** Jak często z naładowanym działem czeka na świeży błysk, zamiast strzelać w stary. */
  patience: number;
  /** Jak często poznaje, że znowu błysnęło w miejscu, które już zna, i nie czeka na huk. */
  memory: number;
  /** Jak często łapie, skąd skrzypi cudze działo. */
  ear: number;
  /** Głupie strategie: nic nie robi, strzela w ciemno, nie rusza się z miejsca, nie słucha huku, zawsze pcha głośno, tylko ucieka. */
  way?: 'idle' | 'blind' | 'static' | 'deaf' | 'loud' | 'runner';
};

const PLAIN: BotSkill = { slow: 48, count: 0.8, guess: 0.25, scoot: 0.6, dodge: 0.25, quiet: 0.3, trick: 0.3, patience: 0.3, memory: 0.35, ear: 0.3 };
export const BOT_SKILLS: Record<Difficulty | NonNullable<BotSkill['way']>, BotSkill> = {
  easy: { slow: 80, count: 1.3, guess: 0.15, scoot: 0.35, dodge: 0.1, quiet: 0.2, trick: 0.15, patience: 0.1, memory: 0.1, ear: 0.1 },
  normal: PLAIN,
  hard: { slow: 12, count: 0.15, guess: 0.3, scoot: 0.75, dodge: 0.75, quiet: 0.4, trick: 0.7, patience: 0.9, memory: 0.7, ear: 0.8 },
  idle: { ...PLAIN, way: 'idle' },
  blind: { ...PLAIN, way: 'blind' },
  static: { ...PLAIN, scoot: 0, dodge: 0, way: 'static' },
  deaf: { ...PLAIN, way: 'deaf' },
  loud: { ...PLAIN, quiet: 0, way: 'loud' },
  runner: { ...PLAIN, scoot: 1, dodge: 1, way: 'runner' },
};

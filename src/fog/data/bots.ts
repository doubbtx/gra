import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** Po ilu tickach strzela w to, co zobaczy albo usłyszy, i o ile metrów się przy tym myli. */
  slow: number;
  blur: number;
  /** Jak często zgaduje, dokąd tamten ucieknie po strzale. */
  guess: number;
  /** Jak często ucieka po własnym strzale i przed nadlatującym pociskiem. */
  scoot: number;
  dodge: number;
  /** Jak często po wystrzale toczy się cicho i jak często rzuca petardę. */
  quiet: number;
  trick: number;
  /** Jak często jedzie po skrzynię. */
  greed: number;
  /** Głupie strategie: nic nie robi, tylko się chowa, wali na oślep z miejsca, strzela dobrze, ale stoi, jeździ, ale strzela na oślep, zawsze jeździ głośno. */
  way?: 'idle' | 'camper' | 'spammer' | 'static' | 'blind' | 'loud';
};

const PLAIN: BotSkill = { slow: 42, blur: 1.5, guess: 0.35, scoot: 0.7, dodge: 0.45, quiet: 0.5, trick: 0.4, greed: 0.5 };
export const BOT_SKILLS: Record<Difficulty | 'idle' | 'camper' | 'spammer' | 'static' | 'blind' | 'loud', BotSkill> = {
  easy: { slow: 75, blur: 2.6, guess: 0.15, scoot: 0.4, dodge: 0.2, quiet: 0.3, trick: 0.2, greed: 0.35 },
  normal: PLAIN,
  hard: { slow: 28, blur: 1, guess: 0.55, scoot: 0.9, dodge: 0.62, quiet: 0.6, trick: 0.6, greed: 0.6 },
  idle: { ...PLAIN, way: 'idle' },
  camper: { ...PLAIN, way: 'camper' },
  spammer: { ...PLAIN, way: 'spammer' },
  static: { ...PLAIN, way: 'static' },
  blind: { ...PLAIN, way: 'blind' },
  loud: { ...PLAIN, quiet: 0, way: 'loud' },
};

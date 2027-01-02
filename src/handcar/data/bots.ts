import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** O ile ticków mniej więcej myli się w rytmie. */
  feel: number;
  /** O ile szybciej niż wolno wjeżdża w zakręt i jak bardzo się przy tym myli. */
  nerve: number;
  blur: number;
  /** Jak często rzuca łopatą w cudzą zwrotnicę, jak często zauważa własną i po ilu tickach. */
  mean: number;
  wary: number;
  slow: number;
  /** Jak często zdąży się schylić przed węglem i jak często sam rzuca. */
  duck: number;
  throws: number;
  /** Głupie strategie: nic nie robi, wali w klawisz, nigdy nie hamuje, hamuje za mocno, nie tyka cudzych zwrotnic, nie patrzy na własną. */
  way?: 'idle' | 'masher' | 'reckless' | 'timid' | 'peaceful' | 'careless';
};

const PLAIN: BotSkill = { feel: 5.2, nerve: 0.5, blur: 1.1, mean: 0.5, wary: 0.55, slow: 34, duck: 0.5, throws: 0.6 };
export const BOT_SKILLS: Record<Difficulty | 'idle' | 'masher' | 'reckless' | 'timid' | 'peaceful' | 'careless', BotSkill> = {
  easy: { feel: 8, nerve: 0.2, blur: 2, mean: 0.25, wary: 0.25, slow: 55, duck: 0.2, throws: 0.35 },
  normal: PLAIN,
  hard: { feel: 3.2, nerve: 0.9, blur: 0.5, mean: 0.8, wary: 0.9, slow: 20, duck: 0.8, throws: 0.9 },
  idle: { ...PLAIN, way: 'idle' },
  masher: { ...PLAIN, way: 'masher' },
  reckless: { ...PLAIN, way: 'reckless' },
  timid: { ...PLAIN, nerve: -2.5, way: 'timid' },
  peaceful: { ...PLAIN, mean: 0, way: 'peaceful' },
  careless: { ...PLAIN, wary: 0, way: 'careless' },
};

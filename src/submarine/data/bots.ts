import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** O ile ticków mniej więcej myli się w rytmie. */
  feel: number;
  /** Co ile ticków zmienia zdanie. */
  slow: number;
  /** Jak często zdąży zakręcić zawór i jak często zauważy, że cudzy jest zakręcony. */
  valve: number;
  wary: number;
  /** Jak chętnie pompuje zamiast łatać. */
  pump: number;
  /** Jak często uderza w wiertło nad głową. */
  bonk: number;
  /** Przestaje pompować, zanim pompa się zatrze. */
  careful: boolean;
  /** Głupie strategie: nic nie robi, tylko łata, tylko pompuje w prawo, wali w klawisz. */
  way?: 'idle' | 'patcher' | 'pumper' | 'masher';
};

const DULL: BotSkill = { feel: 0, slow: 20, valve: 0, wary: 0, pump: 0.5, bonk: 0, careful: false };
export const BOT_SKILLS: Record<Difficulty | 'idle' | 'patcher' | 'pumper' | 'masher', BotSkill> = {
  easy: { feel: 12, slow: 46, valve: 0.12, wary: 0.15, pump: 0.5, bonk: 0.25, careful: false },
  normal: { feel: 7.5, slow: 30, valve: 0.32, wary: 0.4, pump: 0.5, bonk: 0.5, careful: true },
  hard: { feel: 4.2, slow: 17, valve: 0.6, wary: 0.75, pump: 0.5, bonk: 0.8, careful: true },
  idle: { ...DULL, way: 'idle' },
  patcher: { ...DULL, feel: 7.5, slow: 30, way: 'patcher' },
  pumper: { ...DULL, feel: 7.5, slow: 30, way: 'pumper' },
  masher: { ...DULL, way: 'masher' },
};

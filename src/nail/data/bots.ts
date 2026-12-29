import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** Średni czas reakcji i rozrzut, w milisekundach. */
  react: number;
  spread: number;
  /** Jak często nabiera się na fałszywy ruch albo na śrubę. */
  jumpy: number;
  /** O tyle mniej więcej mija się z rytmem albo z prosto stojącym gwoździem. */
  feel: number;
  /** Komu robi kłopot. */
  aims: 'leader' | 'anyone' | 'nobody';
  fists: boolean;
  /** Głupie strategie: nic nie robi, wali bez przerwy albo zgaduje, kiedy puści. */
  way?: 'idle' | 'masher' | 'guesser';
};

export const BOT_SKILLS: Record<Difficulty | 'idle' | 'masher' | 'guesser' | 'peaceful', BotSkill> = {
  easy: { react: 420, spread: 110, jumpy: 0.13, feel: 120, aims: 'anyone', fists: true },
  normal: { react: 335, spread: 85, jumpy: 0.08, feel: 80, aims: 'leader', fists: true },
  hard: { react: 275, spread: 65, jumpy: 0.05, feel: 52, aims: 'leader', fists: true },
  peaceful: { react: 335, spread: 85, jumpy: 0.08, feel: 80, aims: 'nobody', fists: false },
  idle: { react: 0, spread: 0, jumpy: 0, feel: 0, aims: 'nobody', fists: false, way: 'idle' },
  masher: { react: 0, spread: 0, jumpy: 1, feel: 0, aims: 'leader', fists: true, way: 'masher' },
  guesser: { react: 0, spread: 0, jumpy: 0, feel: 200, aims: 'leader', fists: true, way: 'guesser' },
};

export const HABITS = {
  /** Wybór lewy czy prawy kosztuje trochę czasu, a czasem wychodzi zły. */
  choice: 65,
  wrong: 0.5,
  /** Kłopoty: łokieć i para. */
  elbow: 70,
  steam: 85,
  /** Szansa na pięść w wieko przy jednym gwoździu. */
  fist: 0.17,
  /** Odstęp między uderzeniami w długi gwóźdź. */
  beat: 195,
} as const;

import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** Ile ticków mija od puszczenia do złapania: najmniej i najwięcej. */
  hand: readonly [number, number];
  /** Ile ticków dokłada każdy hak drogi dłoni. */
  way: number;
  /** Jak często nabiera się na zmyłkę i na granat i jak często trafia w sąsiedni hak. */
  jumpy: number;
  fooled: number;
  slip: number;
  style?: 'idle' | 'masher' | 'hugger';
};

export const BOT_SKILLS = {
  easy: { hand: [30, 52], way: 1.3, jumpy: 0.4, fooled: 0.35, slip: 0.1 },
  normal: { hand: [25, 43], way: 1.1, jumpy: 0.25, fooled: 0.2, slip: 0.05 },
  hard: { hand: [24, 38], way: 0.9, jumpy: 0.12, fooled: 0.07, slip: 0.02 },
  /** Głupie strategie do pomiaru: nic, klikanie na oślep, łapanie wszystkiego, co drgnie, i czekanie, aż będzie pewne. */
  idle: { hand: [0, 0], way: 0, jumpy: 0, fooled: 0, slip: 0, style: 'idle' },
  masher: { hand: [0, 0], way: 0, jumpy: 0, fooled: 0, slip: 0, style: 'masher' },
  hugger: { hand: [25, 43], way: 1.1, jumpy: 1, fooled: 1, slip: 0.05, style: 'hugger' },
  careful: { hand: [34, 52], way: 1.1, jumpy: 0, fooled: 0, slip: 0.05 },
} satisfies Record<Difficulty | 'idle' | 'masher' | 'hugger' | 'careful', BotSkill>;

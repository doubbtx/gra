import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** Ile chce mieć w puli, zanim się schowa: najmniej i najwięcej. */
  goal: readonly [number, number];
  /** Po ilu tickach zauważa łopatę nad sobą: najmniej i najwięcej. Czasem nie zauważa wcale. */
  react: readonly [number, number];
  blind: number;
  /** Ile czeka w dziurze, zanim wyjrzy znowu. */
  rest: readonly [number, number];
  /** Jak często na sekundę rozgląda się za kimś do przywalenia i od jakiej puli mu się chce. */
  hunt: number;
  worth: number;
  /** Jak często myli hełm na kiju z generałem i jak często sam go wystawia. */
  fooled: number;
  decoy: number;
  way?: 'idle' | 'basher';
};

const normal: BotSkill = { goal: [7, 24], react: [15, 27], blind: 0.3, rest: [12, 60], hunt: 1, worth: 8, fooled: 0.4, decoy: 0.3 };
export const BOT_SKILLS = {
  easy: { goal: [3, 30], react: [19, 32], blind: 0.45, rest: [25, 100], hunt: 0.5, worth: 3, fooled: 0.75, decoy: 0.1 },
  normal,
  hard: { goal: [8, 20], react: [12, 18], blind: 0.08, rest: [4, 20], hunt: 2, worth: 8, fooled: 0.15, decoy: 0.5 },
  /** Głupie strategie do pomiaru: nic, tylko siedzenie i bicie, trzymanie głowy do oporu, samo wyglądanie na moment, walenie bez przerwy granie bez bicia i bicie każdego, kto wystaje. */
  idle: { ...normal, way: 'idle' },
  camper: { ...normal, goal: [0, 0], rest: [1e9, 1e9] },
  greedy: { ...normal, goal: [99, 99] },
  tapper: { ...normal, goal: [1, 3], rest: [2, 10] },
  basher: { ...normal, way: 'basher' },
  saint: { ...normal, hunt: 0 },
  wild: { ...normal, hunt: 3, worth: 2 },
} satisfies Record<Difficulty | 'idle' | 'camper' | 'greedy' | 'tapper' | 'basher' | 'saint' | 'wild', BotSkill>;

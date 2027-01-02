import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** Co ile ticków wali w klawisze, gdy liczy się szybkość. */
  mash: number;
  /** O ile ticków myli się z wyczuciem czasu i po ilu reaguje na to, co widzi. */
  aim: number;
  react: number;
  /** Jak często myli klawisz. */
  slip: number;
  style?: 'idle' | 'masher' | 'holder';
};

export const BOT_SKILLS = {
  easy: { mash: 9.6, aim: 7, react: 24, slip: 0.05 },
  normal: { mash: 8.1, aim: 4.6, react: 19, slip: 0.025 },
  hard: { mash: 6.9, aim: 2.7, react: 15, slip: 0.008 },
  /** Głupie strategie do pomiaru: nic, walenie na zmianę bez patrzenia i trzymanie jednego klawisza. */
  idle: { mash: 99, aim: 0, react: 0, slip: 0, style: 'idle' },
  masher: { mash: 7, aim: 0, react: 0, slip: 0, style: 'masher' },
  holder: { mash: 99, aim: 0, react: 0, slip: 0, style: 'holder' },
} satisfies Record<Difficulty | 'idle' | 'masher' | 'holder', BotSkill>;

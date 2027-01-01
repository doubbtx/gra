import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** O ile najwyżej myli się w celowaniu i co ile ticków myli się inaczej. */
  error: number;
  shake: number;
  /** Co ile ticków sprawdza, gdzie jest cel. Między jednym a drugim jedzie na pamięć. */
  lag: number;
  /** Po ilu tickach od okazji używa broni. */
  react: number;
  /** Szansa, że złoży połączenie, jeśli kafelki na to pozwalają. */
  combo: number;
  /** Jak często zamiast walczyć jedzie się przejechać. */
  roam: number;
  /** Szansa, że przy okazji pojedzie wcisnąć przycisk, kiedy ktoś stoi pod maszyną. */
  lever: number;
  /** Czy omija miny i olej, oszczędza prąd i ucieka spod dźwigu. */
  clever: boolean;
  /** Dziwactwa do pomiarów. */
  odd?: 'still' | 'blind' | 'spam' | 'coward' | 'unarmed';
};

const NORMAL: BotSkill = { error: 0.24, shake: 40, lag: 32, react: 26, combo: 0.35, roam: 0.4, lever: 0.45, clever: false };
const HARD: BotSkill = { error: 0.035, shake: 24, lag: 4, react: 7, combo: 0.8, roam: 0, lever: 0.9, clever: true };

export const BOT_SKILLS: Record<Difficulty, BotSkill> & Record<string, BotSkill> = {
  easy: { error: 0.36, shake: 50, lag: 55, react: 45, combo: 0.15, roam: 0.6, lever: 0.25, clever: false },
  normal: NORMAL,
  hard: HARD,
  still: { ...NORMAL, odd: 'still' },
  blind: { ...NORMAL, odd: 'blind' },
  spam: { ...NORMAL, odd: 'spam' },
  coward: { ...HARD, odd: 'coward' },
  unarmed: { ...HARD, odd: 'unarmed' },
};

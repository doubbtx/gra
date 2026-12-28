import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** O ile najwyżej myli się w celowaniu i co ile ticków myli się inaczej. */
  error: number;
  shake: number;
  /** Jak szybko przenosi wzrok na cel: część drogi na tick. */
  turn: number;
  /** Po ilu tickach od okazji uderza. */
  react: number;
  /** Szansa, że odskoczy przed mocnym ciosem, i że wyhamuje w locie. */
  dodge: number;
  /** Jak często zaczyna od mocnego ciosu. */
  heavy: number;
  /** Czy ustawia się tak, żeby za rywalem był budynek, i czy lata się leczyć. */
  clever: boolean;
  /** Dziwactwa do pomiarów. */
  odd?: 'still' | 'jabber' | 'charger' | 'coward' | 'plain' | 'camper';
};

const NORMAL: BotSkill = { error: 0.13, shake: 30, turn: 0.13, react: 14, dodge: 0.2, heavy: 0.3, clever: false };
const HARD: BotSkill = { error: 0.04, shake: 22, turn: 0.19, react: 8, dodge: 0.75, heavy: 0.42, clever: true };

export const BOT_SKILLS: Record<Difficulty, BotSkill> & Record<string, BotSkill> = {
  easy: { error: 0.2, shake: 40, turn: 0.07, react: 24, dodge: 0.08, heavy: 0.25, clever: false },
  normal: NORMAL,
  hard: HARD,
  still: { ...NORMAL, odd: 'still' },
  jabber: { ...HARD, odd: 'jabber' },
  charger: { ...HARD, odd: 'charger' },
  coward: { ...HARD, odd: 'coward' },
  plain: { ...HARD, odd: 'plain' },
  camper: { ...HARD, odd: 'camper' },
};

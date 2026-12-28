import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** O ile najwyżej myli się w celowaniu, jako część odległości, i co ile ticków myli się inaczej. */
  error: number;
  shake: number;
  /** Jak dokładnie musi mieć cel przed nosem, żeby strzelić, i z jak daleka. */
  cone: number;
  range: number;
  /** Do jakiej temperatury lufy strzela bez przerwy. */
  hot: number;
  /** Szansa, że w ogóle zauważy kogoś na ogonie, sprawdzana co pół sekundy. */
  alert: number;
  /** Czy przykręca gaz, żeby ciaśniej skręcić, i czy lata się naprawiać. */
  clever: boolean;
  /** Dziwactwa do pomiarów. */
  odd?: 'straight' | 'circle' | 'peaceful' | 'cloud' | 'greedy' | 'tame' | 'still';
};

const NORMAL: BotSkill = { error: 0.11, shake: 34, cone: 0.985, range: 235, hot: 74, alert: 0.4, clever: false };
const HARD: BotSkill = { error: 0.024, shake: 24, cone: 0.992, range: 310, hot: 80, alert: 0.5, clever: true };

export const BOT_SKILLS: Record<Difficulty, BotSkill> & Record<string, BotSkill> = {
  easy: { error: 0.15, shake: 46, cone: 0.982, range: 200, hot: 60, alert: 0.2, clever: false },
  normal: NORMAL,
  hard: HARD,
  straight: { ...NORMAL, odd: 'straight' },
  circle: { ...NORMAL, odd: 'circle' },
  peaceful: { ...HARD, odd: 'peaceful' },
  cloud: { ...HARD, odd: 'cloud' },
  greedy: { ...HARD, odd: 'greedy' },
  tame: { ...HARD, odd: 'tame' },
  still: { ...NORMAL, odd: 'still' },
};

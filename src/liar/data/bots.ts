import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** O ile najwyżej myli się w ocenie, czy ktoś kłamie. */
  noise: number;
  /** Czy pamięta, ile pasujących kart jest w talii i ile już leży. */
  counts: boolean;
  /** Ile razy bardziej, niż warto, boi się rewolweru. */
  fear: number;
  /** O ile lepiej musi się opłacać, żeby krzyknął. */
  edge: number;
  /** Jak bardzo widać po nim, że kłamie: od 0 do 1. */
  tell: number;
  /** Czy sam zwraca uwagę na cudze wahanie. */
  reads: boolean;
  /** Dziwactwa do pomiarów. */
  odd?: 'honest' | 'liar' | 'paranoid' | 'trusting' | 'blind' | 'idle' | 'one';
};

const NORMAL: BotSkill = { noise: 0.2, counts: true, fear: 1.2, edge: 0.17, tell: 0.65, reads: false };
const HARD: BotSkill = { noise: 0.04, counts: true, fear: 0.85, edge: 0.02, tell: 0.1, reads: true };

export const BOT_SKILLS: Record<Difficulty, BotSkill> & Record<string, BotSkill> = {
  easy: { noise: 0.3, counts: false, fear: 1.6, edge: 0.2, tell: 0.95, reads: false },
  normal: NORMAL,
  hard: HARD,
  honest: { ...HARD, odd: 'honest' },
  liar: { ...HARD, odd: 'liar' },
  paranoid: { ...HARD, odd: 'paranoid' },
  trusting: { ...HARD, odd: 'trusting' },
  blind: { ...HARD, odd: 'blind' },
  one: { ...HARD, odd: 'one' },
  idle: { ...NORMAL, odd: 'idle' },
};

/** Czego bot się spodziewa po ruchu z jedną, dwiema albo trzema kartami. */
export const HABITS = {
  /** Jak chętnie ludzie tyle kładą, gdy mają czym, i gdy nie mają. */
  honest: [0, 0.4, 0.8, 1],
  lying: [0, 0.6, 0.6, 0.6],
  /** Ile razy bardziej podejrzany jest ktoś, kto kładł tak długo, w tickach. */
  slow: [[200, 7], [165, 2], [0, 0.6]] as readonly (readonly [after: number, times: number])[],
  /** Jak często ktoś sprawdza kłamstwo, a jak często prawdę. */
  caught: [0, 0.2, 0.45, 0.65],
  accused: [0, 0.1, 0.25, 0.45],
};

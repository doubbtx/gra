/**
 * Rozkaz na jeden tick. `turn` mówi, na które pytanie jest ta odpowiedź, więc spóźniona nie trafi w następne.
 * `send` oddaje odpowiedź `value`, a przy fałszywce tekst, którego kawałki idą w `slot` i `letters`, a skrót w `sum`.
 * `hold` podnosi kartkę z literą `show`.
 */
export type Input = { turn: number; value: number; send: boolean; slot: number; letters: number; sum: number; show: number; hold: boolean };

export type Player = {
  /** Zmyślona odpowiedź w kawałkach i skrót tej, którą chce oddać, albo -1. */
  chunks: number[];
  sum: number;
  /** Numer odpowiedzi, liczba na oko albo numer z listy fałszywek. -1, gdy jeszcze nic. */
  answer: number;
  /** Kiedy odpowiedział, albo -1. */
  doneAt: number;
  /** Litera na podniesionej kartce i kiedy ją podniósł, albo -1. */
  card: number;
  cardAt: number;
  /** Wpisał prawdę zamiast fałszywki, więc musi zmyślić coś innego. */
  tooTrue: boolean;
  /** Punkty za to pytanie i razem. */
  gained: number;
  points: number;
  /** Czy dobrze odpowiedział na to pytanie. */
  good: boolean;
  /** Dobre i złe odpowiedzi, nabrani koledzy i zużyte ticki w całej grze. */
  hits: number;
  misses: number;
  fooled: number;
  spent: number;
  /** Nie ma go na sali, na przykład po zepsutej grochówce. */
  away: boolean;
  /** Dał komisji kopertę ze sklepu. */
  gift: boolean;
};

/** Jedna z odpowiedzi do wyboru przy fałszywce. `by` to ci, którzy ją zmyślili. Prawda i dodatki pani Halinki nie mają autora. */
export type Option = { text: string; truth: boolean; by: number[] };

export type GameEvent =
  | { type: 'go' }
  | { type: 'ready'; round: number }
  | { type: 'ask' }
  | { type: 'done'; player: number }
  | { type: 'card'; player: number }
  /** Ktoś wpisał prawdę jako fałszywkę. */
  | { type: 'truth'; player: number }
  | { type: 'vote' }
  | { type: 'reveal' }
  | { type: 'over' };

export type ExamState = {
  version: 1;
  tick: number;
  phase: 'countdown' | 'ready' | 'ask' | 'vote' | 'reveal' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  /** Numer pytania, numery pytań na całą grę i kolejność czterech odpowiedzi w każdym z nich. */
  round: number;
  asked: number[];
  orders: number[][];
  /** Lista do wyboru przy fałszywce. */
  options: Option[];
  players: Player[];
  rng: number;
  events: GameEvent[];
};

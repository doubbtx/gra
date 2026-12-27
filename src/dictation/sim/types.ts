/**
 * Rozkaz na jeden tick. Kartka idzie kawałkami po pięć liter: `letters` to kawałek numer `slot` na kartce numer `sheet`.
 * `send` oddaje kartkę, której skrótem jest `sum`, a `toss` rzuca kleksem w gracza `whom`.
 */
export type Input = { sheet: number; slot: number; letters: number; send: boolean; sum: number; whom: number; toss: boolean };

export type Player = {
  /** Kartka w kawałkach, każdy to pięć liter w jednej liczbie. */
  chunks: number[];
  /** Skrót kartki, którą chce oddać, albo -1. Czeka, aż dojdą wszystkie jej kawałki. */
  sum: number;
  /** Kiedy napisał dobrze, albo -1. */
  doneAt: number;
  /** Punkty za to zadanie i razem. */
  gained: number;
  points: number;
  /** Ile razy pomylił się w tym zadaniu. */
  slips: number;
  /** Do tego ticku maszyna jest zacięta. */
  jamUntil: number;
  /** Ile ma kleksów do rzucenia. */
  ink: number;
  /** Do kiedy kleks zasłania mu kartkę, kto nim rzucił i ile razy oberwał w tym zadaniu. */
  blotUntil: number;
  blotBy: number;
  blots: number;
  /** Dobrze napisane słowa, byki, kleksy na kartce i zużyte ticki w całej grze. */
  hits: number;
  jams: number;
  blotted: number;
  spent: number;
  /** Nie ma go przy maszynie, na przykład po zepsutej grochówce, więc nic nie pisze. */
  away: boolean;
  /** Ma ściągę ze sklepu. */
  crib: boolean;
};

export type GameEvent =
  | { type: 'go' }
  | { type: 'ready'; round: number }
  | { type: 'write' }
  | { type: 'right'; player: number; gained: number }
  | { type: 'wrong'; player: number }
  /** Maszyna znów działa. */
  | { type: 'fixed'; player: number }
  | { type: 'toss'; by: number; whom: number }
  | { type: 'reveal' }
  | { type: 'over' };

export type DictationState = {
  version: 1;
  tick: number;
  phase: 'countdown' | 'ready' | 'write' | 'reveal' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  /** Numer zadania i numery słów z `WORDS` na całą grę. */
  round: number;
  words: number[];
  players: Player[];
  rng: number;
  events: GameEvent[];
};

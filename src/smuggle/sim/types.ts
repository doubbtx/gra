/**
 * Rozkaz na jeden tick. W czasie pakowania z `place` idzie jedna rzecz: jej numer w stosie, czy jest w walizce, gdzie i jak obrócona.
 * Rzeczy idą w kółko, więc zgubiona wraca sama. `turn` mówi, której chwili to dotyczy, więc spóźniony rozkaz nie trafi w następną.
 * `hit` to Spacja: dla właściciela walizki kopniak w maszynę, a dla reszty kontrola. `show` mówi, której walizki dotyczy.
 */
export type Input = { turn: number; slot: number; x: number; y: number; angle: number; inside: boolean; place: boolean; ready: boolean; show: number; hit: boolean };

/** Gdzie leży jedna rzecz ze stosu. */
export type Place = { inside: boolean; x: number; y: number; angle: number };

export type Player = {
  /** Najpierw butelki, potem rzeczy ze stosu, w tej samej kolejności co `piles`. */
  places: Place[];
  ready: boolean;
  /** Ile kontroli zostało w tej rundzie. */
  checks: number;
  money: number;
  /** Przewiezione butelki, walizki, w których przejechały, celne kontrole i puste kontrole. */
  bottles: number;
  runs: number;
  found: number;
  fooled: number;
  /** W tylu pierwszych rundach męczy go zepsuta grochówka. */
  sick: number;
  /** Ma walizkę z podwójnym dnem ze sklepu. */
  lined: boolean;
};

export type GameEvent =
  | { type: 'go' }
  /** Początek pakowania. */
  | { type: 'pack'; round: number }
  | { type: 'put'; player: number; slot: number; inside: boolean }
  | { type: 'ready'; player: number }
  /** Walizka gracza wjeżdża pod rentgen. */
  | { type: 'scan'; player: number }
  | { type: 'kick'; player: number }
  /** Kontrola: `player` otwiera walizkę `whom`, a w niej jest tyle butelek. */
  | { type: 'check'; player: number; whom: number; bottles: number }
  | { type: 'pass'; player: number; bottles: number }
  | { type: 'over' };

export type SmuggleState = {
  version: 2;
  tick: number;
  phase: 'countdown' | 'pack' | 'scan' | 'verdict' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  round: number;
  /** Numery rzeczy na stosie w kolejnych rundach. Wszyscy mają taki sam stos. */
  piles: number[][];
  /** W jakiej kolejności jadą walizki i która jedzie teraz. */
  queue: number[];
  at: number;
  /** Kto zrobił kontrolę tej walizki, albo -1. */
  by: number;
  /** Kiedy właściciel kopnął w maszynę, albo -1. */
  kickAt: number;
  players: Player[];
  rng: number;
  events: GameEvent[];
};

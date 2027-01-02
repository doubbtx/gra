export type Phase = 'countdown' | 'play' | 'tally' | 'over';

/** Rozkaz. `target` to rzecz, na którą patrzy gracz (patrz `TARGET` w `workshop.ts`). */
export type Input = {
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  target: number;
  /** Klik: weź, włóż, zacznij dokręcać, uderz, puść kabel, rzuć. */
  use: boolean;
  /** Ten sam przycisk trzymany: wykręcanie, grzebanie, korba i naciąganie. */
  hold: boolean;
  swing: boolean;
  /** Ruch ręki przy dokręcaniu: kąt w tym ticku, numer gniazda albo siła naciągu. */
  work: number;
};

/** Miejsce na część w pojeździe. `tight` rośnie od 0 do 1, a przy 1 nikt już części nie zabierze. */
export type Slot = {
  on: boolean;
  tight: number;
  /** Czyja była ta część, albo -1. */
  from: number;
  /** Koło: ile ktoś dopompował ponad miarę, od 0 do 1. Przy 1 pęka, a -1 znaczy, że jedno już tu pękło. */
  over: number;
};

export type Car = {
  slots: Slot[];
  crank: number;
  /** Kiedy wyjechał, albo -1, i który z kolei. */
  goneAt: number;
  place: number;
  /** Kiedy ostatnio coś z niego wykręcono. */
  robbedAt: number;
};

/** Część leżąca albo lecąca. `lands` to tick, w którym spadnie. */
export type Part = { id: number; type: number; x: number; y: number; z: number; vx: number; vy: number; lands: number; by: number; from: number };

/** Co ktoś robi, stojąc w miejscu. */
export type Job =
  /** Dokręca. `seed` układa kable i zielone pole, `at` to początek bieżącego ruchu, `pull` naciąg albo równe ruchy pompki pod rząd, `wait` do kiedy ręka odpoczywa. */
  | { kind: 'work'; slot: number; seed: number; since: number; at: number; pull: number; wait: number }
  | { kind: 'steal'; car: number; slot: number; at: number }
  /** Przepompowuje cudze koło. `pull` to równe ruchy pod rząd. */
  | { kind: 'burst'; car: number; slot: number; since: number; at: number; pull: number; wait: number }
  | { kind: 'dig'; at: number }
  | { kind: 'crank'; at: number };

export type Player = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dirX: number;
  dirY: number;
  /** Stanowisko w tej rundzie. */
  bay: number;
  /** Numer części w rękach albo -1, i skąd jest. */
  held: number;
  heldFrom: number;
  job: Job | null;
  stunUntil: number;
  mercyUntil: number;
  swingAt: number;
  swingReady: number;
  points: number;
  gained: number;
  /** Do tabeli i na medale. */
  tight: number;
  engines: number;
  stolen: number;
  burst: number;
  robbed: number;
  bonks: number;
  bonked: number;
  tape: boolean;
  /** Ile zepsutych grochówek siedzi w brzuchu. */
  sick: number;
};

export type GameEvent =
  | { type: 'go' }
  | { type: 'pick'; player: number; part: number }
  | { type: 'drop'; player: number; x: number; y: number }
  | { type: 'throw'; player: number }
  | { type: 'land'; x: number; y: number; part: number }
  | { type: 'fit'; player: number; slot: number }
  /** Kolejny udany ruch przy dokręcaniu i koniec roboty. */
  | { type: 'work'; player: number; task: string }
  | { type: 'slip'; player: number; task: string }
  | { type: 'tight'; player: number; slot: number }
  | { type: 'dig'; player: number }
  | { type: 'dug'; player: number; part: number }
  | { type: 'pry'; player: number; whom: number }
  | { type: 'stolen'; player: number; whom: number; part: number }
  /** Ukradziona część siedzi już u złodzieja. */
  | { type: 'loot'; player: number; whom: number }
  /** Ktoś dopompował cudze koło: `how` to 0 zły ruch, 1 słaby, 2 równy. */
  | { type: 'puff'; player: number; whom: number; how: number; over: number }
  | { type: 'burst'; player: number; whom: number; x: number; y: number }
  | { type: 'swing'; player: number }
  | { type: 'bonk'; player: number; whom: number; with: 'wrench' | 'part' | 'burst' }
  | { type: 'crank'; player: number }
  | { type: 'leave'; player: number; place: number; lost: number }
  | { type: 'rush' }
  | { type: 'round'; round: number }
  | { type: 'tally' }
  | { type: 'over' };

export type WorkshopState = {
  version: 1;
  tick: number;
  phase: Phase;
  phaseAt: number;
  phaseEndsAt: number;
  round: number;
  /** Pojazdy kolejnych rund, zawsze różne. */
  vehicles: number[];
  /** Pojazd gracza ma ten sam numer co gracz. */
  cars: Car[];
  players: Player[];
  parts: Part[];
  nextId: number;
  rng: number;
  events: GameEvent[];
};

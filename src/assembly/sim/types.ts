import type { Twist } from '../data/rules.ts';

/**
 * Rozkaz na jeden tick. `pick` bierze część `part` z płachty albo zdejmuje ją z broni, `put` mocuje trzymaną z tej strony korpusu (`stack`),
 * a `drop` ją odkłada. `right` i `left` obracają o ćwierć obrotu. `crank` to o ile radianów przekręciła się śruba, `press` dociska sprężynę,
 * a `hit` to klik: przy zamku i przy kolbie. `aim` mówi, w kogo patrzy lufa, a po odpadnięciu, w kogo leci łuska.
 */
export type Input = {
  part: number;
  pick: boolean;
  stack: number;
  put: boolean;
  drop: boolean;
  right: boolean;
  left: boolean;
  crank: number;
  press: boolean;
  hit: boolean;
  aim: number;
  fire: boolean;
  duck: boolean;
  slam: boolean;
};

/** Część na płachcie. `fake` jest z innej broni. */
export type Part = { type: number; variant: number; fake: boolean };

/** Ruch, którym właśnie mocuje się część. `amount` to ile już zrobiono, a `at` to tick ostatniego kliknięcia albo pomyłki. */
export type Work = { part: number; since: number; amount: number; at: number };

/** To, co leży przed kimś. Przy obrocie stołu przechodzi do sąsiada. */
export type Bench = {
  /** Części już zamocowane, w tej kolejności, w jakiej wchodziły. */
  on: number[];
  /** Miejsce na płachcie i obrót każdej części, w ćwiartkach. */
  places: number[];
  turns: number[];
  /** Część w ręku albo -1. `heldAt` to tick, w którym ją wzięto. */
  held: number;
  heldAt: number;
  work: Work | null;
};

export type Player = {
  bench: Bench;
  /** Od tego ticku ręce znowu działają. */
  readyAt: number;
  /** Do tego ticku ma sprężynę na oczach. */
  blindUntil: number;
  /** Kiedy złożył i kiedy wystrzelił albo stracił nabój. -1, gdy jeszcze nie. */
  armedAt: number;
  spentAt: number;
  aim: number;
  /** Kiedy odpadł, -1 gdy żyje, i kto go trafił (-1, gdy broń wybuchła mu w rękach). */
  outAt: number;
  by: number;
  /** Ile ticków jest już pod stołem i ile zostało mu cierpliwości, od 0 do 1. */
  down: number;
  air: number;
  winded: boolean;
  slam: boolean;
  flickAt: number;
  points: number;
  gained: number;
  shots: number;
  deaths: number;
  built: number;
  /** Łączny czas składania, w tickach. Rozstrzyga remisy. */
  spent: number;
  geared: boolean;
  sick: number;
};

export type GameEvent =
  | { type: 'go' }
  /** Nowy rysunek na stole. */
  | { type: 'show'; round: number }
  | { type: 'build' }
  | { type: 'pick'; player: number; part: number }
  | { type: 'drop'; player: number; part: number }
  | { type: 'turn'; player: number }
  /** Część wskoczyła na miejsce i czeka na ruch. */
  | { type: 'fit'; player: number; part: number }
  | { type: 'clank'; player: number }
  /** Kolejny krok ruchu: uderzenie, obrót śruby. `good` jest fałszem przy pomyłce. */
  | { type: 'work'; player: number; part: number; good: boolean }
  | { type: 'fixed'; player: number; part: number }
  | { type: 'spring'; player: number; at: number }
  | { type: 'armed'; player: number }
  | { type: 'shot'; player: number; at: number; hit: boolean }
  | { type: 'burst'; player: number }
  | { type: 'wasted'; player: number }
  | { type: 'slam'; player: number }
  | { type: 'flick'; player: number; at: number }
  | { type: 'table' }
  | { type: 'light'; on: boolean }
  | { type: 'tally' }
  | { type: 'over' };

export type AssemblyState = {
  version: 1;
  tick: number;
  phase: 'countdown' | 'show' | 'build' | 'tally' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  round: number;
  /** Utrudnienia w kolejnych rundach. Pierwsza jest bez niczego. */
  twists: (Twist | null)[];
  /** Lufy w kolejnych rundach. Od lufy broń ma nazwę, więc żadna się nie powtarza. */
  barrels: number[];
  /** Najpierw części tej broni, a za nimi te z innych. */
  parts: Part[];
  /** Ile z `parts` jest naprawdę z tej broni. */
  size: number;
  /** Części, które na instrukcji zasłania plama. */
  stain: number[];
  players: Player[];
  rng: number;
  events: GameEvent[];
};

/**
 * `gas` i `steer` prowadzą, `x` i `y` to kierunek celowania, a w dźwigu miejsce na placu jako część połowy złomowiska.
 * `pick` przy składaniu to numer kafelka od 1 do 12, po trzy na miejsce.
 */
export type Input = { gas: number; steer: number; x: number; y: number; roof: boolean; front: boolean; rear: boolean; pick: number; done: boolean };

export type How = 'drive' | 'wreck' | 'crane';

export type Player = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hx: number;
  hy: number;
  /** Obrót od uderzeń, w radianach na tick. */
  spin: number;
  /** Dokąd patrzy broń na dachu. */
  ax: number;
  ay: number;
  how: How;
  since: number;
  hp: number;
  /** Auto: po jednej części na miejsce, a obok ile jeszcze która wytrzyma. */
  car: number[];
  parts: number[];
  energy: number;
  /** Od tego ticku broń na dachu, przód i tył znowu działają. */
  waits: number[];
  /** Czego używa w tym ticku: dach, przód. */
  roof: boolean;
  front: boolean;
  /** Do tego ticku: mokry, w oleju, płonie, ogłuszony, na dachu, z rakietą. */
  wet: number;
  oily: number;
  burning: number;
  stun: number;
  tipped: number;
  boost: number;
  /** Od tego ticku klin może go znowu przewrócić. */
  steady: number;
  /** Kogo ciągnie na linie i do kiedy, albo -1. */
  hooked: number;
  rope: number;
  /** Kogo trzyma magnesem w tym ticku, albo -1. */
  held: number;
  /** Kto ostatnio go trafił i kiedy, i kto go podpalił. */
  by: number;
  byAt: number;
  lit: number;
  /** Auto sprzed wymiany, kolejno zmienione miejsca i „gotowe”. */
  base: number[];
  changed: number[];
  done: boolean;
  /** Ile części wolno mu teraz wymienić i do kiedy. */
  swaps: number;
  lockAt: number;
  /** W powietrzu: od kiedy, do kiedy i kto go tam wsadził. */
  airAt: number;
  airUntil: number;
  airBy: number;
  kit: boolean;
  points: number;
  wrecks: number;
  torn: number;
  survived: number;
  falls: number;
  dealt: number;
  crushed: number;
};

export type Shot = { kind: 'shell' | 'hook'; by: number; x: number; y: number; vx: number; vy: number; left: number };
export type Spot = { kind: 'oil' | 'fire' | 'mine' | 'smoke'; by: number; x: number; y: number; r: number; since: number; until: number };
/** Złom z dźwigu. Uderza w ticku `at`. */
export type Junk = { by: number; x: number; y: number; at: number; look: number };

/** Maszyna na placu: kto ją uruchomił, kiedy (ujemne to jeszcze nikt) i od kiedy można znowu. Kręcioła pamięta też swój obrót i kogo kiedy uderzyła. */
export type Engine = { by: number; at: number; next: number; hx: number; hy: number; hits: number[] };
/** Beczka. `at` większe od zera to tick wybuchu. */
export type Barrel = { x: number; y: number; at: number; by: number };

export type Cause = 'ram' | 'saw' | 'flame' | 'fire' | 'prod' | 'shell' | 'gun' | 'water' | 'hook' | 'mine' | 'junk' | 'wall' | 'flip' | 'machine' | 'barrel';

export type GameEvent =
  | { type: 'ready'; battle: number }
  | { type: 'start' }
  | { type: 'squeeze' }
  | { type: 'rest' }
  | { type: 'over' }
  | { type: 'pick'; player: number; slot: number }
  | { type: 'done'; player: number }
  | { type: 'fire'; player: number; roof: number }
  | { type: 'ray'; player: number; x: number; y: number; tx: number; ty: number; hit: boolean }
  | { type: 'rear'; player: number; rear: number }
  | { type: 'hit'; player: number; by: number; damage: number; cause: Cause; x: number; y: number }
  | { type: 'bump'; player: number; other: number; power: number; x: number; y: number }
  | { type: 'zap'; player: number; by: number; wet: boolean }
  | { type: 'flip'; player: number; by: number }
  | { type: 'hook'; player: number; by: number }
  | { type: 'snap'; player: number }
  | { type: 'ignite'; x: number; y: number }
  | { type: 'boom'; x: number; y: number; what: 'shell' | 'mine' | 'wreck' | 'barrel' }
  | { type: 'tear'; player: number; slot: number; by: number; vx: number; vy: number }
  | { type: 'wreck'; player: number; by: number }
  | { type: 'drop'; player: number; x: number; y: number }
  | { type: 'junk'; x: number; y: number; hits: number; by: number }
  | { type: 'alive'; player: number }
  | { type: 'machine'; machine: number; by: number }
  | { type: 'slam'; machine: number }
  | { type: 'crush'; player: number; by: number }
  | { type: 'land'; player: number };

export type ScrapState = {
  tick: number;
  phase: 'build' | 'ready' | 'fight' | 'rest' | 'over';
  phaseEndsAt: number;
  startedAt: number;
  battle: number;
  rng: number;
  yard: number;
  /** Trzy części do wyboru na każde miejsce, te same dla wszystkich. */
  offer: number[][];
  players: Player[];
  shots: Shot[];
  spots: Spot[];
  junk: Junk[];
  machines: Engine[];
  barrels: Barrel[];
  events: GameEvent[];
};

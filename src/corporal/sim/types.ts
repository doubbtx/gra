import type { CoverKind } from '../data/rules.ts';

/** Rozkaz na jeden tick. `x` i `y` to dokąd się idzie, od -1 do 1: w prawo i w dół ekranu. */
export type Input = { x: number; y: number; sneak: boolean; act: boolean };

export type Player = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** W którą stronę patrzy. Zawsze długości 1. */
  dx: number;
  dy: number;
  /** Ile skrzynek niesie i od ilu ticków sięga po następną. */
  crates: number;
  loading: number;
  points: number;
  delivered: number;
  caught: number;
  /** Kiedy ostatnio wpadł, albo -1. Dopóki trwa kara, nie steruje. */
  caughtAt: number;
  freeAt: number;
  /** Ostatnie pchnięcie, i to, od kiedy znowu wolno. */
  shoveAt: number;
  readyAt: number;
  /** Kto go pchnął, do kiedy za to odpowiada i do kiedy popchnięty nie steruje. */
  by: number;
  blameUntil: number;
  stunUntil: number;
  tips: number;
  shoves: number;
  shoved: number;
  felt: boolean;
};

export type Bucket = { x: number; y: number; vx: number; vy: number };
/** Osłona: środek i rozmiar. */
export type Cover = { x: number; y: number; kind: CoverKind };
export type Puddle = { x: number; y: number; r: number };

/** `away` stoi tyłem, `turn` się odwraca, `look` patrzy, a `back` wraca do gazety. */
export type Guard = {
  mode: 'away' | 'turn' | 'look' | 'back';
  /** Tick, w którym zaczął to robić, i tick, w którym skończy. Przy `away` liczy się `calm`. */
  since: number;
  until: number;
  /** Ile spokoju mu zostało. Hałas zabiera go szybciej. */
  calm: number;
  /** Tym razem tylko udaje. */
  feint: boolean;
};

export type GameEvent =
  | { type: 'start' }
  /** Koniec pierwszej nocy i nowy plac. */
  | { type: 'rest' }
  | { type: 'turn' }
  | { type: 'look' }
  /** Udawał. */
  | { type: 'feint' }
  | { type: 'back' }
  | { type: 'take'; player: number }
  /** Podniósł zgubioną. */
  | { type: 'pick'; player: number }
  | { type: 'deliver'; player: number; count: number }
  | { type: 'shove'; player: number; whom: number }
  | { type: 'swing'; player: number }
  | { type: 'clang'; player: number; bucket: number }
  | { type: 'caught'; player: number; by: number; crates: number }
  | { type: 'over' };

export type CorporalState = {
  version: 1;
  tick: number;
  phase: 'ready' | 'play' | 'rest' | 'over';
  phaseEndsAt: number;
  /** Która to noc, od zera. */
  night: number;
  /** Szerokość placu. */
  h: number;
  covers: Cover[];
  puddles: Puddle[];
  buckets: Bucket[];
  /** Skrzynki, które zgubili złapani. */
  loose: { x: number; y: number }[];
  guard: Guard;
  players: Player[];
  rng: number;
  events: GameEvent[];
};

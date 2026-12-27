import type { Kind } from '../data/rules.ts';

/** Rozkaz na jeden tick. `x` i `z` to dokąd patrzy krzyż: metry w bok i w górę na każdy metr odległości. */
export type Input = { x: number; z: number; hold: boolean; fire: boolean };

/** Cel. `x` to bok, `y` odległość od strzelców, a `z` wysokość środka. Stoi od ticku `upAt`. Rząd -1 to złoty krasnal i cele na złość. */
export type Target = { kind: Kind; row: number; x: number; y: number; z: number; vx: number; upAt: number };

export type Bullet = { id: number; player: number; x: number; y: number; z: number; vx: number; vy: number; vz: number };

export type Player = {
  /** Dokąd ostatnio celował. Po tym widać, gdzie patrzy lufa. */
  x: number;
  z: number;
  /** Jak mocno buja się teraz luneta, w tysięcznych. */
  shake: number;
  /** Od 0 do 1. `winded`: zabrakło tchu i na razie nie da się go wstrzymać. */
  breath: number;
  holding: boolean;
  winded: boolean;
  readyAt: number;
  points: number;
  hits: number;
  shots: number;
  /** Najdalszy trafiony cel, w metrach. */
  farthest: number;
  /** Ile razy ktoś go zadymił albo nasłał krowy. */
  spited: number;
  /** Ma wiatromierz ze sklepu. */
  gauge: boolean;
};

export type GameEvent =
  | { type: 'go' }
  | { type: 'shot'; player: number }
  | { type: 'hold'; player: number; on: boolean }
  /** `target` to numer celu, a reszta to miejsce i to, co stało, bo cel od razu dostaje nowe miejsce. */
  | { type: 'hit'; player: number; target: number; kind: Kind; points: number; x: number; y: number; z: number }
  /** Pudło: pocisk wbił się w ziemię. */
  | { type: 'ground'; player: number; x: number; y: number; z: number }
  | { type: 'cow'; player: number; x: number; z: number }
  | { type: 'smoke'; by: number }
  | { type: 'cows'; by: number }
  | { type: 'gold' }
  | { type: 'wind' }
  | { type: 'over' };

export type SniperState = {
  version: 1;
  tick: number;
  phase: 'countdown' | 'shoot' | 'over';
  phaseEndsAt: number;
  /** Odległość każdego rzędu. */
  rows: number[];
  targets: Target[];
  /** `now` to siła wiatru w prawo. Idzie do `to`, a od `turnAt` szuka nowej. */
  wind: { now: number; from: number; to: number; since: number; turnAt: number };
  bullets: Bullet[];
  nextBullet: number;
  players: Player[];
  /** Kto zadymił i do kiedy każdy siedzi w dymie. */
  smoke: { by: number; until: number[] };
  /** Kto zadzwonił po krowy, kiedy ruszyły i w którą stronę idą. */
  cows: { by: number; since: number; way: number };
  rng: number;
  events: GameEvent[];
};

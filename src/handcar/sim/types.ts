import type { Siding } from '../data/rules.ts';

export type Input = {
  /** Ruch pompą, a na lokomotywie rzut węglem. */
  act: boolean;
  /** Ile ticków minęło od ostatniego ruchu pompą, według ekranu gracza. */
  gap: number;
  /** Hamulec. Kto hamuje, ten się schyla. */
  brake: boolean;
  /** Łopatą w zwrotnicę sąsiada, a na lokomotywie wybór, w kogo się celuje. */
  left: boolean;
  right: boolean;
  /** Łopatą we własną zwrotnicę, a na lokomotywie w zwrotnicę tego, w kogo się celuje. */
  own: boolean;
};

export type Bend = { x: number; limit: number; sharp: boolean; turn: number };
/** `bad` to zwrotnica, która od początku jest przestawiona u wszystkich. */
export type Fork = { x: number; kind: Siding; bad: boolean };
export type Hill = { x: number; long: number; slope: number };
export type Track = { bends: Bend[]; forks: Fork[]; hills: Hill[] };

export type Player = {
  /** Metr trasy i to, jak daleko zjechało się na bocznicę (0 albo 1). */
  x: number;
  y: number;
  v: number;
  strokeAt: number;
  combo: number;
  /** Ostatni ruch: 0 zły, 1 prawie, 2 celny. */
  stroke: number;
  brake: boolean;
  brakeAt: number;
  /** Przechył na zakręcie od 0 do 1. */
  tilt: number;
  stun: number;
  /** Następny rozjazd, czy zwrotnica jest na nim przestawiona i kto ją przestawił. */
  next: number;
  turned: boolean;
  turnBy: number;
  /** Bocznica, na której się jest: numer rozjazdu albo -1. */
  siding: number;
  shovelAt: number;
  /** W kogo celuje z lokomotywy. */
  aim: number;
  hurtBy: number;
  hurtAt: number;
  out: boolean;
  outAt: number;
  rank: number;
  gain: number;
  points: number;
  by: number;
  kills: number;
  crashes: number;
  flips: number;
  hits: number;
  ducks: number;
  caught: number;
  grease: boolean;
  sick: number;
};

/** Coś, co leci: łopata w zwrotnicę albo węgiel w generała. */
export type Flight = { what: 'shovel' | 'coal'; by: number; on: number; fork: number; from: number; at: number };

export type GameEvent =
  | { type: 'ready'; round: number }
  | { type: 'go' | 'score' | 'over' | 'whistle' }
  | { type: 'stroke'; player: number; how: number; combo: number }
  | { type: 'throw'; by: number; on: number; what: Flight['what'] }
  | { type: 'flip'; by: number; on: number; bad: boolean }
  | { type: 'wasted'; by: number; on: number }
  | { type: 'siding'; player: number; kind: Siding; by: number }
  | { type: 'cow' | 'derail' | 'back'; player: number }
  | { type: 'hit' | 'duck'; by: number; on: number }
  | { type: 'caught'; on: number; by: number };

export type HandcarState = {
  tick: number;
  phase: 'ready' | 'ride' | 'rest' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  round: number;
  rounds: number;
  rng: number;
  track: Track;
  /** Kto jedzie obok kogo, w kółko, na całą rundę. */
  order: number[];
  plan: number[][];
  /** Które to złapanie w tej rundzie i kiedy. */
  catches: number;
  catchAt: number;
  train: { x: number; y: number };
  flights: Flight[];
  players: Player[];
  events: GameEvent[];
};

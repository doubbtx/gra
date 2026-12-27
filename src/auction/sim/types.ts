/** Co gracz robi w jednym ticku. `aim` to gracz, na którego kliknął, a `claim` to cecha, którą mu szepcze. */
export type Input = { hold: boolean; duck: boolean; act: boolean; aim: number; claim: number };

export type Whisper = { to: number; claim: number };

export type Player = {
  cash: number;
  /** Wartość wszystkiego, co kupił. */
  goods: number;
  won: { crate: number; price: number }[];
  /** Czy trzyma tabliczkę w górze i czy w tej licytacji już odpadł. */
  up: boolean;
  out: boolean;
  /** Cena, przy której puścił, albo -1. */
  leftAt: number;
  boots: number;
  throwAt: number;
  duckUntil: number;
  duckAt: number;
  /** Komu i co szepnął przy tej skrzyni. */
  whisper: Whisper | null;
  /** Prowizje za podbijanie, trafione buty, dostane buty i ile razy skłamał szeptem. */
  cuts: number;
  hits: number;
  bruises: number;
  lies: number;
  points: number;
  /** Rzecz ze sklepu i liczba zepsutych grochówek. */
  stethoscope: boolean;
  sick: number;
};

export type Shoe = { from: number; to: number; landsAt: number };
export type Lot = { items: number[]; truth: number; kinds: number[] };
export type Sale = { winner: number; price: number; second: number; cut: number };

export type GameEvent =
  | { type: 'show'; crate: number }
  | { type: 'whisper'; player: number; to: number; claim: number }
  | { type: 'start' }
  | { type: 'up'; player: number }
  | { type: 'down'; player: number; price: number; hit: boolean }
  | { type: 'duck'; player: number }
  | { type: 'throw'; player: number; to: number }
  | { type: 'hit'; player: number; to: number }
  | { type: 'miss'; player: number; to: number }
  | { type: 'sold'; player: number; price: number }
  | { type: 'unsold' }
  | { type: 'open'; value: number }
  | { type: 'over' };

export type AuctionState = {
  version: 1;
  tick: number;
  phase: 'show' | 'bid' | 'open' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  crate: number;
  lots: Lot[];
  price: number;
  sale: Sale | null;
  shoes: Shoe[];
  players: Player[];
  rng: number;
  events: GameEvent[];
};

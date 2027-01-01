export type Input = {
  /** W lewo i w prawo: -1, 0 albo 1. */
  move: number;
  act: boolean;
  hold: boolean;
  /** Ile ticków minęło od ostatniego ruchu pompą, według ekranu gracza. */
  gap: number;
};

export type Hole = {
  /** 0 cała blacha, 1 cieknie, 2 zatkana. */
  state: number;
  item: number;
  /** Tick, w którym łata puści. */
  until: number;
  /** Kto ją wywiercił, albo -1. */
  by: number;
};

export type Pump = { heat: number; jam: number };

export type Player = {
  /** W swoim przedziale od 0 do `RULES.room`, a po utonięciu miejsce wzdłuż całego okrętu. */
  x: number;
  y: number;
  vx: number;
  face: number;
  water: number;
  holes: Hole[];
  pumps: Pump[];
  /** Ostatni ruch pompą: którą, kiedy, ile celnych pod rząd i czy ten był celny (0 zły, 1 prawie, 2 celny). */
  side: number;
  strokeAt: number;
  combo: number;
  stroke: number;
  /** Zatykanie albo wiercenie: które miejsce i ile już. */
  spot: number;
  work: number;
  shutUntil: number;
  valveAt: number;
  stun: number;
  out: boolean;
  /** Miejsce w tej rundzie, 0 dopóki gra. */
  rank: number;
  gain: number;
  points: number;
  /** Kto go utopił i ile wody ma od kogo. */
  by: number;
  wet: number[];
  kills: number;
  sunk: number;
  patches: number;
  moved: number;
  returned: number;
  drills: number;
  bonks: number;
  oil: boolean;
  sick: number;
};

export type GameEvent =
  | { type: 'seats'; round: number }
  | { type: 'go' | 'score' | 'over' | 'warn' }
  | { type: 'leak'; on: number; spot: number; why: 'crack' | 'pop' | 'bomb' | 'drill' }
  | { type: 'patch'; player: number; spot: number; item: number }
  | { type: 'tight'; player: number; spot: number }
  | { type: 'stroke'; player: number; on: number; side: number; how: number; combo: number; dry: boolean }
  | { type: 'jam'; player: number; side: number }
  | { type: 'shut'; player: number }
  | { type: 'return'; player: number; on: number; side: number }
  | { type: 'boom'; on: number }
  | { type: 'drown'; on: number; by: number; slot: number }
  | { type: 'drill'; player: number; on: number; spot: number }
  | { type: 'bonk'; player: number; on: number };

export type SubmarineState = {
  tick: number;
  phase: 'seats' | 'flood' | 'sunk' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  round: number;
  rng: number;
  /** Kto siedzi obok kogo, w kółko. Utopiony wypada razem z przedziałem. */
  order: number[];
  /** Skład na początku każdej rundy. */
  plan: number[][];
  players: Player[];
  events: GameEvent[];
};

/** Co robi klawisz E tam, gdzie się stoi. */
export type Target = { kind: 'hole'; spot: number } | { kind: 'loose'; spot: number } | { kind: 'drill'; spot: number; who: number } | { kind: 'pump'; side: number } | { kind: 'valve' };

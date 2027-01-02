export type Input = {
  /** Odbicie i podbicie nad własną głowę. Kto odpadł, pierwszym z nich rzuca. */
  hit: boolean;
  tap: boolean;
  /** Do kogo. Gdy tej osoby nie ma w grze, granat poleci do najbliższej obok. */
  aim: number;
};

export type Ball = {
  id: number;
  /** Od kogo, -1 to kapral ze środka, i do kogo. Podbity leci od tej samej osoby do niej samej. */
  from: number;
  to: number;
  at: number;
  land: number;
  /** Ile ticków leciał ostatnio. Odbicie skraca to albo wydłuża. */
  fly: number;
  hits: number;
  tapped: boolean;
  /** Kto odbił ostatni, a -1, gdy nikt. Na jego konto idzie wybuch. */
  by: number;
  /** Kto wrzucił go zza worków, dopóki nikt go nie odbił. */
  crowd: number;
  /** O ile ticków za wcześnie machnął ten, do kogo leci. Zero, gdy nie machnął. */
  early: number;
};

export type Player = {
  lives: number;
  aim: number;
  swingAt: number;
  /** 1 odbicie, 2 podbicie, 0 machnięcie w powietrze. */
  swung: 0 | 1 | 2;
  lockUntil: number;
  downUntil: number;
  /** Tick, w którym odpadł, albo -1. */
  outAt: number;
  /** Raz na partię można wrócić zza worków. */
  back: boolean;
  throwAt: number;
  hits: number;
  perfect: number;
  /** Ile odbić w punkt z rzędu i najdłuższa taka seria. */
  run: number;
  best: number;
  kills: number;
  falls: number;
  /** Ile razy dostał granat od kaprala, żeby wychodziło po równo. */
  served: number;
  gear: boolean;
  /** Ilu rywali przeżył. Liczy się na końcu. */
  points: number;
};

export type GameEvent =
  | { type: 'go' }
  | { type: 'serve'; ball: number; to: number }
  | { type: 'hit'; ball: number; player: number; to: number; off: number; how: 'perfect' | 'good' | 'weak'; fly: number; hits: number }
  | { type: 'tap'; ball: number; player: number; off: number }
  | { type: 'whiff'; player: number; early: number }
  | { type: 'blast'; player: number; by: number; early: number; lives: number; hits: number }
  | { type: 'scatter'; ball: number; from: number; to: number }
  | { type: 'throw'; ball: number; player: number; to: number }
  | { type: 'out'; player: number }
  | { type: 'back'; player: number }
  | { type: 'more'; balls: number }
  | { type: 'end'; player: number }
  | { type: 'over' };

export type PalantState = {
  tick: number;
  phase: 'ready' | 'play' | 'end' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  rng: number;
  players: Player[];
  balls: Ball[];
  next: number;
  serveAt: number;
  events: GameEvent[];
};

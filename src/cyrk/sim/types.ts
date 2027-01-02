import type { BodyPart, Trick } from '../data/rules.ts';

/** Jeden klawisz: rzut. */
export type Input = { throw: boolean };

export type Knife = { by: number; /** Miejsce na kole, w stopniach od głowy. */ at: number; points: number; tick: number };

export type Wheel = {
  /** O ile koło jest obrócone, w stopniach, i ile obraca się na tick. */
  angle: number;
  speed: number;
  /** Do jakiej prędkości teraz dąży i kiedy ją zmieni. */
  want: number;
  turnAt: number;
  knives: Knife[];
  /** Od tego ticku szeregowy ma w zębach jabłko. -1, gdy w tym numerze go nie ma. */
  appleAt: number;
  balloons: { at: number; by: number }[];
};

export type Player = {
  wheel: number;
  left: number;
  readyAt: number;
  /** Punkty z poprzednich numerów, a z tego tyle, ile teraz siedzi w desce. */
  points: number;
  round: number;
  /** Do tabeli: noże w desce, tuż przy szeregowym, odbite, wybite cudze, trafienia w szeregowego i najlepszy rzut. */
  stuck: number;
  close: number;
  clashed: number;
  split: number;
  lost: number;
  ouch: number;
  best: number;
  treats: number;
  gear: boolean;
};

export type GameEvent =
  | { type: 'round'; round: number; tricks: Trick[] }
  | { type: 'go' }
  /** Nóż leci. Co z tego wyszło, mówi zdarzenie obok, w tym samym ticku. */
  | { type: 'toss'; player: number; wheel: number; at: number }
  | { type: 'stick'; player: number; wheel: number; at: number; points: number; what: 'plain' | 'close' | 'jewels' | 'apple' | 'balloon' }
  | { type: 'split'; player: number; victim: number; wheel: number; at: number; points: number; lost: number }
  | { type: 'clash'; player: number; victim: number; wheel: number; at: number }
  | { type: 'ouch'; player: number; wheel: number; at: number; part: BodyPart; points: number }
  | { type: 'turn'; wheel: number }
  | { type: 'apple'; wheel: number }
  | { type: 'score' }
  | { type: 'over' };

export type CyrkState = {
  tick: number;
  phase: 'intro' | 'throw' | 'show' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  round: number;
  /** Jakie utrudnienia są w którym numerze. */
  tricks: Trick[][];
  ring: number[];
  wheels: Wheel[];
  players: Player[];
  rng: number;
  events: GameEvent[];
};

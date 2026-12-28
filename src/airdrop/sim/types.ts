import type { Gauge } from '../data/rules.ts';

/** Rozkaz na jeden tick. `x` i `y` to dokąd się leci, od -1 do 1: w prawo i w dół ekranu. */
export type Input = { x: number; y: number; dive: boolean; tug: boolean; open: boolean; kick: boolean };

export type Player = {
  x: number;
  y: number;
  /** Wysokość nad ziemią i to, jak szybko się ją traci. */
  z: number;
  vx: number;
  vy: number;
  fall: number;
  /** `wing` stoi na skrzydle, `air` spada, `chute` wisi na spadochronie, a `down` jest już na ziemi. */
  how: 'wing' | 'air' | 'chute' | 'down';
  /** Głową w dół. */
  diving: boolean;
  /** Na jakiej wysokości i kiedy otworzył. -1, dopóki nie otworzył. */
  openedAt: number;
  openTick: number;
  /** Kto otworzył mu spadochron za niego, albo -1. */
  forcedBy: number;
  downTick: number;
  crashed: boolean;
  inside: boolean;
  /** Do tego ticku koziołkuje: nie steruje i nie znajdzie linki. */
  tumbleUntil: number;
  kickAt: number;
  /** Czyją linkę trzyma i od ilu ticków. */
  tugWhom: number;
  tugged: number;
  tugAt: number;
  /** Od którego ticku siedzi na nim gęś, albo -1, i ile ticków z rzędu już ją strząsa. */
  goose: number;
  shaken: number;
  /** Puszki i cudze linki w tym skoku, w punktach. Do tego dochodzi miejsce i koło. */
  loot: number;
  gained: number;
  points: number;
  kicks: number;
  cords: number;
  crashes: number;
  /** Ile gęsi złapał w całej partii. */
  geese: number;
  /** Ile razy ktoś go kopnął albo otworzył mu spadochron. */
  spited: number;
  /** Najniższe udane otwarcie w całej partii, w metrach. 0, gdy żadnego nie było. */
  lowest: number;
  /** Spadochron z atestem ze sklepu i zjedzone grochówki. */
  rated: boolean;
  sick: number;
};

/** `by` to kto ją zabrał, albo -1. `worth` to punkty. */
export type Can = { x: number; y: number; z: number; worth: number; by: number };

/** Klucz gęsi. `x`, `y` to miejsce przewodnika, a `gone` mówi, które już się kogoś czepiły. Gdzie są pozostałe, liczy `birdsOf`. */
export type Flock = { x: number; y: number; z: number; vx: number; vy: number; gone: boolean[] };

export type GameEvent =
  /** Wszyscy skaczą ze skrzydła. */
  | { type: 'jump'; jump: number }
  | { type: 'can'; player: number; worth: number; x: number; y: number; z: number }
  | { type: 'kick'; player: number; whom: number }
  /** Gęś siada na plecach. `from` to gracz, z którego przeskoczyła, albo -1. */
  | { type: 'goose'; player: number; from: number }
  /** Gęś zjada graczowi punkt albo odlatuje. */
  | { type: 'peck'; player: number }
  | { type: 'shoo'; player: number }
  /** Kopniak w powietrze. */
  | { type: 'swing'; player: number }
  | { type: 'grab'; player: number; whom: number }
  | { type: 'open'; player: number; by: number; z: number }
  | { type: 'land'; player: number; inside: boolean }
  | { type: 'crash'; player: number }
  | { type: 'show'; jump: number }
  | { type: 'ready'; jump: number }
  | { type: 'over' };

export type AirdropState = {
  version: 1;
  tick: number;
  phase: 'ready' | 'fall' | 'show' | 'over';
  phaseEndsAt: number;
  jump: number;
  /** Co jest nie tak z wysokościomierzem w kolejnych skokach i ile metrów nad morzem leży poligon. */
  gauges: Gauge[];
  sea: number;
  /** Środek koła. */
  spot: { x: number; y: number };
  cans: Can[];
  flocks: Flock[];
  /** Dokąd i jak szybko wieje, w metrach na sekundę. */
  wind: { x: number; y: number };
  players: Player[];
  rng: number;
  events: GameEvent[];
};

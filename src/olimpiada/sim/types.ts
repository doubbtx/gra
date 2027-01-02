import type { SportKey } from '../data/rules.ts';

/** Wszystko, czym się gra. Każdy sport patrzy tylko na swoje. */
export type Input = {
  /** Naciśnięcia A, D i W. */
  left: boolean;
  right: boolean;
  up: boolean;
  /** Spacja albo kliknięcie, a we wstążce machnięcie myszą. */
  act: boolean;
  /** Przerzutka w dół i w górę. */
  lower: boolean;
  higher: boolean;
  /** Trzymane W, S i spacja albo przycisk myszy. */
  holdUp: boolean;
  holdDown: boolean;
  hold: boolean;
  /** Czego dotyczy `act`: numer miejsca w szermierce (-1 to nic) albo kierunek machnięcia z `WAY`. */
  spot: number;
  /** Mysz: w kotle kąt wokół zawodnika od 0 do 1, a w locie na nartach wychylenie od -1 do 1. */
  aim: number;
};
export type Side = -1 | 0 | 1;

/** Zawodnik w jednym sporcie. Co znaczą `x`, `v`, `a` i `b`, zależy od sportu i jest opisane w `sports.ts`. */
export type Body = {
  stage: number;
  /** Tick etapu, licząc od strzału. */
  since: number;
  x: number;
  v: number;
  a: number;
  b: number;
  /** Ostatni klawisz, kiedy był, i kiedy wyszedł ostatni dobry ruch i ostatnia pomyłka. */
  side: Side;
  pressAt: number;
  goodAt: number;
  slipAt: number;
  /** Do tego ticku klawisze nic nie robią. */
  lock: number;
  /** Jak dobry był ostatni ruch, od 0 do 1. */
  q: number;
  /** Licznik sportu: kartki, drążki, następna nuta, bieg w rowerze. */
  n: number;
  tries: number[];
  /** Kiedy skończył. Zero, gdy jeszcze nie. */
  done: number;
};

export type Player = {
  body: Body;
  points: number;
  /** Ile zdobył w ostatnim sporcie. */
  gain: number;
  medals: [gold: number, silver: number, bronze: number];
  /** Wynik i miejsce w kolejnych sportach. */
  marks: Mark[];
  places: number[];
  slips: number;
  gear: boolean;
};
/** `rank` służy do porównania, im wyżej, tym lepiej. `value` pokazujemy. `ok` jest fałszem, gdy ktoś nie skończył. */
export type Mark = { rank: number; value: number; ok: boolean };

export type Slip = 'trip' | 'card' | 'rail' | 'chain' | 'bad' | 'cage' | 'drop' | 'crash' | 'flop' | 'splash' | 'tangle' | 'hit' | 'early' | 'gulp' | 'miss' | 'white' | 'blunt' | 'dig';
export type GameEvent =
  | { type: 'round'; round: number; sport: SportKey }
  | { type: 'ready' }
  | { type: 'go' }
  | { type: 'press'; player: number; side: Side }
  /** Dobry ruch i jego jakość od 0 do 1. */
  | { type: 'good'; player: number; q: number }
  | { type: 'slip'; player: number; why: Slip }
  | { type: 'stage'; player: number; stage: number }
  /** Koniec próby albo całego startu. */
  | { type: 'try'; player: number; value: number }
  | { type: 'done'; player: number }
  /** Najszybsze pchnięcie na ten sygnał. */
  | { type: 'touch'; player: number }
  | { type: 'score' }
  | { type: 'over' };

export type OlimpiadaState = {
  tick: number;
  phase: 'dress' | 'ready' | 'play' | 'show' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  round: number;
  sports: SportKey[];
  /** To samo dla wszystkich: przeszkody, podmuchy, nuty, sygnały. Co znaczą liczby, wie sport. */
  course: number[];
  /** Które sygnały w szermierce już ktoś trafił. */
  touched: number;
  players: Player[];
  rng: number;
  events: GameEvent[];
};

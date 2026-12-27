/**
 * Rozkaz na jeden tick. `set` wkłada na portret rzecz `pick` z szuflady `slot`, `done` oddaje portret,
 * a `swap` podmienia coś graczowi `whom`.
 */
export type Input = { slot: number; pick: number; set: boolean; done: boolean; whom: number; swap: boolean };

/** Wygląd: numer rzeczy dla każdej części z `PARTS`. */
export type Look = number[];

export type Player = {
  /** Co leży na portrecie: numer w szufladzie, osobno dla każdej z nich. -1 to jeszcze nic. */
  picks: number[];
  /** Kiedy oddał portret, albo -1. */
  doneAt: number;
  /** Czy może jeszcze komuś coś podmienić. */
  swap: boolean;
  /** Do tego ticku nikt mu nic nie podmieni. */
  shieldUntil: number;
  /** Ile razy podmieniono mu coś w tej rundzie. */
  hurt: number;
  /** Wynik ostatniej rundy: ile rzeczy się zgadza, jaka jest premia i ile to razem punktów. Punkty dochodzą pod koniec okazania. */
  right: number;
  bonus: number;
  gained: number;
  points: number;
  /** Wszystkie zgodne rzeczy, komplety i ticki zużyte na portrety. */
  hits: number;
  full: number;
  spent: number;
  /** Ile razy ktoś mu coś podmienił w całej grze. */
  swapped: number;
  /** Ma niewyraźne zdjęcie ze sklepu i szufladę, z której rzecz już na nim widać. */
  photo: boolean;
  given: number;
};

export type GameEvent =
  | { type: 'go' }
  | { type: 'show'; round: number }
  | { type: 'build' }
  | { type: 'pick'; player: number; slot: number }
  | { type: 'done'; player: number }
  | { type: 'swap'; by: number; whom: number; slot: number }
  | { type: 'reveal' }
  /** Okazanie doszło do kolejnej rzeczy. */
  | { type: 'check'; slot: number }
  | { type: 'scored' }
  | { type: 'over' };

export type PortraitState = {
  version: 1;
  tick: number;
  phase: 'countdown' | 'show' | 'build' | 'reveal' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  round: number;
  /** Kto biegł i którego trzeba narysować. */
  spies: Look[];
  target: number;
  /** O które części pyta ta runda i co leży w szufladzie każdej z nich. */
  parts: number[];
  drawers: number[][];
  players: Player[];
  rng: number;
  events: GameEvent[];
};

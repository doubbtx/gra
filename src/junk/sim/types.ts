/** Rozkaz na jeden tick. `lookX` i `lookY` to kierunek patrzenia, zawsze długości 1, a `tilt`, ile metrów w górę na metr w przód. */
export type Input = { moveX: number; moveY: number; lookX: number; lookY: number; tilt: number; act: boolean; sing: boolean };

export type Player = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Dokąd jest obrócony: schowany tylko wtedy, gdy się rusza, a reszta zawsze tam, gdzie patrzy. */
  dirX: number;
  dirY: number;
  lookX: number;
  lookY: number;
  tilt: number;
  /** Za co jest przebrany (numer w `KINDS`), albo -1, gdy stoi jako generał. */
  kind: number;
  /** Tick, w którym go znaleziono, albo -1. */
  foundAt: number;
  /** Ostatni strzał, kopniak albo zmiana przebrania, i to, od kiedy znowu wolno. */
  actAt: number;
  readyAt: number;
  /** Do tego ticku nie steruje: właśnie go znaleziono albo dostał śrutem. */
  stunUntil: number;
  /** Ostatni hałas, który to był, i kiedy zdradzi się sam. */
  noiseAt: number;
  noise: number;
  nextNoise: number;
  points: number;
  /** Punkty z tej rundy. */
  gained: number;
  /** Ile osób znalazł, ile razy go znaleziono, ile razy zagwizdał z bliska i ile razy kwatermistrz strzelił w to, co kopnął. */
  finds: number;
  caught: number;
  cheek: number;
  tips: number;
  /** Klamerka na nos ze sklepu. */
  peg: boolean;
  /** Ile porcji zepsutej grochówki zatrzyma go w drzwiach, gdy zacznie szukać. */
  sick: number;
};

/** Kopnięty grat (`thing`) albo schowany gracz (`whom`). Drugie pole ma wtedy -1. */
export type Kick = { by: number; thing: number; whom: number; at: number };

export type GameEvent =
  | { type: 'round' }
  | { type: 'hunt' }
  | { type: 'change'; player: number }
  /** Gwizd z własnej woli (`own`) albo taki, który sam się wyrwał. `paid`, gdy kwatermistrz był blisko. */
  | { type: 'noise'; player: number; own: boolean; paid: boolean }
  | { type: 'shot'; player: number; far: number }
  | { type: 'found'; player: number; whom: number; tip: number }
  | { type: 'wrong'; player: number; thing: number; tip: number }
  | { type: 'pellet'; player: number; whom: number }
  | { type: 'kick'; player: number; thing: number; whom: number }
  | { type: 'miss'; player: number }
  | { type: 'show'; all: boolean }
  | { type: 'over' };

export type JunkState = {
  version: 1;
  tick: number;
  phase: 'hide' | 'hunt' | 'show' | 'over';
  phaseEndsAt: number;
  /** Tick, w którym zaczęło się szukanie w tej rundzie. */
  huntAt: number;
  round: number;
  /** Kto szuka w kolejnych rundach. Każdy dokładnie raz. */
  order: number[];
  /** Ziarno ustawienia gratów w tej rundzie. Samo ustawienie liczy `stashOf`. */
  stash: number;
  /** Numery rozstrzelanych gratów. */
  gone: number[];
  kicks: Kick[];
  players: Player[];
  rng: number;
  events: GameEvent[];
};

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
  /** Tick, w którym go znaleziono, albo -1, gdy jest w grze. */
  foundAt: number;
  /** Ostatni strzał, kopniak albo zmiana przebrania, i to, od kiedy znowu wolno. */
  actAt: number;
  readyAt: number;
  /** Do tego ticku nie steruje: właśnie go znaleziono albo dostał śrutem od drugiego szukającego. */
  stunUntil: number;
  /** Co niesie: numery z `LOOT`. */
  loot: number[];
  /** Kiedy łup znowu brzęknie. */
  clinkAt: number;
  /** Ostatni hałas, który to był, miejsce, od którego liczy się stanie, i kiedy nie wytrzyma. */
  noiseAt: number;
  noise: number;
  restX: number;
  restY: number;
  nextNoise: number;
  points: number;
  /** Punkty z tej rundy. */
  gained: number;
  /** Ile osób znalazł, ile razy go znaleziono, ile rzeczy wyniósł i ile razy zagwizdał z bliska. */
  finds: number;
  caught: number;
  stole: number;
  cheek: number;
  /** Skarpety na butelki ze sklepu. */
  socks: boolean;
  /** Ile porcji zepsutej grochówki zatrzyma go w drzwiach, gdy zacznie szukać. */
  sick: number;
};

/** Rzecz do wyniesienia. Przed tickiem `at` jeszcze jej nie ma. */
export type Loot = { x: number; y: number; kind: number; at: number };

export type GameEvent =
  | { type: 'round' }
  | { type: 'hunt' }
  | { type: 'change'; player: number }
  /** Gwizd z własnej woli (`own`) albo hałas, bo za długo się stało. `paid`, gdy kwatermistrz był blisko. */
  | { type: 'noise'; player: number; own: boolean; paid: boolean }
  | { type: 'clink'; player: number; count: number }
  | { type: 'pick'; player: number; kind: number }
  | { type: 'out'; player: number; exit: number; count: number; points: number }
  | { type: 'shot'; player: number; far: number }
  | { type: 'found'; player: number; whom: number; points: number }
  | { type: 'back'; player: number }
  | { type: 'wrong'; player: number; thing: number }
  | { type: 'pellet'; player: number; whom: number }
  | { type: 'kick'; player: number; whom: number; lost: number }
  | { type: 'show' }
  | { type: 'over' };

export type JunkState = {
  version: 2;
  tick: number;
  phase: 'hide' | 'hunt' | 'show' | 'over';
  phaseEndsAt: number;
  /** Tick, w którym zaczęło się szukanie w tej rundzie. */
  huntAt: number;
  round: number;
  /** Kto szuka: po dwie osoby na rundę, po kolei. Każdy dokładnie raz. */
  order: number[];
  /** Miejsca kolejnych rund, numery z `PLACES`. */
  route: number[];
  /** Ziarno ustawienia gratów w tej rundzie razem z numerem miejsca. Samo ustawienie liczy `stashOf`. */
  stash: number;
  /** Numery rozstrzelanych gratów. */
  gone: number[];
  loot: Loot[];
  players: Player[];
  rng: number;
  events: GameEvent[];
};

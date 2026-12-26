export type Point = { x: number; y: number };

export type Floor = {
  /** Promień magazynu. Dalej jest ściana. */
  radius: number;
  /** docks[gracz] to środek jego palety. */
  docks: readonly Point[];
  pillars: readonly (Point & { r: number })[];
  /** Skąd skrzynie zaczynają każdą zmianę. */
  crates: readonly (Point & { kind: Crate['kind']; wave: number })[];
};

/** Rozkaz jednego gracza na jeden tick. Tylko tyle będzie kiedyś szło przez sieć. */
export type Input = { moveX: number; moveY: number; shove: boolean };

export type Crate = {
  id: number;
  kind: 'box' | 'heavy';
  x: number;
  y: number;
  /** `air`: jeszcze nie spadła. */
  state: 'air' | 'floor' | 'carried' | 'done';
  /** Kto ją niesie albo odłożył: numer w `actors`. */
  by: number;
  /** Od którego ticku można ją wziąć. */
  freeAt: number;
};

/** Ktoś, kto biega po magazynie: żywy gracz albo kopia. Żywi mają numery od 0, kopie dalej. */
export type Actor = {
  id: number;
  owner: number;
  /** Z której zmiany jest nagranie. Żywy ma -1. */
  tape: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  faceX: number;
  faceY: number;
  /** Numer niesionej skrzyni albo -1. */
  crate: number;
  stunnedUntil: number;
  mercyUntil: number;
  shoveReadyAt: number;
  /** Popchnięta kopia leży do końca zmiany. */
  down: boolean;
};

/** Nagranie jednej zmiany jednego gracza. Zwykłe liczby, więc przeżywa zapis do JSON. */
export type Tape = {
  owner: number;
  round: number;
  /** Miejsca co `tapeEvery` ticków, na przemian x i y. */
  path: number[];
  /** Pchnięcia: tick od początku zmiany i kierunek. */
  shoves: { at: number; x: number; y: number }[];
  /** Które skrzynie wziął i kiedy. Kopia tego nie czyta, ale dobry gracz to pamięta. */
  grabs: { at: number; crate: number }[];
};

export type Player = { id: number; points: number; /** Ile z tego przyniosły kopie. */ copyPoints: number; /** Ile razy popchnął kogoś obcego. */ shoves: number; rounds: number[] };

export type Phase = 'countdown' | 'work' | 'break' | 'over';

export type GameEvent =
  | { type: 'go'; round: number }
  /** Spadła dostawa o tym numerze. */
  | { type: 'landed'; wave: number }
  | { type: 'grab'; actor: number; crate: number }
  | { type: 'deliver'; actor: number; crate: number; points: number }
  | { type: 'shove'; actor: number }
  | { type: 'shoved'; actor: number; victim: number; /** Skrzynia, która wypadła, albo -1. */ crate: number }
  | { type: 'roundOver'; round: number }
  | { type: 'over' };

export type LoopState = {
  version: 1;
  tick: number;
  phase: Phase;
  phaseEndsAt: number;
  /** Tick, w którym zaczęła się praca w tej zmianie. */
  startedAt: number;
  round: number;
  players: Player[];
  actors: Actor[];
  crates: Crate[];
  tapes: Tape[];
  /** Nagrania tej zmiany, jeszcze w trakcie. */
  recording: Tape[];
  events: GameEvent[];
};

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
  /** `air`: jeszcze nie spadła z dostawą. `flying`: ktoś nią rzucił. */
  state: 'air' | 'floor' | 'carried' | 'flying' | 'done';
  /** Kto ją niesie albo odłożył: numer w `actors`. */
  by: number;
  /** Od którego ticku można ją wziąć, a na palecie: od kiedy tam leży. */
  freeAt: number;
  /** Czyja jest: na palecie to jej właściciel, a na podłodze ten, kto nią rzucił. Zwykła skrzynia ma -1. */
  of: number;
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
  /** Od którego ticku ręce są wolne: przedtem ani nie rzuci, ani nie weźmie następnej skrzyni. */
  handsAt: number;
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
  /** Rzuty skrzynią: tick i kierunek. Kradzieże z cudzych palet: tick i czyja paleta. */
  throws: { at: number; x: number; y: number }[];
  steals: { at: number; dock: number }[];
  /** Które skrzynie wziął i kiedy. Kopia tego nie czyta, ale dobry gracz to pamięta. */
  grabs: { at: number; crate: number }[];
};

/** Skrzynia w locie: kto rzucił, o ile leci na tick i kiedy spadnie. */
export type Flight = { crate: number; by: number; vx: number; vy: number; until: number };

export type Player = {
  id: number;
  /** Ma ze sklepu buty bez dziur. */
  shod?: boolean;
  points: number;
  /** Ile z tego przyniosły kopie. */
  copyPoints: number;
  /** Ile razy przewrócił kogoś obcego, wszystko jedno czym, i ile skrzyń ukradł. */
  shoves: number;
  steals: number;
  /** Ile razy sam leżał. */
  falls: number;
  /** Do kiedy nikt nic nie weźmie z jego palety. */
  robbedUntil: number;
  rounds: number[];
};

export type Phase = 'countdown' | 'work' | 'break' | 'over';

export type GameEvent =
  | { type: 'go'; round: number }
  /** Spadła dostawa o tym numerze. */
  | { type: 'landed'; wave: number }
  | { type: 'grab'; actor: number; crate: number }
  | { type: 'deliver'; actor: number; crate: number; points: number }
  | { type: 'shove'; actor: number }
  /** Ktoś leży: popchnięty, trafiony skrzynią albo potknął się o rzuconą. */
  | { type: 'shoved'; actor: number; victim: number; /** Skrzynia, która wypadła, albo -1. */ crate: number; how: 'shove' | 'crate' | 'trip' }
  | { type: 'throw'; actor: number; crate: number }
  /** Rzucona skrzynia spadła na podłogę. */
  | { type: 'drop'; crate: number }
  | { type: 'steal'; actor: number; victim: number; crate: number; points: number }
  | { type: 'roundOver'; round: number }
  | { type: 'over' };

export type LoopState = {
  version: 2;
  tick: number;
  phase: Phase;
  phaseEndsAt: number;
  /** Tick, w którym zaczęła się praca w tej zmianie. */
  startedAt: number;
  round: number;
  players: Player[];
  actors: Actor[];
  crates: Crate[];
  flights: Flight[];
  tapes: Tape[];
  /** Nagrania tej zmiany, jeszcze w trakcie. */
  recording: Tape[];
  events: GameEvent[];
};

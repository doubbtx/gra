export type TrapKind = 'mine' | 'wire' | 'ice' | 'kettle';

/** Prostokąt na siatce toru. */
export type Block = { col: number; row: number; cols: number; rows: number };

export type Track = {
  cell: number;
  cols: number;
  rows: number;
  startX: number;
  finishX: number;
  firstTrapCol: number;
  lastTrapCol: number;
  /** Mury nie do przeskoczenia. */
  walls: readonly Block[];
  /** Kolumny z rowem przez całą szerokość. Trzeba skakać. */
  ditches: readonly number[];
};

/** Rozkaz jednego gracza na jeden tick. Tylko tyle będzie kiedyś szło przez sieć. */
export type Input = {
  moveX: number;
  moveY: number;
  jump: boolean;
  shove: boolean;
  /** Stawianie pułapki: pole, w które celuje gracz, i czy już zatwierdza. */
  col: number;
  row: number;
  place: boolean;
};

export type Player = {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** W którą stronę patrzy, wektor długości 1. */
  faceX: number;
  faceY: number;
  landedAt: number;
  stunnedUntil: number;
  /** Zaplątany w zasieki. */
  stuckUntil: number;
  /** Ile ticków z rzędu stoi na lodzie. */
  iceTicks: number;
  /** Gramoli się z rowu. */
  ditchUntil: number;
  /** Do tego ticku nie łapią go pułapki. */
  mercyUntil: number;
  shoveReadyAt: number;
  /** Tick, w którym dobiegł w tym biegu, albo -1. */
  finishedAt: number;
  /** Pułapka do postawienia w tej przerwie. Null, gdy już stoi albo jeszcze nie rozdano. */
  hand: TrapKind | null;
  /** Pole, w które ostatnio celował. Tam stanie pułapka, gdy skończy się czas. */
  aimCol: number;
  aimRow: number;
  points: number;
  /** Miejsca w kolejnych biegach. */
  places: number[];
  /** Ilu rywali złapały jego pułapki. */
  victims: number;
  /** Ile razy sam dał się złapać. */
  caught: number;
};

export type Trap = {
  id: number;
  kind: TrapKind;
  owner: number;
  /** Lewy górny róg na siatce. */
  col: number;
  row: number;
  /** Od którego biegu działa. */
  round: number;
  /** Mina, która w tym biegu już wybuchła. */
  spent: boolean;
  /** Kogo złapała w tym biegu. */
  caught: number[];
};

export type Phase = 'countdown' | 'race' | 'build' | 'over';

export type GameEvent =
  | { type: 'go'; round: number }
  | { type: 'jump'; player: number }
  | { type: 'shove'; player: number }
  | { type: 'shoved'; player: number; victim: number }
  | { type: 'ditch'; player: number }
  | { type: 'blast'; trap: number; x: number; y: number }
  /** `points` to nagroda dla właściciela. Zero, gdy złapał sam siebie. */
  | { type: 'caught'; trap: number; kind: TrapKind; owner: number; victim: number; points: number }
  | { type: 'finish'; player: number; place: number }
  | { type: 'raceOver'; round: number }
  | { type: 'built'; trap: number; player: number }
  /** Tu nie wolno, wybierz inne pole. */
  | { type: 'refused'; player: number }
  | { type: 'over' };

export type RunState = {
  version: 1;
  tick: number;
  phase: Phase;
  /** Tick, w którym najpóźniej kończy się bieżąca faza. */
  phaseEndsAt: number;
  /** Numer biegu od zera. */
  round: number;
  rng: number;
  nextTrapId: number;
  players: Player[];
  traps: Trap[];
  /** Co się stało w ostatnim ticku. Czyta to interfejs i dźwięk. */
  events: GameEvent[];
};

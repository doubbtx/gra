export type TrapKind = 'mine' | 'wire' | 'ice' | 'kettle' | 'trapdoor';

/** Prostokąt na siatce toru. */
export type Block = { col: number; row: number; cols: number; rows: number };

/** Pułapka wbudowana w tor. Lewy górny róg na siatce, rozmiar wynika z rodzaju. */
export type Site = { kind: TrapKind; col: number; row: number };

export type Track = {
  cell: number;
  cols: number;
  rows: number;
  startX: number;
  finishX: number;
  /** Mury nie do przeskoczenia. */
  walls: readonly Block[];
  /** Kolumny z rowem przez całą szerokość. Trzeba skakać. */
  ditches: readonly number[];
  traps: readonly Site[];
};

/** Rozkaz jednego gracza na jeden tick. Tylko tyle idzie przez sieć. */
export type Input = {
  moveX: number;
  moveY: number;
  jump: boolean;
  shove: boolean;
  /** Numer pułapki pod kursorem. -1, gdy nie ma tam żadnej. */
  target: number;
  /** Naciśnięcie detonatora: odpala pułapkę `target`. */
  fire: boolean;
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
  /** Ile razy jeszcze może oberwać. Przy jednym biegnie już bez czapki, przy zerze odpadł. */
  lives: number;
  /** Tick, w którym odpadł w tym biegu, albo -1. */
  outAt: number;
  landedAt: number;
  stunnedUntil: number;
  /** Zaplątany w zasieki. */
  stuckUntil: number;
  /** Ile ticków z rzędu stoi na lodzie. */
  iceTicks: number;
  /** Gramoli się z rowu albo z zapadni. */
  ditchUntil: number;
  /** Tu wyłazi z rowu. */
  climbX: number;
  /** Do tego ticku nie łapią go pułapki. */
  mercyUntil: number;
  shoveReadyAt: number;
  /** Od tego ticku może odpalić następną pułapkę. */
  triggerReadyAt: number;
  /** Tick, w którym dobiegł w tym biegu, albo -1. */
  finishedAt: number;
  points: number;
  /** Miejsca w kolejnych biegach. */
  places: number[];
  /** Ile razy złapał rywala. */
  victims: number;
  /** Ile razy sam dał się złapać. */
  caught: number;
};

export type Trap = {
  id: number;
  kind: TrapKind;
  col: number;
  row: number;
  /** Tick ostatniego odpalenia w tym biegu, albo -1. */
  firedAt: number;
  /** Kto ją ostatnio odpalił. */
  by: number;
  /** Kogo złapała od ostatniego odpalenia. */
  caught: number[];
};

/** Najpierw ostrzega, potem działa, a potem chwilę stygnie. */
export type TrapPhase = 'idle' | 'warning' | 'active' | 'resting';

export type Phase = 'countdown' | 'race' | 'break' | 'over';

export type GameEvent =
  | { type: 'go'; round: number }
  | { type: 'jump'; player: number }
  | { type: 'shove'; player: number }
  | { type: 'shoved'; player: number; victim: number }
  | { type: 'ditch'; player: number }
  /** Ktoś odpalił pułapkę. Zadziała dopiero po ostrzeżeniu. */
  | { type: 'fired'; trap: number; player: number }
  /** Pułapka właśnie zadziałała. */
  | { type: 'sprung'; trap: number; kind: TrapKind }
  /** `points` to nagroda dla tego, kto odpalił. Zero, gdy złapał sam siebie. `lives` to ile życia zostało. */
  | { type: 'caught'; trap: number; kind: TrapKind; owner: number; victim: number; points: number; lives: number }
  | { type: 'out'; player: number }
  | { type: 'finish'; player: number; place: number }
  | { type: 'raceOver'; round: number }
  /** Detonator jeszcze się ładuje, pułapka stygnie albo jest za daleko. */
  | { type: 'refused'; player: number }
  | { type: 'over' };

export type RunState = {
  version: 2;
  tick: number;
  phase: Phase;
  /** Tick, w którym najpóźniej kończy się bieżąca faza. */
  phaseEndsAt: number;
  /** Numer biegu od zera. */
  round: number;
  rng: number;
  players: Player[];
  traps: Trap[];
  /** Co się stało w ostatnim ticku. Czyta to interfejs i dźwięk. */
  events: GameEvent[];
};

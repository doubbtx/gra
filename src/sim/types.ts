export type Vec = { x: number; y: number };

export type Solid =
  | { kind: 'rect'; look: 'sandbags' | 'fence' | 'crates' | 'counter' | 'truck' | 'wall' | 'wagon' | 'flatcar' | 'cistern' | 'bench' | 'rack' | 'shelf' | 'forklift'; x: number; y: number; w: number; h: number; height: number }
  | { kind: 'disc'; look: 'monument' | 'booth' | 'clock' | 'pillar' | 'drums'; x: number; y: number; r: number; height: number };

export type Arena = {
  /** Miejsce mówi, co stoi dookoła i jaka jest pora dnia. */
  look?: 'yard' | 'station' | 'depot';
  width: number;
  height: number;
  solids: readonly Solid[];
  spawns: readonly Vec[];
  /** Obrys budynków. Zderzenia załatwiają ich ściany z `solids`, a to jest dla rysowania podłogi i dachu. */
  houses?: readonly House[];
};

export type House = { look: 'canteen' | 'store'; x: number; y: number; w: number; h: number };

/** Rozkaz jednego gracza na jeden tick. Tylko tyle będzie kiedyś szło przez sieć. */
export type Input = {
  moveX: number;
  moveY: number;
  /** Kierunek patrzenia na płaszczyźnie areny. Długość nie ma znaczenia, zero znaczy „bez zmian”. */
  lookX: number;
  lookY: number;
  /** O ile wzrok wznosi się na jednostkę odległości. Dodatnie patrzy w górę. */
  slope: number;
  fire: boolean;
  charge: boolean;
};

export type Player = {
  id: number;
  /** Magnes na sznurku ze sklepu: ściąga do niego nabój leżący kilka kroków dalej. */
  magnet?: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Kierunek celowania, wektor długości 1. */
  aimX: number;
  aimY: number;
  slope: number;
  alive: boolean;
  /** Zdobyte czapki: numery graczy, do których należały. Własnej tu nie ma. */
  hats: number[];
  respawnAt: number;
  protectedUntil: number;
  stunnedUntil: number;
  chargeUntil: number;
  chargeReadyAt: number;
  chargeX: number;
  chargeY: number;
  kills: number;
  /** Punkty za trafienia. Nikt ich już nie zabierze. */
  score: number;
  deaths: number;
  shots: number;
  unarmedTicks: number;
};

export type Bullet = {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Numer gracza, który niesie nabój, albo -1. */
  holder: number;
  /** Numer gracza, który strzelił ostatni, albo -1. */
  shooter: number;
  shotNumber: number;
  bounces: number;
  travelled: number;
  pickableAt: number;
  /** Od kiedy nikt go nie nosi. */
  looseSince: number;
};

export type GroundHat = {
  id: number;
  owner: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  pickableAt: number;
};

export type Phase = 'countdown' | 'play' | 'over';

export type GameEvent =
  | { type: 'start' }
  | { type: 'over' }
  | { type: 'shot'; player: number; x: number; y: number }
  | { type: 'click'; player: number }
  | { type: 'bounce'; x: number; y: number; z: number }
  /** `worth` to punkty dla strzelca. Za siebie samego nie ma nic. */
  | { type: 'hit'; victim: number; shooter: number; worth: number; bounces: number; x: number; y: number; dirX: number; dirY: number }
  /** Strzał w stos: czapki lecą, generał żyje. */
  | { type: 'knock'; victim: number; shooter: number; count: number; x: number; y: number; z: number }
  | { type: 'bullet'; player: number }
  | { type: 'hat'; player: number; owner: number }
  | { type: 'charge'; player: number }
  | { type: 'tackle'; player: number; victim: number; x: number; y: number }
  | { type: 'spawn'; player: number };

export type MatchState = {
  /** Numer areny z `ARENAS`. */
  arena: number;
  version: 2;
  tick: number;
  phase: Phase;
  /** Tick, w którym kończy się bieżąca faza. */
  phaseEndsAt: number;
  rng: number;
  nextHatId: number;
  players: Player[];
  bullets: Bullet[];
  hats: GroundHat[];
  /** Co się stało w ostatnim ticku. Czyta to interfejs i dźwięk. */
  events: GameEvent[];
};

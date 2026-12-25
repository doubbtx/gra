export type Vec = { x: number; y: number };

export type Solid =
  | { kind: 'rect'; look: 'balustrade'; x: number; y: number; w: number; h: number }
  | { kind: 'disc'; look: 'fountain' | 'topiary'; x: number; y: number; r: number };

export type Arena = {
  width: number;
  height: number;
  solids: readonly Solid[];
  spawns: readonly Vec[];
};

/** Rozkaz jednego gracza na jeden tick. Tylko tyle będzie kiedyś szło przez sieć. */
export type Input = {
  moveX: number;
  moveY: number;
  /** Punkt na arenie, w który gracz celuje. */
  aimX: number;
  aimY: number;
  fire: boolean;
  charge: boolean;
};

export type Player = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Kierunek celowania, wektor długości 1. */
  aimX: number;
  aimY: number;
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
  deaths: number;
  shots: number;
  unarmedTicks: number;
};

export type Bullet = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Numer gracza, który niesie nabój, albo -1. */
  holder: number;
  /** Numer gracza, który strzelił ostatni, albo -1. */
  shooter: number;
  shotNumber: number;
  bounces: number;
  travelled: number;
  pickableAt: number;
};

export type GroundHat = {
  id: number;
  owner: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  pickableAt: number;
};

export type Phase = 'countdown' | 'play' | 'over';

export type GameEvent =
  | { type: 'start' }
  | { type: 'over' }
  | { type: 'shot'; player: number; x: number; y: number }
  | { type: 'click'; player: number }
  | { type: 'bounce'; x: number; y: number }
  | { type: 'hit'; victim: number; shooter: number; bounces: number; x: number; y: number; dirX: number; dirY: number }
  | { type: 'bullet'; player: number }
  | { type: 'hat'; player: number; owner: number }
  | { type: 'charge'; player: number }
  | { type: 'tackle'; player: number; victim: number; x: number; y: number }
  | { type: 'spawn'; player: number };

export type MatchState = {
  version: 1;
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

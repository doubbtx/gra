import type { BlockKind, Loot } from '../data/rules.ts';

export type Input = {
  moveX: number;
  moveY: number;
  /** Miejsce na polu, w które się celuje. */
  lookX: number;
  lookY: number;
  act: boolean;
  trick: boolean;
  soft: boolean;
};
export type Phase = 'ready' | 'fight' | 'rest' | 'over';
export type Block = { x: number; y: number; r: number; kind: BlockKind };
export type Player = {
  /** Środek działa, a po rozwaleniu środek balonu. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Kierunek lufy, długości 1. */
  ax: number;
  ay: number;
  hp: number;
  hurtAt: number;
  hurtBy: number;
  /** Tick, od którego wolno strzelić, a w balonie coś zrzucić. */
  loadAt: number;
  stun: number;
  crackers: number;
  crackAt: number;
  loot: Loot | '';
  oilUntil: number;
  /** Kiedy szeregowy kichnie, jeśli się nie strzeli. */
  sneezeAt: number;
  /** Ile metrów przejechało od ostatniego skrzypnięcia. */
  rolled: number;
  felt: boolean;
  sick: number;
  out: boolean;
  outAt: number;
  by: number;
  points: number;
  gain: number;
  kills: number;
  grazes: number;
  shots: number;
  fooled: number;
  flares: number;
  sacks: number;
  crates: number;
  sneezes: number;
  downs: number;
};
/** Coś w locie. `to` to miejsce upadku. */
export type Flight = { what: 'shell' | 'cracker' | 'flare' | 'sack'; by: number; x: number; y: number; toX: number; toY: number; at: number; land: number; big: boolean };
/** Dziura we mgle. `by` to ten, kto rzucił racę, albo -1 przy wybuchu. */
export type Hole = { x: number; y: number; r: number; until: number; by: number; paid: boolean };
export type Cow = { x: number; y: number; toX: number; toY: number; wait: number; rolled: number; fear: number };
export type Crate = { x: number; y: number; kind: Loot; landAt: number };

export type GameEvent =
  | { type: 'ready'; round: number }
  | { type: 'go' }
  | { type: 'clear' }
  /** Błysk we mgle. `real` mówi, czy to działo; gracze tego nie widzą. */
  | { type: 'flash'; by: number; x: number; y: number; real: boolean }
  | { type: 'shot'; by: number; big: boolean }
  | { type: 'throw'; by: number; what: 'cracker' | 'flare' | 'sack' }
  | { type: 'blast'; by: number; x: number; y: number; big: boolean }
  | { type: 'graze'; by: number; on: number }
  | { type: 'kill'; by: number; on: number }
  | { type: 'near'; by: number; on: number; gap: number }
  | { type: 'squeak'; by: number; x: number; y: number }
  | { type: 'sneeze'; by: number; x: number; y: number }
  | { type: 'drop'; x: number; y: number; kind: Loot }
  | { type: 'take'; by: number; x: number; y: number; kind: Loot }
  | { type: 'flare'; by: number; x: number; y: number }
  | { type: 'sack'; by: number; on: number; x: number; y: number }
  | { type: 'fooled'; by: number; on: number }
  | { type: 'paid'; by: number; on: number }
  | { type: 'cow'; by: number; x: number; y: number }
  | { type: 'score' }
  | { type: 'over' };

export type FogState = {
  tick: number;
  phase: Phase;
  phaseAt: number;
  phaseEndsAt: number;
  rng: number;
  round: number;
  rounds: number;
  w: number;
  h: number;
  /** Od tego ticku nie ma mgły. */
  clearAt: number;
  players: Player[];
  blocks: Block[];
  flights: Flight[];
  holes: Hole[];
  cows: Cow[];
  /** Świeże błyski petard: kto strzela w to miejsce, ten dał się nabrać. */
  fakes: { x: number; y: number; by: number; until: number }[];
  crate: Crate | null;
  crateAt: number;
  events: GameEvent[];
};

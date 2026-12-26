export type Vec = { x: number; y: number };

export type Hall = {
  width: number;
  height: number;
  pillars: readonly { x: number; y: number; r: number }[];
  chairs: readonly Vec[];
};

/** Rozkaz jednego gracza na jeden tick. Człowiek i bot dają takie same. */
export type Input = {
  moveX: number;
  moveY: number;
  /** Kierunek patrzenia. Zero znaczy „bez zmian”. */
  lookX: number;
  lookY: number;
  /** Cios, a z krzesłem w rękach rzut. */
  hit: boolean;
  dash: boolean;
};

/** Gracz przechodzi między ciałami razem ze swoją czapką i punktami. */
export type Player = {
  id: number;
  /** Numer ciała, którym teraz rusza. */
  body: number;
  /** Numer ciała po najbliższej zamianie. Poza turą -1. */
  next: number;
  points: number;
  knockouts: number;
  downs: number;
};

/** Ciało zostaje na miejscu przy zamianie, razem z ranami i krzesłem. */
export type Body = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimX: number;
  aimY: number;
  health: number;
  /** Tick, w którym cios dosięgnie celu, albo -1. */
  punchAt: number;
  punchReadyAt: number;
  dashUntil: number;
  dashReadyAt: number;
  dashX: number;
  dashY: number;
  stunnedUntil: number;
  /** Do tego ticku leży po nokaucie. */
  downUntil: number;
  safeUntil: number;
  /** Tick, w którym wróci jedno serce. Każde trafienie go odsuwa. */
  healAt: number;
};

export type Chair = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Numer ciała, które je trzyma, albo -1. */
  holder: number;
  /** Gracz, który rzucił lecące krzesło, albo -1, gdy leży. */
  thrower: number;
  /** Ciało, z którego wyleciało. Jego nie trafi. */
  from: number;
  travelled: number;
  restUntil: number;
  /** Do tego ticku krzesła nie ma, bo ktoś nim rzucił. */
  goneUntil: number;
};

export type Phase = 'countdown' | 'play' | 'swap' | 'over';

export type GameEvent =
  | { type: 'go' }
  | { type: 'warning' }
  /** `from[gracz]` to ciało sprzed zamiany, `points[gracz]` to punkty za zdrowie nowego. */
  | { type: 'swap'; from: number[]; points: number[] }
  | { type: 'swing'; body: number }
  | { type: 'dash'; body: number }
  | { type: 'lift'; body: number }
  | { type: 'throw'; body: number }
  | { type: 'hit'; player: number; victim: number; body: number; damage: number; chair: boolean; dirX: number; dirY: number }
  /** Cios albo krzesło w kogoś, kto jest akurat nietykalny. */
  | { type: 'block'; player: number; body: number }
  | { type: 'knockout'; player: number; victim: number; body: number }
  | { type: 'stand'; body: number }
  | { type: 'heal'; body: number }
  | { type: 'drop'; x: number; y: number }
  | { type: 'crash'; x: number; y: number }
  | { type: 'chair'; chair: number }
  | { type: 'over' };

export type SwapState = {
  version: 1;
  tick: number;
  phase: Phase;
  phaseEndsAt: number;
  /** Od 0. Każda tura kończy się zamianą. */
  turn: number;
  rng: number;
  players: Player[];
  bodies: Body[];
  chairs: Chair[];
  events: GameEvent[];
};

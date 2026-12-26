import type { BLOWS, ITEMS } from '../data/rules.ts';

export type Vec = { x: number; y: number };
export type Round = Vec & { r: number };
/** Dziura w ścianie, przez którą można wylecieć: `from` i `to` wzdłuż tej ściany. */
export type Exit = { side: 'left' | 'right' | 'top'; from: number; to: number };
export type ItemKind = keyof typeof ITEMS;
export type Blow = keyof typeof BLOWS;

export type Hall = {
  width: number;
  height: number;
  pillars: readonly Round[];
  tables: readonly Round[];
  exits: readonly Exit[];
  /** Tu pojawiają się rzeczy do rzucania. */
  spots: readonly Vec[];
};

/** Rozkaz jednego gracza na jeden tick. Człowiek i bot dają takie same. */
export type Input = {
  moveX: number;
  moveY: number;
  /** Kierunek patrzenia. Zero znaczy „bez zmian”. */
  lookX: number;
  lookY: number;
  /** Cios, a z kimś albo czymś w rękach rzut. */
  hit: boolean;
  /** Chwyt rywala albo rzeczy, a z pełnymi rękami rzut. */
  grab: boolean;
  dash: boolean;
};

/** Gracz przechodzi między ciałami razem ze swoją czapką i punktami. */
export type Player = {
  id: number;
  /** Ma ze sklepu kastet. Zostaje z nim po zamianie ciał. */
  brass?: boolean;
  /** Numer ciała, którym teraz rusza. */
  body: number;
  /** Numer ciała po najbliższej zamianie. Poza turą -1. */
  next: number;
  points: number;
  /** Nokauty i wyrzucenia z sali razem, bo są warte tyle samo. */
  knockouts: number;
  downs: number;
};

/** Ciało zostaje na miejscu przy zamianie, razem z ranami i z tym, co trzyma. Wszystkie `...Until` i `...At` to numery ticków. */
export type Body = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimX: number;
  aimY: number;
  /** W kawałkach serc. */
  health: number;
  healAt: number;
  /** Klawisze z poprzedniego ticku, żeby odróżnić wciśnięcie od trzymania. */
  keys: number;

  /** Tick, w którym cios dosięgnie celu, albo -1. */
  punchAt: number;
  punchReadyAt: number;
  strong: boolean;
  /** Ile trafień z rzędu ma ta seria. Po dwóch następny cios jest mocny. */
  combo: number;
  comboUntil: number;
  grabAt: number;
  /** Kogo niesie nad głową i kto niesie jego. Numery ciał albo -1. */
  holds: number;
  heldBy: number;
  holdUntil: number;

  dashUntil: number;
  dashReadyAt: number;
  dashX: number;
  dashY: number;

  /** Zatrzymanie tuż po trafieniu. Dopiero po nim rusza odrzut. */
  stopUntil: number;
  stunnedUntil: number;
  flightUntil: number;
  /** Gracz, który nim rzucił, i ciało, z którego wyleciał. W nie nie wpadnie. */
  flungBy: number;
  flungFrom: number;
  lieUntil: number;
  downUntil: number;
  safeUntil: number;
  outUntil: number;
  /** Którędy wyleciał. */
  exit: number;
  creamUntil: number;
  /** Gracz, przez którego leży albo jest za oknem, albo -1. */
  culprit: number;
};

export type Item = {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Numer ciała, które to trzyma, albo -1. */
  holder: number;
  /** Gracz, który rzucił lecącą rzecz, albo -1, gdy leży. */
  thrower: number;
  /** Ciało, z którego wyleciała. Jego nie trafi. */
  from: number;
  travelled: number;
  restUntil: number;
  /** Do tego ticku rzeczy nie ma, bo ktoś nią rzucił. */
  goneUntil: number;
};

/** Rozlany poncz. Kto w niego wbiegnie, ten jedzie dalej na plecach. */
export type Puddle = Vec & { until: number; by: number };

export type Phase = 'countdown' | 'play' | 'swap' | 'over';

export type GameEvent =
  | { type: 'go' }
  | { type: 'warning' }
  /** `from[gracz]` to ciało sprzed zamiany, `points[gracz]` to punkty za serca nowego, a `framed[gracz]` to ten, kto go wrobił, albo -1. */
  | { type: 'swap'; from: number[]; points: number[]; framed: number[] }
  | { type: 'swing'; body: number; strong: boolean }
  | { type: 'dash'; body: number }
  | { type: 'reach'; body: number }
  | { type: 'grab'; body: number; held: number }
  | { type: 'hurl'; body: number; held: number }
  | { type: 'escape'; body: number; held: number }
  | { type: 'lift'; body: number; kind: ItemKind }
  | { type: 'throw'; body: number; kind: ItemKind }
  | { type: 'hit'; player: number; victim: number; body: number; damage: number; how: Blow; dirX: number; dirY: number }
  /** Cios albo rzecz w kogoś, kto jest akurat nietykalny. */
  | { type: 'block'; player: number; body: number }
  /** Gracz odebrał serca ciału, w które sam zaraz wejdzie, i traci za to punkty. */
  | { type: 'self'; player: number; body: number; lost: number }
  | { type: 'knockout'; player: number; victim: number; body: number }
  | { type: 'out'; player: number; victim: number; body: number; exit: number }
  | { type: 'back'; body: number }
  | { type: 'stand'; body: number }
  | { type: 'heal'; body: number }
  | { type: 'slip'; body: number }
  | { type: 'drop'; x: number; y: number }
  | { type: 'table'; table: number }
  | { type: 'crash'; kind: ItemKind; x: number; y: number }
  | { type: 'item'; item: number }
  | { type: 'over' };

export type SwapState = {
  version: 2;
  tick: number;
  phase: Phase;
  phaseEndsAt: number;
  /** Od 0. Każda tura kończy się zamianą. */
  turn: number;
  rng: number;
  players: Player[];
  bodies: Body[];
  items: Item[];
  puddles: Puddle[];
  /** Czy stół jeszcze stoi. Rozbity wraca po zamianie. */
  tables: boolean[];
  events: GameEvent[];
};

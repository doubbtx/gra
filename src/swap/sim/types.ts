export type Vec = { x: number; y: number };
export type Round = Vec & { r: number };
export type Side = 'left' | 'right' | 'top' | 'bottom';
/** Dziura w ścianie, przez którą można wylecieć: `from` i `to` wzdłuż tej ściany. */
export type Exit = { side: Side; from: number; to: number };

export type Hall = {
  key: 'ballroom' | 'roof';
  /** Bez ścian: spada też ten, kogo tylko zepchnięto, i ten, kto już leci znokautowany. */
  open?: boolean;
  /** O ile szybciej leci trafiony, któremu zostało tyle serc: numer to serca. Bez tego każdy leci tak samo. */
  shove?: readonly number[];
  width: number;
  height: number;
  pillars: readonly Round[];
  tables: readonly Round[];
  exits: readonly Exit[];
};

/** Rozkaz jednego gracza na jeden tick. Człowiek i bot dają takie same. */
export type Input = {
  moveX: number;
  moveY: number;
  /** Kierunek patrzenia. Zero znaczy „bez zmian”. */
  lookX: number;
  lookY: number;
  /** Uderzenie bronią. */
  hit: boolean;
  /** Rzut czapką. */
  hat: boolean;
  dash: boolean;
  /** Przed walką: numer broni, którą chce wziąć, albo -1. */
  pick: number;
};

/** Gracz przechodzi między ciałami razem ze swoją czapką i punktami. */
export type Player = {
  id: number;
  /** Ma ze sklepu drugą czapkę. */
  twin?: boolean;
  /** Broń wybrana przed walką albo -1. */
  pick: number;
  /** Numer ciała, którym teraz rusza. */
  body: number;
  /** Nokauty i wyrzucenia z sali. Każde to punkt. */
  points: number;
  /** Ile razy zamienił się, trafiając czapką. */
  swaps: number;
  downs: number;
};

/** Ciało zostaje na miejscu przy zamianie, razem z bronią i sercami. Wszystkie `...Until` i `...At` to numery ticków. */
export type Body = {
  id: number;
  /** Numer broni w WEAPONS. Przed wyborem -1. */
  weapon: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimX: number;
  aimY: number;
  health: number;

  /** Tick, w którym broń dosięgnie celu, albo -1. `cut` równe 1 to drugie cięcie szabli. */
  strikeAt: number;
  cut: number;
  readyAt: number;
  /** Tick, w którym czapka opuści rękę, albo -1. */
  tossAt: number;

  dashUntil: number;
  dashReadyAt: number;
  dashX: number;
  dashY: number;

  /** Zatrzymanie tuż po trafieniu albo po zamianie. */
  stopUntil: number;
  stunnedUntil: number;
  flightUntil: number;
  /** Ile będzie leżeć, gdy doleci. */
  lieFor: number;
  /** Gracz, przez którego leci, i ciało, od którego odleciał. Na nie nie wpadnie. */
  flungBy: number;
  flungFrom: number;
  lieUntil: number;
  downUntil: number;
  safeUntil: number;
  outUntil: number;
  /** Którędy wyleciał. */
  exit: number;
};

/** Czapka gracza o tym samym numerze. */
export type Hat = {
  /** Na głowie, w locie albo na podłodze po pudle. */
  mode: 'on' | 'fly' | 'floor';
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Ciało, z którego wyleciała. Jego nie trafi. */
  from: number;
  travelled: number;
  /** Od tego ticku można nią rzucić. */
  readyAt: number;
};

/** Korek od szampana, po jednym na ciało. `by` to gracz, który strzelił, albo -1, gdy korka nie ma. */
export type Cork = { x: number; y: number; vx: number; vy: number; by: number; travelled: number };

export type Phase = 'choose' | 'countdown' | 'play' | 'over';

export type GameEvent =
  | { type: 'pick'; player: number }
  | { type: 'ready' }
  | { type: 'go' }
  | { type: 'warning' }
  | { type: 'swing'; body: number; cut: number }
  /** Broń doszła do celu albo w powietrze. `shot` znaczy, że wystrzelił korek. */
  | { type: 'strike'; body: number; landed: boolean }
  | { type: 'dash'; body: number }
  | { type: 'toss'; player: number; body: number }
  /** Czapka spadła na podłogę. */
  | { type: 'miss'; player: number; x: number; y: number }
  /** `from` to ciała rzucającego i trafionego sprzed zamiany, `health` to ich serca. */
  | { type: 'swap'; player: number; victim: number; from: [number, number]; health: [number, number] }
  | { type: 'hit'; player: number; victim: number; body: number; damage: number; weapon: number; dirX: number; dirY: number }
  /** Wpadł na ścianę, stół albo kogoś. Tylko stół zabiera serce. */
  | { type: 'bump'; body: number; how: 'wall' | 'table' | 'body'; dirX: number; dirY: number }
  /** Cios albo czapka w kogoś, kto jest akurat nietykalny. */
  | { type: 'block'; body: number }
  /** Pokrywa odbiła cios (`from` to ciało bijącego), czapkę albo korek (wtedy `from` to -1). */
  | { type: 'parry'; body: number; from: number }
  | { type: 'knockout'; player: number; victim: number; body: number }
  /** `counted` znaczy, że spadł już znokautowany, więc drugiego punktu nie ma. */
  | { type: 'out'; player: number; victim: number; body: number; exit: number; counted: boolean }
  | { type: 'back'; body: number }
  | { type: 'stand'; body: number }
  | { type: 'table'; table: number; stands: boolean }
  | { type: 'over' };

export type SwapState = {
  version: 4;
  /** Numer sali w HALLS. */
  hall: number;
  tick: number;
  phase: Phase;
  phaseEndsAt: number;
  /** Tick, w którym zaczęła się walka. */
  startedAt: number;
  players: Player[];
  bodies: Body[];
  hats: Hat[];
  corks: Cork[];
  /** Do tego ticku stół leży rozbity. Zero, gdy stoi. */
  tables: number[];
  events: GameEvent[];
};

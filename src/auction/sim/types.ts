/** Co gracz robi w jednym ticku. `what` to numer z `DEEDS`, a `which` mówi, z czym: numer rzeczy, kartki, strony albo cechy. */
export type Input = { act: boolean; what: number; which: number };

/** Skrzynia jednego gracza w tej rundzie. `label` to rzecz z etykiety, a nie ta w środku. */
export type Deal = {
  item: number;
  label: number;
  bribed: boolean;
  /** Wieko zabite, więc nic już się nie zmieni. */
  ready: boolean;
  price: number;
  /** Kto daje najwięcej, albo -1. */
  leader: number;
  endsAt: number;
  done: boolean;
};

/** Sprawdzona cecha cudzej skrzyni. `side` to numer skrzyni od lewej, a `value` to odpowiedź magazyniera. */
export type Look = { side: number; trait: number; value: number };
/** Skrzynia z poprzednich rund. `buyer` -1 znaczy, że nikt jej nie chciał, a wtedy nikt też nie wie, co w niej było. */
export type Sale = { round: number; item: number; label: number; price: number; buyer: number };

export type Player = {
  cash: number;
  /** Wartość wszystkiego, co kupił. */
  goods: number;
  /** Czego jeszcze nie sprzedał, od najdroższej. */
  stock: number[];
  deal: Deal;
  bribes: number;
  /** Ile sprawdzeń mu zostało w tej rundzie i co już wie. */
  left: number;
  looks: Look[];
  boots: number;
  /** Do tego ticku siedzi z butem na głowie i nie podbija. */
  dazedUntil: number;
  duckUntil: number;
  duckAt: number;
  sales: Sale[];
  /** Zarobek na sprzedaży, trafione i dostane buty oraz sprzedane kłamstwa. */
  earned: number;
  hits: number;
  bruises: number;
  lies: number;
  points: number;
  /** Rzecz ze sklepu i liczba zepsutych grochówek. */
  stethoscope: boolean;
  sick: number;
};

export type Shoe = { from: number; to: number; landsAt: number };

export type GameEvent =
  | { type: 'pack'; round: number }
  | { type: 'choose'; player: number }
  | { type: 'bribe'; player: number }
  | { type: 'ready'; player: number }
  | { type: 'look' }
  | { type: 'check'; player: number; side: number; fits: boolean }
  | { type: 'start' }
  | { type: 'raise'; player: number; seller: number; price: number }
  | { type: 'going'; seller: number; left: number }
  | { type: 'sold'; seller: number; buyer: number; price: number }
  | { type: 'unsold'; seller: number }
  | { type: 'open' }
  | { type: 'show'; round: number }
  | { type: 'duck'; player: number }
  | { type: 'throw'; player: number; to: number }
  | { type: 'hit'; player: number; to: number }
  | { type: 'miss'; player: number; to: number }
  | { type: 'over' };

export type AuctionState = {
  version: 2;
  tick: number;
  phase: 'pack' | 'look' | 'bid' | 'open' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  round: number;
  /** Kto siedzi na którym miejscu w kole i o ile miejsc dalej siedzą sprzedawcy, których ogląda, osobno w każdej rundzie. */
  ring: number[];
  shifts: number[][];
  shoes: Shoe[];
  players: Player[];
  rng: number;
  events: GameEvent[];
};

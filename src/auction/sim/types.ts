/** Co gracz robi w jednym ticku. `what` to numer z `DEEDS`, a `which` mówi, z czym: numer rzeczy, miejsca w skrzyni albo oferta w pięćdziesiątkach. */
export type Input = { act: boolean; what: number; which: number };

export type Crate = {
  /** Kto ją pakuje. Dwie osoby biorą miejsca na zmianę. */
  owners: number[];
  /** Dziesięć rzeczy z zapasu, od najdroższej, i numer rzeczy z zapasu na każdym miejscu, od wierzchu do dna. -1 to puste miejsce. */
  stock: number[];
  slots: number[];
};

/** Skrzynia, która już poszła. `buyer` -1 znaczy, że trafiła do skupu. */
export type Sale = { round: number; owners: number[]; items: number[]; price: number; buyer: number; worth: number };

export type Player = {
  /** Gotówka to zarazem wynik. Może spaść poniżej zera, gdy ktoś kupi same kłopoty. */
  cash: number;
  /** Numer rodzaju z `SORTS`, za który dopłaca jego klient. Co rundę inny. */
  client: number;
  /** Wieko zabite. */
  ready: boolean;
  boots: number;
  /** Do tego ticku siedzi z butem na głowie i nie podbija. */
  dazedUntil: number;
  duckUntil: number;
  duckAt: number;
  /** Do tabeli na koniec: za ile sprzedał, ile zyskał na zakupach i na skupie, ile kłopotów wcisnął oraz trafione i dostane buty. */
  earned: number;
  gained: number;
  scrapped: number;
  dumped: number;
  hits: number;
  bruises: number;
  /** Rzecz ze sklepu i ile pierwszych skrzyń przesiedzi w kiblu. */
  stethoscope: boolean;
  sick: number;
};

export type Shoe = { from: number; to: number; landsAt: number };

export type GameEvent =
  | { type: 'pack'; round: number }
  | { type: 'put'; player: number; slot: number }
  | { type: 'take'; player: number; slot: number }
  | { type: 'ready'; player: number }
  | { type: 'lot'; lot: number }
  | { type: 'reveal'; slot: number; item: number }
  | { type: 'raise'; player: number; price: number; big: boolean }
  | { type: 'late'; player: number }
  | { type: 'going'; left: number }
  | { type: 'sold'; buyer: number; price: number }
  | { type: 'unsold' }
  | { type: 'count'; buyer: number; price: number; worth: number }
  | { type: 'duck'; player: number }
  | { type: 'throw'; player: number; to: number }
  | { type: 'hit'; player: number; to: number }
  | { type: 'miss'; player: number; to: number }
  | { type: 'over' };

export type AuctionState = {
  version: 4;
  tick: number;
  phase: 'pack' | 'lot' | 'spill' | 'over';
  phaseAt: number;
  /** W licytacji to chwila, w której spadnie młotek. */
  phaseEndsAt: number;
  round: number;
  rounds: number;
  ring: number[];
  crates: Crate[];
  /** W jakiej kolejności wjeżdżają skrzynie tej rundy i która stoi na stole. */
  order: number[];
  lot: number;
  /** Ile rzeczy już wyszło z tej skrzyni, ile trzeba za nią dać i kto prowadzi. */
  seen: number;
  price: number;
  leader: number;
  shoes: Shoe[];
  players: Player[];
  sales: Sale[];
  rng: number;
  events: GameEvent[];
};

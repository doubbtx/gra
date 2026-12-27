import type { Kit } from '../../net/kits.ts';
import type { Medal } from '../data/medals.ts';

export type Item = 'shield' | 'trap' | 'drop' | 'choice';

export type Crate = { province: number; item: Item };

/** Użycie przedmiotu. Przy `choice` liczy się `minigame`, przy pozostałych `province`. */
export type ItemUse =
  | { item: 'shield' | 'trap' | 'drop'; province: number }
  | { item: 'choice'; minigame: number };

/** Rozkazy jednego gracza na jedną rundę. Tyle samo wysyła człowiek i bot. */
export type Orders = {
  /**
   * Atakowane prowincje, po kolei. Każda musi stykać się z własną ziemią albo z wcześniej zajętym celem.
   * Prowincję z płotem trzeba wpisać dwa razy: pierwszy atak niszczy płot, drugi ją zajmuje.
   */
  attacks: number[];
  items: ItemUse[];
};

/** Zakup przed minigrą, najwyżej jeden na rundę. `gear` to sprzęt do wylosowanej minigry, `item` to przedmiot z półki, a `soup` częstuje rywala zepsutą grochówką. */
export type Buy = { what: 'gear' } | { what: 'item' } | { what: 'soup'; player: number };

/** Co gracz zrobił w minigrze, na potrzeby medali: ile razy trafił rywala, ile razy sam oberwał i ile stracił czapek. */
export type Tally = { hits: number; falls: number; hats?: number };

/**
 * Wynik minigry. Indeks to gracz. `places` to miejsca od 1, a remis daje to samo miejsce.
 * `tally` nie ma, gdy nikt nie grał, a wynik wylosowano.
 */
export type MinigameResult = { places: number[]; tally?: Tally[] };

/** Przebieg służby przez całą wojnę. Za to są medale. */
export type Service = {
  /** Za każde miejsce w minigrze tyle punktów, ilu graczy jest niżej. */
  minigames: number;
  seconds: number;
  lasts: number;
  /** Punkty za to, że trafiał albo leżał najczęściej w danej minigrze. */
  hits: number;
  falls: number;
  hats: number;
  /** Prowincje zabrane innym i oddane innym. */
  taken: number;
  given: number;
  fences: number;
  mines: number;
};

/** Przyznany medal. `n` to liczba, za którą jest. */
export type Award = { medal: Medal; player: number; n: number };

export type Country = {
  id: number;
  /** Tej prowincji nie da się zabrać, więc nikt nie odpada z gry. */
  capital: number;
  items: Item[];
  /** Żołd w złotych. */
  money: number;
  service: Service;
};

export type CampaignPhase = 'minigame' | 'orders' | 'over';

export type CampaignEvent =
  /** Zajęta prowincja. `from` to poprzedni właściciel albo -1. */
  | { type: 'take'; player: number; province: number; from: number; dropped: boolean }
  /** Atak zniszczył płot, ale prowincja została u właściciela. */
  | { type: 'breach'; player: number; province: number; owner: number }
  /** Płot zniszczył wcześniej ktoś inny, więc drugi atak na tę samą prowincję jest zbędny. */
  | { type: 'spare'; player: number; province: number }
  | { type: 'blocked'; player: number; province: number; owner: number }
  /** Wejście w pułapkę: atak przepada razem z resztą ataków tego gracza. */
  | { type: 'trapped'; player: number; province: number; owner: number; lost: number }
  /** Ktoś wcześniej odciął drogę, więc nie ma skąd zaatakować. */
  | { type: 'cutoff'; player: number; province: number }
  | { type: 'item'; player: number; province: number; item: Item }
  | { type: 'full'; player: number; province: number }
  | { type: 'crate'; province: number; item: Item }
  | { type: 'choice'; player: number; minigame: number }
  /** Zakup w sklepie. `owner` to ten, kto wziął haracz, albo -1. */
  | { type: 'buy'; player: number; buy: Buy; shop: number; owner: number }
  | { type: 'over' };

export type CampaignState = {
  version: 4;
  settings: import('../data/rules.ts').Settings;
  /** Numer mapy. Układa ją z niego `mapOf`, więc przez sieć idzie tylko numer. */
  map: number;
  /** Od 1. */
  round: number;
  phase: CampaignPhase;
  rng: number;
  players: Country[];
  /** Właściciel każdej prowincji albo -1. */
  owner: number[];
  /** Czy na prowincji stoi płot. Wyrasta, gdy właściciel utrzyma ją przez całą rundę. */
  fence: boolean[];
  crates: Crate[];
  /** Prowincje, na których stoją sklepy. */
  shops: number[];
  /** Przedmiot, który w tej rundzie leży w sklepach na półce. */
  stock: Item;
  /** Z czym każdy wchodzi do minigry. Puste, dopóki sklepy są otwarte. */
  kits: Kit[];
  /** Numer minigry, w którą gra się w tej rundzie. */
  minigame: number;
  /** Minigry, które jeszcze nie wypadły w tej kolejce losowania. */
  bag: number[];
  /** Miejsca w ostatniej minigrze. Puste przed pierwszą. */
  places: number[];
  /** Ile ataków ma każdy w tej rundzie. */
  attacks: number[];
  /** Liczba prowincji każdego gracza po kolejnych rundach. */
  history: number[][];
  /** Co się stało przy ostatniej zmianie stanu, po kolei. */
  events: CampaignEvent[];
};

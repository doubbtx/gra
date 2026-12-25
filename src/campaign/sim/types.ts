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

/** Wynik minigry. Indeks to gracz, wartość to miejsce od 1. Remis daje to samo miejsce. */
export type MinigameResult = { places: number[] };

export type Country = {
  id: number;
  /** Tej prowincji nie da się zabrać, więc nikt nie odpada z gry. */
  capital: number;
  items: Item[];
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
  | { type: 'over' };

export type CampaignState = {
  version: 1;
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

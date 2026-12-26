/** Co rekrut robi: 0 to zwykły marsz, 1 patrzy w lewo, 2 w prawo, 3 unosi czapkę, 4 idzie w przysiadzie. Strony są z ekranu. */
export type Pose = 0 | 1 | 2 | 3 | 4;

/** Rozkaz jednego gracza na jeden tick. Człowiek i bot dają takie same. */
export type Input = {
  /** Nowa postawa albo 0, czyli „bez zmian”. */
  pose: Pose;
  /** Numer wskazanego rekruta albo -1. */
  accuse: number;
};

/** Komenda na tablicy. */
export type Order = {
  /** Którą z kolei jest. 0 to cisza przed pierwszą. */
  number: number;
  pose: Pose;
  /** Przekreślona: nikt ma się nie ruszyć. */
  trick: boolean;
  at: number;
  /** W tej postawie ma teraz stać cała kolumna. */
  right: Pose;
};

/** Rekrut tak, jak go widać. Nic tu nie mówi, czy ktoś się za nim ukrywa. */
export type Recruit = {
  pose: Pose;
  before: Pose;
  /** Tick ostatniej zmiany postawy. */
  since: number;
  hiccupUntil: number;
  /** Do tego ticku stoi tu zdemaskowany generał, a nie rekrut. Wskazanie go drugi raz nic nie robi. */
  shownUntil: number;
};

export type Player = {
  points: number;
  catches: number;
  /** Ile razy ktoś go wskazał. */
  caught: number;
  wrong: number;
  /** Od tego ticku może znowu wskazywać. */
  readyAt: number;
};

/** Co prawdziwy rekrut zrobi po ostatniej komendzie. */
export type Plan = {
  pose: Pose;
  at: number;
  fixAt: number;
  /** O tyle ticków jest wolniejszy od innych, zawsze tak samo. */
  slow: number;
  clumsy: boolean;
};

/** Tego nie widać na ekranie. Przy grze przez internet nikt poza gospodarzem nie może tego dostać. */
export type Hidden = {
  rng: number;
  /** seats[gracz] to numer jego rekruta albo -1, gdy właśnie jest bez przebrania. */
  seats: number[];
  /** Tick, w którym złapany gracz wskoczy w nowego rekruta. */
  returnsAt: number[];
  /** Przy której komendzie gracz wskoczył w rekruta. Tę komendę rekrut kończy za niego. */
  joinedAt: number[];
  plans: Plan[];
  nextOrderAt: number;
  nextHiccupAt: number;
};

export type GameEvent =
  | { type: 'go' }
  | { type: 'order' }
  /** Ktoś trafnie wskazał ukrytego generała. Przy równym wskazaniu punkty dostają wszyscy z `by`. */
  | { type: 'caught'; by: number[]; victim: number; recruit: number }
  | { type: 'wrong'; player: number; recruit: number }
  | { type: 'hiccup'; recruit: number }
  | { type: 'over' };

/** Wszystko, co widać na ekranie każdego gracza. */
export type Show = {
  tick: number;
  phase: 'countdown' | 'march' | 'over';
  endsAt: number;
  order: Order;
  recruits: Recruit[];
  players: Player[];
  events: GameEvent[];
};

export type ParadeState = Show & { version: 1; hidden: Hidden };

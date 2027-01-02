/** Co rekrut robi: 0 to zwykły marsz, 1 patrzy w lewo, 2 w prawo, 3 unosi czapkę, 4 idzie w przysiadzie. Strony są z ekranu. */
export type Pose = 0 | 1 | 2 | 3 | 4;

/** Rozkaz jednego gracza na jeden tick. Człowiek i bot dają takie same. */
export type Input = {
  /** Postawa, w której gracz chce stać, albo 0, czyli „bez zmian”. Powtarza się co tick, więc zgubiony rozkaz niczego nie psuje. */
  pose: Pose;
  /** Numer ostatnio klikniętego rekruta albo -1. */
  aim: number;
  /** Prawda tylko w ticku, w którym gracz go wskazuje. */
  point: boolean;
  /** Postawa, którą gracz pisze kredą na tablicy. */
  chalk: Pose;
  /** Prawda tylko w ticku, w którym ją pisze. */
  write: boolean;
};

/** Rodzaj defilady: 0 to zwykła, 1 lustro, 2 inspekcja, a 3 dwa naraz. */
export type Kind = 0 | 1 | 2 | 3;

/** Komenda na tablicy. */
export type Order = {
  /** Którą z kolei jest. 0 to cisza przed pierwszą. */
  number: number;
  pose: Pose;
  /** Przekreślona: nikt ma się nie ruszyć. */
  trick: boolean;
  at: number;
  /** W tej postawie ma teraz stać cała kolumna. O oficerze wie dopiero `dutyOf`. */
  right: Pose;
  /** Druga komenda z pary, którą już widać na tablicy, albo 0. */
  next: Pose;
  /** Pierwsza komenda z pary, już wykonana, albo 0. */
  done: Pose;
};

/** Komenda napisana kredą. Nikt nie ma jej wykonać. */
export type Chalk = { pose: Pose; at: number };

/** Oficer na inspekcji. Od `leftAt` idzie, od `at` stoi przy kolumnie, a o `until` rusza dalej. */
export type Officer = { from: number; column: number; leftAt: number; at: number; until: number };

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
  /** Ma zaświadczenie od lekarza, więc następne złe wskazanie nic go nie kosztuje. */
  excused?: boolean;
  points: number;
  catches: number;
  /** Ile razy ktoś go wskazał. */
  caught: number;
  wrong: number;
  /** Od tego ticku może znowu wskazywać. */
  readyAt: number;
  /** Czy już zużył swoją kredę. */
  wrote: boolean;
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

/** Tego nie widać na ekranie i nie dostają tego boty. */
export type Hidden = {
  rng: number;
  /** seats[gracz] to numer jego rekruta albo -1, gdy właśnie jest bez przebrania. */
  seats: number[];
  /** Tick, w którym złapany gracz wskoczy w nowego rekruta. */
  returnsAt: number[];
  /** Przy której komendzie gracz wskoczył w rekruta. Dopóki sam nic nie wciśnie, tę komendę rekrut kończy za niego. */
  joinedAt: number[];
  plans: Plan[];
  nextOrderAt: number;
  nextHiccupAt: number;
  /** Napisy kredą, które czekają na swoją chwilę. */
  chalks: Pose[];
  /** Przy której komendzie ostatnio coś napisano. Między dwoma napisami zawsze jest prawdziwa komenda. */
  chalkedAt: number;
};

export type GameEvent =
  | { type: 'go' }
  | { type: 'order' }
  | { type: 'chalk' }
  /** Oficer stanął przy kolumnie. */
  | { type: 'stop'; column: number }
  /** Ktoś trafnie wskazał ukrytego generała. Przy równym wskazaniu punkty dostają wszyscy z `by`. */
  | { type: 'caught'; by: number[]; victim: number; recruit: number }
  | { type: 'wrong'; player: number; recruit: number; excused?: boolean }
  | { type: 'hiccup'; recruit: number }
  /** Zaczyna się następna defilada: inna zasada i nowe kryjówki. */
  | { type: 'next' }
  | { type: 'over' };

/** Wszystko, co widać na ekranie każdego gracza. */
export type Show = {
  tick: number;
  /** `unveil` to chwila między defiladami, w której wszyscy stoją bez przebrania. */
  phase: 'countdown' | 'march' | 'unveil' | 'over';
  phaseEndsAt: number;
  /** Trzy defilady tej partii, numer bieżącej i jej rodzaj. */
  kinds: readonly Kind[];
  part: number;
  kind: Kind;
  order: Order;
  /** Napis kredą, dopóki nie zetrze go następna komenda. */
  chalk: Chalk | null;
  officer: Officer | null;
  recruits: Recruit[];
  players: Player[];
  events: GameEvent[];
};

export type ParadeState = Show & { version: 2; hidden: Hidden };

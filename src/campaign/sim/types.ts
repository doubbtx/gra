import type { Kit } from '../../net/kits.ts';
import type { Medal } from '../data/medals.ts';
import type { TaskKey } from '../data/tasks.ts';
import type { Twist } from '../data/twists.ts';

export type Unit = 'soldier' | 'tank';
export type Building = 'factory' | 'barracks' | 'battery';
export type Army = { soldiers: number; tanks: number };

/** Prowincja w stanie wojny: czyja jest, co na niej stoi i kto jej pilnuje. */
export type Land = Army & {
  /** Właściciel albo -1. Niczyjej ziemi pilnują miejscowi. */
  owner: number;
  building: Building | null;
  fort: boolean;
  /** Ostatnia runda, w której to miejsce widzą wszyscy, bo strzelała stąd bateria. */
  lit: number;
};

/**
 * Jeden rozkaz. Każdy może wydać trzy na rundę, a wykonują się w tej kolejności: rekrut z pierwszego może iść na wojnę w drugim.
 * Marsz na własną ziemię to przerzucenie wojska, a na cudzą to atak.
 */
export type Order =
  | { act: 'build'; what: Building | 'fort'; at: number }
  | { act: 'recruit'; unit: Unit; n: number; at: number }
  | ({ act: 'march'; from: number; to: number } & Army)
  /** Bateria z `from` strzela w cudzą prowincję `at`, po przerzutach, a przed bitwami. */
  | { act: 'shell'; from: number; at: number }
  /** Szpieg do tego gracza. Zaczyna od następnej rundy. */
  | { act: 'spy'; player: number };

/** Rozkazy jednego gracza na jedną rundę. Tyle samo wysyła człowiek i bot. */
export type Orders = readonly Order[];

/**
 * Tajne zadanie. Zna je tylko ten, kto je dostał. `n` to liczba albo numer gracza, zależnie od zadania,
 * `since` to runda, w której przyszło, a `kept`, ile rund z rzędu udało się je utrzymać.
 */
export type Task = { key: TaskKey; n: number; since: number; kept: number };

/** Zakup przed minigrą, najwyżej jeden na rundę. `gear` to sprzęt do wylosowanej minigry, a `soup` częstuje rywala zepsutą grochówką. */
export type Buy = { what: 'gear' } | { what: 'soup'; player: number };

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
  /** Wygrane minigry, bitwy i wykonane zadania: z nich jest potęga. */
  firsts: number;
  battles: number;
  tasks: number;
  seconds: number;
  lasts: number;
  /** Punkty za to, że trafiał albo leżał najczęściej w danej minigrze. */
  hits: number;
  falls: number;
  hats: number;
  /** Prowincje zabrane innym i oddane innym. */
  taken: number;
  given: number;
  /** Zburzone cudze fortyfikacje i stracone wojsko. */
  forts: number;
  dead: number;
  /** Wszystkie zarobione pieniądze: za minigry, z fabryk, za zadania i haracze. */
  earned: number;
};

/** Przyznany medal. `n` to liczba, za którą jest. */
export type Award = { medal: Medal; player: number; n: number };

export type Country = {
  id: number;
  /** Tej prowincji nie da się zabrać, więc nikt nie odpada z gry. */
  capital: number;
  money: number;
  /** Z czego wzięły się pieniądze po ostatniej minigrze. */
  income: Income;
  task: Task | null;
  /** U kogo siedzi jego szpieg i do której rundy. Najwyżej jeden naraz. */
  spy: { on: number; until: number } | null;
  service: Service;
};

/** `bet` to wypłata z zakładu: zero, gdy stawka przepadła, a null, gdy gracz nie stawiał. Utrzymanie armii jej nie zmniejsza. */
export type Income = { minigame: number; factories: number; upkeep: number; bet: number | null; total: number };

export type CampaignPhase = 'minigame' | 'orders' | 'over';

export type CampaignEvent =
  | { type: 'build'; player: number; province: number; what: Building | 'fort' }
  | { type: 'recruit'; player: number; province: number; unit: Unit; n: number }
  /** Wojsko przeszło na inną własną prowincję. */
  | ({ type: 'move'; player: number; from: number; province: number } & Army)
  /**
   * Bitwa. `owner` to ten, kto się broni, albo -1. `parts` to oddziały i skąd przyszły, `sent` to razem całe wysłane wojsko, `met` to obrońcy, a `left` to ci, którzy zostali na prowincji.
   * Gdy `met` jest puste i nie ma fortyfikacji, to po prostu wjazd na pustą ziemię.
   */
  | { type: 'battle'; player: number; parts: ({ from: number } & Army)[]; province: number; owner: number; attack: number; defence: number; won: boolean; sent: Army; met: Army; left: Army; fort: boolean; building: Building | null }
  /** Ostrzał. `fort` znaczy, że padł mur, a `killed`, ilu żołnierzy zginęło. */
  | { type: 'shell'; player: number; from: number; province: number; owner: number; fort: boolean; killed: number }
  /** Szpieg wyszedł z domu. Wie o tym tylko ten, kto go wysłał. */
  | { type: 'spy'; player: number; on: number }
  | { type: 'task'; player: number; task: Task }
  /** Zakup w sklepie. `owner` to ten, kto wziął haracz, albo -1. */
  | { type: 'buy'; player: number; buy: Buy; shop: number; owner: number }
  | { type: 'over' };

export type CampaignState = {
  version: 8;
  settings: import('../data/rules.ts').Settings;
  /** Numer mapy. Układa ją z niego `mapOf`, więc przez sieć idzie tylko numer. */
  map: number;
  /** Od 1. */
  round: number;
  phase: CampaignPhase;
  rng: number;
  players: Country[];
  land: Land[];
  /** Prowincje, na których stoją sklepy. */
  shops: number[];
  /** Z czym każdy wchodzi do minigry. Puste, dopóki sklepy są otwarte. */
  kits: Kit[];
  /** Numer minigry, w którą gra się w tej rundzie. */
  minigame: number;
  /** Utrudnienie w tej rundzie albo null, gdy runda jest zwykła. */
  twist: Twist | null;
  /** Utrudnienia, które już były w tej wojnie. */
  twists: Twist[];
  /** Na kogo kto postawił, że będzie ostatni, albo -1. Puste, dopóki przyjmuje się zakłady. */
  bets: number[];
  /** Minigry, które jeszcze nie wypadły w tej kolejce losowania. */
  bag: number[];
  /** Miejsca w ostatniej minigrze. Puste przed pierwszą. */
  places: number[];
  /** Miejsca we wszystkich dotychczasowych minigrach, runda po rundzie. */
  log: number[][];
  /** Potęga każdego gracza po kolejnych rundach, bez medali. */
  history: number[][];
  /** Co się stało przy ostatniej zmianie stanu, po kolei. */
  events: CampaignEvent[];
};

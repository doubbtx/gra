export type TrapKind = 'mine' | 'ice' | 'trapdoor' | 'ball' | 'logs' | 'bridge' | 'stones';

/** Prostokąt na siatce toru. */
export type Block = { col: number; row: number; cols: number; rows: number };

/** To, na czym da się stanąć nad dziurą: klocek, belka albo pas ziemi. Wymiary mogą być ułamkami pola. */
export type Stone = Block & { /** Paleta, która spada, gdy wieża odpali klocki. */ loose?: true };

/** Dziura przez całą szerokość toru. Rów ma jedną kolumnę i nic w środku. */
export type Gap = { col: number; cols: number; stones: readonly Stone[]; /** Przechodzi się, skacząc z klocka na klocek. */ hop: boolean;
  /** Środki belek, punkt po punkcie, w polach. Czyta to tylko bot. */
  paths?: readonly (readonly (readonly [col: number, row: number])[])[] };

/** Pułapka wbudowana w tor. Lewy górny róg na siatce, rozmiar wynika z rodzaju. */
export type Site = { kind: TrapKind; col: number; row: number };

export type Track = {
  cell: number;
  cols: number;
  rows: number;
  startX: number;
  finishX: number;
  /** Podłoga wieży, w jednostkach toru. Nie ma barierek, więc da się z niej spaść. */
  tower: { x: number; y: number; w: number; h: number };
  /** Mury nie do przeskoczenia. */
  walls: readonly Block[];
  /** Rowy i przepaście, od startu do mety. */
  gaps: readonly Gap[];
  /** Kopny śnieg: bezpiecznie, ale powoli. */
  snow: readonly Block[];
  /** Odśnieżone drogi obok śniegu. Czyta to tylko bot, gdy wybiera, którędy pobiec. */
  shortcuts: readonly Block[];
  /** Chorągiewki, od pierwszej. Kogo złapie pułapka, ten wraca pod ostatnią, którą minął. */
  flags: readonly number[];
  traps: readonly Site[];
  /** Gdzie leżą naboje: zawsze tam, gdzie nikt rozsądny nie wchodzi. */
  bullets: readonly { x: number; y: number }[];
  /** Stary karabin na worku. Kto ma nabój, może z niego strzelić do wieży. */
  gun: { x: number; y: number };
};

/** Rozkaz jednego gracza na jeden tick. Tylko tyle idzie przez sieć. */
export type Input = {
  /** Bieg, a przy karabinie celowanie: `moveX` w górę, `moveY` w prawo. */
  moveX: number;
  moveY: number;
  /** Skok. W wieży kucanie za pulpitem, a przy karabinie wstawanie. */
  jump: boolean;
  shove: boolean;
  /** Numer pułapki pod kursorem. -1, gdy nie ma tam żadnej. */
  target: number;
  /** Naciśnięcie dźwigni w wieży: odpala pułapkę `target`. Na torze kładzie przy karabinie, a potem strzela. */
  fire: boolean;
};

/** Kim się jest w tym biegu. */
export type Side = 'runner' | 'tower';

export type Player = {
  id: number;
  /** Ma ze sklepu buty bez dziur. */
  shod?: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** W którą stronę patrzy, wektor długości 1. */
  faceX: number;
  faceY: number;
  side: Side;
  /** Gdzie jest: na torze, na wieży, czy już pod nią, bo go zrzucili. */
  place: 'track' | 'tower' | 'below';
  landedAt: number;
  /** Czy skok był wciśnięty tick temu. Do rytmu liczy się tylko nowe naciśnięcie. */
  held: boolean;
  /** Naciśnięcie skoku w tym locie: za wcześnie, w porę albo wcale. */
  beat: 'none' | 'early' | 'good';
  /** Ile skoków z rzędu trafił w rytm, najwyżej `RULES.rhythm.most`. */
  flow: number;
  stunnedUntil: number;
  /** Złapany leży do tego ticku, a potem wraca pod chorągiewkę. 0, gdy nikt go nie złapał. */
  downUntil: number;
  /** Numer ostatniej miniętej chorągiewki. */
  flag: number;
  /** Ile ticków z rzędu stoi na lodzie. */
  iceTicks: number;
  /** Na której pułapce się poślizgnął i dopóki leży, jedzie na jej konto. */
  slidOn: number;
  /** Do tego ticku nie łapią go pułapki, a na wieży nikt go nie pchnie. */
  mercyUntil: number;
  shoveReadyAt: number;
  /** Kto go ostatnio pchnął i kiedy. */
  pushedBy: number;
  pushedAt: number;
  /** Od tego ticku może odpalić następną pułapkę. */
  triggerReadyAt: number;
  /** Od tego ticku leży przy karabinie, albo -1. */
  kneelAt: number;
  /** W co celuje: w poprzek toru i nad podłogą wieży. Bujanie dolicza `sightOf`. */
  aimY: number;
  aimZ: number;
  /** Jak nisko kuca za pulpitem, od 0 do `RULES.duck.most`. */
  duck: number;
  /** Tick, w którym dobiegł w tym biegu, albo -1. */
  finishedAt: number;
  points: number;
  /** Miejsca w kolejnych biegach. 0, gdy wtedy siedział w wieży. */
  places: number[];
  /** Ile razy złapał rywala w pułapkę. */
  victims: number;
  /** Ilu zrzucił i zestrzelił z wieży. */
  thrown: number;
  /** Ile razy sam dał się złapać. */
  caught: number;
};

export type Trap = {
  id: number;
  kind: TrapKind;
  col: number;
  row: number;
  /** Tick odpalenia w tym biegu, albo -1. */
  firedAt: number;
  /** Kto ją odpalił. */
  by: number;
  /** Kogo złapała. */
  caught: number[];
};

/** Czeka, potem ostrzega, potem działa, a potem jest już zużyta do końca biegu. */
export type TrapPhase = 'idle' | 'warning' | 'active' | 'spent';

export type Phase = 'countdown' | 'race' | 'break' | 'over';

export type GameEvent =
  | { type: 'go'; round: number }
  /** `flow` mówi, który to skok z rzędu w rytmie. 0 to zwykły. */
  | { type: 'jump'; player: number; flow: number }
  | { type: 'shove'; player: number }
  | { type: 'shoved'; player: number; victim: number }
  /** Poślizgnął się na lodzie. */
  | { type: 'slip'; player: number }
  /** Wpadł do rowu albo w rozpadlinę bez niczyjej zasługi. */
  | { type: 'ditch'; player: number }
  /** Ktoś odpalił pułapkę. Zadziała dopiero po ostrzeżeniu. */
  | { type: 'fired'; trap: number; player: number }
  /** Pułapka właśnie zadziałała. Pole minowe robi to dwa razy. */
  | { type: 'sprung'; trap: number; kind: TrapKind }
  /** `points` to nagroda dla tego, kto odpalił. */
  | { type: 'caught'; trap: number; kind: TrapKind; owner: number; victim: number; points: number }
  /** Ktoś wepchnął rywala w pułapkę albo do rowu. */
  | { type: 'pushedIn'; player: number; victim: number; points: number }
  /** Złapany wrócił pod chorągiewkę. */
  | { type: 'back'; player: number }
  | { type: 'finish'; player: number; place: number }
  /** Pierwszy wpadł do wieży. Pułapki od tej chwili nie działają. */
  | { type: 'storm'; player: number }
  /** Ktoś spadł z wieży. `player` to ten, kto go zrzucił, albo -1. */
  | { type: 'thrown'; player: number; victim: number; points: number }
  /** Ktoś znalazł nabój. */
  | { type: 'picked'; player: number }
  /** Stracił nabój. `thief` to ten, kto go wypchnął i zabrał, albo -1, gdy nabój wrócił na swoje miejsce. */
  | { type: 'lost'; player: number; thief: number }
  /** Doniósł nabój na metę. */
  | { type: 'delivered'; player: number; points: number }
  | { type: 'kneel'; player: number }
  /** Strzał z karabinu. `y` i `z` to miejsce, w które poszedł. */
  | { type: 'shot'; player: number; y: number; z: number }
  /** Sterujący dostał i leci z wieży. */
  | { type: 'downed'; player: number; victim: number; points: number }
  /** Nikt nie dobiegł, więc wieża się obroniła. */
  | { type: 'held'; points: number }
  | { type: 'raceOver'; round: number }
  /** Dźwignia jeszcze nie wróciła albo pułapka jest już zużyta. */
  | { type: 'refused'; player: number }
  | { type: 'over' };

export type RunState = {
  version: 6;
  /** Ziarno całej partii. */
  seed: number;
  /** Z tego ziarna `trackOf` układa tor na ten bieg. Co bieg jest inne. */
  track: number;
  tick: number;
  phase: Phase;
  /** Tick, w którym najpóźniej kończy się bieżąca faza. */
  phaseEndsAt: number;
  /** Numer biegu od zera. */
  round: number;
  rng: number;
  /** Kolejność siadania w wieży, wylosowana na początku. */
  order: number[];
  /** Tick, w którym pierwszy biegnący wpadł do wieży, albo -1. */
  stormAt: number;
  players: Player[];
  traps: Trap[];
  /** Kto niesie dany nabój. `LYING`, gdy leży na swoim miejscu, a `SPENT`, gdy już go nie ma. */
  bullets: number[];
  /** Co się stało w ostatnim ticku. Czyta to interfejs i dźwięk. */
  events: GameEvent[];
};

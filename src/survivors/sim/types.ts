/** Rozkaz jednego gracza na jeden tick. Broń strzela sama, więc zostaje chodzenie i wybór przy awansie. */
export type Input = {
  moveX: number;
  moveY: number;
  /** Wybór z trzech kart. Trzecia to zawsze donos. */
  pick1: boolean;
  pick2: boolean;
  pick3: boolean;
};

export type Player = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** W tę stronę patrzy i trąbi. */
  faceX: number;
  faceY: number;
  health: number;
  /** Konserwy, czyli punkty. */
  points: number;
  /** Zebrane przez całą grę. Od nich zależą awanse, więc upadek ich nie cofa. */
  collected: number;
  /** Ile awansów już dostał i ile już rozdał. */
  level: number;
  spent: number;
  /** Stopnie ulepszeń, w kolejności z data/rules.ts. */
  gear: number[];
  /** Dwa ulepszenia do wyboru albo pusta lista, gdy nie ma awansu. */
  offer: number[];
  /** Osobny los na karty, żeby cudze ruchy nie zmieniały tego, co zobaczy gracz. */
  rng: number;
  /** Tick następnego rzutu kapciem, chluśnięcia zupą i zatrąbienia. */
  slipperAt: number;
  soupAt: number;
  hornAt: number;
  safeUntil: number;
  /** Do tego ticku biega jako dzik. */
  beastUntil: number;
  kills: number;
  falls: number;
  reports: number;
};

/**
 * Wrogowie jako osobne listy liczb, a nie lista obiektów. Jest ich ponad sto, a przez internet stan kopiuje się
 * kilkadziesiąt razy na sekundę. Ten sam numer w każdej liście to ten sam wróg.
 */
export type Foes = {
  id: number[];
  kind: number[];
  x: number[];
  y: number[];
  health: number[];
  /** Generał, na którego idzie. */
  aim: number[];
  /** Do tego ticku menażki go nie biją. */
  spunUntil: number[];
  /** Dla dzika z donosu: tick, w którym wraca do lasu. */
  leaveAt: number[];
};

export type Tins = { id: number[]; x: number[]; y: number[]; value: number[] };
export type Slippers = { id: number[]; owner: number[]; x: number[]; y: number[]; vx: number[]; vy: number[]; until: number[] };

export type GameEvent =
  | { type: 'go' }
  | { type: 'throw'; player: number }
  | { type: 'soup'; player: number }
  | { type: 'horn'; player: number }
  /** Wróg oberwał, ale jeszcze stoi. */
  | { type: 'hit'; x: number; y: number }
  | { type: 'kill'; player: number; kind: number; x: number; y: number }
  | { type: 'take'; player: number; value: number }
  | { type: 'level'; player: number }
  | { type: 'pick'; player: number; gear: number }
  | { type: 'report'; player: number; victim: number }
  | { type: 'hurt'; player: number; kind: number }
  | { type: 'fall'; player: number; lost: number }
  | { type: 'back'; player: number }
  | { type: 'ram'; player: number; victim: number; stolen: number }
  | { type: 'moose' }
  | { type: 'over' };

export type SurvivorsState = {
  version: 1;
  tick: number;
  phase: 'countdown' | 'play' | 'over';
  phaseEndsAt: number;
  /** Los na fale. Zużywa się tylko z upływem czasu, więc przeglądarka przewiduje fale bez pomyłek. */
  rng: number;
  /** Los na rozrzut konserw. */
  luck: number;
  /** Uzbierana część następnego wroga. */
  owed: number;
  nextId: number;
  /** Kierunek pierwszej menażki. Kręci się u wszystkich tak samo. */
  spinX: number;
  spinY: number;
  players: Player[];
  foes: Foes;
  tins: Tins;
  slippers: Slippers;
  events: GameEvent[];
};

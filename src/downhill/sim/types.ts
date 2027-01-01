export type Input = {
  /** W lewo i w prawo, a w powietrzu także poprawka lotu. */
  move: number;
  /** Do przodu i do tyłu: liczy się przy wyskoku i w locie. */
  lean: number;
  jump: boolean;
  fire: boolean;
};

export type Cart = {
  /** Wolne miejsce na liście ma -1. */
  kind: number;
  x: number;
  y: number;
  z: number;
  v: number;
  vx: number;
  vz: number;
  hp: number;
  /** Czy ma jeszcze petardę i do kiedy leci na odpalonej. */
  fuse: boolean;
  hot: number;
  /** Kto siedzi i kto siedział przed nim. */
  driver: number;
  last: number;
};

export type Player = {
  /** Jedzie, leci, ślizga się na hełmie albo wyłazi z dziury. */
  how: 'ride' | 'air' | 'slide' | 'down';
  cart: number;
  x: number;
  y: number;
  z: number;
  v: number;
  vx: number;
  vz: number;
  face: number;
  /** Kiedy zaczęło się to, co teraz robi. */
  since: number;
  /** Do którego wózka skacze, albo -1. */
  aim: number;
  /** Od kiedy siedzi, kiedy napnie się sprężyna fotela i do kiedy nie może skręcać. */
  seated: number;
  wound: number;
  numb: number;
  /** Jak dawno ślizga się bez pustego wózka w pobliżu. */
  alone: number;
  /** Miejsce w tym biegu, gdy już je ma, i punkty z obu. */
  place: number;
  gain: number;
  points: number;
  finishedAt: number;
  steals: number;
  robbed: number;
  grabs: number;
  rockets: number;
  bars: number;
  wrecks: number;
  /** Ile metrów przejechał na hełmie i jak szybko jechał najszybciej. */
  slid: number;
  best: number;
  spring: boolean;
  sick: number;
};

export type GameEvent =
  | { type: 'grid'; race: number }
  | { type: 'beep'; left: number }
  | { type: 'go' }
  | { type: 'leap'; player: number; aim: number; on: number; side: number }
  | { type: 'seat'; player: number; cart: number; on: number; how: 'back' | 'grab' | 'steal' | 'return' }
  | { type: 'bounce'; player: number; on: number }
  | { type: 'helmet'; player: number }
  | { type: 'fire'; player: number; cart: number }
  | { type: 'burn'; player: number; on: number }
  | { type: 'load'; player: number; cart: number; thing: number }
  | { type: 'bar'; player: number; thing: number }
  | { type: 'over'; player: number; thing: number }
  | { type: 'hit'; cart: number; player: number; what: 'rock' | 'bale' | 'cow' | 'wall' | 'truck'; thing: number }
  | { type: 'bump'; cart: number; on: number; power: number }
  | { type: 'fence'; cart: number; player: number; side: number }
  | { type: 'ramp'; cart: number; player: number }
  | { type: 'land'; cart: number; player: number; power: number }
  | { type: 'wreck'; cart: number; player: number; why: 'hit' | 'train' | 'fall' }
  | { type: 'down'; player: number; why: 'train' | 'fall' }
  | { type: 'up'; player: number }
  | { type: 'empty'; cart: number }
  | { type: 'home'; player: number; place: number }
  | { type: 'score' }
  | { type: 'end' };

export type DownhillState = {
  tick: number;
  phase: 'grid' | 'race' | 'finish' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  race: number;
  /** Ziarno trasy. Cała trasa wychodzi z niego w `trackOf`. */
  seed: number;
  rng: number;
  /** Rozbite siano i wzięte petardy, po numerach rzeczy. */
  gone: number[];
  /** Tick, w którym ruszyła kolumna ciężarówek, po numerach ciężarówek. */
  rolled: { id: number; at: number }[];
  carts: Cart[];
  players: Player[];
  events: GameEvent[];
};

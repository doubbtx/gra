/** Kierunek patrzenia to `x`, `y`, `z`. `go` i `side` to lot w tę stronę i w bok, a `pick` wybrana okładka, od 1 do 3. */
export type Input = { x: number; y: number; z: number; go: number; side: number; hit: boolean; heavy: boolean; grab: boolean; dash: boolean; power: boolean; pick: number };

/**
 * `fly` lata i bije, `flung` leci po ciosie i nic nie może, `down` leży w kraterze, `gone` jest za horyzontem,
 * `drop` spada z nieba, a `held` wisi w cudzych rękach.
 */
export type How = 'fly' | 'flung' | 'down' | 'gone' | 'drop' | 'held';

export type Player = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Dokąd patrzy, długości jeden. */
  ax: number;
  ay: number;
  az: number;
  how: How;
  since: number;
  /** Które to już życie. */
  life: number;
  hp: number;
  /** Do tego ticku nikt go nie ruszy. To drugie to oddech po wstaniu, który kończy się od własnego ataku. */
  safe: number;
  mercy: number;
  /** Do tego ticku nic nie może, bo właśnie dostał albo chybił. */
  stun: number;
  /** Od tego ticku może znowu bić. */
  wait: number;
  /** Ostatni zamach i to, który to z serii. */
  swung: number;
  combo: number;
  comboAt: number;
  /** Doskok: do tego ticku, do kogo i z jakim ciosem: 0 zwykły, powyżej siła mocnego, -1 kradzież mocy, a -2 chwyt. */
  lunge: number;
  target: number;
  blow: number;
  /** Ile ticków ładuje mocny cios. */
  charge: number;
  dashed: number;
  dx: number;
  dy: number;
  dz: number;
  /** Kto i kiedy ostatnio go trafił, i kiedy zrobił to każdy z osobna. */
  by: number;
  byAt: number;
  /** Kto go ostatnio pokonał, a jeszcze za to nie zapłacił, albo -1. Zostaje na następne życia. */
  foe: number;
  marks: number[];
  /** Budynki przebite w tym locie, po bicie na budynek. */
  through: number;
  /** Kto ciągnie go magnesem albo trzyma, albo -1. */
  tow: number;
  /** Kogo sam trzyma, do którego ticku i od którego może łapać znowu. `end` to numer wykończenia, a -1 zwykły chwyt. */
  hold: number;
  grip: number;
  end: number;
  grab: number;
  /** Trzy moce do wyboru, wybrana i to, czy już potwierdzona. */
  offer: number[];
  power: number;
  picked: boolean;
  /** Cudza moc i do kiedy, a także do kiedy ktoś ma naszą. */
  lent: number;
  lentUntil: number;
  robbed: number;
  /** Od tego ticku moc jest gotowa, od tego trwa i do tego się kończy. */
  ready: number;
  on: number;
  until: number;
  held: boolean;
  energy: number;
  /** Jak długo laser grzeje tę samą ścianę i dokąd sięga. */
  melt: number;
  reach: number;
  /** Trafieni w tym biegu, po bicie na gracza. */
  ran: number;
  /** Mocniejszy następny cios, do tego ticku. */
  bonus: number;
  /** Co 12 ticków: miejsce i siły, z ostatnich trzech sekund. */
  past: number[];
  /** Które kopie jeszcze są, po bicie na kopię, i w którą stronę świata stoi ich szereg. */
  twins: number;
  rowX: number;
  rowY: number;
  kit: boolean;
  points: number;
  kos: number;
  assists: number;
  walls: number;
  falls: number;
};

export type GameEvent =
  | { type: 'ready' }
  | { type: 'start'; half: number }
  | { type: 'half' }
  | { type: 'over' }
  | { type: 'pick'; player: number }
  | { type: 'swing'; player: number; heavy: boolean }
  | { type: 'revenge'; player: number; whom: number }
  | { type: 'dash'; player: number }
  /** `power` to siła od 0 do 1, a `last` trzeci cios serii. */
  | { type: 'hit'; player: number; by: number; power: number; heavy: boolean }
  | { type: 'clash'; player: number; by: number }
  /** Ściana: ile klocków poszło, gdzie i w którą stronę lecą. */
  | { type: 'break'; b: number; count: number; x: number; y: number; z: number; vx: number; vy: number; vz: number }
  | { type: 'through'; player: number; by: number }
  | { type: 'bowl'; player: number; by: number }
  | { type: 'crater'; player: number; x: number; y: number }
  | { type: 'recover'; player: number }
  /** Chwyt, rzut złapanym i wyrwanie się. */
  | { type: 'seize'; player: number; by: number }
  | { type: 'hurl'; player: number; by: number }
  | { type: 'free'; player: number; by: number }
  | { type: 'finish'; player: number; by: number; end: number }
  /** `end` to numer wykończenia albo -1. */
  | { type: 'ko'; player: number; by: number; end: number; vx: number; vy: number; vz: number }
  | { type: 'assist'; player: number; whom: number }
  | { type: 'land'; player: number; hits: number }
  | { type: 'soup'; player: number; pot: number }
  | { type: 'power'; player: number; power: number }
  | { type: 'blast'; player: number; power: number }
  | { type: 'steal'; player: number; by: number; power: number }
  | { type: 'crash'; player: number }
  /** Rzucony kawał domu albo auto w coś trafia, a kopia znika. */
  | { type: 'smash'; x: number; y: number; z: number; car: boolean }
  | { type: 'pop'; player: number; by: number; x: number; y: number; z: number };

/** Coś, czym ktoś rzuca. Do ticku `go` trzyma to nad głową. */
export type Thrown = { by: number; car: boolean; paint: number; go: number; x: number; y: number; z: number; vx: number; vy: number; vz: number };

export type HeroesState = {
  tick: number;
  phase: 'pick' | 'ready' | 'play' | 'rest' | 'over';
  phaseEndsAt: number;
  startedAt: number;
  half: number;
  rng: number;
  town: number;
  /** Które klocki każdego budynku jeszcze stoją. */
  masks: number[];
  /** Tick, od którego w kotle znowu jest zupa. */
  soup: number[];
  thrown: Thrown[];
  players: Player[];
  events: GameEvent[];
};

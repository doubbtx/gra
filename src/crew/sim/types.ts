/**
 * Rozkaz na jeden tick. Kierowca daje `left` i `right`, czyli dźwignie gąsienic, oraz `boost`.
 * Działonowy daje `look`, czyli dokąd ma patrzeć wieża, `lift`, czyli podniesienie lufy, strzał i klawisze do ładowania.
 * Wysyłają go wszyscy tak samo, a co z niego działa, zależy od miejsca w czołgu.
 */
export type Input = { left: number; right: number; boost: boolean; lookX: number; lookY: number; lift: number; fire: boolean; w: boolean; a: boolean; s: boolean; d: boolean };
export type Vec = { x: number; y: number };

export type Tank = {
  x: number;
  y: number;
  /** Dokąd patrzy kadłub i wieża. Wektory o długości 1. */
  dirX: number;
  dirY: number;
  gunX: number;
  gunY: number;
  /** Obrót wieży w radianach na sekundę, podniesienie lufy i bujanie od 0 do 1. */
  swing: number;
  lift: number;
  rock: number;
  /** Prędkość lewej i prawej gąsienicy oraz odepchnięcie, w metrach na sekundę. */
  left: number;
  right: number;
  pushX: number;
  pushY: number;
  health: number;
  ammo: number;
  /** Klawisze do załadowania, po dwa bity na każdy, ile już wciśnięto i od którego ticku liczy się następny. */
  code: number;
  step: number;
  keyAt: number;
  /** Ticki: do kiedy trwa zryw, od kiedy można ruszyć następnym i kiedy kucharz poda pocisk (0, gdy nie podaje). */
  boostUntil: number;
  boostAt: number;
  cookAt: number;
  /** Rozbity wraca w tym ticku. Do `safeUntil` nic mu nie można zrobić. */
  downUntil: number;
  safeUntil: number;
};

export type Player = {
  points: number;
  /** Punkty z tej rundy. */
  gained: number;
  /** Zabrane blachy jako działonowy albo taranem, stracone czołgi i szkody na działkach, w złotych. */
  hits: number;
  downs: number;
  mess: number;
  /** Wozi ze sobą ładowniczego ze sklepu. */
  loader: boolean;
};

/** `dx` i `dy` to kierunek, a `dz` to prędkość w górę. `id` rośnie z każdym strzałem, żeby widok wiedział, który to pocisk. */
export type Shell = { id: number; x: number; y: number; z: number; dx: number; dy: number; dz: number; by: number };
export type CrateKind = 'ammo' | 'repair';
/** `spot` to miejsce na mapie, a `backAt` mówi, kiedy zabrana skrzynia znowu się pojawi (0, gdy leży). */
export type Crate = { kind: CrateKind; spot: number; backAt: number };

/**
 * Pamięć bota. Rekruta na wolnym miejscu liczy sama symulacja, więc jego pamięć jest w stanie.
 * `way` to najbliższy punkt drogi, `side` to strona, w którą kierowca okrąża cel, `halt` mówi, że staje do strzału, a `error` i `range` to pomyłki działonowego: w bok i w odległości.
 */
export type Mind = { rng: number; thinkAt: number; wayX: number; wayY: number; side: number; target: number; ramUntil: number; stuck: number; backUntil: number; halt: boolean; error: number; errorAt: number; range: number; fireAt: number; keyAt: number };

export type GameEvent =
  | { type: 'seats'; round: number }
  | { type: 'go' }
  | { type: 'warning' }
  | { type: 'shot'; tank: number; x: number; y: number }
  /** Dobry klawisz, zły klawisz i zamknięty zamek. */
  | { type: 'click'; tank: number }
  | { type: 'drop'; tank: number }
  | { type: 'loaded'; tank: number }
  /** Pocisk trafił w coś, co nie jest czołgiem. */
  | { type: 'boom'; x: number; y: number }
  | { type: 'hit'; tank: number; by: number; x: number; y: number; plates: number; rear: boolean; ram: boolean }
  | { type: 'ping'; tank: number; x: number; y: number }
  | { type: 'wreck'; tank: number; by: number; leader: boolean }
  | { type: 'back'; tank: number }
  | { type: 'boost'; tank: number }
  | { type: 'crash'; tank: number; thing: number; x: number; y: number }
  | { type: 'crate'; tank: number; kind: CrateKind }
  | { type: 'bump'; tank: number; speed: number }
  | { type: 'end' }
  | { type: 'over' };

export type CrewState = {
  version: 1;
  tick: number;
  phase: 'seats' | 'play' | 'pause' | 'over';
  phaseEndsAt: number;
  round: number;
  seed: number;
  /** roster[runda][czołg] to [kierowca, działonowy]. Numery od liczby graczy w górę to rekruci. */
  roster: [driver: number, gunner: number][][];
  players: Player[];
  tanks: Tank[];
  shells: Shell[];
  /** Ile strzałów już było. */
  shots: number;
  crates: Crate[];
  /** Co już rozjechano, po 30 rzeczy w jednej liczbie. */
  broken: number[];
  /** Pamięć rekrutów, po dwie na czołg: kierowca i działonowy. */
  minds: Mind[];
  rng: number;
  events: GameEvent[];
};

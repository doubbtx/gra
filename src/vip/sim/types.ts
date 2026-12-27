export type Phase = 'countdown' | 'plan' | 'play' | 'tally' | 'over';

/** Rozkaz. `x` i `y` to punkt na placu, w który patrzy gracz. */
export type Input = {
  moveX: number;
  moveY: number;
  x: number;
  y: number;
  run: boolean;
  /** Atak: trzymaj, żeby wyjąć tort, i puść, żeby rzucić. Obstawa: skok na podejrzanego. */
  act: boolean;
  /** Atak: podrzuć tort komuś z tłumu. Obstawa: wskaż podejrzanego kolegom. */
  trick: boolean;
  /** Atak: trzymaj, żeby zamienić się ubraniem z kimś obok. */
  dress: boolean;
};

export type Player = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Dokąd jest obrócony. */
  dirX: number;
  dirY: number;
  guard: boolean;
  /** Przebranie zamachowca: numer wyglądu z tłumu. Po aresztowaniu jest nowe. */
  look: number;
  /** Atak: wygląd, który zapisał sztab, ile cech z niego już zna obstawa i kiedy będzie następny meldunek. */
  seen: number;
  known: number;
  clueAt: number;
  /** Obrona: kogo szuka, albo -1. */
  hunt: number;
  /** Od kiedy zamienia się ubraniem, z kim i kiedy znowu wolno. */
  dressAt: number;
  dressWho: number;
  dressAgain: number;
  cakes: number;
  /** Od kiedy wyjmuje i trzyma tort, albo -1. */
  outAt: number;
  /** Kiedy wolno wyjąć następny tort albo znowu skoczyć. */
  readyAt: number;
  /** Od kiedy stoi przy cukierni, albo -1. */
  refillAt: number;
  /** Skok obstawy: kiedy się zaczął, dokąd leci i kogo ma powalić (-1 to nikogo, sam skok pod tort). */
  lungeAt: number;
  lungeWho: number;
  lungeX: number;
  lungeY: number;
  /** Do kiedy wstaje, tłumaczy się albo stoi przez grochówkę. */
  stuckUntil: number;
  sorryUntil: number;
  /** Do kiedy siedzi w radiowozie. */
  jailUntil: number;
  /** Od kiedy ma tort na garniturze, albo -1. */
  dirtyAt: number;
  /** Kogo wskazał obstawie i do kiedy to widać. */
  mark: number;
  markUntil: number;
  /** Czy w poprzednim ticku trzymał przyciski. */
  held: boolean;
  tricked: boolean;
  dressed: boolean;
  /** Czy wybrał już miejsce przed rundą. */
  placed: boolean;
  points: number;
  gained: number;
  /** Tyle razy bronił i tyle razy atakował. */
  guards: number;
  splats: number;
  caught: number;
  saved: number;
  fooled: number;
  wrong: number;
  jailed: number;
  fizz: boolean;
  sick: number;
};

/** Lecący tort. */
export type Cake = { by: number; x: number; y: number; toX: number; toY: number; at: number; lands: number };

/** Ktoś z tłumu, komu coś się stało. `delay` to ticki, o które spóźnia się potem na swojej drodze, a `look` to nowy wygląd po zamianie ubrań albo -1. */
export type Bystander = { who: number; delay: number; fellAt: number; cakeAt: number; dressAt: number; by: number; look: number };

export type Minister = {
  /** Ile metrów trasy przeszedł. */
  walked: number;
  /** Ile razy już przystanął i do kiedy stoi. */
  greeted: number;
  waitUntil: number;
  splats: number;
  dirtyAt: number;
};

/** Numer w zdarzeniach i wskazaniach: do `CROWD` to ktoś z tłumu, a dalej gracze. */
export type GameEvent =
  | { type: 'go' }
  | { type: 'plan'; round: number }
  | { type: 'placed'; player: number }
  /** Minister wysiada z limuzyny. */
  | { type: 'arrive' }
  | { type: 'greet' }
  | { type: 'raise'; player: number }
  | { type: 'hide'; player: number }
  | { type: 'throw'; player: number }
  | { type: 'splat'; player: number; splats: number }
  /** Tort trafił w kogoś z tłumu albo w ziemię. */
  | { type: 'miss'; player: number; x: number; y: number; who: number }
  | { type: 'saved'; player: number; by: number }
  | { type: 'lunge'; player: number }
  /** `wanted` mówi, że złapany był tym z listu gończego. */
  | { type: 'caught'; player: number; whom: number; wanted: boolean; x: number; y: number }
  | { type: 'wrong'; player: number; who: number; by: number; x: number; y: number }
  | { type: 'plant'; player: number; who: number }
  | { type: 'mark'; player: number; who: number }
  /** Sztab dopisuje cechę do listu za tym zamachowcem. `fresh` to list pisany od nowa, bo się przebrał. */
  | { type: 'clue'; player: number; known: number; fresh: boolean }
  | { type: 'dress'; player: number; who: number }
  | { type: 'dressed'; player: number; who: number }
  /** Chciał się przebrać, ale nie ma z kim albo jeszcze nie wolno. */
  | { type: 'alone'; player: number }
  | { type: 'back'; player: number }
  | { type: 'refill'; player: number }
  | { type: 'ribbon'; clean: boolean }
  | { type: 'enough' }
  | { type: 'tally' }
  | { type: 'over' };

export type VipState = {
  version: 1;
  tick: number;
  phase: Phase;
  phaseAt: number;
  phaseEndsAt: number;
  round: number;
  /** Z tego ziarna układa się tłum i trasa. Dzięki temu nie trzeba ich nigdzie wysyłać. */
  seed: number;
  /** Trasy kolejnych rund, zawsze każda inna. */
  routes: number[];
  minister: Minister;
  players: Player[];
  cakes: Cake[];
  bystanders: Bystander[];
  rng: number;
  events: GameEvent[];
};

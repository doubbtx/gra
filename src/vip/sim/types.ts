export type Phase = 'countdown' | 'plan' | 'play' | 'tally' | 'over';

/** Zamachowiec: strzelec w oknie, bomba w kartonie po torcie albo pistolet pod gazetą. Obstawa: snajper na dachu, garnitur przy ministrze albo tajniak w tłumie. */
export type Role = 'window' | 'bomb' | 'gun' | 'roof' | 'suit' | 'plain';

/** Rozkaz. `x`, `y` i `z` to punkt, w który patrzy gracz, a `z` to wysokość nad ulicą. */
export type Input = {
  moveX: number;
  moveY: number;
  x: number;
  y: number;
  z: number;
  run: boolean;
  /** Lewy przycisk: strzał, odpalenie bomby, skok albo kontrola dokumentów. Przy pistolecie: trzymaj i puść. */
  act: boolean;
  /** Prawy przycisk: luneta, położenie ministra albo wskazanie podejrzanego. */
  trick: boolean;
  /** E: brama, czyjś karton albo własny. */
  use: boolean;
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
  role: Role;
  /** Przebranie zamachowca albo tajniaka: numer wyglądu z tłumu. Po aresztowaniu jest nowe. */
  look: number;
  /** Strzelec: numer okna, w którym siedzi, albo -1 na ulicy. */
  window: number;
  /** Czy stoi na dachu. */
  roof: boolean;
  /** Od kiedy jest na schodach, przy której kamienicy i czy wychodzi, albo -1. */
  stairsAt: number;
  house: number;
  leaving: boolean;
  /** Od kiedy mierzy przez lunetę albo -1, i do kiedy jeszcze wystaje z okna po strzale. */
  scopeAt: number;
  seenUntil: number;
  /** Od kiedy podnosi i trzyma pistolet, albo -1. */
  outAt: number;
  /** Kiedy wolno znowu strzelić, skoczyć albo sprawdzać. */
  readyAt: number;
  /** Ma karton w rękach. Jeśli nie ma, a na ulicy stoi mniej niż dwa jego, nowy dostanie w ticku `boxAt`. */
  box: boolean;
  boxAt: number;
  /** Od kiedy trzyma E nad kartonem i nad którym, a -1 to nad żadnym. Karton 0 i dalej to numer z listy, a `OWN` to stawianie własnego. */
  handAt: number;
  handOn: number;
  /** Kontrola dokumentów: od kiedy i kogo, albo -1. */
  checkAt: number;
  checkWho: number;
  /** Zamachowiec: ile cech z jego listu już zna obstawa i kiedy będzie następny meldunek. */
  known: number;
  clueAt: number;
  /** Obrona: kogo szuka, albo -1. */
  hunt: number;
  /** Skok: kiedy się zaczął, dokąd leci i kogo ma powalić (-1 to nikogo). */
  lungeAt: number;
  lungeWho: number;
  lungeX: number;
  lungeY: number;
  /** Do kiedy leży, wstaje, tłumaczy się albo stoi przez grochówkę. */
  stuckUntil: number;
  sorryUntil: number;
  /** Od kiedy leży po kuli albo po wybuchu, albo -1. */
  downAt: number;
  /** Do kiedy go nie ma. `shot` mówi, że został zastrzelony, a nie złapany. */
  jailUntil: number;
  shot: boolean;
  /** Kogo wskazał obstawie i do kiedy to widać. */
  mark: number;
  markUntil: number;
  /** Czy w poprzednim ticku trzymał przyciski. */
  held: boolean;
  tricked: boolean;
  used: boolean;
  /** Czy wybrał już miejsce przed rundą. */
  placed: boolean;
  points: number;
  gained: number;
  /** Tyle razy bronił. */
  guards: number;
  hits: number;
  caught: number;
  saved: number;
  bombs: number;
  wrong: number;
  jailed: number;
  fizz: boolean;
  sick: number;
};

/** Karton z tortem na ulicy. `by` to zamachowiec, którego to bomba, a -1 to zwykły tort. `firedAt` to odpalenie albo -1. */
export type Box = { id: number; by: number; x: number; y: number; firedAt: number };

/** Ktoś z tłumu, komu coś się stało. `delay` to ticki, o które spóźnia się potem na swojej drodze. */
export type Bystander = { who: number; delay: number; fellAt: number; checkAt: number };

export type Minister = {
  /** Ile metrów trasy przeszedł. */
  walked: number;
  /** Ile razy już przystanął i do kiedy stoi. */
  greeted: number;
  waitUntil: number;
  /** Ilu sobowtórów już stracił i kiedy ostatniego. */
  hits: number;
  hitAt: number;
  /** Kiedy obstawa położyła go na ziemi. */
  downAt: number;
};

/** Punkt w powietrzu. `z` to wysokość. */
export type Point = { x: number; y: number; z: number };

/** W co trafiła kula. Przy ludziach `who` do `CROWD` to ktoś z tłumu, a dalej gracze. */
export type Target = 'minister' | 'person' | 'wall' | 'air';

export type GameEvent =
  | { type: 'go' }
  | { type: 'plan'; round: number }
  | { type: 'placed'; player: number }
  /** Minister wysiada z limuzyny. */
  | { type: 'arrive' }
  | { type: 'greet' }
  | { type: 'scope'; player: number }
  | { type: 'raise'; player: number }
  | { type: 'hide'; player: number }
  | { type: 'shot'; player: number; from: Point; to: Point; target: Target; who: number; rifle: boolean }
  /** Ministra trafiła kula albo bomba. `left` to ilu sobowtórów zostało. */
  | { type: 'hit'; player: number; left: number; bomb: boolean }
  | { type: 'swap' }
  | { type: 'saved'; player: number; by: number }
  | { type: 'killed'; player: number; whom: number; x: number; y: number; z: number }
  | { type: 'civil'; player: number; who: number; x: number; y: number }
  | { type: 'drop'; player: number; x: number; y: number }
  | { type: 'pick'; player: number }
  | { type: 'fire'; player: number }
  | { type: 'blast'; player: number; x: number; y: number }
  | { type: 'box'; player: number }
  /** Obstawa wyniosła karton. `by` to czyja była bomba, a -1 to zwykły tort. */
  | { type: 'carried'; player: number; by: number; x: number; y: number }
  | { type: 'lunge'; player: number }
  /** Obstawa kładzie ministra na ziemi. */
  | { type: 'push'; player: number }
  | { type: 'check'; player: number; who: number }
  | { type: 'papers'; player: number; who: number }
  /** `wanted` mówi, że złapany był tym z listu gończego. */
  | { type: 'caught'; player: number; whom: number; wanted: boolean; x: number; y: number }
  | { type: 'wrong'; player: number; who: number; x: number; y: number }
  | { type: 'stairs'; player: number; house: number }
  | { type: 'arrived'; player: number }
  | { type: 'full'; player: number }
  | { type: 'mark'; player: number; who: number }
  /** Sztab dopisuje cechę do listu za tym zamachowcem. */
  | { type: 'clue'; player: number; known: number }
  | { type: 'back'; player: number }
  | { type: 'ribbon'; clean: boolean }
  | { type: 'enough' }
  | { type: 'tally' }
  | { type: 'over' };

export type VipState = {
  version: 2;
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
  boxes: Box[];
  nextBox: number;
  bystanders: Bystander[];
  rng: number;
  events: GameEvent[];
};

export type Point = { x: number; y: number };

/** Punkt trasy. Punkty są co `Track.step` metrów, a pierwszy leży na linii startu. */
export type Mark = Point & {
  /** Kierunek jazdy. W prawo od niego jest (-ty, tx). */
  tx: number;
  ty: number;
  /** O ile w prawo od środka drogi biegnie najlepszy tor jazdy po drodze i po całym korytarzu, i jak ciasno tam skręca. */
  line: number;
  bend: number;
  cut: number;
  cutBend: number;
  /** Czy po lewej i po prawej zamiast wału jest przepaść. */
  left: boolean;
  right: boolean;
  /** Wysokość drogi i jej nachylenie: metry w górę na metr jazdy. */
  high: number;
  slope: number;
};

export type Track = {
  marks: readonly Mark[];
  step: number;
  /** Długość okrążenia. */
  length: number;
  /** Ile jest okrążeń i po ilu metrach od linii startu jest meta. */
  laps: number;
  goal: number;
  /** Trasa bez okrążeń: meta to próg skoczni, a po tylu metrach droga się kończy. Na pętli zero. */
  end: number;
  half: number;
  verge: number;
  mud: readonly (Point & { r: number })[];
  /** Na którym metrze okrążenia są hopki. */
  ramps: readonly number[];
  /** Wyrwy w drodze, od którego do którego metra okrążenia. */
  gaps: readonly { from: number; to: number }[];
  /** Punkty naprawy: miejsce, metr okrążenia i odległość od środka drogi. */
  pits: readonly (Point & { meters: number; side: number })[];
  /** Stanowiska dział przy torze, po kolei dookoła. */
  posts: readonly Point[];
  /** Na ile metrów strzelają działa wraków. */
  reach: number;
};

/** Rozkaz jednego gracza na jeden tick. Tylko tyle będzie kiedyś szło przez sieć. */
export type Input = {
  /** Od -1 w lewo do 1 w prawo. */
  steer: number;
  /** Od -1 (hamulec, potem wsteczny) do 1. */
  gas: number;
  /** Hamulec ręczny. */
  hand: boolean;
  /** Na trasie sprzęt pojazdu, a w garażu „biorę ten”. */
  use: boolean;
  /** Celownik: ile metrów od pojazdu leży punkt na drodze, w który wskazuje mysz. Kierunki są te same co na mapie. */
  aimX: number;
  aimY: number;
  /** Oglądany pojazd. Liczy się tylko w garażu. */
  pick: number;
};

export type Racer = {
  id: number;
  /** Pojazd ma ze sklepu blachy z czołgu. */
  plated?: boolean;
  /** Numer w VEHICLES. */
  vehicle: number;
  /** Wybrał pojazd na dobre. */
  ready: boolean;
  x: number;
  y: number;
  /** Dokąd patrzy maska. */
  hx: number;
  hy: number;
  vx: number;
  vy: number;
  steer: number;
  /** Wysokość nad drogą, gdy leci z hopki. Poniżej zera spada w przepaść. */
  z: number;
  vz: number;
  /** Najbliższy punkt trasy i odległość od środka drogi, w prawo dodatnia. */
  at: number;
  side: number;
  /** Metry od linii startu przez wszystkie okrążenia. */
  travel: number;
  /** Do tego ticka leży w przepaści. Potem wraca na drogę. */
  downUntil: number;
  /** Od 0 do 1. Pełny ładunek można zużyć. */
  charge: number;
  /** Do tego ticka pojazd kręci bączka po własnym przesadzonym poślizgu. */
  spunUntil: number;
  /** Do tego ticka trafionym szarpie, więc jeszcze nie może wpaść w bączka. */
  reelUntil: number;
  mercyUntil: number;
  /** Jak szybko obraca się maska, w radianach na sekundę. W prawo dodatnie. */
  yaw: number;
  /** Ile ciężaru przeszło na tył. Ujemne, gdy pojazd nurkuje na przód. */
  load: number;
  /** Tangens kąta przednich kół. */
  wheel: number;
  /** W którą stronę idzie bokiem: 1 to zakręt w prawo, -1 w lewo, 0 to zwykła jazda. */
  drift: number;
  /** Ile metrów przejechał bokiem przez zakręty, odkąd ostatnio zapisał punkty, i czy idzie tuż przy wale. */
  run: number;
  near: boolean;
  /** Punkty, które można jeszcze stracić, ich mnożnik i do kiedy czekają na następny poślizg. */
  pot: number;
  mult: number;
  linkUntil: number;
  /** Punkty zapisane na dobre. */
  score: number;
  /** Do kiedy pojazd rozpędza się ponad swoje możliwości. */
  boostUntil: number;
  /** Do kiedy silnik krztusi się kartoflem i do kiedy następny kartofel nie zaszkodzi. */
  chokedUntil: number;
  chokeSafeUntil: number;
  /** Celownik z ostatniego rozkazu, już w zasięgu sprzętu. */
  aimX: number;
  aimY: number;
  /** Ile jeszcze strzałów z serii albo chochli grochówki i kiedy następna. */
  left: number;
  nextAt: number;
  /** Dziury po kulach i kiedy zaklei się jedna z nich. */
  holes: number;
  patchAt: number;
  /** Kogo trzyma na haku, albo -1. */
  hooked: number;
  hookUntil: number;
  /** Tick przejazdu przez metę albo -1. */
  finishedAt: number;
  /** Skok ze skoczni na mecie: -1 to jeszcze przed nim, 0 to lot, a potem liczba metrów. */
  flown: number;
  /** Ilu rywali mocno trafił. */
  hits: number;
  /** Ile razy ktoś mocno trafił jego. */
  struck: number;
  /** Stan pojazdu: 1 to nowy, 0 to wrak. Kto ostatnio go uszkodził i do kiedy nikt mu przepychaniem nie zabierze punktów. */
  health: number;
  hurtBy: number;
  shovedUntil: number;
  /** Co jest zepsute, albo -1. 0 to koło z przodu po lewej, 1 z przodu po prawej, 2 z tyłu po lewej, 3 z tyłu po prawej, a 4 to broń. Czołg i motocykl mają tylko 0, 1 i 4. */
  part: number;
  /** Ile kul siedzi już w każdej z tych pięciu części. */
  chips: number[];
  /** Tick, w którym pojazd się rozleciał, albo -1, i miejsce za wałem, w którym leży wrak. */
  wreckedAt: number;
  wreckX: number;
  wreckY: number;
  /** Stanowisko działa, przy którym siedzi, albo -1. Wtedy `x` i `y` to miejsce działa, a `aimX` i `aimY` pokazują, gdzie mierzy lufa. */
  post: number;
};

/** Coś, co leci. Rakieta, grochówka i pocisk z działa przy torze lecą do punktu, w który ktoś wycelował, a reszta prosto przed siebie. */
export type Flying = 'rocket' | 'hook' | 'soup' | 'potato' | 'cannon' | 'mortar';
export type Shell = { id: number; kind: Flying; by: number; x: number; y: number; hx: number; hy: number; speed: number; at: number; since: number; until: number };
export type Puddle = { id: number; by: number; x: number; y: number; since: number; until: number };

export type Phase = 'garage' | 'countdown' | 'race' | 'over';
/** `slide` to przesadzony własny poślizg. */
export type Cause = 'gun' | 'rocket' | 'soup' | 'ram' | 'cannon' | 'mortar';

export type GameEvent =
  | { type: 'ready'; player: number }
  | { type: 'count' }
  | { type: 'go' }
  | { type: 'shot'; player: number; /** Kogo trafił, albo -1. */ victim: number; /** Dokąd doleciała kula. */ x: number; y: number; /** Kula odbiła się od pancerza. */ armour: boolean }
  | { type: Flying; player: number }
  /** Początek poślizgu. */
  | { type: 'drift'; player: number }
  /** Długi poślizg w zakręcie podbił mnożnik. */
  | { type: 'mult'; player: number; mult: number }
  /** Punkty zapisane, już pomnożone. */
  | { type: 'bank'; player: number; points: number }
  /** Punkty stracone i ile z nich wziął ten, kto trafił. Kto zepsuł sobie sam, ten jest swoim `by`. */
  | { type: 'lost'; player: number; by: number; points: number; taken: number }
  | { type: 'choke'; player: number; by: number; armour: boolean }
  | { type: 'splash'; x: number; y: number }
  | { type: 'hooked'; player: number; victim: number }
  | { type: 'sling'; player: number }
  | { type: 'boom'; x: number; y: number }
  | { type: 'knock'; player: number; by: number; cause: Cause }
  /** Bączek po własnym błędzie. */
  | { type: 'spin'; player: number }
  | { type: 'crash' | 'land'; player: number; speed: number }
  /** Zderzenie. `player` to ten, kto przepchnął drugiego. */
  | { type: 'bump'; player: number; other: number; speed: number }
  /** Z pojazdu coś odpadło: 1 to blacha, 2 to już ogień pod maską. */
  | { type: 'broken'; player: number; stage: number }
  /** Odpadło koło albo popsuła się broń: `part` jak w `Racer`. `fixed` to przejazd przez punkt naprawy. */
  | { type: 'part'; player: number; by: number; part: number }
  | { type: 'fixed'; player: number }
  | { type: 'wreck'; player: number; by: number }
  /** Wypadł z trasy: sam albo zepchnięty. `back` to powrót na drogę. */
  | { type: 'fall'; player: number; by: number }
  | { type: 'back'; player: number }
  /** Kto odpadł, siada do działa albo zmienia stanowisko. */
  | { type: 'post'; player: number; first: boolean }
  /** Punkty za celny strzał z działa przy torze. */
  | { type: 'prize'; player: number; points: number }
  | { type: 'jump'; player: number }
  | { type: 'lap'; player: number; lap: number }
  | { type: 'finish'; player: number; place: number }
  /** Wylądował za skocznią na mecie. */
  | { type: 'flown'; player: number; meters: number; points: number }
  | { type: 'over' };

export type RallyState = {
  version: 6;
  /** Numer trasy z `COURSES`. Losuje się co wyścig. */
  course: number;
  tick: number;
  phase: Phase;
  phaseEndsAt: number;
  startedAt: number;
  racers: Racer[];
  shells: Shell[];
  puddles: Puddle[];
  nextId: number;
  events: GameEvent[];
};

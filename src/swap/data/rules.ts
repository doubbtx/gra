/** Liczby, którymi stroi się grę. Odległości w jednostkach sali (44 to metr), czas w tickach (60 na sekundę). */
export const TICKS_PER_SECOND = 60;

export const RULES = {
  /** Kastet ze sklepu: ile serc więcej zabiera mocny cios i o ile ticków dłużej czeka się na następny. */
  brass: { damage: 3, rest: 2 },
  countdownTicks: 3 * TICKS_PER_SECOND,
  /** Każda tura kończy się zamianą, ostatnia też. Razem 90 sekund. */
  turns: 6,
  turnTicks: 15 * TICKS_PER_SECOND,
  /** Tyle przed zamianą zaczyna się głośne odliczanie. */
  warningTicks: 3 * TICKS_PER_SECOND,
  /** Na czas przelotu czapek wszystko staje. */
  swapTicks: 66,
  /** Tyle po zamianie nikt nie obrywa, żeby każdy zdążył się odnaleźć. */
  graceTicks: 30,

  /** Miejsce, które generał zajmuje na parkiecie: jego brzuch. */
  bodyRadius: 28,
  /** Strefa trafienia zgodna z tym, co widać: brzuch z łokciami. Tyle samo zostaje do ściany. */
  hitRadius: 34,
  /** Najdalej na tyle na tick rozsuwają się brzuchy, żeby nikt nie przeskakiwał. */
  pushSpeed: 5,
  walkSpeed: 245 / TICKS_PER_SECOND,
  walkResponse: 0.24,
  /** Z rzeczą w rękach biegnie się wolniej, a z rywalem nad głową jeszcze wolniej. */
  itemSlowdown: 0.86,
  carrySlowdown: 0.72,

  /** Sześć serc po cztery kawałki. Szybki cios zabiera jeden kawałek. */
  health: 24,
  heart: 4,
  /** Z tyloma kawałkami wstaje się po nokaucie. Gdyby nokaut leczył do pełna, serca przy zamianie
   * nie zależałyby od tego, kogo się biło. */
  wakeHealth: 12,
  /** Kogo tak długo nikt nie trafi, ten zaczyna odzyskiwać serca, kawałek co `healEvery`. */
  healAfter: 120,
  healEvery: 40,

  /** Szybki cios. Trzyma się przycisk albo klika, a dwa trafione z rzędu zamieniają trzeci w mocny. */
  punchWindup: 4,
  punchEvery: 15,
  /** Tyle po trafieniu seria jeszcze trwa. */
  comboTicks: 48,
  /** Mocnego zamachu nie przerywa już szybki cios. */
  strongWindup: 10,
  strongRest: 40,
  /** Wyciągnięte ręce: jak daleko od środka ciała są pięści i jaki mają promień. Tyle samo rysuje world.ts. */
  punchReach: 52,
  fistRadius: 20,
  punchLunge: 200 / TICKS_PER_SECOND,
  strongLunge: 380 / TICKS_PER_SECOND,

  /** Chwyt: łapie najbliższego przed sobą i podnosi go nad głowę. */
  grabWindup: 7,
  grabRest: 44,
  grabReach: 38,
  grabLunge: 260 / TICKS_PER_SECOND,
  /** Tyle najdłużej da się kogoś nieść. Każdy klawisz wciśnięty przez niesionego to skraca. */
  holdTicks: 105,
  struggleTicks: 8,
  /** Kto nie utrzymał, ten chwilę stoi oszołomiony. */
  slipStun: 26,
  hurlSpeed: 900 / TICKS_PER_SECOND,
  hurlTicks: 26,

  /** Lecący co tick traci tyle prędkości, a poniżej progu nie robi już nikomu krzywdy. */
  flightDrag: 0.968,
  flightDanger: 5,
  /** Po locie leży się tyle, a potem przez chwilę nikt nie może uderzyć. */
  lieTicks: 20,
  riseTicks: 24,

  /** Kto wyleci z sali, traci dwa serca swojego ciała i wraca po takim czasie. */
  outDamage: 8,
  outTicks: 100,

  dashSpeed: 650 / TICKS_PER_SECOND,
  dashTicks: 12,
  dashCooldown: 96,

  /** Rzeczy jest na sali o tyle mniej niż graczy. */
  itemsShort: 2,
  itemReach: 30,
  /** Upuszczona rzecz tyle leży, zanim da się ją podnieść. */
  itemRest: 20,
  /** Tyle po rzucie na tym samym miejscu pojawia się nowa rzecz. */
  itemReturnTicks: 7 * TICKS_PER_SECOND,
  /** Tort na twarzy. */
  creamTicks: 170,
  puddleRadius: 62,
  puddleTicks: 7 * TICKS_PER_SECOND,
  slipSpeed: 560 / TICKS_PER_SECOND,

  /** Nokaut: tyle się leży, a potem wstaje i przez chwilę jest nietykalnym. */
  downTicks: 90,
  standTicks: 45,

  /** Nokaut i wyrzucenie z sali są warte tyle samo, żeby było co pamiętać tylko raz.
   * Drugie źródło punktów to zamiana: jeden za każde serce nowego ciała. */
  knockoutPoints: 2,
  /** Tyle dostaje sprawca, gdy ktoś przy zamianie wskakuje w ciało, które leży albo jest za oknem. */
  frameUpPoints: 2,
} as const;

/**
 * Co robi każdy rodzaj trafienia. `stop` to zatrzymanie w miejscu tuż po trafieniu, `push` prędkość odrzutu,
 * a `flight` mówi, ile ticków się leci. Kto nie leci, ten tylko traci na `stun` ticków panowanie nad sobą.
 */
export const BLOWS = {
  jab: { damage: 1, stop: 3, push: 3.4, stun: 14, flight: 0 },
  strong: { damage: 4, stop: 8, push: 12.5, stun: 0, flight: 24 },
  /** Ktoś rzucony wpada na kogoś innego. */
  body: { damage: 4, stop: 6, push: 9, stun: 0, flight: 18 },
  wall: { damage: 3, stop: 5, push: 0, stun: 0, flight: 0 },
  table: { damage: 4, stop: 7, push: 0, stun: 0, flight: 0 },
  chair: { damage: 5, stop: 6, push: 10, stun: 0, flight: 20 },
  cake: { damage: 1, stop: 5, push: 4, stun: 24, flight: 0 },
  bowl: { damage: 1, stop: 4, push: 6, stun: 20, flight: 0 },
  barrel: { damage: 3, stop: 4, push: 9, stun: 0, flight: 18 },
} as const;

/** Rzeczy do rzucania. Zasięg beczki jest większy od sali, bo toczy się do pierwszej ściany. */
export const ITEMS = {
  chair: { speed: 14, range: 420, radius: 16 },
  cake: { speed: 12.5, range: 400, radius: 18 },
  bowl: { speed: 11, range: 270, radius: 18 },
  barrel: { speed: 8.6, range: 2000, radius: 24 },
} as const;

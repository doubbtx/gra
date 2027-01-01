/** Liczby, którymi stroi się grę. Odległości w jednostkach sali (44 to metr), czas w tickach (60 na sekundę). Bronie są w weapons.ts. */
export const TICKS_PER_SECOND = 60;

export const RULES = {
  /** Tyle najdłużej wybiera się broń. Gdy wszyscy już mają, odliczanie rusza od razu. */
  chooseTicks: 15 * TICKS_PER_SECOND,
  /** Tyle po ostatnim wyborze można się jeszcze rozmyślić. */
  chosenTicks: 45,
  /** Tylu graczy może zacząć z tą samą bronią. Przy większej grupie więcej, żeby zawsze było z czego wybrać. */
  sameWeapon: (players: number) => (players > 12 ? 4 : players > 8 ? 3 : 2),
  countdownTicks: 3 * TICKS_PER_SECOND,
  playTicks: 90 * TICKS_PER_SECOND,
  warningTicks: 10 * TICKS_PER_SECOND,

  /** Miejsce, które generał zajmuje na parkiecie: jego brzuch. */
  bodyRadius: 28,
  /** Strefa trafienia zgodna z tym, co widać: brzuch z łokciami. Tyle samo zostaje do ściany. */
  hitRadius: 34,
  /** Najdalej na tyle na tick rozsuwają się brzuchy, żeby nikt nie przeskakiwał. */
  pushSpeed: 5,
  walkSpeed: 245 / TICKS_PER_SECOND,
  walkResponse: 0.24,

  /** Serca. Oddaje je tylko nokaut albo wypadnięcie z sali, a cudze można zabrać czapką. */
  health: 3,

  /**
   * Rzut czapką. Kogo trafi, z tym od razu zamienia się ciałem, bronią i sercami. Potem przez `ready` ticków czapki nie ma,
   * a ten, kogo zamieniono, przez `locked` ticków nie może oddać.
   */
  hat: { windup: 9, speed: 12, range: 430, radius: 17, ready: 8 * TICKS_PER_SECOND, locked: 3 * TICKS_PER_SECOND, rest: 18 },
  /** Druga czapka ze sklepu: wraca szybciej, ale leci krócej. */
  twin: { ready: 4 * TICKS_PER_SECOND, range: 340 },
  /**
   * Po zamianie obaj stoją, aż czapki dolecą. Rzucający budzi się pierwszy i jeszcze chwilę nikt go nie ruszy.
   * Zamieniony dochodzi do siebie o `daze` ticków dłużej, więc zostawione, poobijane ciało można od razu dobić.
   */
  swapTicks: 32,
  swapSafe: 40,
  daze: 34,

  /** Kto uderzy w pokrywę, tego na chwilę odbija. */
  parry: { stun: 30, push: 5 },

  /** Lecący co tick traci tyle prędkości, a poniżej progu nikogo już nie przewróci. */
  flightDrag: 0.968,
  flightDanger: 5,
  /** Po locie przez chwilę nikt nie może uderzyć. */
  riseTicks: 22,
  /** Lecący przewraca tego, na kogo wpadnie. Serc to nie zabiera. */
  bowl: { push: 8.5, flight: 16, lie: 10, stop: 5 },
  /** Kto wpadnie na stół, traci serce, a stół leży tyle ticków. */
  table: { damage: 1, stop: 7, lie: 20, back: 20 * TICKS_PER_SECOND },

  dashSpeed: 650 / TICKS_PER_SECOND,
  dashTicks: 12,
  dashCooldown: 96,

  /** Nokaut: tyle się leży, a potem wstaje z pełnym zdrowiem i przez chwilę jest nietykalnym. Za oknem spędza się tyle samo. */
  downTicks: 2 * TICKS_PER_SECOND,
  outTicks: 2 * TICKS_PER_SECOND,
  standTicks: 60,
} as const;

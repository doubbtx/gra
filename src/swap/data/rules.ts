/** Liczby, którymi stroi się grę. Odległości w jednostkach sali (44 to metr), czas w tickach (60 na sekundę). */
export const TICKS_PER_SECOND = 60;

export const RULES = {
  countdownTicks: 3 * TICKS_PER_SECOND,
  /** Każda tura kończy się zamianą, ostatnia też. Razem 90 sekund. */
  turns: 6,
  turnTicks: 15 * TICKS_PER_SECOND,
  /** Tyle przed zamianą zaczyna się głośne odliczanie. */
  warningTicks: 3 * TICKS_PER_SECOND,
  /** Na czas przelotu czapek wszystko staje. */
  swapTicks: 66,
  /** Tyle po zamianie nikt nie obrywa, żeby każdy zdążył się odnaleźć. */
  graceTicks: 36,

  /** Miejsce, które generał zajmuje na parkiecie: jego brzuch. */
  bodyRadius: 28,
  /** Strefa trafienia zgodna z tym, co widać: brzuch z łokciami. Tyle samo zostaje do ściany. */
  hitRadius: 34,
  /** Najdalej na tyle na tick rozsuwają się brzuchy, żeby nikt nie przeskakiwał. */
  pushSpeed: 5,
  walkSpeed: 235 / TICKS_PER_SECOND,
  walkResponse: 0.24,
  /** Z krzesłem biegnie się wolniej. */
  chairSlowdown: 0.86,

  health: 6,
  /** Z tyloma sercami wstaje się po nokaucie. Gdyby nokaut leczył do pełna, zdrowie przy zamianie
   * nie zależałoby od tego, kogo się biło. */
  wakeHealth: 3,
  /** Kogo tak długo nikt nie trafi, ten odzyskuje jedno serce. */
  healTicks: 145,
  /** Po trafieniu przez chwilę nie da się oberwać drugi raz, więc trójka na jednego nie kończy sprawy w sekundę. */
  hitSafeTicks: 56,

  /** Cios trafia po tylu tickach od kliknięcia. */
  punchWindup: 6,
  punchCooldown: 48,
  /** Wyciągnięte ręce: jak daleko od środka ciała są pięści i jaki mają promień. Tyle samo rysuje world.ts. */
  punchReach: 52,
  fistRadius: 20,
  punchLunge: 190 / TICKS_PER_SECOND,
  punchDamage: 1,
  punchKnockback: 400 / TICKS_PER_SECOND,
  punchStun: 13,

  dashSpeed: 700 / TICKS_PER_SECOND,
  dashTicks: 12,
  dashCooldown: 90,

  /** Krzeseł jest o tyle mniej niż graczy. Więcej w małym gronie za bardzo pomagało najlepszemu. */
  chairsShort: 4,
  chairReach: 16,
  chairSpeed: 800 / TICKS_PER_SECOND,
  chairRange: 380,
  chairRadius: 16,
  chairDamage: 2,
  chairKnockback: 560 / TICKS_PER_SECOND,
  chairStun: 26,
  /** Upuszczone krzesło tyle leży, zanim da się je podnieść. Rzucone się łamie, a nowe pojawia się na jego miejscu. */
  chairRest: 30,
  chairReturnTicks: 9 * TICKS_PER_SECOND,

  /** Nokaut: tyle się leży, a potem wstaje i przez chwilę jest nietykalnym. */
  downTicks: 105,
  standTicks: 50,
  /** Drugie źródło punktów to zamiana: ile zdrowia ma nowe ciało, tyle punktów.
   * Bez tego boty, które nie myślały o zamianie, wygrywały częściej od tych, które myślały. */
  knockoutPoints: 3,
} as const;

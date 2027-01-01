/** Liczby, którymi stroi się grę. Odległości w jednostkach placu (44 to metr), czas w tickach (60 na sekundę). */
export const TICKS_PER_SECOND = 60;
export const UNITS = 44;

export const RULES = {
  /** Buty bez dziur ze sklepu: o ile szybciej się w nich biegnie i jak słabo hamują. */
  shoes: { speed: 1.05, stop: 0.5 },
  minPlayers: 5,
  maxPlayers: 16,
  rounds: 6,
  firstCountdownTicks: 3 * TICKS_PER_SECOND,
  countdownTicks: 2 * TICKS_PER_SECOND,
  workTicks: 15 * TICKS_PER_SECOND,
  /** Kiedy w zmianie spadają kolejne dostawy. W każdej zmianie tak samo, więc da się ich nauczyć. */
  deliveries: [0, 4.5 * TICKS_PER_SECOND, 9 * TICKS_PER_SECOND],
  /** Po zmianie wszyscy stoją, żeby dało się zobaczyć, kto ile naniósł. */
  breakTicks: 1.5 * TICKS_PER_SECOND,

  /** Tyle ma brzuch na ekranie. Pilnuje tego test. */
  playerRadius: 25,
  runSpeed: 300 / TICKS_PER_SECOND,
  runResponse: 0.24,
  /** Zwykła skrzynia prawie nie przeszkadza, ciężka już tak. */
  carrySpeed: 0.92,
  heavySpeed: 0.7,

  /** Połowa boku skrzyni. */
  crateHalf: 14,
  /** Ile brakuje do dotknięcia skrzyni, żeby ręce już sięgnęły. */
  grabReach: 12,
  /** Tyle ticków zgubionej skrzyni nie może wziąć nikt. Inaczej wracałaby od razu do rąk. */
  dropTicks: 24,
  dockRadius: 52,
  points: { box: 1, heavy: 3 },

  shoveReach: 30,
  shoveSpeed: 430 / TICKS_PER_SECOND,
  shoveStunTicks: 44,
  shoveCooldownTicks: 110,
  shoveLunge: 90 / TICKS_PER_SECOND,
  /** Tyle po wstaniu nikt go nie przewróci. */
  mercyTicks: 50,

  /** Rzut skrzynią: najbliższy własny dok albo rywal w tym kącie (kosinus) sam przyciąga celownik, bo klawisze dają tylko osiem kierunków. */
  throwSpeed: 600 / TICKS_PER_SECOND,
  throwRange: { box: 170, heavy: 95 },
  throwAim: 0.9,
  /** Lecąca skrzynia przewraca kogoś, kto jest bliżej niż tyle od jej środka. */
  crateHit: 40,
  /** O rzuconą skrzynię cudza kopia potyka się, gdy podejdzie tak blisko. */
  tripReach: 40,
  /** Tyle ticków po wzięciu skrzyni nie można jej rzucić, a po rzucie wziąć następnej. */
  gripTicks: 14,
  /** Kradzież z cudzej palety. Po niej przez tyle ticków nikt nic z tej palety nie weźmie. */
  stealReach: 14,
  robbedTicks: 80,

  /** Co ile ticków nagranie zapamiętuje miejsce. Pomiędzy kopia idzie prosto. */
  tapeEvery: 4,
};

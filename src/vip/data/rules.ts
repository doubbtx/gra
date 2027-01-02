export const TICKS_PER_SECOND = 60;
const s = (seconds: number) => Math.round(seconds * TICKS_PER_SECOND);

/** Zasady Zamachu. Odległości są w metrach, a prędkości w metrach na sekundę. */
export const RULES = {
  maxPlayers: 16,
  rounds: 4,
  countdownTicks: s(3),
  /** Tyle jest na wybranie miejsca i roli. Za pierwszym razem trzeba jeszcze przeczytać, co jest co. */
  planTicks: [s(20), s(14)],
  tallyTicks: s(5.5),
  /** Atak nie może zacząć bliżej ministra niż tyle metrów. */
  startGap: 9,
  body: 0.36,
  walk: 1.5,
  /** Atak biegnie szybciej, niż chodzi tłum, i po tym go widać. Obstawa w garniturze jest odrobinę szybsza. */
  run: 3.5,
  guardRun: 3.95,
  /** Tyle razy na sekundę ciało dogania to, czego chce gracz. */
  grip: 9,

  minister: {
    speed: 1.4,
    body: 0.5,
    tall: 1.95,
    /** Ile razy przystaje i jak długo ściska rękę. */
    stops: 3,
    greetTicks: s(2.6),
    /** Trafionego wciągają do studzienki, a wychodzi z niej sobowtór. */
    swapTicks: s(3.8),
    /** Tyle sobowtór jest jeszcze nietykalny, zanim ruszy dalej. */
    safeTicks: s(3),
    /** Powalony przez obstawę leży tyle i kule przelatują nad nim, a potem tyle nie da się położyć go znowu. */
    downTicks: s(2),
    againTicks: s(5),
  },

  /** Karabin w oknie i na dachu. Im dłużej się mierzy, tym celniej, a pocisk leci od razu. */
  rifle: {
    /** Z okna mierzy się tyle i przez cały ten czas błyszczy luneta. Na dachu idzie szybciej. */
    steadyTicks: { window: s(3), roof: s(1.1) },
    /** O tyle metrów na metr ucieka strzał zaraz po przyłożeniu oka i tyle po wymierzeniu do końca. */
    loose: { window: 0.24, roof: 0.16 },
    steady: 0.0015,
    reloadTicks: { window: s(6), roof: s(1.6) },
    /** Kula z dachu, która przeleci tak blisko, i tak chowa strzelca pod parapet na tyle. */
    scare: { gap: 1, ticks: s(1.6) },
    far: 70,
    /** Na samym początku spaceru strzelcy dopiero ładują, żeby minister zdążył chociaż wysiąść. */
    firstTicks: s(6),
    /** Okno zamyka się dopiero chwilę po strzale. */
    exposedTicks: s(0.5),
  },
  /** Pistolet pod gazetą: podnosi się go na oczach wszystkich i strzela tylko z bliska. */
  gun: { raiseTicks: s(1.15), range: 3.6, againTicks: s(7) },
  bomb: {
    /** Z tak daleka działa pilot i tyle czasu piszczy, zanim wybuchnie. */
    reach: 17,
    fuseTicks: s(0.45),
    blast: 2.8,
    /** Tak długo stawia się karton, podnosi swój i wynosi cudzy. Nowy dostaje się po wybuchu po tylu. */
    dropTicks: s(0.7),
    carryTicks: s(1.3),
    againTicks: s(7),
    grab: 1.7,
    /** Z tak bliska słychać, że w kartonie tyka. */
    ticking: 2.9,
    /** Tyle kartonów może naraz stać na ulicy. */
    most: 2,
    /** Ile zwykłych tortów stoi na ulicy. */
    cakes: 8,
    knockTicks: s(1.8),
  },
  /** Brama: jak blisko, jak długo się wchodzi na górę i jak długo strzelec ucieka. */
  gate: { reach: 1.9, upTicks: s(2.4), outTicks: s(1.4), shiftTicks: s(0.7) },
  /** Ilu z obstawy mieści się na dachach. */
  roofs: (players: number): number => (players > 12 ? 4 : players > 8 ? 3 : 2),
  /** Ilu ministrów można stracić: prawdziwy i trzech sobowtórów, a w większej ekipie więcej. */
  lives: (players: number): number => (players > 12 ? 6 : players > 8 ? 5 : 4),

  /** List gończy. Każdy z obstawy na ulicy szuka jednego zamachowca, a sztab co chwilę dopisuje cechę: płaszcz, nakrycie głowy, twarz. */
  clue: { firstTicks: s(7), everyTicks: s(9) },
  /** Z tak daleka obstawa słyszy, że ktoś wyciąga broń, i widzi strzałkę. */
  alarm: 13,

  /** Skok człowieka w garniturze. */
  lunge: {
    ticks: s(0.42),
    speed: 8.6,
    reach: 0.82,
    /** Z tak daleka można na kogoś skoczyć. */
    far: 4,
    /** Potem tyle się wstaje. */
    riseTicks: s(0.75),
    /** Tyle trwa tłumaczenie się powalonemu niewinnemu. */
    sorryTicks: s(2.6),
    /** Tak długo leży ktoś z tłumu. */
    lieTicks: s(3.4),
  },
  /** Kontrola dokumentów przez tajniaka: trzeba stać obok i trzymać. Kto odejdzie dalej niż `keep`, ten uciekł. */
  check: { reach: 2.1, keep: 2.8, ticks: s(1.2), againTicks: s(0.7) },
  /** Człowiek w garniturze tuż przy ministrze rozkłada ręce: z tak bliska i na tyle metrów w bok zasłania go przed kulami. */
  shield: { near: 1.9, wide: 0.72 },
  /** Kto z obstawy dostanie kulę, ten przez tyle leży. */
  shotTicks: s(2),
  /** Złapany albo zastrzelony wraca po tylu w innym przebraniu i z innej strony. */
  jailTicks: s(6),
  mark: { ticks: s(5), reach: 1.3, far: 24 },
  /** Energetyk ze sklepu: wszystko szybciej, ale ręce się trzęsą i sięga się bliżej. */
  fizz: { time: 0.78, range: 0.8, shake: 0.014 },
  /** Zepsuta grochówka: tyle stoi się na początku każdej rundy. */
  soupTicks: s(8),

  /** `hit` dostaje ten, kto trafił ministra, a `team` reszta zamachowców. `wanted` to złapanie tego z własnego listu, a `reach` minister przy wstędze. */
  points: { hit: 4, team: 1, wanted: 3, caught: 1, shot: 4, saved: 3, bomb: 1, reach: 1, clean: 2, guard: 1, wrong: -1, civil: -3, stray: -1 },
} as const;

/** Ile trwa planowanie w tej rundzie. */
export const planOf = (round: number): number => RULES.planTicks[round ? 1 : 0]!;

/** Od tylu osób ulica jest dłuższa i chodzi po niej więcej ludzi. */
export const MANY = 9;
/** Od tego numeru liczą się gracze, a niżej są przechodnie. Ilu ich jest na danej ulicy, mówi `Street.people`. */
export const CROWD = 80;

export const TICKS_PER_SECOND = 60;
const s = (seconds: number) => Math.round(seconds * TICKS_PER_SECOND);

/** Zasady VIP-a. Odległości są w metrach, a prędkości w metrach na sekundę. */
export const RULES = {
  maxPlayers: 16,
  rounds: 4,
  countdownTicks: s(3),
  /** Tyle jest na wybranie miejsca, zanim minister wysiądzie. */
  planTicks: s(8),
  /** Najdłużej tyle trwa spacer. Zwykle minister dochodzi wcześniej. */
  playTicks: s(75),
  tallyTicks: s(5.5),
  /** Atak nie może zacząć bliżej ministra niż tyle metrów. */
  startGap: 9,
  body: 0.36,
  walk: 1.5,
  /** Atak biegnie szybciej, niż chodzi tłum, i po tym go widać. Obstawa jest odrobinę szybsza. */
  run: 3.5,
  guardRun: 3.95,
  /** Tyle razy na sekundę ciało dogania to, czego chce gracz. */
  grip: 9,

  minister: {
    speed: 1.3,
    body: 0.5,
    /** Ile razy przystaje i jak długo ściska rękę. */
    stops: 3,
    greetTicks: s(2.6),
    /** Po torcie wyciera twarz. Wtedy drugi tort się nie liczy. */
    wipeTicks: s(3),
    /** Po tylu tortach ma dość i wraca do limuzyny. */
    most: 3,
    face: 0.62,
  },

  cake: {
    /** Z tyloma tortami się zaczyna i tyle najwyżej się mieści pod płaszczem. */
    count: 2,
    /** Wyjmowanie trwa tyle i wszyscy to widzą. */
    raiseTicks: s(1.1),
    speed: 12,
    range: [1.4, 9],
    /** Po rzucie tyle trzeba odczekać, zanim wyjmie się następny. */
    againTicks: s(1.2),
    /** Jak blisko toru lotu trzeba stać, żeby dostać za kogoś. */
    crowd: 0.42,
    guard: 0.62,
    lunge: 0.95,
    /** Dosypka w cukierni: jak blisko i jak długo. */
    shop: 2.4,
    refillTicks: s(2),
  },
  /** Podrzucony tort: do kogo sięga ręka i jak długo stoi z nim ktoś z tłumu. */
  plant: { reach: 2.4, ticks: s(6), raiseTicks: s(0.5) },

  /**
   * List gończy. Każdy z obstawy szuka jednego zamachowca, a sztab co chwilę dopisuje cechę: płaszcz, nakrycie głowy, twarz.
   * Gdy ktoś się przebierze, sztab orientuje się dopiero przy następnym meldunku i zaczyna list od nowa.
   */
  clue: { firstTicks: s(5), everyTicks: s(7) },
  /** Zamiana płaszcza i czapki z kimś z tłumu: jak blisko, jak długo i po ilu tickach znowu wolno. */
  dress: { reach: 3, ticks: s(2), againTicks: s(5) },
  /** Z tak daleka obstawa słyszy, że ktoś wyjmuje tort, i widzi strzałkę. */
  alarm: 13,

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
  /** Złapany siedzi w radiowozie, a potem wraca w innym przebraniu. */
  jailTicks: s(5),
  mark: { ticks: s(5), reach: 1.3, far: 24 },
  /** Energetyk ze sklepu: wszystko szybciej, ale ręce się trzęsą i sięga się bliżej. */
  fizz: { time: 0.5, range: 0.74 },
  /** Zepsuta grochówka: tyle stoi się na początku każdej rundy. */
  soupTicks: s(8),

  /** `wanted` to złapanie tego z własnego listu, a `caught` kogokolwiek innego. */
  points: { splat: 6, team: 2, wanted: 3, caught: 1, saved: 3, clean: 2, fooled: 1, wrong: -1 },
} as const;

/** Ilu osób jest w tłumie. */
export const CROWD = 60;

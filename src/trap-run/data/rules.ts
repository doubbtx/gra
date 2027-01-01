import type { TrapKind } from '../sim/types.ts';

/** Liczby, którymi stroi się grę. Odległości w jednostkach toru (44 to metr), czas w tickach (60 na sekundę). */
export const TICKS_PER_SECOND = 60;

export const RULES = {
  /** Buty bez dziur ze sklepu: o ile szybciej się w nich biegnie i jak słabo hamują. */
  shoes: { speed: 1.05, stop: 0.5 },
  maxPlayers: 16,
  /** Od tylu graczy w wieży siedzą dwie osoby. Przy mniejszej grupie jedna, żeby miał kto biec. */
  pairFrom: 5,
  mostRuns: 4,
  /** Odliczanie przed każdym biegiem. Tor jest za każdym razem inny, więc kamera zdąży przez niego przelecieć. */
  countdownTicks: 5 * TICKS_PER_SECOND,
  /** Najdłuższy możliwy bieg. Jeśli do tej pory nikt nie dobiegnie, wieża się obroniła. */
  raceTicks: 46 * TICKS_PER_SECOND,
  /** Tyle trwa szturm: od pierwszego, który dobiegł, do końca biegu. */
  stormTicks: 12 * TICKS_PER_SECOND,
  /** Przerwa na obejrzenie wyników biegu. */
  breakTicks: 3 * TICKS_PER_SECOND,

  playerRadius: 25,
  bodyHeight: 100,
  runSpeed: 345 / TICKS_PER_SECOND,
  runResponse: 0.24,
  airResponse: 0.07,
  gravity: 0.44,
  jumpSpeed: 7.9,
  /** Po lądowaniu generał przez chwilę sapie. Bez tego opłacałoby się cały czas skakać. */
  landingTicks: 13,
  landingSpeed: 0.5,
  /**
   * Skok w rytmie: kto naciśnie skok nie wcześniej niż `before` ticków przed lądowaniem i nie później niż `after` po nim, skacze od razu i nie sapie.
   * W jednym locie liczy się tylko pierwsze naciśnięcie, więc nie da się stukać na oślep. Każdy taki skok z rzędu przyspiesza o `speed`, aż do `most`.
   */
  rhythm: { before: 6, after: 4, speed: 0.035, most: 3 },
  /** W kopnym śniegu biegnie się tyle razy wolniej i nie da się skakać. */
  snowSpeed: 0.5,

  shoveReach: 28,
  shoveSpeed: 640 / TICKS_PER_SECOND,
  shoveStunTicks: 18,
  shoveCooldownTicks: 150,
  /** Rozpęd, który sam pchający dostaje w stronę, w którą biegnie. */
  shoveLunge: 80 / TICKS_PER_SECOND,
  /** Na wieży pcha się mocniej i częściej, bo po to się tam wchodzi. */
  towerShoveSpeed: 990 / TICKS_PER_SECOND,
  towerShoveTicks: 48,
  /** Kto wpadnie w pułapkę albo z wieży tak krótko po pchnięciu, ten jest zasługą pchającego. */
  pushTicks: 80,

  /** Tyle po odpaleniu pułapki trzeba odczekać z następną. */
  triggerTicks: 40,
  /** Tyle po starcie biegu nikt jeszcze niczego nie odpali. */
  triggerDelay: 40,

  /** Od odpalenia do zadziałania pułapka ostrzega. W tym czasie da się zahamować, skręcić albo przebiec. */
  warnTicks: { mine: 38, ice: 26, trapdoor: 25, ball: 26, logs: 26, bridge: 22, stones: 30 } satisfies Record<TrapKind, number>,
  /** Jak długo potem działa. Każda pułapka działa raz na bieg, a most i palety nie wracają aż do następnego. */
  activeTicks: { mine: 58, ice: 260, trapdoor: 120, ball: 208, logs: 230, bridge: 1e6, stones: 1e6 } satisfies Record<TrapKind, number>,

  /** Tyle za krawędzią klocka albo belki jeszcze się stoi. */
  stoneEdge: 10,
  /** Tyle po zawaleniu ten, kto wpada w dziurę, jest jeszcze zasługą wieży. */
  collapseTicks: 40,

  /** Kogo złapie pułapka, ten tyle leży, a potem wraca pod ostatnią chorągiewkę. */
  downTicks: 78,
  /** Tyle po powrocie żadna pułapka nie działa. */
  mercyTicks: 50,

  /** Pole minowe wybucha na dwa razy: najpierw jedne pola szachownicy, a po tylu tickach drugie. */
  mineGapTicks: 48,
  mineBlastTicks: 6,
  /** Wyżej wybuch już nie sięga, ale skok i tak nie wystarczy. */
  mineHeight: 90,
  mineKnockback: 330 / TICKS_PER_SECOND,
  mineLift: 9,

  iceResponse: 0.012,
  /** Tyle da się ustać na lodzie. Potem się leży i jedzie na brzuchu prosto do rowu. */
  iceSlipTicks: 15,
  iceStunTicks: 52,
  iceDrag: 0.992,

  /** Ciężar na dźwigu: promień i to, jak daleko za brzegiem toru zawraca. */
  ballRadius: 62,
  ballPark: 100,
  ballKnockback: 760 / TICKS_PER_SECOND,

  /** Bale: ile ich jest, co ile spadają, jak szybko się toczą i jak wysoko trzeba skoczyć. */
  logCount: 3,
  logGapTicks: 36,
  logSpeed: 440 / TICKS_PER_SECOND,
  logReach: 34,
  logHeight: 40,
  /** Tyle rzędów toru zajmuje jeden bal. Lecą na przemian lewą i prawą połową, więc da się je przeskoczyć albo ominąć slalomem. */
  logRows: 4,

  /** Tyle sterujący stoją jak wryci, gdy pierwszy biegnący wpada do wieży. */
  startleTicks: 48,

  /** Nabój podnosi się z tak bliska i najwyżej z takiej wysokości, w skoku. Każdy niesie najwyżej jeden. */
  bullet: { reach: 55, height: 75 },
  /**
   * Stary karabin na worku. Celuje się w płaszczyznę, w której siedzą sterujący, więc odległość nie zmienia trudności.
   * `sway` to bujanie, przez `settle` ticków po położeniu się mocniejsze (`shaky`), a po `tired` tickach znów rośnie, aż do `worst`.
   * `half`, `low` i `high` to sylwetka, w którą trzeba trafić, a `speed` to najszybszy ruch lufy na tick.
   */
  gun: { reach: 80, seat: 190, speed: 2.6, settle: 60, shaky: 1.9, tired: 270, worst: 2.6, sway: { y: 46, z: 32 }, half: 21, low: 4, high: 96, waitTicks: 24 },
  /** Kucanie za pulpitem: od `hidden` ticków trzymania nie da się dostać, a pułapki odpala się dopiero, gdy się wstanie. */
  duck: { hidden: 7, most: 12 },

  /** Punkty za miejsce na mecie, od pierwszego. Kto nie dobiegł, nie dostaje nic. */
  finishPoints: [8, 5, 3, 2, 1],
  /** Za złapanego, dla tego, kto odpalił. */
  catchPoints: 2,
  /** Za wepchnięcie rywala w pułapkę albo do rowu. */
  pushPoints: 1,
  /** Za zrzucenie z wieży: sterującego i biegnącego. */
  throwPoints: { tower: 3, runner: 2 },
  /** Za nabój doniesiony na metę i za sterującego trafionego z karabinu. */
  bulletPoints: 2,
  shotPoints: 8,
  /** Dla każdego z wieży, gdy nikt nie dobiegł. Kto dostał z karabinu, ten niczego nie obronił. */
  holdPoints: 5,
} as const;

/** Ile pól zajmuje pułapka: wzdłuż toru i w poprzek. */
export const TRAP_SIZE: Record<TrapKind, { cols: number; rows: number }> = {
  mine: { cols: 4, rows: 8 },
  ice: { cols: 3, rows: 8 },
  trapdoor: { cols: 1, rows: 4 },
  ball: { cols: 1, rows: 8 },
  logs: { cols: 10, rows: 8 },
  bridge: { cols: 3, rows: 3 },
  stones: { cols: 7, rows: 8 },
};

export const TRAP_KINDS: readonly TrapKind[] = ['mine', 'ice', 'trapdoor', 'ball', 'logs', 'bridge', 'stones'];

/** Ile najwyżej osób siedzi w wieży i ile jest biegów. Każdy siedzi w niej dokładnie raz, a biegów nigdy nie jest więcej niż cztery. */
export const towerSize = (players: number) => (players >= RULES.pairFrom ? Math.max(2, Math.ceil(players / RULES.mostRuns)) : 1);
export const roundsFor = (players: number) => Math.ceil(players / towerSize(players));

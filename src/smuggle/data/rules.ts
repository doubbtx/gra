export const TICKS_PER_SECOND = 60;
const seconds = (s: number) => Math.round(s * TICKS_PER_SECOND);

/** Wnętrze walizki w centymetrach. Miejsca rzeczy w stanie to te same całe centymetry. */
export const CASE = { w: 60, h: 40 } as const;
/** Na ile kroków dzieli się pełny obrót rzeczy w walizce. */
export const TURNS = 24;
/** Tyle butelek może schować każdy w jednej rundzie. */
export const BOTTLES = 3;

export const RULES = {
  countdownTicks: seconds(3),
  rounds: 3,
  /** Od tylu graczy rund jest o jedną mniej, bo każdą walizkę trzeba prześwietlić osobno. */
  shortFrom: 9,
  /** Pakowanie. W pierwszej rundzie jest więcej czasu, bo wszystko jest nowe. */
  packTicks: [seconds(32), seconds(24), seconds(22)],
  /** Tyle rzeczy mieści walizka, razem z butelkami. */
  room: 7,
  /** Gdy wszyscy są gotowi, tyle jeszcze czekamy. */
  settleTicks: seconds(0.7),

  /** Ile walizka jest pod rentgenem w kolejnych rundach. Przez pierwszą chwilę dopiero wjeżdża (`enterTicks`), a na końcu wyjeżdża. */
  scanTicks: [seconds(6), seconds(5.2), seconds(4.6)],
  enterTicks: seconds(1.3),
  leaveTicks: seconds(0.45),
  /** Gdy nikt już nie ma kontroli, walizki jadą szybciej. */
  hurryTicks: seconds(2),
  /** Kopniak w maszynę: tyle śnieży ekran. */
  kickTicks: seconds(1.4),
  /** Ile razy na rundę można zrobić kontrolę. */
  checks: 3,

  /** Werdykt: walizka przepuszczona i walizka otwarta. */
  passTicks: seconds(1.5),
  openTicks: seconds(2.9),
  /**
   * Złotówki w kolejnych rundach: za butelkę, która przejechała, nagroda za celną kontrolę i kara za pustą.
   * Nagroda jest niższa od kary, bo inaczej opłacałoby się wciskać kontrolę na ślepo. Sprawdza to `--first rush`.
   */
  bottle: [30, 30, 60],
  find: [30, 30, 60],
  fine: [60, 60, 120],

  /** Walizka z podwójnym dnem: przy kontroli jedna butelka zostaje, ale mieści się o tyle rzeczy mniej. */
  lined: { keeps: 1, room: 1 },
  /** Po zepsutej grochówce: tyle później siada się do pakowania. W tej rundzie nie robi się też kontroli. */
  sickTicks: seconds(9),
} as const;

/** Od której rundy się zaczyna. Ostatnia, za podwójną stawkę, jest zawsze. */
export const firstRound = (players: number): number => (players >= RULES.shortFrom ? 1 : 0);

/** Jaka część widoku zostaje przez rzecz z danego materiału. */
export const SEE_THROUGH = { metal: 0.06, glass: 0.62, soft: 0.5 } as const;

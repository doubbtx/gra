/** Liczby, którymi stroi się grę. Czas w tickach, 60 na sekundę. */
export const TICKS_PER_SECOND = 60;
const s = (seconds: number): number => Math.round(seconds * TICKS_PER_SECOND);

/**
 * Utrudnienia od drugiej rundy, każde najwyżej raz na partię:
 * gaśnie światło, na płachcie leżą części z kilku broni, instrukcja jest do góry nogami, wszyscy mają rękawice, a stół się obraca.
 */
export const TWISTS = ['dark', 'mixed', 'flipped', 'gloves', 'table'] as const;
export type Twist = (typeof TWISTS)[number];

export const RULES = {
  maxPlayers: 16,
  countdownTicks: s(3),
  /** Tyle leży przed każdym cały rysunek. Potem zostaje pognieciona kartka z plamą. */
  showTicks: s(5),
  buildTicks: s(45),
  /** Gdy ktoś pierwszy złoży broń, reszcie zostaje najwyżej tyle. Bez tego opłacało się składać powoli i strzelać na końcu. */
  rushTicks: s(11),
  tallyTicks: s(4),
  /** Ile części ma broń w kolejnych rundach. Nabój jest osobno. */
  rounds: [5, 6, 6, 7, 7],
  /** Tyle części plama zasłania na instrukcji i tyle jest na płachcie części nie z tej broni: zwykle i przy pomieszanych. */
  stain: 2,
  fakes: 1,
  mixedFakes: 3,
  /** Miejsca na części na płachcie. */
  places: 10,

  /** Część nie wchodzi: tyle ticków ręka boli. */
  clankTicks: 42,
  /** Śruba: ile radianów trzeba przekręcić i ile da się najwyżej w jednym ticku. */
  screw: { angle: 15, most: 0.34, geared: 0.36 },
  /** Sprężyna: po ilu tickach jest cała wciśnięta. Puścić trzeba między `from` a `to`, a od `burst` leci komuś w twarz. */
  spring: { ticks: 62, from: 0.76, to: 1, burst: 1.12 },
  /** Zamek jeździ tam i z powrotem co `period` ticków. Klik trafia, gdy jest nie dalej niż `half` od środka. Potem przez `miss` nic nie robi. */
  slide: { period: 96, half: 0.2, miss: 24 },
  /** Kolba: tyle uderzeń, ale między nimi co najmniej `gap` ticków. Kto bije szybciej, wali się w palec. */
  fist: { hits: 4, gap: 15, ouch: 36 },

  /** Pod stół: po ilu tickach już nie widać głowy, ile da się tam wytrzymać, jak długo wraca oddech i od jakiej jego części znowu się mieści. */
  duck: { hidden: 9, most: s(1.8), back: s(5), again: 0.45 },
  /** Kto złożył, ten podnosi broń przez `raise` ticków, a na strzał ma `ticks`. */
  aim: { raise: s(0.9), ticks: s(5) },
  /** Pięścią w stół: raz na rundę, tyle osób po każdej stronie. Im wszystko wypada z rąk na `shake` ticków, a walącemu tylko na `stun`. */
  slam: { reach: 2, stun: 14, shake: 45 },
  /** Kto już leży, ten pstryka łuskami w żywych. */
  flick: { every: s(3.5), flight: 20 },
  /** Tyle ticków sprężyna zasłania oczy. */
  blindTicks: s(1.4),
  dark: { every: s(5), off: s(1.7) },
  /** W rękawicach część wyślizguje się po tylu tickach. */
  gloveTicks: s(2.2),
  /** Obrót stołu: po ilu tickach składania i ile wcześniej widać, że się zaczyna. */
  table: { at: s(12), warn: s(2) },
  /** Zepsuta grochówka: o tyle później bierze się pierwszą część w każdej następnej rundzie. */
  soupTicks: s(2.5),

  points: { shot: 2, alive: 2, built: 1 },
} as const;

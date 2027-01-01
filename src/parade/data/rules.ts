/** Liczby, którymi stroi się grę. Czas w tickach (60 na sekundę). */
export const TICKS_PER_SECOND = 60;

export const recruitsFor = (players: number): number => (players + RULES.extraColumns) * RULES.rows;

export const RULES = {
  maxPlayers: 16,
  /** Dłużej niż w innych minigrach, bo na tablicy stoi wtedy, jaka to defilada. */
  countdownTicks: 5 * TICKS_PER_SECOND,
  marchTicks: 75 * TICKS_PER_SECOND,

  /** Pięć pełnych szeregów, a w każdym o dwóch więcej, niż gra osób. Strzał na oślep trafia więc raz na siedem razy. */
  rows: 5,
  extraColumns: 2,

  /** Przerwa między komendami skraca się od pierwszej do drugiej liczby. */
  gapFirst: 166,
  gapLast: 88,
  /** Od tej chwili trafiają się zmyłki, czyli przekreślone komendy. Nigdy dwie z rzędu. */
  tricksFrom: 21 * TICKS_PER_SECOND,
  trickChance: 0.26,

  /** Dwa naraz: druga komenda przychodzi po takiej części przerwy, ale nie szybciej niż po tylu tickach. Po niej jest cała przerwa. */
  pairShare: 0.72,
  pairLeast: 80,

  /** Inspekcja: tyle oficer stoi przy kolumnie. Pierwszy raz staje po `officerFrom`. */
  officerFrom: 5 * TICKS_PER_SECOND,
  officerStay: [120, 175],
  /** Idzie tyle ticków na kolumnę, a najdłużej tyle. */
  officerPace: 24,
  officerLongest: 120,

  /** Kreda działa od tej sekundy marszu i do tylu przed końcem. */
  chalkFrom: 8 * TICKS_PER_SECOND,
  chalkUntil: 6 * TICKS_PER_SECOND,
  /** Napis pojawia się tyle po ostatniej komendzie, a następna czeka po nim co najmniej tyle. */
  chalkAfter: 62,
  chalkStay: 96,

  /** Ile razy częściej rekruci mylą się w każdej defiladzie, bo ludzie też mylą się wtedy częściej. */
  slipIn: [1, 1.7, 1.3, 1.3],

  /** Prawdziwy rekrut rusza się tyle ticków po komendzie. Człowiek, który patrzy na tablicę, mieści się w tym samym. */
  reactFrom: 20,
  reactTo: 46,
  /** Jak często myli się zwykły rekrut, a jak często ciamajda. Bez tego każda pomyłka zdradzałaby gracza. */
  slip: 0.014,
  clumsySlip: 0.16,
  clumsyPerPlayer: 0.5,
  /** Po tylu tickach rekrut zauważa pomyłkę i ją poprawia. */
  fixFrom: 28,
  fixTo: 62,

  /** Czkawka: tyle trwa po fałszywym wskazaniu. Prawdziwi rekruci też jej czasem dostają. */
  hiccupTicks: 150,
  ownHiccupEvery: 9 * TICKS_PER_SECOND,

  catchPoints: 2,
  caughtPoints: -1,
  wrongPoints: -1,
  /** Tyle ticków po wskazaniu trzeba czekać na następne. */
  againAfterCatch: 75,
  againAfterWrong: 200,
  /** Tyle ticków złapany generał jest bez przebrania, zanim wskoczy w innego rekruta. */
  unmaskedTicks: 105,
} as const;

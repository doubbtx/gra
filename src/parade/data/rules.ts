/** Liczby, którymi stroi się grę. Czas w tickach (60 na sekundę). */
export const TICKS_PER_SECOND = 60;

export const recruitsFor = (players: number): number => (players + RULES.extraColumns) * RULES.rows;

export const RULES = {
  maxPlayers: 8,
  countdownTicks: 3 * TICKS_PER_SECOND,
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

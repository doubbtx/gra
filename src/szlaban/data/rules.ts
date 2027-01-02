/** Liczby Szlabanu. Czas w tickach (60 na sekundę), a kąty w ułamkach pełnego obrotu. */
export const RULES = {
  minPlayers: 3,
  maxPlayers: 16,
  rounds: 3,
  /** Ustawienie się przed pierwszą rundą, przed następnymi i wynik po rundzie. */
  ready: 190,
  again: 150,
  show: 170,
  /** Dłużej runda nie trwa. */
  limit: 65 * 60,
  jump: {
    /** Cały skok i ile ticków od odbicia i przed lądowaniem nogi są jeszcze za nisko. */
    air: 32, low: 6,
    /** Kucnięcie w powietrzu ściąga na ziemię po tylu tickach. */
    slam: 5,
    /** Skok wciśnięty tuż przed lądowaniem jeszcze się liczy. */
    early: 6,
  },
  /** Tyle ticków trwa schowanie głowy. */
  duck: 3,
  /** „Na styk”: skok albo kucnięcie zaczęte najwyżej tyle ticków przed szlabanem. */
  close: { jump: 9, duck: 6 },
  /** Ticki na pełny obrót: na początku każdej rundy, najszybciej i kiedy dochodzi do najszybszego. */
  turn: { first: [290, 250, 215], last: 92, by: 48 * 60 },
  /** Kiedy w rundzie dochodzą kolejne ramiona i jak długo wysuwają się z podłogi. */
  arms: { at: [[0, 5, 19, 34], [0, 0, 13, 27], [0, 0, 8, 21]].map((r) => r.map((s) => s * 60)), rise: 70 },
  /** Gdzie na osi siedzą kolejne ramiona i o ile to się waha. */
  slots: { at: [0, 0.5, 0.26, 0.74], stray: 0.05 },
  trick: {
    /** Zapowiedź: tyle ticków miga, zanim się stanie. */
    warn: 38,
    /** Co ile szlaban sam coś wymyśla, na początku i na końcu rundy. */
    first: 400, last: 190,
    /** Najmniejszy odstęp między dwiema sztuczkami, czyimikolwiek. */
    gap: 80,
    /** Szarpnięcie: ile razy szybciej i jak długo. */
    jerk: 1.55, lasts: 60,
  },
  /** Korba dla tych, którzy odpadli: pierwszy raz, potem co tyle, i co tyle na każdego przy korbie. */
  crank: { first: 180, every: 360, each: 70, credit: 170 },
  /** Jak szybko oś zmienia prędkość przy zawracaniu i szarpnięciu, na tick. */
  ease: 0.09,
  /** Po starcie rundy rusza powoli, żeby najbliższy zdążył zobaczyć, co idzie. */
  start: { ease: 0.011, lasts: 100 },
  points: { round: 10, close: 1, crank: 1 },
} as const;

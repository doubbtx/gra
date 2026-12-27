export const TICKS_PER_SECOND = 60;
const seconds = (s: number) => Math.round(s * TICKS_PER_SECOND);

/** Rodzaj pytania: cztery odpowiedzi, liczba na oko albo fałszywka. */
export type Kind = 'choice' | 'number' | 'lie';
export type Task = { kind: Kind; worth: number };

export const RULES = {
  countdownTicks: seconds(3),
  /** Zapowiedź, zanim pokaże się pytanie. */
  readyTicks: seconds(1.3),
  tasks: [
    { kind: 'choice', worth: 1 },
    { kind: 'number', worth: 1 },
    { kind: 'choice', worth: 1 },
    { kind: 'lie', worth: 1 },
    { kind: 'choice', worth: 1 },
    { kind: 'number', worth: 1 },
    { kind: 'lie', worth: 2 },
  ] as readonly Task[],
  /** Czas na odpowiedź i na to, co zostaje, gdy odpowiedziała już połowa. Fałszywkę najpierw się pisze. */
  askTicks: { choice: seconds(14), number: seconds(17), lie: seconds(30) },
  rushTicks: { choice: seconds(5), number: seconds(6), lie: seconds(11) },
  voteTicks: seconds(18),
  voteRushTicks: seconds(6),
  revealTicks: { choice: seconds(4.2), number: seconds(5.2), lie: seconds(8.5) },

  /** Cztery odpowiedzi: punkty za dobrą, dodatek dla najszybszych i strata za złą. Z kopertą traci się więcej. */
  right: 2,
  fast: [2, 1],
  wrong: 1,
  giftWrong: 2,
  /** Tyle złych odpowiedzi skreśla koperta. */
  crossed: 2,
  /** Punkt za każdego, kto po pokazaniu kartki odpowiedział tak, jak na niej stoi, i ile najwyżej można tak zebrać. */
  card: 1,
  cards: 2,
  /** Na oko: punkty dla najbliższych i dodatek za trafienie w punkt. */
  near: [4, 2, 1],
  exact: 1,
  /** Fałszywka: punkty za znalezienie prawdy i za każdego, kto się nabrał. */
  truth: 3,
  fooled: 2,
  /** Tyle najmniej odpowiedzi jest do wyboru. Brakujące dokłada pani Halinka. */
  options: 5,
  /** Najdłuższa zmyślona odpowiedź. */
  letters: 30,
} as const;

/** Tyle ticków od początku okazania trzyma się w napięciu, zanim widać, kto miał rację. */
export const SUSPENSE: Readonly<Record<Kind, number>> = { choice: seconds(0.7), number: seconds(1.2), lie: seconds(2.2) };

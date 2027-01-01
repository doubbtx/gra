/** Wszystkie liczby Przetargu. Ceny są w złotych, a czas w tickach. */
export const TICKS_PER_SECOND = 60;

export const RULES = {
  minPlayers: 5,
  maxPlayers: 16,
  crates: 6,
  /** Ile jest czasu na przeczytanie kartek i szepty. Przy pierwszej skrzyni trochę więcej. */
  showTicks: 6.5 * TICKS_PER_SECOND,
  firstTicks: 9 * TICKS_PER_SECOND,
  /** Tyle po uderzeniu młotka można jeszcze podnieść tabliczkę. Cena wtedy stoi. */
  graceTicks: 75,
  /** Otwarcie skrzyni: najpierw wieko, a po `lidTicks` widać, co było w środku. */
  openTicks: 5 * TICKS_PER_SECOND,
  lidTicks: 70,
  cash: 600,
  startPrice: 20,
  /** Cena rośnie o tyle złotych na sekundę, a do tego o tę część siebie. */
  climb: 26,
  growth: 0.2,
  /** Tyle z ceny dostaje ten, kto odpadł ostatni. Dzięki temu opłaca się podbijać. */
  cut: 0.1,
  /** Ostatnia skrzynia liczy się razy tyle. */
  last: 2,
  candidates: 6,
  /** Dwa buty na partię. Lecą `flyTicks`, a schylony ich unika. */
  boots: 2,
  flyTicks: 58,
  throwAgain: 40,
  duckTicks: 34,
  duckAgain: 100,
} as const;

/** Cztery cechy skrzyni. Każdy gracz zna co skrzynię jedną. Numer cechy to miejsce w `traits` rzeczy. */
export const TRAITS = ['weight', 'sound', 'origin', 'smell'] as const;
export type Trait = (typeof TRAITS)[number];
export const VALUES = [2, 3, 3, 3] as const;

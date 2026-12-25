/** Liczby kampanii. Balans zmieniaj tutaj i sprawdzaj skryptem scripts/simulate-campaign.ts. */
export const CAMPAIGN = {
  rounds: 8,
  minPlayers: 5,
  maxPlayers: 8,
  /** Tyle przedmiotów mieści się w rękach. Z pełnymi rękami skrzynia czeka na prowincji. */
  maxItems: 2,
  /** Ile nowych skrzyń spada przed każdą rundą. Pierwsza zawsze obok najmniejszego państwa. */
  cratesFor: (players: number): number => (players >= 7 ? 3 : 2),
  /** Sekundy na wydanie rozkazów. Kończą się wcześniej, gdy wszyscy są gotowi. */
  orderSeconds: 20,
  /** W pierwszej rundzie wszyscy dopiero uczą się mapy. */
  firstOrderSeconds: 45,
} as const;

/** Ataki za miejsce w minigrze: zwycięzca 3, górna połowa 2, reszta 1. Każdy zawsze coś dostaje. */
export function attacksFor(place: number, players: number): number {
  if (place === 1) return 3;
  return place <= Math.ceil(players / 2) ? 2 : 1;
}

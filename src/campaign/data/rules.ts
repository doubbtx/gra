/** Liczby kampanii. Balans zmieniaj tutaj i sprawdzaj skryptem scripts/simulate-campaign.ts. */
export const CAMPAIGN = {
  rounds: 8,
  minPlayers: 5,
  maxPlayers: 8,
  /** Tyle przedmiotów mieści się w rękach. Z pełnymi rękami skrzynia czeka na prowincji. */
  maxItems: 2,
  /** Ile nowych skrzyń spada przed każdą rundą. Pierwsza zawsze obok najmniejszego państwa. */
  cratesFor: (players: number): number => (players >= 7 ? 3 : 2),
  /** Tyle prowincji jest wart każdy złoty medal na koniec wojny. */
  medalLand: 1,
  /** Punkty do medalu za obrażenia i za leżenie dla trzech osób, które w minigrze zebrały najwięcej. W każdej minigrze liczy się co innego, więc samych trafień nie da się dodać. */
  podium: [3, 2, 1],
  /** Żołd w złotych: tyle ma każdy na początku. */
  startMoney: 2,
  /** Żołd po minigrze: zwycięzca, górna połowa, reszta. Różnice są małe, żeby ostatni też miał za co kupować. */
  pay: [5, 4, 3],
  prices: { gear: 6, item: 5, soup: 4 },
  /** Tyle z ceny bierze właściciel sklepu, gdy kupuje ktoś inny. */
  tax: 2,
  /** Więcej grochówek nikt na raz nie zje. */
  maxSoup: 2,
  /** Sekundy na wydanie rozkazów. Kończą się wcześniej, gdy wszyscy są gotowi. */
  orderSeconds: 20,
  /** W pierwszej rundzie wszyscy dopiero uczą się mapy. */
  firstOrderSeconds: 45,
} as const;

/** Ataki za miejsce w minigrze: zwycięzca 3, górna połowa 2, reszta 1. Każdy zawsze coś dostaje. */
export const attacksFor = (place: number, players: number): number => [3, 2, 1][tierOf(place, players)]!;

export const payFor = (place: number, players: number): number => CAMPAIGN.pay[tierOf(place, players)]!;

const tierOf = (place: number, players: number): number => (place === 1 ? 0 : place <= Math.ceil(players / 2) ? 1 : 2);

export const ROUND_COUNTS = [5, 8, 10, 12, 16];
export const TIMES = [15, 30, 45];
export type Settings = {
  rounds: number;
  excluded: number[];
  arcade: boolean;
  shops: boolean;
  soup: boolean;
  shopping: number;
  orders: number;
};
export const DEFAULTS: Settings = {
  rounds: CAMPAIGN.rounds, excluded: [], arcade: false, shops: true, soup: true, shopping: 30, orders: 30,
};

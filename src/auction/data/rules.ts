/** Wszystkie liczby Przetargu. Ceny są w złotych, a czas w tickach. */
export const TICKS_PER_SECOND = 60;
const s = (seconds: number): number => Math.round(seconds * TICKS_PER_SECOND);

export const RULES = {
  minPlayers: 3,
  maxPlayers: 16,
  /** Starcza na dwie, trzy skrzynie, więc kto umie kupować, kupuje więcej niż raz. */
  cash: 2000,
  /** Od tylu osób skrzynię pakuje się w parze, a zysk dzieli na pół. Inaczej runda trwałaby w nieskończoność. */
  pairsFrom: 9,
  /** Gdy skrzyń jest najwyżej tyle, są dwie rundy. */
  twiceUpTo: 5,
  /** Zapas każdej skrzyni: jeden skarb, dwie rzeczy średnie, pięć gratów i dwa kłopoty. Wszyscy mają taki sam skład. */
  stock: [1, 2, 5, 2],
  /**
   * Każdy ma tajnego klienta, który dopłaca tyle za każdą rzecz jednego rodzaju. Bez niego skrzynia była dla wszystkich warta tyle samo,
   * więc kupował ten, kto się najbardziej pomylił, i najlepiej było nic nie kupować.
   */
  client: 200,
  /** Tyle rzeczy idzie do skrzyni. Reszta trafia do skupu za `scrap` ceny, tak samo skrzynia, której nikt nie kupił. */
  slots: 6,
  scrap: 0.25,
  /** Pakowanie. W pierwszej rundzie dłużej. Kończy się, gdy wszyscy zabiją wieko. */
  firstPackTicks: s(28),
  packTicks: s(20),
  /** Licytacja jednej skrzyni: pierwsza rzecz wychodzi po `firstTicks`, a każda następna co `itemTicks`. */
  firstTicks: s(1.6),
  itemTicks: s(2.6),
  /** Podbicie małe i duże. */
  raises: [50, 200],
  /** Tyle po ostatnim podbiciu spada młotek. Gdy widać już wszystko, krócej, a po `hurryTicks` od początku jeszcze krócej. */
  goingTicks: s(3),
  seenTicks: s(2),
  /** Tyle co najmniej jest na reakcję po każdej rzeczy, która wyszła ze skrzyni. */
  reactTicks: s(1.8),
  hurryTicks: s(22),
  hurryGoing: s(1),
  lotTicks: s(30),
  /** Po młotku reszta wysypuje się na stół, po jednej rzeczy co `spillEach`, a wynik widać jeszcze przez `countTicks`. */
  spillEach: 22,
  countTicks: s(2.8),
  /** Jeden but na partię. Leci `flyTicks`, a schylony go unika. Trafiony nie podbija przez `dazeTicks`. */
  boots: 1,
  flyTicks: 58,
  dazeTicks: s(4),
  duckTicks: 34,
  duckAgain: 100,
  /** Tyle pierwszych skrzyń przesiedzi w kiblu ktoś, komu zepsuto grochówkę. */
  sickLots: 1,
  /** Skarb jest wart co najmniej `rich`, rzecz średnia co najmniej `fair`, grat nie przynosi straty, a kłopot kosztuje. */
  rich: 350,
  fair: 150,
} as const;

/** Co można zrobić jednym naciśnięciem. Przy `raise` idzie obok oferta w pięćdziesiątkach, a nie samo „więcej”, więc spóźnione podbicie przepada, zamiast przepłacić. */
export const DEEDS = ['put', 'take', 'ready', 'raise', 'boot', 'duck'] as const;
export type Deed = (typeof DEEDS)[number];
/** Najmniejszy krok ceny. */
export const STEP = 50;

/** Wszystkie liczby Przetargu. Ceny są w złotych, a czas w tickach. */
export const TICKS_PER_SECOND = 60;
const s = (seconds: number): number => Math.round(seconds * TICKS_PER_SECOND);

export const RULES = {
  minPlayers: 3,
  maxPlayers: 16,
  rounds: 3,
  cash: 600,
  /** Pakowanie. W pierwszej rundzie dłużej, bo trzeba przeczytać cztery kartki. Kończy się, gdy wszyscy zabiją wieko. */
  packTicks: s(18),
  firstPackTicks: s(28),
  /** Oględziny dwóch cudzych skrzyń. Gdy nikt nie ma już czego sprawdzać, zostaje `enoughTicks`. */
  lookTicks: s(12),
  firstLookTicks: s(17),
  enoughTicks: s(2.5),
  /** Ile cudzych skrzyń naraz ogląda i licytuje każdy, i ile cech może sprawdzić. */
  offers: 3,
  looks: 3,
  /** Łapówka dla magazyniera: jedna na całą partię. Pierwsze sprawdzenie każdego kupca wychodzi wtedy zgodnie z etykietą. */
  bribes: 1,
  /** Tyle skrzynia czeka na pierwszą ofertę, a potem tyle po każdym podbiciu. Cała licytacja nie trwa dłużej niż `bidTicks`. */
  waitTicks: s(9),
  goingTicks: s(4),
  bidTicks: s(26),
  /** Cena wywoławcza i podbicie jako część tego, co stoi na etykiecie, zaokrąglone do dziesiątek. */
  opening: 0.2,
  raise: 0.1,
  /** Otwarcie skrzyń: najpierw wieka, a po `lidTicks` widać, co było w środku. */
  openTicks: s(9.5),
  lidTicks: 70,
  /** Jeden but na partię. Leci `flyTicks`, a schylony go unika. Trafiony nie podbija przez `dazeTicks`. */
  boots: 1,
  flyTicks: 58,
  dazeTicks: s(5),
  duckTicks: 34,
  duckAgain: 100,
  /** Skarb jest wart co najmniej `rich`, rzecz średnia co najmniej `fair`, a reszta to graty. */
  rich: 350,
  fair: 150,
} as const;

/** Cztery cechy skrzyni. Numer cechy to miejsce w `traits` rzeczy. */
export const TRAITS = ['weight', 'sound', 'origin', 'smell'] as const;
export type Trait = (typeof TRAITS)[number];

/** Co można zrobić jednym naciśnięciem. Do rozkazu idzie numer z tej listy, a obok niego numer rzeczy, kartki albo strony. */
export const DEEDS = ['item', 'label', 'bribe', 'ready', 'check', 'raise', 'boot', 'duck'] as const;
export type Deed = (typeof DEEDS)[number];

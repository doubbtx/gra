/** Liczby, którymi stroi się grę. Tu odległości są w metrach, prędkości w metrach na sekundę, a czas w tickach (60 na sekundę). */
export const TICKS_PER_SECOND = 60;

export const RULES = {
  minPlayers: 5,
  maxPlayers: 8,
  laps: 3,
  /** Tyle jest na wybór pojazdu. Gdy wszyscy wybrali wcześniej, nikt nie czeka. */
  garageTicks: 15 * TICKS_PER_SECOND,
  countdownTicks: 3 * TICKS_PER_SECOND,
  /** Po zwycięzcy reszta ma jeszcze tyle na dojechanie. Potem liczy się, kto jest dalej. */
  finishTicks: 14 * TICKS_PER_SECOND,
  /** Zabezpieczenie na wypadek, gdyby nikt nie dojechał. */
  raceTicks: 210 * TICKS_PER_SECOND,

  /** Na polach startowych: odstęp między rzędami i między dwiema kolumnami. */
  gridRow: 4.6,
  gridSide: 2.4,

  brake: 22,
  reverseTop: 6,
  /** Ile prędkości na sekundę gubi pojazd bez gazu i jak szybko zwalnia do tego, na co pozwala podłoże. */
  coast: 0.55,
  overspeed: 1.9,
  /** Przy tej prędkości pojazd skręca o połowę wolniej niż powoli. */
  turnSpeed: 10.5,
  /** Jak szybko kierownica idzie za klawiszem. */
  steering: 0.16,
  /** Poza asfaltem pojazd mniej trzyma się drogi. */
  looseGrip: 0.55,
  wallBounce: 0.25,
  wallScrub: 0.985,
  bounce: 0.35,

  /** Hopka wyrzuca od tej prędkości. */
  jumpSpeed: 9,
  jumpLift: 0.25,
  jumpMost: 5.4,
  gravity: 15,

  drift: {
    /** Poślizg zaczyna się od tej prędkości i od takiego wychylenia kierownicy, a poniżej `stall` gaśnie. */
    least: 10,
    steer: 0.35,
    stall: 6,
    /** Kształt łuku: ile skręca samo zerwanie tyłu, ile dodaje kąt i ile od razu sama kierownica. */
    bend: [0.35, 0.75, 0.3],
    /** O ile mocniej działa kontra niż dokręcanie. */
    counter: 1.6,
    /** Czysty poślizg to sinus kąta w tych granicach. Tylko wtedy dopalenie zbiera się w pełni. */
    clean: [0.3, 0.8],
    /** Ile radianów łuku trzeba przejechać na każdy stopień i ile ticków dopala każdy z nich. */
    levels: [0.5, 1.15, 2],
    boost: [40, 72, 112],
    /** Przy wyjściu do tego sinusa dopalenie jest pełne, a od drugiego nie ma go wcale. */
    out: [0.4, 0.78],
    /** Zderzenie szybsze od tego strąca część ładunku. */
    knock: 3,
    /** Obrót po przesadzonym poślizgu. */
    spin: 42,
    spinSpeed: 0.6,
  },
  /** Dopalenie po poślizgu: o ile szybciej jedzie i przyspiesza. */
  boost: { top: 1.26, accel: 1.8 },
  /** Dopalenie za celne trafienie. */
  prize: 45,

  /** W tunelu za kimś jedzie się szybciej: w takiej odległości w metrach, tak daleko od jego śladu i o tyle. */
  draft: { from: 3, to: 18, wide: 1.8, least: 12, top: 1.07 },

  /** Po bączku tyle ticków nikt nie wykręci mu następnego. */
  mercyTicks: 260,
  spinSpeed: 0.45,

  /** Ostatniemu sprzęt ładuje się o tyle szybciej niż pierwszemu. */
  catchUp: 0.9,
  /** Im więcej graczy, tym wolniej ładuje się każdemu, żeby na drodze było tyle samo zamieszania. Czasy z tabeli pojazdów są dla tylu osób. */
  reloadPlayers: 6,

  /** Jak daleko od pojazdu może leżeć punkt, w który się celuje. */
  reach: { gun: 38, hook: 34, rocket: 46, soup: 27, potato: 34, cannon: 60 },
  gun: { shots: 12, every: 5, wide: 0.35, slow: 0.955, holes: 7, patch: 90, spin: 45 },
  hook: { speed: 56, wide: 0.5, pull: 17, drag: 9, ticks: 110, near: 4.4, top: 1.28, slowTop: 0.8, slingTicks: 90 },
  /** Rakieta wybucha tam, gdzie był celownik. */
  rocket: { speed: 44, blast: 3.2, spin: 72, lift: 4.2 },
  /** Chochla rzuca łukiem. Plama leży tam, gdzie był celownik. */
  soup: { throws: 2, every: 14, speed: 30, least: 14, r: 1.8, life: 11 * TICKS_PER_SECOND, spin: 55 },
  /** Kartofel w rurze wydechowej: silnik gaśnie na tyle ticków. */
  potato: { speed: 48, wide: 0.45, choke: 75, slow: 0.86, mercy: 150 },
  /** Odrzut pcha czołg w przeciwną stronę, niż strzelił. */
  cannon: { speed: 62, wide: 0.35, spin: 66, push: 8, kick: 5 },
  ram: { push: 7, spin: 62 },
};

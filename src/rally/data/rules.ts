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
  finishTicks: 20 * TICKS_PER_SECOND,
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
  turnSpeed: 14,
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

  /** Po bączku tyle ticków nikt nie wykręci mu następnego. */
  mercyTicks: 170,
  spinSpeed: 0.45,

  /** Ostatniemu sprzęt ładuje się o tyle szybciej niż pierwszemu. */
  catchUp: 0.9,
  /** Im więcej graczy, tym wolniej ładuje się każdemu, żeby na drodze było tyle samo zamieszania. Czasy z tabeli pojazdów są dla tylu osób. */
  reloadPlayers: 6,

  gun: { range: 34, aim: 0.13, shots: 12, every: 5, slow: 0.955, holes: 8, patch: 90, spin: 45 },
  hook: { speed: 52, life: 38, reach: 2, pull: 17, drag: 9, ticks: 110, near: 4.4, top: 1.25, slowTop: 0.82, slingTicks: 70 },
  rocket: { speed: 40, life: 95, aim: 0.38, range: 58, turn: 0.026, blast: 3, spin: 72, lift: 4.2 },
  soup: { puddles: 3, every: 13, r: 1.7, life: 14 * TICKS_PER_SECOND, armed: 18, spin: 55 },
  ram: { ticks: 95, top: 1.36, accel: 2.4, push: 7, spin: 62 },
  horn: { ticks: 40 },
};

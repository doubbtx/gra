const s = (seconds: number): number => Math.round(seconds * 60);

export const RULES = {
  minPlayers: 3,
  maxPlayers: 16,
  /** Haków na łuku jest osiem: sześć na pałki, jeden na granat i jeden na granat od rywala. */
  hooks: 8,
  sticks: 6,
  rounds: 5,
  introTicks: s(3),
  showTicks: s(2.6),
  /** Pierwsza rzecz spada najwcześniej i najpóźniej tyle po starcie serii. */
  first: { from: s(0.8), to: s(2.2) },
  /** Seria po serii: ile trwa lot, ile mija do następnej rzeczy, ile jest zmyłek i granatów i jak często lecą dwie naraz. */
  series: [
    { fall: 60, gap: [s(0.9), s(2.1)], twitches: 0, grenades: 0, pairs: 0 },
    { fall: 54, gap: [s(0.8), s(1.9)], twitches: 1, grenades: 1, pairs: 0.15 },
    { fall: 49, gap: [s(0.7), s(1.8)], twitches: 2, grenades: 1, pairs: 0.3 },
    { fall: 45, gap: [s(0.65), s(1.6)], twitches: 3, grenades: 1, pairs: 0.35 },
    { fall: 41, gap: [s(0.8), s(1.7)], twitches: 3, grenades: 1, pairs: 1 },
  ],
  /** Druga z pary leci tyle ticków po pierwszej. */
  pair: [6, 16],
  /** Punkty za to, jaka część lotu minęła: wysoko, w połowie, przy ziemi. */
  high: [
    { till: 0.62, points: 3 },
    { till: 0.84, points: 2 },
    { till: 1, points: 1 },
  ],
  /** Szybciej niż tyle ticków nikt nie zareaguje. Takie złapanie to fart i nie liczy się do najszybszych. */
  luck: 8,
  /** Kto złapie powietrze, temu dłoń zostaje zaciśnięta na tyle ticków. */
  lock: 27,
  /** Złapany granat: punkty i ogłuszenie. */
  grenade: { points: -3, stun: 55 },
  /** Złota pałka: tyle dostaje dodatkowo ten, kto złapie ją pierwszy ze wszystkich. */
  gold: { from: 1, extra: 3 },
  /** Premia za wszystkie sześć w jednej serii. Czyjś komplet dokłada też granat prowadzącym: jednej osobie na tyle grających. */
  full: 3,
  leaders: 4,
  /** Rękawice ze sklepu łapią jeszcze pałkę, która odbiła się od podestu. */
  gear: { bounce: 14 },
} as const;

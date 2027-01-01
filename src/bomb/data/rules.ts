/** Rodzaje klapek. Numer rodzaju to miejsce na tej liście. */
export const KINDS = ['wires', 'dial', 'signs', 'button', 'levers', 'crank'] as const;
export type Kind = (typeof KINDS)[number];

/** Bomba ma cztery boki, a każdy ma miejsce na jedną klapkę. */
export const SIDES = 4;
/** Dwa wzory bomb. Do każdego jest w instrukcji osobna strona, a jaka to bomba, mówi tabliczka. */
export const MODELS = 2;
export const COLORS = 4;
export const STICKERS = 4;
export const SIGNS = 15;
export const WORDS = 4;
/** Strony w instrukcji, które do niczego się nie przydają. */
export const JOKES = 4;

/** Liczby Rozbrajania bomby. Czas w tickach, 60 na sekundę. */
export const RULES = {
  maxPlayers: 16,
  playTicks: 9000,
  /** Ile klapek ma pierwsza bomba, druga i każda następna. */
  parts: [3, 4],
  /** Zegar kolejnych bomb. */
  fuse: [4500, 4500, 4200, 3900],
  /** Pomyłka zabiera czas z zegara i na chwilę blokuje bombę. */
  wrong: { cost: 600, lock: 150 },
  /** Tyle czeka się na następną bombę: po rozbrojeniu i po wybuchu. */
  next: 100,
  boom: 330,
  /** Tyle siedzi się w latrynie po nieświeżej grochówce. Pierwsza bomba tyka przez ten czas sama. */
  sick: 1080,
  /** Tyle dłużej idzie zegar temu, kto kupił bezpiecznik. */
  gear: 360,
  /** `time` to czas zabrany z cudzego zegara, `page` i `dark` mówią, jak długo nie ma strony albo światła, a `safe`, ile po psikusie ma się spokój. */
  pranks: { time: 600, page: 390, dark: 540, safe: 660 },
  points: { part: 2, bomb: 3 },
  /** Guzik puszczony tyle ticków po zmianie cyfry jeszcze się liczy. */
  grace: 40,
} as const;

/** Psikusy po kolei: -10 sekund, wyrwana strona, zgaszona lampa. */
export const PRANKS = ['time', 'page', 'dark'] as const;

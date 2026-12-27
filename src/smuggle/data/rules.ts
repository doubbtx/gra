export const TICKS_PER_SECOND = 60;
const seconds = (s: number) => Math.round(s * TICKS_PER_SECOND);

/** Co można włożyć do walizki. Numer na liście to numer w stanie i w rozkazie. */
export const ITEMS = ['socks', 'booze', 'trap'] as const;
export type Item = (typeof ITEMS)[number];
export const [SOCKS, BOOZE, TRAP] = [0, 1, 2];

/**
 * Waga walizki: tyle kilo plus rzut dwiema kostkami. Bimber jest zwykle cięższy od podpuchy, ale nie zawsze.
 * Każdy widzi swoje trzy wagi, zanim wybierze, więc lekki bimber da się przemycić, a ciężką podpuchą kogoś nabrać.
 */
export const KILOS: readonly number[] = [2, 6, 3];

/** Stawki na jeden kurs, w złotych. */
export type Rates = {
  /** Skarpety płacą zawsze. */
  socks: number;
  /** Bimber płaci właścicielowi, gdy nikt go nie otworzył. Inaczej dzielą się nim ci, którzy otworzyli. */
  booze: number;
  /** Tyle za podpuchę płaci właścicielowi każdy, kto ją otworzył. */
  trap: number;
  /** Tyle płaci ten, kto niczego nie otworzył. */
  lazy: number;
  /** Czy na taśmie słychać, które walizki brzęczą. */
  loud: boolean;
};

/** Rozkaz dnia zmienia stawki na jeden kurs, żeby w każdym trzeba było myśleć od nowa. */
export type Order = 'normal' | 'holiday' | 'quiet' | 'strict' | 'fines' | 'socks' | 'last';

const USUAL: Rates = { socks: 20, booze: 70, trap: 30, lazy: 0, loud: true };
export const ORDERS: Readonly<Record<Order, Rates>> = {
  normal: USUAL,
  holiday: { ...USUAL, booze: 120 },
  quiet: { ...USUAL, loud: false },
  strict: { ...USUAL, lazy: 20 },
  fines: { ...USUAL, trap: 60 },
  socks: { ...USUAL, socks: 40 },
  last: { ...USUAL, socks: 40, booze: 140, trap: 60 },
};
/** Z tych losuje się rozkazy na kursy między pierwszym a ostatnim. */
export const DRAWN: readonly Order[] = ['holiday', 'quiet', 'strict', 'fines', 'socks'];

export const RULES = {
  countdownTicks: seconds(3),
  rounds: 6,
  /** Pakowanie. W pierwszym kursie jest więcej czasu, bo trzeba przeczytać stawki. */
  packTicks: seconds(10),
  firstPackTicks: seconds(16),
  /** Walizki wjeżdżają po taśmie, a potem można otwierać. */
  beltTicks: seconds(1.6),
  controlTicks: seconds(14),
  /** Tyle zostaje, gdy zdecydowała się już połowa, i tyle, gdy zdecydowali się wszyscy. */
  rushTicks: seconds(6),
  settleTicks: seconds(0.9),
  /** Otwieranie: najpierw skarpety naraz, potem reszta po jednej. */
  revealStart: seconds(0.7),
  socksTicks: seconds(1),
  caseTicks: seconds(1),
  revealEnd: seconds(1.9),
  /** Ile razy w całej partii można wysłać psa. */
  dogs: 1,
  /** Walizka z podwójnym dnem: część bimbru zostaje, choć ją otworzyli, ale skarpet mieści się mniej. */
  lined: { keeps: 15, socks: 10 },
} as const;

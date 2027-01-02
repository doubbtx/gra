import { TICKS_PER_SECOND } from '../../data/rules.ts';

const S = TICKS_PER_SECOND;

/** Co stoi na bocznicy, na którą posyła przestawiona zwrotnica. */
export const SIDINGS = ['cow', 'hay', 'hens'] as const;
export type Siding = (typeof SIDINGS)[number];

/** Drezyna: liczby. Długości w metrach, prędkość w metrach na sekundę, czas w tickach. */
export const RULES = {
  maxPlayers: 16,
  ready: 4 * S,
  rest: 5.5 * S,
  /** Przy trzech i czterech osobach runda trwa krótko, więc są trzy. */
  rounds: (players: number): number => (players <= 4 ? 3 : 2),

  /** Co ile pociąg zgarnia ostatniego: pierwszy raz, o ile krócej za każdym razem i najkrócej. Najwyżej `most` razy na rundę, więc w szesnaście osób bierze po dwie naraz. */
  catch: { first: 17 * S, less: 1.2 * S, least: 9.5 * S, most: 7, warn: 5 * S },
  /** Pociąg: jak daleko za ostatnim jedzie zaraz po złapaniu i tuż przed następnym, i jak szybko umie dogonić. */
  train: { far: 27, near: 3.5, fast: 21 },

  /**
   * Pompowanie. Odstęp ruchów to `beat - faster * prędkość`, najmniej `least`. Trafienie w rytm to `good`, prawie to `near`, a `lost` po terminie rytm przepada.
   * Ruch celny daje `push` i `more` za każdy celny pod rząd, prawie celny `weak`, a zły `bad`.
   */
  pump: { beat: 40, faster: 1.6, least: 19, good: 3.5, near: 8, lost: 24, late: 9, push: 0.98, more: 0.05, combo: 5, weak: 0.66, bad: 0.1 },
  /** Opory na tick: zwykłe, powietrza, i o ile większe ma ten, kto jest `over` metrów przed resztą. Ostatni ma o tyle mniejsze. */
  drag: { roll: 0.0012, air: 0.00022, wind: 0.8, over: 18 },
  brake: 0.13,

  /** Zakręt: `limit` to prędkość, od której drezyna się przechyla, `tip` jak szybko, a po wywrotce stoi się `down`. */
  bend: { mild: 10.8, sharp: 7.8, long: 32, tip: 0.0062, back: 0.03, down: 80, start: 3.5 },
  /** Górka: najwięcej tyle stromizny. */
  hill: { most: 0.07, pull: 9.8 / 60 / 60 },
  /** Rozjazd: jak długa jest bocznica. Cudzą zwrotnicę można przestawić od `from` do `lock` metrów przed nią, własną aż do `own`. */
  fork: { long: 30, from: 75, lock: 17, own: 2.5 },
  /** Krowa zatrzymuje tylko kogoś, kto jedzie szybciej niż `cow`. W sianie nie pojedzie się szybciej niż `hay`. */
  siding: { cow: 4, stun: 42, hay: 5.5 },
  /** Łopata: lot, własna zwrotnica i kiedy jest następna. */
  shovel: { fly: 26, own: 8, again: 7 * S },

  /** Z lokomotywy: lot węgla, jak długo wcześniej wystarczy się schylić, ile zabiera i co ile się rzuca, gdy na jednego uciekającego przypada jeden rzucający. */
  coal: { fly: 72, duck: 14, stun: 30, keep: 0.62, again: 4 * S },
  /** Punkt za każdego, kogo zgarnęło najpóźniej `within` po Twojej łopacie albo węglu. */
  kill: { within: 6 * S, points: 1 },

  /** Zepsuta grochówka: o tyle metrów bliżej pociągu się zaczyna. Smar ze sklepu: o tyle mniejsze opory. */
  sick: 5,
  grease: 0.95,
  /** Pierwsza przeszkoda i odstępy między nimi. */
  layout: { first: 62, gap: [25, 36], whole: 1900 },
} as const;

/** Ile osób pociąg bierze przy kolejnym złapaniu i po ilu tickach od poprzedniego. */
export const catchesOf = (players: number): number => Math.min(RULES.catch.most, players - 1);
export const waitOf = (n: number): number => Math.max(RULES.catch.least, RULES.catch.first - RULES.catch.less * n);

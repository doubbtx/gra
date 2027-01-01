const S = 60;

/** Wózki. `top` to metry na sekundę, `grip` prędkość w bok, `turn` jak szybko słucha, `mass` kto kogo odpycha. */
export const CARTS = [
  { key: 'tub', top: 25.4, grip: 7.4, turn: 0.075, hp: 3, mass: 1 },
  { key: 'stove', top: 23.6, grip: 7, turn: 0.085, hp: 5, mass: 2.2 },
  { key: 'throne', top: 24.6, grip: 8.4, turn: 0.13, hp: 3, mass: 0.9 },
  { key: 'trolley', top: 26.6, grip: 7.6, turn: 0.06, hp: 2, mass: 0.7 },
  { key: 'sofa', top: 24.2, grip: 8, turn: 0.1, hp: 4, mass: 1.5 },
  { key: 'barrel', top: 25, grip: 7.6, turn: 0.09, hp: 3, mass: 1.2 },
] as const;
export type CartKey = (typeof CARTS)[number]['key'];

/**
 * Zasady Na pełnej petardzie. Metry, sekundy i metry na sekundę, a czasy trwania w tickach.
 * `y` to metr trasy, `x` odległość od jej środka, a `z` wysokość nad drogą.
 */
export const RULES = {
  maxPlayers: 16,
  races: 2,
  /** Ustawianie z odliczaniem, najdłuższy bieg i ile trwa tabela na mecie. */
  grid: 4.5 * S,
  race: 120 * S,
  finish: 5.5 * S,
  /** Ile czasu ma reszta, gdy ktoś już jest na mecie. */
  late: 15 * S,
  gravity: 16,

  /** Jazda: jak szybko dochodzi się do swojej prędkości, ile daje spadek i co zabiera ciągły skręt albo urwane koło. */
  drive: { gain: 0.009, lose: 0.008, slope: 1.1, scrub: 0.9, hurt: 1.1 },
  /** Jak mocno wynosi na zakręcie. */
  sling: 0.42,
  /** Za kimś jedzie się szybciej: od ilu do ilu metrów, jak blisko jego śladu i o ile. */
  draft: { from: 3.5, to: 16, side: 1.2, more: 2.6 },
  /** Petarda: ile trwa, ile daje i kogo za sobą osmali. Uderzenie na odpalonej zabiera `harm` kół. */
  rocket: { ticks: 1.5 * S, more: 9.5, turn: 0.6, burn: 8, side: 1.4, slow: 4.5, harm: 2 },
  /** Wielkość wózka: połowa długości i szerokości. */
  size: { long: 1.15, wide: 0.78 },

  /**
   * Wyskok: w górę, a w bok, do przodu i do tyłu największy rozpęd, na jaki stać sprężynę. `pull` to ile lot sam poprawia, a `steer` ile dokłada gracz.
   * Po przesiadce sprężyna fotela napina się od nowa przez `wind`, a do tego czasu da się tylko podskoczyć.
   */
  leap: { wind: 6 * S, up: 8.2, side: 7, ahead: 11.5, back: 8, steer: 2.6, pull: 2.8 },
  /** Ze ślizgu skacze się słabiej. */
  lunge: { up: 6, side: 6.5, ahead: 10, back: 5, from: 0.2 },
  /** Jak blisko fotela trzeba wylądować i jak bardzo wózek ma być po wskazanej stronie (1 to dokładnie tam, 0 to w bok od niej). */
  seat: { high: 0.8, long: 1.7, wide: 1.2, along: 0.5 },
  /** Ile ticków po wskoczeniu nikt nie wyrzuci z fotela. Nie chroni przed tym, czyj był wózek. */
  grace: 100,

  /** Ślizg na hełmie: do jakiej prędkości zwalnia, jak szybko, jak skręca, od kiedy da się z niego skoczyć i od kiedy łapie się pusty wózek. */
  slide: { v: 15.5, lose: 0.011, steer: 4.6, turn: 0.07, wait: 60, grab: 18, reach: 1.9, wide: 1.5 },
  /** Szlaban: jak wysoko trzeba podskoczyć i ile prędkości zostaje po dostaniu w łeb. */
  bar: { clear: 1.15, keep: 0.45 },
  /** Ile prędkości zostaje po kamieniu, sianie, krowie i płocie. */
  hit: { rock: 0.58, bale: 0.82, cow: 0.5, fence: 0.985 },
  /** Ciężarówka: połowa długości i szerokości, wysokość dachu i długość opuszczonej klapy. */
  truck: { long: 4.6, wide: 1.45, high: 2.5, tail: 5 },
  /** Pociąg: z ilu metrów toru lepiej zniknąć i nad czym da się przelecieć. */
  train: { half: 1.7, high: 1.5 },
  /** Jak długo wyłazi się z przepaści albo spod pociągu i z jaką prędkością rusza. */
  down: { ticks: 1.5 * S, v: 13 },

  /** Puste wózki: ile ich może jechać, jak szybko, kiedy przysyła się ratunek i z ilu metrów z tyłu. `help`: po ilu tickach ślizgu, z jak daleka i jak szybko skręca prosto pod gracza. */
  empty: { extra: 6, pace: 0.8, after: 1.6 * S, behind: 15, faster: 8, help: { after: 3 * S, far: 24, v: 4.5 } },

  /** Mocniejsza sprężyna ze sklepu: dalszy skok, ale po lądowaniu przez chwilę nie ma jak skręcić. */
  spring: { more: 1.22, numb: 24 },
  /** Zepsuta grochówka: tyle ticków później rusza w każdym biegu. */
  sick: 45,
} as const;

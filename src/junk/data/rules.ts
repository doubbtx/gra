export const TICKS_PER_SECOND = 60;

/** Wszystkie liczby Chowanego w graty. Długości w metrach, prędkości w metrach na sekundę, czas w tickach po 1/60 sekundy. */
export const RULES = {
  /** Runda: chowanie, szukanie i chwila, w której wszyscy się pokazują. Szukanie jest dłuższe, gdy graczy jest mniej. */
  hideTicks: 12 * TICKS_PER_SECOND,
  huntTicks: (players: number) => Math.round((players >= 8 ? 35 : players === 7 ? 38 : players === 6 ? 42 : 46) * TICKS_PER_SECOND),
  showTicks: 3.5 * TICKS_PER_SECOND,
  /** Pół boku magazynu. Drzwi są po lewej, na środku. */
  hall: { w: 12, h: 8 },
  /** Tyle miejsca przy drzwiach zawsze jest puste. */
  lobby: { x: 2.8, y: 1.8 },
  /** Jak daleko od drzwi stoją schowani na początku rundy. */
  start: { near: 1.6, far: 5.2 },
  /** Kwatermistrz: skąd patrzy, jak szybko chodzi i strzela, i na ile zacina mu się broń po strzale w prawdziwy grat. Czasu rundy to nie skraca: gdy skracało, szukanie trwało o połowę krócej. */
  seeker: { speed: 4.6, eye: 1.62, radius: 0.36, again: 42, range: 20, slack: 0.07, fine: 2 * TICKS_PER_SECOND },
  /** Schowany: szybko, dopóki się chowa, a potem już tylko drepcze. */
  hider: { rush: 5, creep: 2.2, reach: 4, narrow: 0.82, change: 30, changeAgain: 150 },
  /** Znaleziony biega jako generał i kopie graty. Przez `blame` ticków odpowiada za to, co kopnął. */
  found: { speed: 5.2, radius: 0.36, dazed: 70, reach: 0.95, again: 75, blame: 4 * TICKS_PER_SECOND, pellet: 90 },
  /** Hałasy. Co `every` każdy schowany sam się zdradza, a pod koniec częściej. Własne gwizdnięcie zaczyna liczenie od nowa. */
  noise: { every: 8 * TICKS_PER_SECOND, late: 4.5 * TICKS_PER_SECOND, last: 8 * TICKS_PER_SECOND, first: 4 * TICKS_PER_SECOND, again: 5 * TICKS_PER_SECOND, near: 4, count: 6 },
  /** Klamerka na nos ze sklepu: rzadziej się zdradza, ale wolniej się chowa. */
  peg: { every: 1.6, rush: 0.8 },
  points: { found: 2, all: 2, third: 1, cheek: 1, tip: 1 },
  /** O ile zwalnia i przyspiesza się w sekundę. */
  gain: 30,
} as const;

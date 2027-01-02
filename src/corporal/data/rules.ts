export const TICKS_PER_SECOND = 60;

/** Za czym można się schować. */
export type CoverKind = 'sheet' | 'bags' | 'barrels' | 'boxes';

/** Wszystkie liczby minigry „Kapral patrzy”. Długości w metrach, prędkości w metrach na sekundę, czas w tickach po 1/60 sekundy. */
export const RULES = {
  readyTicks: 180,
  /** Dwie noce, każda na innym placu, a między nimi chwila na odprawę. */
  nights: 2,
  playTicks: 66 * TICKS_PER_SECOND,
  restTicks: 270,
  /** Druga noc jest po deszczu: w kałuży prawie nie da się zahamować. Liczby kałuż i wiader są dla małego i dużego placu. */
  puddle: { count: [7, 11], size: [0.9, 1.5], brake: 0.3 },
  /** Plac: `x` rośnie od koszar do sklepu, a `y` w stronę kamery. Druga szerokość jest dla dużej grupy. */
  yard: { w: 26, h: [11, 16] },
  /** Do tej linii są koszary i kapral tu nie zagląda, a za tą drugą leżą skrzynki. */
  home: 2.6,
  shop: 22.6,
  /** Kapral stoi zawsze pośrodku szerokości placu. */
  guard: { x: 24.3, radius: 0.6 },
  radius: 0.45,
  /** Bieg: do `quick` rusza się od razu, a dalej rozpędza powoli. Im szybciej, tym dłużej się hamuje. */
  run: { top: 7, quick: 3.4, start: 17, gain: 3, brake: 9.6, sneak: 2.3 },
  /** Ile zabiera każda niesiona skrzynka. */
  load: { most: 3, top: 1.05, brake: 1.35, takeTicks: 34 },
  /** Kapral. `calm` to ile stoi tyłem, `warn` ile się odwraca, a `look` ile patrzy. Na koniec partii stoi tyłem krócej. */
  watch: { calm: [70, 270], first: 130, hurry: 0.65, warn: 40, feint: 27, feints: 0.25, look: [70, 150], back: 16, rest: 45 },
  /** Od tej prędkości kapral widzi ruch i tyle ma opóźnienia. */
  seen: { speed: 0.6, grace: 8 },
  /** O ile szybciej kapral traci spokój przez jedną skrzynkę niesioną biegiem. */
  noise: 0.16,
  shove: { reach: 1.6, push: 5.8, stun: 24, again: 150, miss: 40, blame: 90 },
  /** Wiadro. Kto na nie wejdzie szybciej niż `quiet`, ten je kopnie. */
  bucket: { count: [5, 8], radius: 0.32, quiet: 2.6, kick: 7.5, slow: 5.5 },
  /** Złapany najpierw stoi z rękami w górze, a potem robi pompki w koszarach. */
  caught: { stand: 45, pushups: 95 },
  /** Skrzynka pierwszej i drugiej nocy. */
  points: { crate: [2, 3], tip: 1 },
  /** Filcowe podeszwy ze sklepu. */
  felt: { brake: 1.45, top: 0.94 },
} as const;

/** Od tylu osób gra się na szerszym placu. */
export const CROWD = 9;

/** Rozmiary osłon: w głąb placu i w poprzek. */
export const COVERS: Record<CoverKind, { w: number; h: number }> = {
  sheet: { w: 0.3, h: 2.5 },
  bags: { w: 0.9, h: 2 },
  barrels: { w: 1.1, h: 1.1 },
  boxes: { w: 1.2, h: 1.6 },
};

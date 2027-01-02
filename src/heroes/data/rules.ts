/** Wszystkie liczby Nadgenerałów. Odległości w metrach, prędkości w metrach na tick, a czas w tickach, po 60 na sekundę. */
export const RULES = {
  maxPlayers: 16,
  halves: 2,
  /** Wybór mocy. Gdy wszyscy wybrali, kończy się od razu. */
  pickTicks: 780,
  pickedTicks: 50,
  /** Tytuł i chwila na rozejrzenie się. */
  readyTicks: 170,
  playTicks: 4500,
  /** Po pierwszej połowie: chwila na tablicę z punktami. */
  restTicks: 200,
  hp: 130,
  /** Sufit i ziemia. Jak szerokie jest miasto, mówi `edgeOf` w `data/town.ts`. */
  field: { ceiling: 40, ground: 1.7 },
  start: { height: 13 },
  body: 1.25,
  fly: { speed: 0.4, pull: 0.13 },
  dash: { speed: 1.35, ticks: 10, every: 84, recover: 130, from: 13 },
  jab: { every: 19, miss: 27, reach: 10, cone: 0.92, near: 4.6, lunge: 11, speed: 1.2, touch: 3.1, damage: 7, last: 9, chain: 46, push: 0.24, throws: 0.85, stun: 15 },
  heavy: { least: 14, most: 52, slow: 0.45, reach: 16, cone: 0.95, lunge: 9, more: 11, speed: 1.55, touch: 3.5, damage: 14, extra: 18, throws: 1.25, further: 1.15, wait: 34, miss: 30, clash: 0.95 },
  /**
   * Chwyt: `least` i `most` to jak krótko i jak długo można trzymać, po `escape` da się wyrwać zrywem, a wtedy trzymający
   * przez `loose` nic nie może. Pudło kosztuje `miss`.
   */
  grab: { reach: 9, cone: 0.88, lunge: 12, speed: 1.2, touch: 3.1, every: 170, miss: 26, least: 18, most: 60, escape: 10, loose: 24, near: 2.5, slow: 0.5, damage: 8, throws: 1.45 },
  /** Wykończyć można kogoś, komu została taka część sił. Uratowanego przez `spare` nikt nie ruszy, a Skokiem w miejscu można wejść w kogoś z `blink` metrów. */
  finish: { part: 0.25, charge: 0.55, close: 5.5, blink: 20, stomp: 3.2, wall: 10, push: 0.55, spare: 50, gloat: 30 },
  /** Zryw i mocny cios przebijają ścianę, ale kosztuje to trochę sił i pędu. */
  ram: { hurt: 3, keeps: 0.85 },
  /** Lot po mocnym ciosie. `wall` to ile prędkości zostaje po przebiciu ściany. */
  flung: { drag: 0.973, fall: 0.011, end: 0.42, wall: 0.81, hurt: 6, bowl: 9, crater: 6, hard: 0.85, down: 42 },
  /** Chwila oddechu po wstaniu: nikt nie ruszy, póki sam nie zaatakuje. Bez niej co drugi wstający od razu obrywał znowu. */
  mercy: 54,
  goneTicks: 150,
  drop: { height: 95, speed: 1.3, steer: 0.72, reach: 7.5, damage: 16, throws: 1.05 },
  safeTicks: 75,
  /** Kto uderzył w tym czasie przed końcem, dostaje punkt za pomoc. */
  assistTicks: 300,
  points: { ko: 3, assist: 1, wall: 1, drop: 1, revenge: 1 },
  heal: { after: 300, rate: 0.05 },
  soup: { reach: 4, heals: 45, again: 780 },
  laser: { energy: 90, back: 0.2, rest: 30, reach: 70, wide: 1.8, damage: 0.44, melt: 15, slow: 0.35 },
  fist: { windup: 24, reach: 10.5, cone: 0.5, damage: 24, throws: 2.3, slow: 0.5 },
  clap: { windup: 13, reach: 24, cone: 0.6, damage: 8, throws: 1.4, roofs: 5, slow: 0.4 },
  speed: { ticks: 78, speed: 1.2, turn: 0.055, touch: 3.3, damage: 17, stun: 28, self: 7, dazed: 45 },
  blink: { reach: 52, cone: 0.9, behind: 3.6, alone: 22, bonus: 1.6, ticks: 50 },
  magnet: { reach: 48, cone: 0.86, speed: 1.25, ticks: 60, near: 4.8, stun: 30, away: 1.5, damage: 6 },
  ghost: { ticks: 250, bonus: 1.75, seen: 10 },
  rewind: { every: 12, keeps: 15, ticks: 160, safe: 40 },
  thief: { reach: 17, cone: 0.85, damage: 12, ticks: 600 },
  toss: { windup: 20, reach: 17, high: 4.6, speed: 1.9, up: 0.1, fall: 0.011, wide: 3.4, damage: 22, throws: 1.35, ticks: 100, slow: 0.7 },
  ball: { ticks: 54, speed: 1.55, turn: 0.03, touch: 3.6, damage: 15, throws: 1.45, self: 3, dazed: 32 },
  arms: { reach: 32, cone: 0.88, ticks: 84, near: 9, speed: 1.7, throws: 1.75, damage: 8, wall: 0.5, slow: 0.45 },
  giant: { ticks: 330, size: 2, body: 2.5, more: 2.2, slow: 0.72, damage: 1.4, throws: 1.25, firm: 0.55 },
  twins: { ticks: 420, far: 5, damage: 3 },
  regrow: { ticks: 360, costs: 8, heals: 0.13, damage: 1.45, more: 3 },
  /** Gatunki w kolejności z `KINDS`. `back` to cios w kogoś, kto patrzy w drugą stronę. */
  kinds: [
    { fly: 0.92, heavy: 1.06, jab: 1.04, dash: 1.1, back: 1 },
    { fly: 1.12, heavy: 1, jab: 1, dash: 0.75, back: 1 },
    { fly: 1, heavy: 0.98, jab: 0.98, dash: 1, back: 1.35 },
  ],
  /** Atest na pelerynę ze sklepu. */
  kit: { dash: 0.6, charge: 0.9 },
} as const;

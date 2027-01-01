import { HOVER, JEEP, TRACKS, TRUCK } from './parts.ts';

/** Wszystkie liczby. Czas w tickach, sześćdziesiąt na sekundę, a odległości w metrach. */
export const RULES = {
  battles: 3,
  /** Składanie na początku, a potem wymiana części. Ostatni w tabeli ma na nią `extra` więcej i widzi, co zrobiła reszta. */
  buildTicks: 1320,
  swapTicks: 660,
  swapExtra: 300,
  /** Ile części wolno wymienić i ile wolno ostatniemu. */
  swaps: 1,
  swapsLast: 2,
  readyTicks: 180,
  fightTicks: 2700,
  restTicks: 210,
  /** Punkt za każde `damage` obrażeń, a oprócz tego za dobicie, oderwaną część, dotrwanie do końca i trafienie z dźwigu. */
  points: { damage: 50, wreck: 2, part: 1, alive: 3, junk: 1 },
  yard: { half: 34, squeezed: 14, squeezeTicks: 900 },
  /** Auto to dwa koła na osi: odległość od środka i promień. */
  car: { long: 1.05, r: 1.15, nose: 2.3 },
  energy: { full: 100, regen: 0.32 },
  /** Wytrzymałość części: przód, dach, tył. Podwozie ma zdrowie całego auta. */
  partHp: [0, 104, 92, 84],
  /** Ile obrażeń z tej strony bierze na siebie część. Blacha z przodu jest gruba, a z tyłu jej nie ma. */
  partShare: 0.8,
  front: 0.5,
  rear: 1.7,
  ram: { least: 0.11, power: 114, nose: 0.35, bounce: 0.3, spikes: 3, spikesFlat: 10, spikesTake: 0.1 },
  wedge: { speed: 0.1, head: 0.17, mass: 2.4, ticks: 125, safe: 200, hurt: 1.5, damage: 26 },
  /** Nabity na kolce na linie traci tyle co tick. Trzymanego magnesem piła tnie o tyle mocniej. */
  skewer: 0.8,
  pinned: 1.35,
  saw: { damage: 0.82, cost: 0.3, reach: 1.15, drag: 0.94 },
  flame: { range: 8.5, cone: 0.84, damage: 0.54, cost: 0.36, burn: 210 },
  burn: { damage: 0.13, oily: 0.3, spot: 0.5 },
  prod: { reach: 1.5, damage: 22, drain: 35, stun: 36, wait: 80, cost: 20, wet: 2 },
  cannon: { damage: 30, splash: 9, radius: 2.6, speed: 0.72, wait: 100, cost: 26, knock: 0.17, recoil: 0.12, range: 62 },
  gun: { damage: 2.1, wait: 6, cost: 2.9, range: 44, spread: 0.035 },
  water: { range: 17, cone: 0.95, push: 0.0075, cost: 0.34, wet: 300, damage: 0.36 },
  magnet: { range: 19, cone: 0.9, pull: 0.018, cost: 0.38, tear: 0.62 },
  harpoon: { damage: 26, speed: 0.85, wait: 140, cost: 24, range: 30, ticks: 200, pull: 0.02 },
  oil: { r: 3.1, ticks: 840, wait: 130, cost: 15, oily: 190, grip: 0.012 },
  rocket: { ticks: 26, push: 0.0135, wait: 130, cost: 22, top: 2, burn: 4.2, heat: 16 },
  mines: { damage: 46, r: 2.4, arm: 45, ticks: 1500, wait: 170, cost: 20, most: 4, knock: 0.15 },
  smoke: { r: 6, ticks: 360, wait: 260, cost: 16 },
  plate: { rear: 0.5 },
  crane: { first: 150, wait: 300, fall: 66, damage: 24, r: 2.1, speed: 0.34, stun: 24, knock: 0.08 },
  /** Kto ostatnio trafił, ten dobił, jeśli nie minęło tyle ticków. */
  credit: 420,
  kit: { regen: 1.25, mass: 0.3 },
} as const;

/** Zdrowie, szybkość, przyspieszenie, skręt i przyczepność, a `pivot` znaczy, że skręca w miejscu. */
export type Drive = { hp: number; top: number; acc: number; turn: number; grip: number; pivot: boolean };
export const DRIVE: Record<number, Drive> = {
  [JEEP]: { hp: 345, top: 0.31, acc: 0.0062, turn: 0.044, grip: 0.13, pivot: false },
  [TRUCK]: { hp: 365, top: 0.235, acc: 0.0044, turn: 0.032, grip: 0.16, pivot: false },
  [TRACKS]: { hp: 360, top: 0.22, acc: 0.0062, turn: 0.038, grip: 0.45, pivot: true },
  [HOVER]: { hp: 322, top: 0.33, acc: 0.0054, turn: 0.05, grip: 0.022, pivot: true },
};

/** Sterty złomu: ćwiartka złomowiska, a resztę dają obroty o ćwierć koła. */
export const YARDS: readonly (readonly (readonly [x: number, y: number, r: number])[])[] = [
  [[11, 6, 1.9], [22, 19, 2.4]],
  [[9, 9, 2.2], [24, 4, 1.8], [18, 24, 1.7]],
  [[0, 12, 1.8], [18, 13, 2.5]],
  [[7, 2, 1.5], [16, 17, 2.1], [26, 12, 1.7]],
];

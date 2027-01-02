import { BIKE, HOVER, JEEP, ROLLER, TRACKS, TRACTOR, TRUCK } from './parts.ts';

/** Wszystkie liczby. Czas w tickach, sześćdziesiąt na sekundę, a odległości w metrach. */
export const RULES = {
  battles: 2,
  /** Składanie na początku, a potem wymiana części. Ostatni w tabeli ma na nią `extra` więcej i widzi, co zrobiła reszta. */
  buildTicks: 1680,
  swapTicks: 840,
  swapExtra: 300,
  /** Ile części wolno wymienić i ile wolno ostatniemu. */
  swaps: 2,
  swapsLast: 3,
  readyTicks: 180,
  fightTicks: 9000,
  restTicks: 210,
  /** Punkt za każde `damage` obrażeń, a oprócz tego za dobicie, odwet na tym, kto ostatnio rozbił Ciebie, oderwaną część, dotrwanie do końca i trafienie z dźwigu. */
  points: { damage: 190, wreck: 2, revenge: 1, part: 1, alive: 3, junk: 1 },
  /** Ile trwa zjeżdżanie się ścian. Jak duży jest plac, mówi `half` w `data/yards.ts`. */
  yard: { squeezeTicks: 1500 },
  /** Auto to dwa koła na osi: odległość od środka i promień. */
  car: { long: 1.05, r: 1.15, nose: 2.3 },
  energy: { full: 100, regen: 0.32 },
  /** Wytrzymałość części: przód, dach, tył, silnik, boki. Podwozie ma zdrowie całego auta. */
  partHp: [0, 340, 285, 275, 250, 275],
  /** Ile obrażeń z tej strony bierze na siebie część. Blacha z przodu jest gruba, a z tyłu jej nie ma. */
  partShare: 0.8,
  front: 0.5,
  rear: 1.7,
  /** Gdy odpadnie tył, na wierzchu zostaje bak. Cudze trafienie w bak boli `more` razy mocniej, ale najwyżej tyle, co `most`. */
  tank: { more: 4, most: 420 },
  /**
   * Jedno trafienie mocniejsze niż `force` albo wyssany do zera prąd gasi silnik. Korba: Spacja co `beat` ticków, o `good` obok jeszcze się liczy, a `times` równych ruchów odpala.
   * Ruch gorszy niż `near` odbija korbę i zabiera jeden równy. Po `ticks` silnik odpala sam, a przez `again` nie zgaśnie drugi raz.
   */
  stall: { force: 75, ticks: 270, again: 900, beat: 32, good: 6, near: 12, times: 3, kick: 16 },
  /** `most` i `wall` to najwięcej, ile boli jedno zderzenie z autem i ze ścianą, zanim doliczy się tył i dach. Bez tego kolce z rozpędu zabierały całe auto. */
  ram: { most: 180, wall: 90, least: 0.11, power: 114, nose: 0.35, bounce: 0.3, spikes: 3, spikesFlat: 10, spikesTake: 0.1 },
  wedge: { speed: 0.1, head: 0.17, mass: 2.4, ticks: 125, safe: 200, hurt: 1.5, damage: 26 },
  /** Nabity na kolce na linie traci tyle co tick. Trzymanego magnesem piła tnie o tyle mocniej. */
  skewer: 0.8,
  pinned: 1.35,
  saw: { damage: 0.82, cost: 0.3, reach: 1.15, drag: 0.94 },
  flame: { range: 8.5, cone: 0.84, damage: 0.54, cost: 0.36, burn: 210 },
  burn: { damage: 0.13, oily: 0.3, spot: 0.5 },
  prod: { reach: 1.5, damage: 22, drain: 35, stun: 36, wait: 80, cost: 20, wet: 2 },
  cannon: { damage: 32, splash: 9, radius: 2.6, speed: 0.72, wait: 100, cost: 26, knock: 0.17, recoil: 0.12, range: 62 },
  gun: { damage: 2.1, wait: 6, cost: 2.9, range: 44, spread: 0.035 },
  water: { range: 17, cone: 0.95, push: 0.0075, cost: 0.34, wet: 300, damage: 0.36 },
  magnet: { range: 19, cone: 0.9, pull: 0.018, cost: 0.38, tear: 0.62 },
  harpoon: { damage: 26, speed: 0.85, wait: 140, cost: 24, range: 30, ticks: 200, pull: 0.02 },
  oil: { r: 3.1, ticks: 840, wait: 130, cost: 15, oily: 190, grip: 0.012 },
  rocket: { ticks: 26, push: 0.0135, wait: 130, cost: 22, top: 2, burn: 4.2, heat: 16 },
  mines: { damage: 54, r: 2.5, arm: 40, ticks: 1500, wait: 140, cost: 16, most: 5, knock: 0.15 },
  smoke: { r: 6, ticks: 360, wait: 260, cost: 16 },
  plate: { rear: 0.48 },
  /** Wiertło zaczyna od `damage` i przez `ticks` rośnie o `more`. */
  drill: { damage: 0.4, more: 0.74, ticks: 100, cost: 0.3, reach: 1.15, drag: 0.94 },
  fist: { damage: 37, knock: 0.66, reach: 2.6, wait: 92, cost: 18, recoil: 0.08 },
  claws: { damage: 0.15, reach: 1.5, ticks: 130, wait: 170, cost: 14, hold: 0.2, pull: 0.25, throw: 0.16 },
  mortar: { damage: 58, r: 3.6, knock: 0.16, fall: 62, wait: 118, cost: 22, range: 46, least: 7, cone: 0.9, blind: 20, lead: 0.75 },
  coil: { damage: 10, drain: 9, range: 15, cone: 0.84, hop: 9, hops: 3, fade: 0.8, wait: 48, cost: 19, wet: 2, stun: 14 },
  soup: { damage: 32, speed: 0.62, range: 34, wait: 96, cost: 18, blind: 270, knock: 0.08 },
  spring: { ticks: 46, high: 4.6, push: 0.09, damage: 13, mass: 14, r: 2.7, knock: 0.13, wait: 165, cost: 20 },
  ball: { chain: 4, r: 0.75, least: 0.12, power: 120, most: 42, knock: 0.9, again: 24, slow: 0.97, arm: 0.012 },
  tools: { hp: 70, part: 0.45, wait: 420, cost: 30 },
  tractor: { pull: 1.9, own: 0.4 },
  roller: { damage: 0.5, flat: 2.2, stun: 22, again: 150, reach: 0.45 },
  diesel: { mass: 0.35, acc: 1.04 },
  race: { top: 1.17, acc: 1.25, hp: 0.95 },
  electric: { regen: 1.5, wet: 0.45 },
  battery: { full: 200 },
  moonshine: { top: 0.3, acc: 0.6, fire: 1.5 },
  sheets: { side: 0.6 },
  blades: { damage: 0.3, speed: 2.6, reach: 0.55 },
  tyres: { take: 0.4, bounce: 0.9, wall: 0.3 },
  rubber: { take: 0.5 },
  basket: { back: 0.2 },
  crane: { first: 150, wait: 300, fall: 66, damage: 60, r: 2.1, speed: 0.34, stun: 24, knock: 0.08 },
  /** Kto ostatnio trafił, ten dobił, jeśli nie minęło tyle ticków. */
  credit: 420,
  kit: { regen: 1.25, mass: 0.3 },
} as const;

/** Zdrowie, szybkość, przyspieszenie, skręt i przyczepność, a `pivot` znaczy, że skręca w miejscu. */
export type Drive = { hp: number; top: number; acc: number; turn: number; grip: number; pivot: boolean };
export const DRIVE: Record<number, Drive> = {
  [JEEP]: { hp: 1870, top: 0.31, acc: 0.0062, turn: 0.044, grip: 0.13, pivot: false },
  [TRUCK]: { hp: 2100, top: 0.235, acc: 0.0044, turn: 0.032, grip: 0.16, pivot: false },
  [TRACKS]: { hp: 1840, top: 0.22, acc: 0.0062, turn: 0.038, grip: 0.45, pivot: true },
  [HOVER]: { hp: 1500, top: 0.33, acc: 0.0054, turn: 0.05, grip: 0.022, pivot: true },
  [BIKE]: { hp: 1840, top: 0.355, acc: 0.0074, turn: 0.05, grip: 0.12, pivot: false },
  [TRACTOR]: { hp: 1840, top: 0.215, acc: 0.0062, turn: 0.036, grip: 0.2, pivot: false },
  [ROLLER]: { hp: 1770, top: 0.2, acc: 0.0042, turn: 0.029, grip: 0.3, pivot: false },
};

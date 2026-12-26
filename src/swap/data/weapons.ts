/**
 * Bronie. Należą do ciała, a nie do gracza, więc przy zamianie dostaje się cudzą. Odległości w jednostkach sali
 * (44 to metr), czas w tickach (60 na sekundę).
 *
 * `shape` mówi, gdzie broń trafia:
 * - `sweep`: zamach, czyli wszyscy w wycinku koła przed sobą. `arc` to cosinus połowy jego kąta.
 * - `thrust`: pchnięcie, czyli prosta od `near` do `reach`. Kto stoi bliżej niż `near`, tego mija.
 * - `slam`: koło o promieniu `wide` wokół miejsca, w które spada, `reach` przed sobą.
 * - `shot`: pocisk, który leci na `reach`.
 */
export type Weapon = {
  key: WeaponKey;
  shape: 'sweep' | 'thrust' | 'slam' | 'shot';
  reach: number;
  near: number;
  arc: number;
  wide: number;
  /** Tyle trwa zamach, a potem tyle czeka się na następny. Na ostatnie `lock` ticków zamachu nie da się już obrócić. */
  windup: number;
  rest: number;
  lock: number;
  /** Tyle po pierwszym cięciu idzie drugie. Zero, gdy drugiego nie ma. */
  second: number;
  /** Jaka część prędkości zostaje w czasie zamachu i jaki krok do przodu robi się przy uderzeniu. */
  walk: number;
  lunge: number;
  /** Ile serc zabiera. */
  damage: number;
  /** Trafiony stoi przez `stop`, potem leci z prędkością `push` przez `flight` i leży przez `lie`. Kto nie leci, ten przez `stun` nie panuje nad sobą. */
  stop: number;
  push: number;
  flight: number;
  lie: number;
  stun: number;
  /** Zasłania przód, gdy się nią akurat nie bije. */
  guard?: boolean;
};
export type WeaponKey = 'pan' | 'sabre' | 'halberd' | 'hammer' | 'champagne' | 'lid';

const BASE = { near: 0, arc: 0, wide: 0, lock: 4, second: 0, walk: 1, lunge: 0, damage: 1, flight: 0, lie: 0, stun: 0 };

export const WEAPONS: readonly Weapon[] = [
  { ...BASE, key: 'pan', shape: 'sweep', reach: 82, arc: 0.3, windup: 11, rest: 34, walk: 0.85, lunge: 4, stop: 8, push: 14, flight: 26, lie: 14 },
  { ...BASE, key: 'sabre', shape: 'sweep', reach: 78, arc: 0.6, windup: 8, rest: 58, second: 16, lunge: 4, stop: 4, push: 2.5, stun: 14 },
  { ...BASE, key: 'halberd', shape: 'thrust', reach: 165, near: 84, wide: 15, windup: 14, rest: 36, lock: 6, walk: 0.7, lunge: 2.5, stop: 6, push: 9, flight: 14 },
  { ...BASE, key: 'hammer', shape: 'slam', reach: 62, wide: 84, windup: 32, rest: 50, lock: 10, walk: 0.55, lunge: 3, damage: 2, stop: 9, push: 10, flight: 24, lie: 26 },
  { ...BASE, key: 'champagne', shape: 'shot', reach: 560, wide: 10, windup: 42, rest: 24, lock: 0, walk: 0.75, stop: 5, push: 8, flight: 12 },
  { ...BASE, key: 'lid', shape: 'sweep', reach: 62, arc: 0.6, windup: 12, rest: 36, lunge: 5, stop: 5, push: 8, stun: 26, guard: true },
];

/** Prędkość korka od szampana na tick. */
export const CORK_SPEED = 19;

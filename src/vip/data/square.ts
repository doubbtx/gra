import type { Vec } from '../../sim/types.ts';

/** Rondo, na którym minister przecina wstęgę. Wszystko jest w metrach, a środek ronda to zero. */
export const SQUARE = { w: 24, h: 16.5 };

export type Post = Vec & { r: number };

/** Środek ronda z pomnikiem. */
export const ISLAND: Post = { x: 0, y: 0, r: 4.7 };
/** Cukiernia, w której dobiera się torty. Stoi z boku, a drugie okienko jest po drugiej stronie, żeby nikt nie miał bliżej. */
export const BAKERIES: readonly Post[] = [{ x: -9.5, y: -14.8, r: 1.9 }, { x: 9.5, y: 14.8, r: 1.9 }];
export const LAMPS: readonly Post[] = [[-14, -8], [14, -8], [-14, 8], [14, 8]].map(([x, y]) => ({ x: x!, y: y!, r: 0.28 }));
/** Orkiestra i budka z kiełbasą. */
export const BAND: Post = { x: 9.5, y: -14.4, r: 2.1 };
export const GRILL: Post = { x: -9.5, y: 14.6, r: 1.6 };

export const POSTS: readonly Post[] = [ISLAND, ...BAKERIES, ...LAMPS, BAND, GRILL];

/**
 * Trasy ministra od limuzyny do wstęgi. Każda może się odbić w lewo i w prawo oraz do góry i na dół, więc wychodzi ich dwanaście.
 * Żadna nie przechodzi przez pomnik.
 */
export const ROUTES: readonly (readonly (readonly [x: number, y: number])[])[] = [
  [[-21, 6], [-15, 5], [-9.5, 9.5], [-1, 8.2], [6, 7.4], [10.5, 1.5], [15.5, -2.5], [20, -3.5]],
  [[-21, -3], [-15.5, -4.6], [-8.5, -9.2], [0, -8.6], [7.2, -5.6], [9, 1.8], [14.5, 5.6], [20, 5]],
  [[-20.5, 10.5], [-14, 11.2], [-7.6, 6.2], [-7.8, -2.6], [-3, -8.2], [5, -9.4], [12.5, -6.2], [20, -8]],
];

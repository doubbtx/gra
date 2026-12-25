import type { Track } from '../sim/types.ts';

/**
 * Zimowy poligon, 35 na 8 pól. Biegnie się w prawo, w stronę rosnących kolumn.
 * W każdym zwężeniu mieszczą się obok siebie najwyżej dwa brzuchy na pole.
 */
export const WINTER_RANGE: Track = {
  cell: 100,
  cols: 35,
  rows: 8,
  startX: 90,
  finishX: 3300,
  /** Pułapki stoją tylko między tymi kolumnami, żeby start i meta były bezpieczne. */
  firstTrapCol: 4,
  lastTrapCol: 31,
  walls: [
    { col: 7, row: 0, cols: 1, rows: 3 },
    { col: 7, row: 5, cols: 1, rows: 3 },
    { col: 14, row: 1, cols: 1, rows: 2 },
    { col: 14, row: 5, cols: 1, rows: 2 },
    { col: 17, row: 3, cols: 1, rows: 2 },
    { col: 24, row: 0, cols: 1, rows: 2 },
    { col: 24, row: 3, cols: 1, rows: 2 },
    { col: 24, row: 6, cols: 1, rows: 2 },
    { col: 28, row: 2, cols: 1, rows: 4 },
  ],
  ditches: [11, 21],
};

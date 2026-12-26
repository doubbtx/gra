import type { Track } from '../sim/types.ts';

/**
 * Zimowy poligon, 62 na 8 pól. Biegnie się w prawo, w stronę rosnących kolumn.
 * W każdym zwężeniu mieszczą się obok siebie najwyżej dwa brzuchy na pole.
 * Pułapki stoją parami: jedna na lewej połowie toru, druga na prawej.
 */
export const WINTER_RANGE: Track = {
  cell: 100,
  cols: 62,
  rows: 8,
  startX: 90,
  finishX: 6000,
  walls: [
    { col: 9, row: 0, cols: 1, rows: 3 },
    { col: 9, row: 5, cols: 1, rows: 3 },
    { col: 22, row: 1, cols: 1, rows: 2 },
    { col: 22, row: 5, cols: 1, rows: 2 },
    { col: 25, row: 3, cols: 1, rows: 2 },
    { col: 39, row: 0, cols: 1, rows: 2 },
    { col: 39, row: 3, cols: 1, rows: 2 },
    { col: 39, row: 6, cols: 1, rows: 2 },
    { col: 46, row: 2, cols: 1, rows: 4 },
  ],
  ditches: [16, 33, 53],
  traps: [
    // Zaraz po starcie wszyscy biegną w kupie, więc pierwsza para zabiera tylko czas, a nie czapki.
    { kind: 'wire', col: 6, row: 0 },
    { kind: 'ice', col: 6, row: 4 },
    { kind: 'mine', col: 11, row: 0 },
    { kind: 'kettle', col: 12, row: 4 },
    { kind: 'trapdoor', col: 19, row: 0 },
    { kind: 'mine', col: 18, row: 4 },
    { kind: 'kettle', col: 28, row: 0 },
    { kind: 'trapdoor', col: 29, row: 4 },
    { kind: 'ice', col: 36, row: 0 },
    { kind: 'mine', col: 35, row: 4 },
    { kind: 'trapdoor', col: 43, row: 0 },
    { kind: 'wire', col: 43, row: 4 },
    { kind: 'mine', col: 48, row: 0 },
    { kind: 'trapdoor', col: 50, row: 4 },
    { kind: 'wire', col: 57, row: 0 },
    { kind: 'kettle', col: 57, row: 4 },
  ],
};

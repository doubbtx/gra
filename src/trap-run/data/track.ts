import type { Track } from '../sim/types.ts';

/**
 * Zimowy poligon, 80 na 8 pól. Biegnie się w prawo, w stronę rosnących kolumn, a na końcu stoi wieża.
 * W dwóch miejscach tor dzieli mur: po jednej stronie droga jest odśnieżona, ale z zapadniami, a po drugiej bezpieczna, ale w kopnym śniegu.
 * Przez rozpadlinę prowadzi szeroki most, który wieża może zawalić, i wąska kładka, której nie ruszy.
 */
export const WINTER_RANGE: Track = {
  cell: 100,
  cols: 80,
  rows: 8,
  startX: 90,
  finishX: 7100,
  tower: { x: 7300, y: 50, w: 600, h: 700 },
  walls: [
    { col: 20, row: 4, cols: 8, rows: 1 },
    { col: 57, row: 3, cols: 8, rows: 1 },
  ],
  ditches: [16],
  chasm: { col: 44, cols: 3, beam: { row: 6, rows: 1 } },
  snow: [
    { col: 20, row: 5, cols: 8, rows: 3 },
    { col: 57, row: 0, cols: 8, rows: 3 },
  ],
  shortcuts: [
    { col: 20, row: 0, cols: 8, rows: 4 },
    { col: 57, row: 4, cols: 8, rows: 4 },
  ],
  flags: [90, 3000, 4900],
  traps: [
    { kind: 'mine', col: 6, row: 0 },
    // Tuż przed rowem, więc kto się poślizgnie, ten do niego wjedzie.
    { kind: 'ice', col: 13, row: 0 },
    { kind: 'trapdoor', col: 21, row: 0 },
    { kind: 'trapdoor', col: 25, row: 0 },
    { kind: 'logs', col: 32, row: 0 },
    { kind: 'bridge', col: 44, row: 1 },
    { kind: 'ball', col: 51, row: 0 },
    { kind: 'ball', col: 54, row: 0 },
    { kind: 'trapdoor', col: 58, row: 4 },
    { kind: 'trapdoor', col: 62, row: 4 },
    { kind: 'mine', col: 66, row: 0 },
  ],
};

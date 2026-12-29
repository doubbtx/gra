export const RULES = {
  holes: 3,
  seconds: 42,
  flakRadius: 4,
  reload: 180,
  closing: 14,
  ready: 120,
  charge: 96,
  speed: 34,
  gravity: 13,
  muzzle: 2,
  cup: 1.65,
  shift: 2,
  awards: [5, 3, 2, 1],
};
export type Patch = { kind: 'hay' | 'cow' | 'mud' | 'mine' | 'ice'; x: number; y: number; r: number };
export const COURSES = ['Poligon', 'Wieś', 'Zamarznięte jezioro', 'Pole minowe'];
export type Block = { kind: 'bunker' | 'barn' | 'rock'; x: number; y: number; w: number; d: number; h: number };
export type Platform = { z: number; x: number; y: number; r: number };
type Layout = { cup: { x: number; y: number }; tip: string; blocks: Block[]; islands: Platform[]; ground: Patch[] };
// Wymiary w metrach, zarówno dla lotu, jak i dla brył na ekranie.
const patch = (kind: Patch['kind'], x: number, y: number, r: number): Patch => ({ kind, x, y, r });
const fort = (x: number, y: number, w: number, h: number): Block => ({ kind: 'bunker', x, y, w, d: 5, h });
const barn = (x: number, y: number): Block => ({ kind: 'barn', x, y, w: 8, d: 11, h: 8 });
const rock = (x: number, y: number, w: number, h: number): Block => ({ kind: 'rock', x, y, w, d: w, h });
export const LAYOUTS: Layout[] = [
  {
    cup: { x: 13, y: 72 },
    tip: 'Poczekaj na otwarcie bramy albo strzel nad nią',
    blocks: [fort(-18, 24, 24, 6), fort(16, 28, 21, 9), fort(0, 49, 26, 8), fort(-25, 61, 10, 5)],
    ground: [patch('mud', 0, 17, 5), patch('mud', -11, 39, 7), patch('mud', 17, 47, 5)],
    islands: [],
  },
  {
    cup: { x: -18, y: 55 },
    tip: 'Przeleć między łopatami wiatraka',
    blocks: [barn(-14, 28), barn(7, 18), barn(15, 46), barn(-29, 42), barn(1, 63)],
    ground: [
      patch('hay', -4, 14, 2.5),
      patch('hay', -21, 21, 3),
      patch('hay', 0, 37, 2),
      patch('hay', 4, 43, 3),
      patch('cow', -6, 43, 1.9),
      patch('cow', -11, 12, 1.9),
      patch('cow', 18, 25, 1.9),
      patch('mud', 10, 33, 5),
    ],
    islands: [],
  },
  {
    cup: { x: -9, y: 91 },
    tip: 'Uważaj na pociąg, po lodzie suniesz dalej',
    blocks: [rock(14, 32, 8, 7), rock(-18, 49, 6, 9), rock(3, 68, 6, 6)],
    ground: [patch('ice', 0, 48, 42)],
    islands: [],
  },
  {
    cup: { x: 12, y: 108 },
    tip: 'Przeskocz przepaść lub odbij się od miny',
    blocks: [],
    islands: [
      { x: 0, y: -4, z: 0, r: 22 },
      { x: -12, y: 39, z: 6, r: 16 },
      { x: 17, y: 50, z: -4, r: 12 },
      { x: -3, y: 76, z: 8, r: 15 },
      { x: 12, y: 108, z: 17, r: 19 },
    ],
    ground: [patch('mine', -11, 36, 3), patch('mine', -4, 46, 2), patch('mine', 15, 49, 3), patch('mine', -6, 76, 2.6), patch('mine', 5, 71, 2.5)],
  },
];

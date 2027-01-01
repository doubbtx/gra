export const RULES = {
  holes: 4,
  seconds: 60,
  /** Tyle zostaje, gdy połowa jest już w dołku. */
  closing: 20,
  /** Przelot kamery od flagi do armat, w tickach. */
  ready: 210,
  /** Największa prędkość wylotu i ciążenie, w metrach. */
  speed: 36,
  gravity: 13,
  muzzle: 2,
  /** Trzymany przycisk przesuwa miejsce lądowania o tyle metrów na tick, tam i z powrotem. */
  sweep: 0.5,
  shortest: 4,
  slope: { min: 0.25, max: 2.6 },
  /** Promień dołka i dodatek z magnesu. */
  cup: 2.1,
  magnet: 0.35,
  /** Parasol: po ilu tickach lotu, ile zostaje z rozpędu i jak szybko się z nim spada. */
  umbrella: { after: 20, keep: 0.2, fall: 8 },
  /** Ostrzał z dołka. Pocisk leci `delay` ticków, więc trzeba celować przed lecącego. */
  flak: { radius: 5, delay: 42, reload: 150, safe: 300 },
  shift: 3,
  awards: [8, 6, 5, 4, 3, 2, 1, 1],
  ace: 3,
  flip: 1,
  /** Punkty na ostatnim dołku, żeby do końca dało się wszystko odrobić. */
  last: 2,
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
    tip: 'Strzel w otwartą bramę albo przerzuć ją górą',
    blocks: [fort(-18, 24, 24, 6), fort(16, 28, 21, 9), fort(0, 49, 26, 8), fort(-25, 61, 10, 5)],
    ground: [patch('mud', 0, 17, 5), patch('mud', -11, 39, 7), patch('mud', 17, 47, 5)],
    islands: [],
  },
  {
    cup: { x: -18, y: 55 },
    tip: 'Omiń łopaty wiatraka. Od siana się odbijesz',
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
    tip: 'Po lodzie suniesz dalej. Na torach nie stój',
    blocks: [rock(14, 32, 8, 7), rock(-18, 49, 6, 9), rock(3, 68, 6, 6)],
    ground: [patch('ice', 0, 48, 42)],
    islands: [],
  },
  {
    cup: { x: 12, y: 108 },
    tip: 'Skacz z półki na półkę. Mina wyrzuci Cię dalej',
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

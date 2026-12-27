/** Rzecz na działce. Murowane i drzewa stoją, a resztę czołg rozjeżdża. */
export type Solid = { kind: 'shed' | 'grill' | 'compost'; x: number; y: number; w: number; h: number } | { kind: 'tree' | 'well'; x: number; y: number; r: number };
/** Do tej wysokości rzecz zatrzymuje pocisk. Nad niską da się przestrzelić. */
export const HEIGHTS: Readonly<Record<Solid['kind'], number>> = { shed: 3.3, tree: 5, well: 1, grill: 1.1, compost: 1.1 };
export type Junk = { kind: 'glass' | 'gnome' | 'flamingo' | 'pool' | 'bench'; x: number; y: number };
export type Bed = { x: number; y: number; w: number; h: number; crop: 'cabbage' | 'tomato' | 'flower' };
export type Lot = { solids: readonly Solid[]; junk: readonly Junk[]; beds: readonly Bed[] };

const shed = (x: number, y: number, w = 5, h = 4): Solid => ({ kind: 'shed', x, y, w, h });
const tree = (x: number, y: number): Solid => ({ kind: 'tree', x, y, r: 0.5 });
const well = (x: number, y: number): Solid => ({ kind: 'well', x, y, r: 1.1 });
const wall = (kind: 'grill' | 'compost', x: number, y: number, w: number, h: number): Solid => ({ kind, x, y, w, h });
const junk = (kind: Junk['kind'], x: number, y: number): Junk => ({ kind, x, y });
const bed = (crop: Bed['crop'], x: number, y: number, w: number, h: number): Bed => ({ crop, x, y, w, h });

/**
 * Działki, 19 na 19 metrów. Miejsca to środki rzeczy, a przy brzegu zostają dwa metry na płot.
 * Każdą można obrócić i odbić, więc z ośmiu robią się sześćdziesiąt cztery.
 */
export const LOTS_BOOK: readonly Lot[] = [
  { solids: [shed(5, 4.6), tree(14.5, 5), tree(14, 14)], junk: [junk('glass', 5, 13), junk('gnome', 9.5, 5)], beds: [bed('cabbage', 10, 13.5, 3, 7)] },
  { solids: [shed(13.4, 5, 6, 4.4), well(5, 13.5)], junk: [junk('gnome', 8.5, 14), junk('flamingo', 12, 14), junk('flamingo', 13.4, 15.2)], beds: [bed('flower', 5, 5.4, 4.6, 4.6)] },
  { solids: [shed(9.5, 9.5, 5.4, 5.4)], junk: [junk('gnome', 5, 5), junk('gnome', 14, 14), junk('bench', 9.5, 14.8)], beds: [bed('cabbage', 4.5, 13, 3.4, 5.4), bed('tomato', 14.6, 6, 3.4, 5.4)] },
  { solids: [shed(4.8, 9.5, 4, 6), tree(14.5, 4.5), wall('compost', 14, 14.6, 3.4, 2.2)], junk: [junk('pool', 10.6, 8), junk('flamingo', 13, 9.4)], beds: [bed('tomato', 9.5, 15, 5, 2.6)] },
  { solids: [tree(5, 5), tree(14, 5), tree(5, 14), tree(14, 14), wall('grill', 9.5, 9.5, 2.4, 1.6)], junk: [junk('bench', 9.5, 5.6), junk('bench', 9.5, 13.4), junk('gnome', 12.6, 9.5)], beds: [] },
  { solids: [shed(14, 13.8, 4.6, 4.6), wall('grill', 5, 4.6, 2.4, 1.6)], junk: [junk('glass', 13.4, 5), junk('glass', 5.4, 13)], beds: [bed('tomato', 9.4, 8.5, 2.6, 6)] },
  { solids: [shed(5, 14, 5, 3.6), shed(14.2, 5.2, 3.6, 4.4), tree(14, 14.4)], junk: [junk('pool', 6.4, 6.4), junk('gnome', 10.2, 10.2)], beds: [bed('flower', 13.6, 10, 3.6, 2.4)] },
  { solids: [wall('compost', 9.5, 4.2, 5.4, 2), well(14.4, 13.8), tree(4.6, 13.8)], junk: [junk('glass', 9.5, 11), junk('bench', 14, 8.6), junk('flamingo', 5, 8)], beds: [bed('cabbage', 9.5, 16, 5, 2)] },
];

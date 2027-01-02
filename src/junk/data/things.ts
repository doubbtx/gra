/** Graty, za które można się przebrać. `r` i `h` to promień i wysokość w metrach. */
export type Kind = { key: string; name: string; r: number; h: number };

export const KINDS = [
  { key: 'barrel', name: 'beczka', r: 0.36, h: 1.02 },
  { key: 'crate', name: 'skrzynia', r: 0.42, h: 0.74 },
  { key: 'sack', name: 'worek kartofli', r: 0.38, h: 0.72 },
  { key: 'tyres', name: 'opony', r: 0.42, h: 0.84 },
  { key: 'churn', name: 'kanka na mleko', r: 0.3, h: 0.86 },
  { key: 'chair', name: 'krzesło', r: 0.32, h: 0.98 },
  { key: 'pot', name: 'kocioł', r: 0.4, h: 0.66 },
  { key: 'toilet', name: 'kibel', r: 0.33, h: 0.92 },
  { key: 'bust', name: 'popiersie', r: 0.3, h: 1.34 },
  { key: 'fern', name: 'paprotka', r: 0.36, h: 1.16 },
  { key: 'bin', name: 'kosz na papiery', r: 0.29, h: 0.66 },
  { key: 'globe', name: 'globus', r: 0.35, h: 1.18 },
  { key: 'safe', name: 'sejf', r: 0.42, h: 0.84 },
  { key: 'bread', name: 'kosz z chlebem', r: 0.38, h: 0.68 },
  { key: 'fridge', name: 'lodówka', r: 0.42, h: 1.5 },
] as const satisfies readonly Kind[];

type Count = readonly [from: number, to: number];
export type PlaceKey = 'store' | 'kitchen' | 'office' | 'dark';
const NONE: Count = [0, 0];
const STORE: readonly Count[] = [[9, 11], [9, 11], [6, 8], [4, 5], [4, 5], [3, 4], [2, 4], [2, 3], [1, 2], NONE, NONE, NONE, NONE, NONE, NONE];
/**
 * Miejsca i to, ile czego w nich stoi, w kolejności z `KINDS`. Pospolitych gratów jest dużo, więc jeden więcej nie rzuca się w oczy, a rzadki łatwo policzyć.
 * Po awarii prądu to ten sam magazyn, tylko po ciemku.
 */
export const PLACES: readonly { key: PlaceKey; counts: readonly Count[] }[] = [
  { key: 'store', counts: STORE },
  { key: 'kitchen', counts: [[2, 3], [4, 5], [8, 10], NONE, [8, 10], [5, 6], [8, 10], [1, 1], NONE, NONE, NONE, NONE, NONE, [5, 6], [2, 3]] },
  { key: 'office', counts: [NONE, [5, 6], NONE, NONE, NONE, [9, 11], NONE, [1, 1], [4, 5], [8, 10], [8, 10], [3, 4], [4, 5], NONE, NONE] },
  { key: 'dark', counts: STORE },
];
export const DARK = 3;

/** Łup w kolejności: spirytus, konserwa i pęto kiełbasy z prywatnych zapasów generała. */
export const LOOT = [
  { key: 'spirit', name: 'Spirytus', worth: 1 },
  { key: 'can', name: 'Konserwa', worth: 1 },
  { key: 'sausage', name: 'Kiełbasa generała', worth: 3 },
] as const;

export type Box = { x: number; y: number; w: number; h: number };
/** W większej sali stoi tyle razy więcej gratów. */
export const MORE = 1.6;
/** Cztery ustawienia regałów: środek i połowy boków. Każde można odbić góra–dół. */
const RACKS: readonly (readonly Box[])[] = [
  [{ x: -5.4, y: -2.6, w: 0.5, h: 3.2 }, { x: -0.4, y: 2.6, w: 0.5, h: 3.2 }, { x: 4.6, y: -2.6, w: 0.5, h: 3.2 }, { x: 8.6, y: 3.4, w: 0.5, h: 2.2 }],
  [{ x: -3.2, y: -3, w: 3.4, h: 0.5 }, { x: 4.6, y: 3, w: 3.6, h: 0.5 }, { x: -2.6, y: 3.4, w: 0.5, h: 2 }, { x: 5.6, y: -2.6, w: 0.5, h: 2.4 }],
  [{ x: -5, y: 3.6, w: 1.8, h: 0.5 }, { x: -5, y: -3.6, w: 1.8, h: 0.5 }, { x: 0.6, y: 0, w: 0.5, h: 2.8 }, { x: 6.2, y: 3.4, w: 2, h: 0.5 }, { x: 6.2, y: -3.4, w: 2, h: 0.5 }],
  [{ x: -4.6, y: 0, w: 1.1, h: 1.1 }, { x: 0.4, y: -4.2, w: 1.1, h: 1.1 }, { x: 0.4, y: 3.9, w: 1.1, h: 1.1 }, { x: 5.4, y: -0.4, w: 0.5, h: 3.2 }, { x: 9.2, y: 4.4, w: 1, h: 0.5 }],
];
/** To samo w większej sali. */
const BIG_RACKS: readonly (readonly Box[])[] = [
  [{ x: -8, y: -4, w: 0.5, h: 3.4 }, { x: -3.4, y: 4, w: 0.5, h: 3.4 }, { x: 1.4, y: -4, w: 0.5, h: 3.4 }, { x: 6, y: 3.8, w: 0.5, h: 3.4 }, { x: 9.4, y: -4.4, w: 1.6, h: 0.5 }, { x: 11.6, y: 1, w: 0.5, h: 2.4 }, { x: -9, y: 5.8, w: 1.8, h: 0.5 }],
  [{ x: -5.4, y: -4, w: 3.6, h: 0.5 }, { x: 5.2, y: -4.6, w: 3.8, h: 0.5 }, { x: 6.4, y: 3.9, w: 3.6, h: 0.5 }, { x: -3.4, y: 4.6, w: 0.5, h: 2.8 }, { x: 10.8, y: -1, w: 0.5, h: 2.2 }, { x: 1, y: 0.4, w: 2.2, h: 0.5 }, { x: -9, y: 5, w: 1.8, h: 0.5 }],
  [{ x: -6.5, y: 4.8, w: 2.2, h: 0.5 }, { x: -6.5, y: -4.8, w: 2.2, h: 0.5 }, { x: -2, y: 0, w: 0.5, h: 2.8 }, { x: 3.4, y: 0, w: 0.5, h: 2.8 }, { x: 8.6, y: 4.6, w: 2.4, h: 0.5 }, { x: 8.6, y: -4.6, w: 2.4, h: 0.5 }, { x: 9, y: 0, w: 1.1, h: 1.1 }],
  [{ x: -7, y: 0, w: 1.1, h: 1.1 }, { x: -1.6, y: -5.4, w: 1.1, h: 1.1 }, { x: -1.6, y: 5.2, w: 1.1, h: 1.1 }, { x: 3.2, y: -0.4, w: 0.5, h: 3.4 }, { x: 8, y: 4.8, w: 1.1, h: 1.1 }, { x: 8, y: -4.8, w: 1.1, h: 1.1 }, { x: 11.4, y: 0, w: 0.5, h: 2.2 }, { x: -7.4, y: 6.4, w: 1.8, h: 0.5 }],
];
/** Regały do każdej z `HALLS`. */
export const LAYOUTS = [RACKS, BIG_RACKS] as const;

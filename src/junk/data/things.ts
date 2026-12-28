/** Graty, za które można się przebrać. `r` i `h` to promień i wysokość w metrach, a `count`, ile ich bywa w magazynie. */
export type Kind = { key: string; name: string; many: string; r: number; h: number; count: readonly [from: number, to: number] };

/** Pospolitych jest dużo, więc jeden więcej nie rzuca się w oczy. Rzadki grat łatwo policzyć. */
export const KINDS = [
  { key: 'barrel', name: 'beczka', many: 'Beczki', r: 0.36, h: 1.02, count: [9, 11] },
  { key: 'crate', name: 'skrzynia', many: 'Skrzynie', r: 0.42, h: 0.74, count: [9, 11] },
  { key: 'sack', name: 'worek kartofli', many: 'Worki', r: 0.38, h: 0.72, count: [6, 8] },
  { key: 'tyres', name: 'opony', many: 'Opony', r: 0.42, h: 0.84, count: [4, 5] },
  { key: 'churn', name: 'kanka na mleko', many: 'Kanki', r: 0.3, h: 0.86, count: [4, 5] },
  { key: 'chair', name: 'krzesło', many: 'Krzesła', r: 0.32, h: 0.98, count: [3, 4] },
  { key: 'pot', name: 'kocioł', many: 'Kotły', r: 0.4, h: 0.66, count: [2, 4] },
  { key: 'toilet', name: 'kibel', many: 'Kible', r: 0.33, h: 0.92, count: [2, 3] },
  { key: 'bust', name: 'popiersie', many: 'Popiersia', r: 0.3, h: 1.34, count: [1, 2] },
] as const satisfies readonly Kind[];

export type Box = { x: number; y: number; w: number; h: number };
/** Cztery ustawienia regałów: środek i połowy boków. Każde można odbić góra–dół. */
export const RACKS: readonly (readonly Box[])[] = [
  [{ x: -5.4, y: -2.6, w: 0.5, h: 3.2 }, { x: -0.4, y: 2.6, w: 0.5, h: 3.2 }, { x: 4.6, y: -2.6, w: 0.5, h: 3.2 }, { x: 8.6, y: 3.4, w: 0.5, h: 2.2 }],
  [{ x: -3.2, y: -3, w: 3.4, h: 0.5 }, { x: 4.6, y: 3, w: 3.6, h: 0.5 }, { x: -2.6, y: 3.4, w: 0.5, h: 2 }, { x: 5.6, y: -2.6, w: 0.5, h: 2.4 }],
  [{ x: -5, y: 3.6, w: 1.8, h: 0.5 }, { x: -5, y: -3.6, w: 1.8, h: 0.5 }, { x: 0.6, y: 0, w: 0.5, h: 2.8 }, { x: 6.2, y: 3.4, w: 2, h: 0.5 }, { x: 6.2, y: -3.4, w: 2, h: 0.5 }],
  [{ x: -4.6, y: 0, w: 1.1, h: 1.1 }, { x: 0.4, y: -4.2, w: 1.1, h: 1.1 }, { x: 0.4, y: 3.9, w: 1.1, h: 1.1 }, { x: 5.4, y: -0.4, w: 0.5, h: 3.2 }, { x: 9.2, y: 4.4, w: 1, h: 0.5 }],
];

/** Ruch, którym mocuje się część. */
export type Task = 'turn' | 'hit' | 'wires' | 'pull' | 'pump';
export type PartType = { key: string; size: 0 | 1 | 2; task: Task };

/** Części. Numer w tej liście to numer części wszędzie indziej. */
export const PARTS = [
  { key: 'wheel', size: 2, task: 'pump' },
  { key: 'radiator', size: 2, task: 'pull' },
  { key: 'exhaust', size: 2, task: 'hit' },
  { key: 'chimney', size: 2, task: 'hit' },
  { key: 'lid', size: 2, task: 'turn' },
  { key: 'barrel', size: 2, task: 'hit' },
  { key: 'track', size: 2, task: 'pull' },
  { key: 'hatch', size: 2, task: 'turn' },
  { key: 'piston', size: 1, task: 'hit' },
  { key: 'battery', size: 1, task: 'wires' },
  { key: 'steering', size: 1, task: 'turn' },
  { key: 'lamp', size: 1, task: 'wires' },
  { key: 'ladle', size: 1, task: 'hit' },
  { key: 'radio', size: 1, task: 'wires' },
  { key: 'plug', size: 0, task: 'turn' },
  { key: 'belt', size: 0, task: 'pull' },
  { key: 'bolt', size: 0, task: 'turn' },
] as const satisfies readonly PartType[];

export type PartKey = (typeof PARTS)[number]['key'];
const id = (key: PartKey): number => PARTS.findIndex((p) => p.key === key);

/** Miejsce na część. `x` w bok, `y` od środka pojazdu do przodu, `z` w górę. */
export type SlotSpot = { type: number; x: number; y: number; z: number };
const at = (key: PartKey, x: number, y: number, z: number): SlotSpot => ({ type: id(key), x, y, z });

/** Połowa szerokości i długości każdego pojazdu. */
export const CAR = { w: 0.95, l: 1.9 };

/** Pojazdy. Każdy ma trzy duże, trzy średnie i dwie małe części. */
export const VEHICLES: readonly { key: 'jeep' | 'kitchen' | 'tank'; slots: readonly SlotSpot[] }[] = [
  {
    key: 'jeep',
    slots: [
      at('wheel', 0.88, 1.15, 0.42), at('radiator', 0, 1.82, 0.72), at('exhaust', -0.95, -1.2, 0.34),
      at('piston', 0.32, 1.3, 0.92), at('battery', -0.38, 1.35, 0.9), at('steering', -0.4, 0.1, 1.12),
      at('plug', 0.62, 0.95, 0.94), at('belt', -0.05, 1.05, 0.95),
    ],
  },
  {
    key: 'kitchen',
    slots: [
      at('wheel', -0.88, 1.15, 0.42), at('chimney', 0.55, -1.25, 1.55), at('lid', -0.25, -0.75, 1.32),
      at('battery', 0.4, 1.35, 0.9), at('lamp', -0.55, 1.86, 0.78), at('ladle', 0.98, -0.3, 1.05),
      at('bolt', -0.98, -1.3, 0.72), at('belt', -0.05, 1.2, 0.95),
    ],
  },
  {
    key: 'tank',
    slots: [
      at('barrel', 0, 1.2, 1.28), at('track', -0.92, 0.35, 0.45), at('hatch', 0.35, -0.35, 1.55),
      at('piston', 0.3, -1.55, 0.98), at('radio', -0.62, -0.65, 1.22), at('steering', 0.55, 1.55, 0.98),
      at('plug', -0.3, -1.65, 0.98), at('bolt', 0.98, 0.35, 0.72),
    ],
  },
];
export const SLOTS = 8;

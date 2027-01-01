import { CAR } from './parts.ts';

/** Hala remontowa. Środek ma współrzędne 0, 0. Stanowiska stoją w dwóch rzędach, przodem do środka. */
export const HALL = { w: 13.5, h: 9.6 } as const;
/** Gdy graczy jest więcej niż stanowisk, obok stoi druga taka sama hala, o tyle metrów dalej. Nie da się przejść z jednej do drugiej. */
export const NEXT_HALL = 60;
export const hallsFor = (players: number): number => Math.ceil(players / 8);
/** W której hali jest ten punkt i o ile metrów jest ona przesunięta. */
export const hallAt = (x: number): number => (x > NEXT_HALL / 2 ? 1 : 0);
export const shiftAt = (x: number): number => hallAt(x) * NEXT_HALL;

export type Bay = { x: number; y: number; side: -1 | 1; inner: boolean };
/** Stanowiska, po osiem w każdej hali. Wewnętrzne są bliżej sterty, więc w drugiej rundzie zamieniają się z zewnętrznymi. */
export const BAYS: readonly Bay[] = [0, NEXT_HALL].flatMap((shift) => ([-1, 1] as const).flatMap((side) => [-9, -3, 3, 9].map((x) => ({ x: x + shift, y: side * 6.4, side, inner: Math.abs(x) < 6 }))));
export const bayHall = (bay: number): number => bay >> 3;

/** Sterta złomu na środku. */
export const HEAP = { x: 0, y: 0, r: 1.65 } as const;

export type Box = { x: number; y: number; w: number; h: number };
/** Stoły po bokach sterty i regały pod ścianami. Połowy boków. */
export const TABLES: readonly Box[] = [{ x: -6.3, y: 0, w: 1.35, h: 0.55 }, { x: 6.3, y: 0, w: 1.35, h: 0.55 }];
export const SHELVES: readonly Box[] = [{ x: -13.1, y: 0, w: 0.4, h: 2.3 }, { x: 13.1, y: 0, w: 0.4, h: 2.3 }];
export const TABLE_Z = 0.88;
export const SHELF_Z = 0.98;

export const carBox = (bay: Bay): Box => ({ x: bay.x, y: bay.y, w: CAR.w, h: CAR.l });

/** Gdzie na początku leżą części: dookoła sterty, na stołach, pod nimi i na regałach. Po obu stronach tak samo. */
export const SPOTS: readonly { x: number; y: number; z: number }[] = [
  ...[[2.3, 0.5], [2.1, -1.1], [1.2, 2.1], [0.3, -2.4], [3.1, 1.7], [3.3, -1.9]].flatMap(([x, y]) => [{ x: x!, y: y!, z: 0 }, { x: -x!, y: -y!, z: 0 }]),
  ...[[5.4, 0.2], [6.3, -0.2], [7.2, 0.15]].flatMap(([x, y]) => [{ x: x!, y: y!, z: TABLE_Z }, { x: -x!, y: -y!, z: TABLE_Z }]),
  ...[[4.4, 0.9], [8.4, -0.7], [6.0, 1.4], [6.9, -1.5], [9.9, 1.6], [10.1, -1.9]].flatMap(([x, y]) => [{ x: x!, y: y!, z: 0 }, { x: -x!, y: -y!, z: 0 }]),
  ...[-1.8, -0.9, 0, 0.9, 1.8].flatMap((y) => [{ x: 12.95, y, z: SHELF_Z }, { x: -12.95, y: -y, z: SHELF_Z }]),
];

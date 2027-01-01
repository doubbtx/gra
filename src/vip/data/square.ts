import type { Vec } from '../../sim/types.ts';

/** Ulica z rondem, na którym minister przecina wstęgę. Wszystko jest w metrach, środek ronda to zero, a `h` to ściany kamienic. */
export const SQUARE = { w: 27, h: 13.5 };

/** `tall` mówi, jak wysoko zatrzymuje kule. */
export type Post = Vec & { r: number; tall?: number };

/** Środek ronda. Kule zatrzymuje dopiero pomnik, a nie klomb. */
export const ISLAND: Post = { x: 0, y: 0, r: 4.5 };
export const MONUMENT: Post = { x: 0, y: 0, r: 1.25, tall: 5 };
export const LAMPS: readonly Post[] = [[-12.5, -3.6], [12.5, -3.6], [-12.5, 3.6], [12.5, 3.6]].map(([x, y]) => ({ x: x!, y: y!, r: 0.28 }));
/** Orkiestra i budka z kiełbasą. */
export const BAND: Post = { x: 20.5, y: -10.4, r: 2.1, tall: 2 };
export const GRILL: Post = { x: -20.5, y: 10.8, r: 1.6, tall: 3 };
/** Kiosk z gazetami i cukiernia na kółkach, w której ludzie kupują torty dla ministra. */
export const KIOSK: Post = { x: 20.5, y: 10.6, r: 1.7, tall: 2.6 };
export const BAKERY: Post = { x: -20.5, y: -10.6, r: 1.9, tall: 2.8 };

export const POSTS: readonly Post[] = [ISLAND, ...LAMPS, BAND, GRILL, KIOSK, BAKERY];
/** Co zatrzymuje kule. */
export const COVER: readonly Post[] = [MONUMENT, BAND, GRILL, KIOSK, BAKERY];

/** Kamienica: `side` -1 to strona północna, a 1 południowa. `x` to środek, a brama jest na środku. */
export type House = { side: -1 | 1; x: number; half: number; roof: number };
const row = (side: -1 | 1, roofs: readonly number[]): House[] => roofs.map((roof, i) => ({ side, x: -20.25 + i * 13.5, half: 5.75, roof }));
export const HOUSES: readonly House[] = [...row(-1, [9.9, 11.1, 9.9, 10.5]), ...row(1, [10.5, 9.9, 11.1, 9.9])];

/** Okno, które da się otworzyć. `z` to podłoga pokoju. */
export type Window = { house: number; x: number; z: number };
const FLOORS = [3.6, 6.7] as const;
export const WINDOWS: readonly Window[] = HOUSES.flatMap(({ x }, house) => [-1, 1].map((s, i) => ({ house, x: x + s * 2.9, z: FLOORS[(house + i) % 2]! })));
/** Strzelec klęczy pół metra za ścianą, oko ma tyle nad podłogą, a lufę wystawia za okiennice. */
export const SILL = { depth: 0.45, out: 0.75, eye: 1.45, low: 0.75, high: 1.9 };
export const windowSpot = (index: number): Vec & { z: number; side: -1 | 1 } => {
  const w = WINDOWS[index]!;
  const { side } = HOUSES[w.house]!;
  return { x: w.x, y: side * (SQUARE.h + SILL.depth), z: w.z, side };
};

/** Po dachach chodzi się wzdłuż całej strony, bo między kamienicami leżą kładki. */
export const ROOF = { from: 0.6, to: 3.2, eye: 1.62 };
export function roofAt(side: number, x: number): number {
  const row = HOUSES.filter((h) => h.side === side);
  for (let i = 0; i < row.length; i++) {
    const h = row[i]!;
    if (x <= h.x + h.half) {
      const last = row[i - 1];
      if (x >= h.x - h.half || !last) return h.roof;
      const t = (x - last.x - last.half) / (h.x - h.half - last.x - last.half);
      return last.roof + (h.roof - last.roof) * t;
    }
  }
  return row.at(-1)!.roof;
}

/**
 * Trasy ministra od limuzyny do wstęgi. Każda ma bliźniaczkę odbitą w górę i w dół, z tym samym początkiem i końcem:
 * zamachowcy widzą obie, a obstawa wie, która jest prawdziwa. Może się też odbić w lewo i w prawo, więc wychodzi ich dwanaście.
 */
export const ROUTES: readonly (readonly (readonly [x: number, y: number])[])[] = [
  [[-24, 0], [-18.5, 1], [-13.5, 7.6], [-4, 9.4], [5, 7.4], [11.5, 8.4], [17.5, 3.4], [23, 0]],
  [[-24, 0], [-17, 3.6], [-13, 10.2], [-6.5, 8], [0, 6.6], [7, 10.4], [15.5, 7.4], [18, 1], [23, 0]],
  [[-24, 0], [-17.5, 4.2], [-10, 8.2], [-7, 1.5], [-6.4, -4.8], [-1, -8.4], [8, -9], [15.5, -6.6], [18.5, -1], [23, 0]],
];

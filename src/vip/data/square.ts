import type { Vec } from '../../sim/types.ts';
import { MANY, TICKS_PER_SECOND } from './rules.ts';

/** Ulica z rondem, na którym minister przecina wstęgę. Wszystko jest w metrach, środek ronda to zero, a `h` to ściany kamienic. Jak długa jest ulica, mówi `Street`. */
export const SQUARE = { h: 13.5 };

/** `tall` mówi, jak wysoko zatrzymuje kule. */
export type Post = Vec & { r: number; tall?: number };

/** Środek ronda. Kule zatrzymuje dopiero pomnik, a nie klomb. */
export const ISLAND: Post = { x: 0, y: 0, r: 4.5 };
export const MONUMENT: Post = { x: 0, y: 0, r: 1.25, tall: 5 };
/** Kamienica: `side` -1 to strona północna, a 1 południowa. `x` to środek, a brama jest na środku. */
export type House = { side: -1 | 1; x: number; half: number; roof: number };
/** Co tyle metrów stoi następna kamienica. */
const PITCH = 13.5;
const row = (side: -1 | 1, roofs: readonly number[]): House[] => roofs.map((roof, i) => ({ side, x: (i - (roofs.length - 1) / 2) * PITCH, half: 5.75, roof }));

/** Okno, które da się otworzyć. `z` to podłoga pokoju. */
export type Window = { house: number; x: number; z: number };
const FLOORS = [3.6, 6.7] as const;
/** Strzelec klęczy pół metra za ścianą, oko ma tyle nad podłogą, a lufę wystawia za okiennice. */
export const SILL = { depth: 0.45, out: 0.75, eye: 1.45, low: 0.75, high: 1.9 };
export const windowSpot = (street: Street, index: number): Vec & { z: number; side: -1 | 1 } => {
  const w = street.windows[index]!;
  const { side } = street.houses[w.house]!;
  return { x: w.x, y: side * (SQUARE.h + SILL.depth), z: w.z, side };
};

/** Po dachach chodzi się wzdłuż całej strony, bo między kamienicami leżą kładki. */
export const ROOF = { from: 0.6, to: 3.2, eye: 1.62 };
export function roofAt(street: Street, side: number, x: number): number {
  const row = street.houses.filter((h) => h.side === side);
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
const ROUTES: readonly (readonly (readonly [x: number, y: number])[])[] = [
  [[-24, 0], [-18.5, 1], [-13.5, 7.6], [-4, 9.4], [5, 7.4], [11.5, 8.4], [17.5, 3.4], [23, 0]],
  [[-24, 0], [-17, 3.6], [-13, 10.2], [-6.5, 8], [0, 6.6], [7, 10.4], [15.5, 7.4], [18, 1], [23, 0]],
  [[-24, 0], [-17.5, 4.2], [-10, 8.2], [-7, 1.5], [-6.4, -4.8], [-1, -8.4], [8, -9], [15.5, -6.6], [18.5, -1], [23, 0]],
];

/** Jedna długość ulicy. Druga, dla dużej grupy, to ta sama rozciągnięta wzdłuż, z kamienicą więcej po każdej stronie. */
export type Street = {
  /** Od środka ronda do końca ulicy. */
  w: number;
  houses: readonly House[];
  windows: readonly Window[];
  lamps: readonly Post[];
  /** Orkiestra i budka z kiełbasą. */
  band: Post;
  grill: Post;
  /** Kiosk z gazetami i cukiernia na kółkach, w której ludzie kupują torty dla ministra. */
  kiosk: Post;
  bakery: Post;
  /** Na co się wpada i co zatrzymuje kule. */
  posts: readonly Post[];
  cover: readonly Post[];
  routes: typeof ROUTES;
  /** Ilu jest przechodniów. */
  people: number;
  /** Najdłużej tyle trwa spacer. Zwykle minister dochodzi wcześniej. */
  playTicks: number;
};

function makeStreet(north: readonly number[], south: readonly number[], people: number, seconds: number): Street {
  const w = (north.length * PITCH) / 2;
  // Ulica z czterema kamienicami ma 54 metry i od niej liczą się wszystkie miejsca.
  const by = w / 27;
  const houses = [...row(-1, north), ...row(1, south)];
  const windows = houses.flatMap(({ x }, house) => [-1, 1].map((s, i) => ({ house, x: x + s * 2.9, z: FLOORS[(house + i) % 2]! })));
  const lamps = [[-12.5, -3.6], [12.5, -3.6], [-12.5, 3.6], [12.5, 3.6]].map(([x, y]): Post => ({ x: x! * by, y: y!, r: 0.28 }));
  const band = { x: 20.5 * by, y: -10.4, r: 2.1, tall: 2 };
  const grill = { x: -20.5 * by, y: 10.8, r: 1.6, tall: 3 };
  const kiosk = { x: 20.5 * by, y: 10.6, r: 1.7, tall: 2.6 };
  const bakery = { x: -20.5 * by, y: -10.6, r: 1.9, tall: 2.8 };
  return {
    w, houses, windows, lamps, band, grill, kiosk, bakery, people,
    posts: [ISLAND, ...lamps, band, grill, kiosk, bakery],
    cover: [MONUMENT, band, grill, kiosk, bakery],
    routes: ROUTES.map((route) => route.map(([x, y]) => [x * by, y] as const)),
    playTicks: seconds * TICKS_PER_SECOND,
  };
}

/** Zwykła ulica i dłuższa, dla dużej grupy. */
export const STREETS: readonly [Street, Street] = [
  makeStreet([9.9, 11.1, 9.9, 10.5], [10.5, 9.9, 11.1, 9.9], 60, 80),
  makeStreet([9.9, 11.1, 9.9, 10.5, 9.9], [10.5, 9.9, 11.1, 9.9, 11.1], 80, 95),
];
/** Każda trasa jest na cztery sposoby. Numery od tej liczby w górę leżą na dłuższej ulicy, więc z numeru trasy wiadomo też, która to ulica. */
export const ROUTE_COUNT = ROUTES.length * 4;
export const firstRoute = (players: number): number => (players >= MANY ? ROUTE_COUNT : 0);
export const streetOf = (state: { routes: readonly number[] }): Street => STREETS[state.routes[0]! >= ROUTE_COUNT ? 1 : 0];

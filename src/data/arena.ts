import type { Arena, Solid, Vec } from '../sim/types.ts';

const BAGS = { kind: 'rect', look: 'sandbags', height: 104 } as const;
const FENCE = { kind: 'rect', look: 'fence', height: 104 } as const;
const CRATES = { kind: 'rect', look: 'crates', height: 42 } as const;
const COUNTER = { kind: 'rect', look: 'counter', height: 42 } as const;
const TRUCK = { kind: 'rect', look: 'truck', height: 112 } as const;
const BOOTH = { kind: 'disc', look: 'booth', r: 27, height: 118 } as const;
/** Ściana budynku jest wyższa niż mur na placu: dopiero spory stos czapek wystaje. */
const WALL = { kind: 'rect', look: 'wall', height: 136 } as const;
/** Okno to przerwa w ścianie z murkiem na dole. Da się przez nie strzelać, ale nie przejść. */
const SILL = { kind: 'rect', look: 'wall', height: 50 } as const;

const WIDTH = 2400;
const HEIGHT = 1300;
/** Grubość ścian. */
const T = 26;

/** Północno-zachodni budynek. Drugi jest taki sam, tylko obrócony. */
const HOUSE = { x: 330, y: 200, w: 590, h: 370 } as const;
const EAST = HOUSE.x + HOUSE.w;
const SOUTH = HOUSE.y + HOUSE.h;

const house: Solid[] = [
  // Północ: drzwi od strony koszar i okno
  { ...WALL, x: 330, y: 200, w: 60, h: T },
  { ...WALL, x: 510, y: 200, w: 34, h: T },
  { ...SILL, x: 544, y: 200, w: 104, h: T },
  { ...WALL, x: 648, y: 200, w: 272, h: T },
  // Południe: dwa okna i drzwi na plac
  { ...WALL, x: 330, y: SOUTH - T, w: 80, h: T },
  { ...SILL, x: 410, y: SOUTH - T, w: 110, h: T },
  { ...WALL, x: 520, y: SOUTH - T, w: 80, h: T },
  { ...WALL, x: 720, y: SOUTH - T, w: 50, h: T },
  { ...SILL, x: 770, y: SOUTH - T, w: 90, h: T },
  { ...WALL, x: 860, y: SOUTH - T, w: 60, h: T },
  // Zachód: okno
  { ...WALL, x: 330, y: 200 + T, w: T, h: 94 },
  { ...SILL, x: 330, y: 320, w: T, h: 110 },
  { ...WALL, x: 330, y: 430, w: T, h: 114 },
  // Wschód: drzwi
  { ...WALL, x: EAST - T, y: 200 + T, w: T, h: 74 },
  { ...WALL, x: EAST - T, y: 420, w: T, h: 124 },
  // Ścianka działowa z przejściem przy południowej ścianie
  { ...WALL, x: 668, y: 200 + T, w: T, h: 184 },
];

/** Połowa placu. Drugą dostajemy przez obrót o 180 stopni, więc żadna strona nie ma przewagi. */
const half: Solid[] = [
  ...house,
  { ...COUNTER, x: 440, y: 330, w: 150, h: 36 },
  { ...COUNTER, x: 770, y: 300, w: 36, h: 130 },

  // Północny wschód: ciężarówka, gniazdo z worków i mur
  { ...TRUCK, x: 1560, y: 330, w: 250, h: 104 },
  { ...FENCE, x: 1290, y: 96, w: 28, h: 210 },
  { ...BAGS, x: 1960, y: 210, w: 230, h: 28 },
  { ...BAGS, x: 1960, y: 238, w: 28, h: 100 },
  { ...FENCE, x: 2150, y: 440, w: 28, h: 190 },
  { ...CRATES, x: 1580, y: 130, w: 130, h: 34 },
  { ...CRATES, x: 1900, y: 520, w: 120, h: 32 },
  { ...BOOTH, x: 1440, y: 410 },
  { ...BOOTH, x: 1110, y: 130 },

  // Środek
  { ...BAGS, x: 1030, y: 400, w: 150, h: 28 },
  { ...BAGS, x: 1390, y: 520, w: 28, h: 150 },
];

const MONUMENT: Solid = { kind: 'disc', look: 'monument', x: WIDTH / 2, y: HEIGHT / 2, r: 70, height: 150 };

const turn = (at: Vec, w = 0, h = 0): Vec => ({ x: WIDTH - at.x - w, y: HEIGHT - at.y - h });
const turned = (solid: Solid): Solid =>
  // W drugim budynku zamiast stołówki jest magazyn.
  solid.kind === 'disc' ? { ...solid, ...turn(solid) } : { ...solid, ...turn(solid, solid.w, solid.h), look: solid.look === 'counter' ? 'crates' : solid.look };

const spawns: Vec[] = [
  { x: 110, y: 110 },
  { x: 130, y: 640 },
  { x: 500, y: 460 },
  { x: 960, y: 120 },
  { x: 1440, y: 200 },
  { x: 2270, y: 130 },
];

/**
 * Jednostka wojskowa: plac z pomnikiem, a po przekątnej stołówka i magazyn, do których się wchodzi.
 * Mur na placu jest o włos wyższy od generała w jednej czapce: schowasz się za nim, ale stos będzie wystawał.
 */
export const BARRACKS_YARD: Arena = {
  width: WIDTH,
  height: HEIGHT,
  solids: [MONUMENT, ...half, ...half.map(turned)],
  houses: [
    { ...HOUSE, look: 'canteen' },
    { ...HOUSE, ...turn(HOUSE, HOUSE.w, HOUSE.h), look: 'store' },
  ],
  spawns: spawns.flatMap((at) => [at, turn(at)]),
};

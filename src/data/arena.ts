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

/** Drugą połowę areny dostajemy przez obrót o 180 stopni, więc żadna strona nie ma przewagi. */
const both = (width: number, height: number, half: readonly Solid[]): Solid[] => [
  ...half,
  ...half.map((solid) => (solid.kind === 'disc' ? { ...solid, x: width - solid.x, y: height - solid.y } : { ...solid, x: width - solid.x - solid.w, y: height - solid.y - solid.h })),
];

/** Miejsca startu z jednej połowy i te same po obrocie. */
const mirrored = (width: number, height: number, half: readonly (readonly [x: number, y: number])[]): Vec[] => half.flatMap(([x, y]) => [{ x, y }, { x: width - x, y: height - y }]);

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

const turn = (at: Vec, w = 0, h = 0, width = WIDTH, height = HEIGHT): Vec => ({ x: width - at.x - w, y: height - at.y - h });
const turned = (solid: Solid, width = WIDTH, height = HEIGHT): Solid =>
  // W drugim budynku zamiast stołówki jest magazyn.
  solid.kind === 'disc' ? { ...solid, ...turn(solid, 0, 0, width, height) } : { ...solid, ...turn(solid, solid.w, solid.h, width, height), look: solid.look === 'counter' ? 'crates' : solid.look };

const spawns: Vec[] = [
  { x: 110, y: 110 },
  { x: 130, y: 640 },
  { x: 500, y: 460 },
  { x: 960, y: 120 },
  { x: 1440, y: 200 },
  { x: 2270, y: 130 },
  { x: 1060, y: 300 },
  { x: 2060, y: 420 },
];

/**
 * Jednostka wojskowa: plac z pomnikiem, a po przekątnej stołówka i magazyn, do których się wchodzi.
 * Mur na placu jest o włos wyższy od generała w jednej czapce: schowasz się za nim, ale stos będzie wystawał.
 */
export const BARRACKS_YARD: Arena = {
  look: 'yard',
  width: WIDTH,
  height: HEIGHT,
  solids: [MONUMENT, ...half, ...half.map((solid) => turned(solid))],
  houses: [
    { ...HOUSE, look: 'canteen' },
    { ...HOUSE, ...turn(HOUSE, HOUSE.w, HOUSE.h), look: 'store' },
  ],
  spawns: spawns.flatMap((at) => [at, turn(at)]),
};

const STATION_WIDTH = 2600;
const STATION_HEIGHT = 1240;
/** Tory: skąd dokąd stoją wagony. Drugi tor wychodzi z obrotu. */
const TRACK = { y: 350, h: 112 } as const;
const WAGON = { ...TRACK, kind: 'rect', look: 'wagon', height: 150 } as const;

/**
 * Dworzec: trzy długie perony, a między nimi dwa pociągi. Na drugi peron przechodzi się między wagonami,
 * nad platformą da się strzelać, a cysterna i wagony zasłaniają wszystko oprócz stosu czapek.
 */
export const STATION: Arena = {
  look: 'station',
  width: STATION_WIDTH,
  height: STATION_HEIGHT,
  solids: [
    { kind: 'disc', look: 'clock', x: STATION_WIDTH / 2, y: STATION_HEIGHT / 2, r: 44, height: 170 },
    ...both(STATION_WIDTH, STATION_HEIGHT, [
      // Pociąg
      { ...WAGON, x: 130, w: 390 },
      { ...TRACK, kind: 'rect', look: 'flatcar', height: 50, x: 650, w: 350 },
      { ...WAGON, x: 1130, w: 390 },
      { ...TRACK, kind: 'rect', look: 'cistern', height: 128, x: 1650, w: 330 },
      { ...WAGON, x: 2110, w: 360 },
      // Peron przed dworcem
      { ...BOOTH, x: 380, y: 150 },
      { ...BAGS, x: 640, y: 40, w: 28, h: 140 },
      { kind: 'rect', look: 'bench', height: 40, x: 830, y: 170, w: 190, h: 40 },
      { kind: 'disc', look: 'pillar', x: 1180, y: 180, r: 19, height: 190 },
      { ...FENCE, x: 1400, y: 130, w: 28, h: 150 },
      { kind: 'rect', look: 'bench', height: 40, x: 1590, y: 100, w: 190, h: 40 },
      { ...CRATES, x: 1930, y: 190, w: 130, h: 40 },
      { ...BAGS, x: 2220, y: 80, w: 150, h: 28 },
      // Połowa środkowego peronu
      { ...CRATES, x: 180, y: 600, w: 130, h: 40 },
      { kind: 'disc', look: 'pillar', x: 520, y: 560, r: 19, height: 190 },
      { ...FENCE, x: 700, y: 560, w: 28, h: 170 },
      { kind: 'rect', look: 'bench', height: 40, x: 880, y: 640, w: 190, h: 40 },
    ]),
  ],
  spawns: [
    { x: 90, y: 90 }, { x: 540, y: 250 }, { x: 1080, y: 80 }, { x: 1500, y: 260 }, { x: 2120, y: 260 }, { x: 2520, y: 90 },
    { x: 80, y: 520 }, { x: 420, y: 700 }, { x: 1120, y: 530 },
  ].flatMap((at) => [at, { x: STATION_WIDTH - at.x, y: STATION_HEIGHT - at.y }]),
};

const DEPOT_WIDTH = 2060;
const DEPOT_HEIGHT = 1300;
/** Pełny regał zasłania wszystko, a z niskiego ktoś już powynosił górne półki i da się nad nim strzelać. */
const RACK = { kind: 'rect', look: 'rack', height: 148 } as const;
const SHELF = { kind: 'rect', look: 'shelf', height: 50 } as const;
const R = 54;

/** Magazyn: ciasne alejki między regałami, a na środku trochę miejsca na wózki. */
export const DEPOT: Arena = {
  look: 'depot',
  width: DEPOT_WIDTH,
  height: DEPOT_HEIGHT,
  solids: [
    { kind: 'disc', look: 'drums', x: DEPOT_WIDTH / 2, y: DEPOT_HEIGHT / 2, r: 62, height: 112 },
    ...both(DEPOT_WIDTH, DEPOT_HEIGHT, [
      // Pierwszy rząd
      { ...RACK, x: 190, y: 150, w: R, h: 230 },
      { ...SHELF, x: 190, y: 380, w: R, h: 110 },
      { ...RACK, x: 190, y: 490, w: R, h: 130 },
      { ...RACK, x: 190, y: 750, w: R, h: 400 },
      // Drugi rząd
      { ...RACK, x: 400, y: 0, w: R, h: 170 },
      { ...SHELF, x: 400, y: 300, w: R, h: 120 },
      { ...RACK, x: 400, y: 420, w: R, h: 330 },
      { ...SHELF, x: 400, y: 750, w: R, h: 130 },
      { ...RACK, x: 400, y: 1010, w: R, h: 160 },
      // Trzeci rząd
      { ...RACK, x: 610, y: 150, w: R, h: 160 },
      { ...RACK, x: 610, y: 440, w: R, h: 120 },
      { ...SHELF, x: 610, y: 560, w: R, h: 120 },
      { ...RACK, x: 610, y: 680, w: R, h: 150 },
      { ...RACK, x: 610, y: 960, w: R, h: 340 },
      // Środek
      { ...RACK, x: 800, y: 210, w: 200, h: R },
      { ...SHELF, x: 1000, y: 210, w: 130, h: R },
      { kind: 'rect', look: 'forklift', height: 104, x: 830, y: 480, w: 74, h: 130 },
      { ...CRATES, x: 1050, y: 420, w: 130, h: 44 },
      { ...BAGS, x: 790, y: 90, w: 28, h: 120 },
    ]),
  ],
  spawns: [
    { x: 90, y: 90 }, { x: 90, y: 660 }, { x: 320, y: 230 }, { x: 320, y: 1230 }, { x: 530, y: 370 }, { x: 530, y: 900 }, { x: 740, y: 350 }, { x: 960, y: 90 }, { x: 740, y: 900 },
  ].flatMap((at) => [at, { x: DEPOT_WIDTH - at.x, y: DEPOT_HEIGHT - at.y }]),
};

// ——— To samo dla dużej grupy ———

const YARD_W = 3200;
const YARD_H = 1640;
/** Duża jednostka: te same dwa budynki, dalej od siebie, a między nimi drugi plac z ciężarówką. */
const BIG_YARD: Arena = {
  look: 'yard',
  width: YARD_W,
  height: YARD_H,
  solids: [
    { ...MONUMENT, x: YARD_W / 2, y: YARD_H / 2 },
    ...[
      ...house,
      { ...COUNTER, x: 440, y: 330, w: 150, h: 36 },
      { ...COUNTER, x: 770, y: 300, w: 36, h: 130 },
    ].flatMap((solid) => [solid, turned(solid, YARD_W, YARD_H)]),
    ...both(YARD_W, YARD_H, [
      // Środek północy: ciężarówka na drugim placu
      { ...BOOTH, x: 1110, y: 130 },
      { ...BAGS, x: 1030, y: 400, w: 150, h: 28 },
      { ...FENCE, x: 1290, y: 96, w: 28, h: 210 },
      { ...CRATES, x: 1220, y: 600, w: 130, h: 34 },
      { ...TRUCK, x: 1500, y: 230, w: 250, h: 104 },
      { ...BAGS, x: 1450, y: 520, w: 28, h: 150 },
      { ...BOOTH, x: 1730, y: 520 },
      // Północny wschód
      { ...FENCE, x: 1960, y: 96, w: 28, h: 210 },
      { ...BOOTH, x: 2130, y: 420 },
      { ...CRATES, x: 2240, y: 130, w: 130, h: 34 },
      { ...TRUCK, x: 2360, y: 330, w: 250, h: 104 },
      { ...BAGS, x: 2760, y: 210, w: 230, h: 28 },
      { ...BAGS, x: 2760, y: 238, w: 28, h: 100 },
      { ...FENCE, x: 2950, y: 440, w: 28, h: 190 },
      { ...CRATES, x: 2700, y: 560, w: 120, h: 32 },
      { ...BAGS, x: 2230, y: 590, w: 28, h: 150 },
      // Pas między budynkiem a płotem
      { ...BAGS, x: 470, y: 720, w: 150, h: 28 },
      { ...FENCE, x: 820, y: 700, w: 28, h: 190 },
      { ...FENCE, x: 1090, y: 780, w: 170, h: 28 },
      { ...CRATES, x: 180, y: 780, w: 34, h: 130 },
    ]),
  ],
  houses: [
    { ...HOUSE, look: 'canteen' },
    { ...HOUSE, x: YARD_W - HOUSE.x - HOUSE.w, y: YARD_H - HOUSE.y - HOUSE.h, look: 'store' },
  ],
  spawns: mirrored(YARD_W, YARD_H, [[110, 110], [120, 620], [500, 460], [960, 120], [1060, 560], [1440, 130], [1860, 400], [2120, 200], [2500, 560], [3080, 120], [2870, 420], [660, 880]]),
};

const RAILS_W = 3000;
/** Trzy tory i cztery perony. Środkowy tor leży dokładnie w połowie, więc obrót o 180 stopni daje ten sam dworzec. */
const RAILS_H = 1668;
const SECOND = { y: 778, h: 112 } as const;
const BIG_STATION: Arena = {
  look: 'station',
  width: RAILS_W,
  height: RAILS_H,
  solids: both(RAILS_W, RAILS_H, [
    // Pierwszy pociąg. Ostatni stoi na trzecim torze po obrocie.
    { ...WAGON, x: 130, w: 390 },
    { ...TRACK, kind: 'rect', look: 'flatcar', height: 50, x: 640, w: 350 },
    { ...WAGON, x: 1110, w: 330 },
    { ...TRACK, kind: 'rect', look: 'cistern', height: 128, x: 1570, w: 330 },
    { ...WAGON, x: 2020, w: 390 },
    { ...TRACK, kind: 'rect', look: 'flatcar', height: 50, x: 2530, w: 330 },
    // Połowa środkowego pociągu
    { ...WAGON, ...SECOND, x: 150, w: 390 },
    { ...SECOND, kind: 'rect', look: 'flatcar', height: 50, x: 670, w: 270 },
    { ...SECOND, kind: 'rect', look: 'cistern', height: 128, x: 1070, w: 330 },
    // Peron przed dworcem
    { ...BOOTH, x: 380, y: 150 },
    { ...BAGS, x: 640, y: 40, w: 28, h: 140 },
    { kind: 'rect', look: 'bench', height: 40, x: 830, y: 170, w: 190, h: 40 },
    { kind: 'disc', look: 'pillar', x: 1180, y: 180, r: 19, height: 190 },
    { ...FENCE, x: 1400, y: 130, w: 28, h: 150 },
    { kind: 'rect', look: 'bench', height: 40, x: 1590, y: 100, w: 190, h: 40 },
    { ...CRATES, x: 1930, y: 190, w: 130, h: 40 },
    { ...BAGS, x: 2220, y: 80, w: 150, h: 28 },
    { kind: 'disc', look: 'pillar', x: 2520, y: 190, r: 19, height: 190 },
    { kind: 'rect', look: 'bench', height: 40, x: 2660, y: 90, w: 190, h: 40 },
    // Drugi peron
    { ...CRATES, x: 180, y: 600, w: 130, h: 40 },
    { kind: 'disc', look: 'pillar', x: 520, y: 560, r: 19, height: 190 },
    { ...FENCE, x: 700, y: 540, w: 28, h: 170 },
    { kind: 'rect', look: 'bench', height: 40, x: 880, y: 640, w: 190, h: 40 },
    { ...BOOTH, x: 1240, y: 600 },
    { kind: 'disc', look: 'clock', x: RAILS_W / 2, y: 620, r: 44, height: 170 },
    { ...BAGS, x: 1740, y: 550, w: 28, h: 140 },
    { kind: 'rect', look: 'bench', height: 40, x: 1930, y: 590, w: 190, h: 40 },
    { kind: 'disc', look: 'pillar', x: 2270, y: 620, r: 19, height: 190 },
    { ...CRATES, x: 2420, y: 590, w: 130, h: 40 },
    { ...FENCE, x: 2700, y: 540, w: 28, h: 170 },
  ]),
  spawns: mirrored(RAILS_W, RAILS_H, [[90, 90], [540, 250], [1080, 80], [1500, 250], [2080, 80], [2440, 280], [2920, 90], [80, 520], [420, 700], [1120, 530], [1640, 700], [2120, 700], [2880, 640]]),
};

const STORE_W = 2900;
const STORE_H = 1600;
/** Duży magazyn: pięć rzędów regałów z każdej strony zamiast trzech. */
const BIG_DEPOT: Arena = {
  look: 'depot',
  width: STORE_W,
  height: STORE_H,
  solids: [
    { kind: 'disc', look: 'drums', x: STORE_W / 2, y: STORE_H / 2, r: 62, height: 112 },
    ...both(STORE_W, STORE_H, [
      // Pierwszy rząd
      { ...RACK, x: 190, y: 150, w: R, h: 230 },
      { ...SHELF, x: 190, y: 380, w: R, h: 110 },
      { ...RACK, x: 190, y: 490, w: R, h: 130 },
      { ...RACK, x: 190, y: 750, w: R, h: 400 },
      { ...RACK, x: 190, y: 1290, w: R, h: 170 },
      // Drugi rząd
      { ...RACK, x: 400, y: 0, w: R, h: 170 },
      { ...SHELF, x: 400, y: 300, w: R, h: 120 },
      { ...RACK, x: 400, y: 420, w: R, h: 330 },
      { ...SHELF, x: 400, y: 750, w: R, h: 130 },
      { ...RACK, x: 400, y: 1010, w: R, h: 180 },
      { ...RACK, x: 400, y: 1330, w: R, h: 270 },
      // Trzeci rząd
      { ...RACK, x: 610, y: 150, w: R, h: 160 },
      { ...RACK, x: 610, y: 440, w: R, h: 120 },
      { ...SHELF, x: 610, y: 560, w: R, h: 120 },
      { ...RACK, x: 610, y: 680, w: R, h: 150 },
      { ...RACK, x: 610, y: 960, w: R, h: 260 },
      { ...SHELF, x: 610, y: 1220, w: R, h: 130 },
      // Czwarty rząd
      { ...RACK, x: 820, y: 0, w: R, h: 200 },
      { ...RACK, x: 820, y: 330, w: R, h: 230 },
      { ...SHELF, x: 820, y: 560, w: R, h: 120 },
      { ...RACK, x: 820, y: 810, w: R, h: 290 },
      { ...RACK, x: 820, y: 1240, w: R, h: 360 },
      // Piąty rząd
      { ...RACK, x: 1030, y: 130, w: R, h: 200 },
      { ...SHELF, x: 1030, y: 460, w: R, h: 130 },
      { ...RACK, x: 1030, y: 590, w: R, h: 210 },
      { ...RACK, x: 1030, y: 930, w: R, h: 130 },
      { ...SHELF, x: 1030, y: 1060, w: R, h: 120 },
      { ...RACK, x: 1030, y: 1310, w: R, h: 160 },
      // Środek
      { ...RACK, x: 1220, y: 210, w: 200, h: R },
      { ...SHELF, x: 1420, y: 210, w: 130, h: R },
      { kind: 'rect', look: 'forklift', height: 104, x: 1250, y: 560, w: 74, h: 130 },
      { ...CRATES, x: 1480, y: 500, w: 130, h: 44 },
      { ...BAGS, x: 1210, y: 90, w: 28, h: 120 },
    ]),
  ],
  spawns: mirrored(STORE_W, STORE_H, [[90, 90], [90, 660], [320, 230], [320, 1230], [530, 370], [530, 900], [740, 260], [740, 760], [740, 1400], [950, 480], [950, 1000], [1380, 90], [1180, 420]]),
};

/** Od tylu osób gra się na dużej wersji tej samej areny. */
export const CROWD = 9;
/** Ile jest różnych aren. Duże leżą w `ARENAS` zaraz za zwykłymi, w tej samej kolejności. */
export const KINDS = 3;
/** Wszystkie areny. Numer jest w stanie meczu, a losuje go ziarno. */
export const ARENAS: readonly Arena[] = [BARRACKS_YARD, STATION, DEPOT, BIG_YARD, BIG_STATION, BIG_DEPOT];

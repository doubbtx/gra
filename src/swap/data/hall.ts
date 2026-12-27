import type { Hall } from '../sim/types.ts';

/** Sala balowa w kasynie oficerskim: dwa popiersia, dwa stoły, dwa okna bez szyb i kanał dla orkiestry. */
export const BALLROOM: Hall = {
  key: 'ballroom',
  width: 940,
  height: 580,
  pillars: [
    { x: 245, y: 165, r: 27 },
    { x: 695, y: 165, r: 27 },
  ],
  tables: [
    { x: 300, y: 425, r: 40 },
    { x: 640, y: 425, r: 40 },
  ],
  exits: [
    { side: 'left', from: 205, to: 385 },
    { side: 'right', from: 205, to: 385 },
    { side: 'top', from: 325, to: 615 },
  ],
};

const ROOF_SIZE = { width: 840, height: 520 };

/** Dach koszar: komin na środku, dwa gołębniki i żadnych ścian. Spada się z każdej strony, a im mniej się ma serc, tym dalej się leci. */
export const ROOF: Hall = {
  key: 'roof',
  open: true,
  shove: [0, 9, 5, 2],
  ...ROOF_SIZE,
  pillars: [{ x: 420, y: 260, r: 34 }],
  tables: [
    { x: 205, y: 170, r: 36 },
    { x: 635, y: 350, r: 36 },
  ],
  exits: [
    { side: 'left', from: -60, to: ROOF_SIZE.height + 60 },
    { side: 'right', from: -60, to: ROOF_SIZE.height + 60 },
    { side: 'top', from: -60, to: ROOF_SIZE.width + 60 },
    { side: 'bottom', from: -60, to: ROOF_SIZE.width + 60 },
  ],
};

/** Stan pamięta numer z tej listy. */
export const HALLS: readonly Hall[] = [BALLROOM, ROOF];

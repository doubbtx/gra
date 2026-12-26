import type { Hall } from '../sim/types.ts';

/** Sala balowa w kasynie oficerskim: dwa popiersia, dwa stoły, dwa okna bez szyb i kanał dla orkiestry. */
export const BALLROOM: Hall = {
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
  spots: [
    { x: 470, y: 290 },
    { x: 120, y: 110 },
    { x: 820, y: 480 },
    { x: 820, y: 110 },
    { x: 120, y: 480 },
    { x: 470, y: 500 },
  ],
};

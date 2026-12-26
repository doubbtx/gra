import type { Hall } from '../sim/types.ts';

/** Sala balowa w kasynie oficerskim: cztery popiersia na cokołach, reszta to parkiet. */
export const BALLROOM: Hall = {
  width: 940,
  height: 580,
  pillars: [
    { x: 262, y: 180, r: 27 },
    { x: 678, y: 180, r: 27 },
    { x: 262, y: 400, r: 27 },
    { x: 678, y: 400, r: 27 },
  ],
  chairs: [
    { x: 470, y: 120 },
    { x: 470, y: 460 },
    { x: 150, y: 290 },
    { x: 790, y: 290 },
    { x: 470, y: 290 },
  ],
};

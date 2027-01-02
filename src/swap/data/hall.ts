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

/** Ta sama sala, tylko większa. Filary i stoły mają te same rozmiary, stoją tylko dalej od siebie. */
const wider = (hall: Hall, by: number): Hall => {
  const move = <T extends { x: number; y: number }>(list: readonly T[]): T[] => list.map((at) => ({ ...at, x: Math.round(at.x * by), y: Math.round(at.y * by) }));
  return {
    ...hall,
    width: Math.round(hall.width * by),
    height: Math.round(hall.height * by),
    pillars: move(hall.pillars),
    tables: move(hall.tables),
    // Dach jest otwarty z każdej strony, a okna sali zostają tej samej szerokości, tylko w nowym miejscu.
    exits: hall.exits.map((exit) => {
      if (hall.open) return { ...exit, to: Math.round((exit.to - 60) * by) + 60 };
      const shift = Math.round(((exit.from + exit.to) / 2) * (by - 1));
      return { ...exit, from: exit.from + shift, to: exit.to + shift };
    }),
  };
};

/** Od tylu graczy bije się w większej sali, a od tylu w jeszcze większej. */
export const CROWD = 9;
export const PACKED = 13;
/** Stan pamięta numer z tej listy. Dalsze pary to te same dwie sale dla dużej i dla bardzo dużej grupy. */
export const HALLS: readonly Hall[] = [BALLROOM, ROOF, wider(BALLROOM, 1.3), wider(ROOF, 1.3), wider(BALLROOM, 1.45), wider(ROOF, 1.5)];

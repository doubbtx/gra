import type { Arena } from '../sim/types.ts';

const WALL = { kind: 'rect', look: 'wall', height: 104 } as const;
const PLANTER = { kind: 'rect', look: 'planter', height: 42 } as const;
const TOPIARY = { kind: 'disc', look: 'topiary', r: 27, height: 118 } as const;

/**
 * Ogród pałacowy. Układ wygląda tak samo po obróceniu o 180 stopni, więc żadna strona nie ma przewagi.
 * Mur jest o włos wyższy od generała w jednej czapce: schowasz się za nim, ale stos będzie wystawał.
 */
export const PALACE_GARDEN: Arena = {
  width: 1600,
  height: 880,
  solids: [
    { kind: 'disc', look: 'monument', x: 800, y: 440, r: 70, height: 150 },

    { ...WALL, x: 330, y: 226, w: 240, h: 28 },
    { ...WALL, x: 542, y: 254, w: 28, h: 84 },
    { ...WALL, x: 1030, y: 626, w: 240, h: 28 },
    { ...WALL, x: 1030, y: 542, w: 28, h: 84 },

    { ...WALL, x: 1030, y: 226, w: 240, h: 28 },
    { ...WALL, x: 1030, y: 254, w: 28, h: 84 },
    { ...WALL, x: 330, y: 626, w: 240, h: 28 },
    { ...WALL, x: 542, y: 542, w: 28, h: 84 },

    { ...WALL, x: 786, y: 96, w: 28, h: 170 },
    { ...WALL, x: 786, y: 614, w: 28, h: 170 },
    { ...WALL, x: 196, y: 350, w: 28, h: 180 },
    { ...WALL, x: 1376, y: 350, w: 28, h: 180 },

    { ...PLANTER, x: 86, y: 618, w: 120, h: 32 },
    { ...PLANTER, x: 1394, y: 230, w: 120, h: 32 },
    { ...PLANTER, x: 1130, y: 424, w: 130, h: 32 },
    { ...PLANTER, x: 340, y: 424, w: 130, h: 32 },

    { ...TOPIARY, x: 450, y: 104 },
    { ...TOPIARY, x: 1150, y: 776 },
    { ...TOPIARY, x: 1150, y: 104 },
    { ...TOPIARY, x: 450, y: 776 },
  ],
  spawns: [
    { x: 90, y: 100 },
    { x: 1510, y: 780 },
    { x: 1510, y: 100 },
    { x: 90, y: 780 },
    { x: 110, y: 440 },
    { x: 1490, y: 440 },
    { x: 660, y: 90 },
    { x: 940, y: 790 },
  ],
};

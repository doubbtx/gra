import type { Arena } from '../sim/types.ts';

const BAGS = { kind: 'rect', look: 'sandbags', height: 104 } as const;
const FENCE = { kind: 'rect', look: 'fence', height: 104 } as const;
const CRATES = { kind: 'rect', look: 'crates', height: 42 } as const;
const BOOTH = { kind: 'disc', look: 'booth', r: 27, height: 118 } as const;

/**
 * Plac w jednostce wojskowej. Układ wygląda tak samo po obróceniu o 180 stopni, więc żadna strona nie ma przewagi.
 * Mur jest o włos wyższy od generała w jednej czapce: schowasz się za nim, ale stos będzie wystawał.
 */
export const BARRACKS_YARD: Arena = {
  width: 1600,
  height: 880,
  solids: [
    { kind: 'disc', look: 'monument', x: 800, y: 440, r: 70, height: 150 },

    { ...BAGS, x: 330, y: 226, w: 240, h: 28 },
    { ...BAGS, x: 542, y: 254, w: 28, h: 84 },
    { ...BAGS, x: 1030, y: 626, w: 240, h: 28 },
    { ...BAGS, x: 1030, y: 542, w: 28, h: 84 },

    { ...BAGS, x: 1030, y: 226, w: 240, h: 28 },
    { ...BAGS, x: 1030, y: 254, w: 28, h: 84 },
    { ...BAGS, x: 330, y: 626, w: 240, h: 28 },
    { ...BAGS, x: 542, y: 542, w: 28, h: 84 },

    { ...FENCE, x: 786, y: 96, w: 28, h: 170 },
    { ...FENCE, x: 786, y: 614, w: 28, h: 170 },
    { ...FENCE, x: 196, y: 350, w: 28, h: 180 },
    { ...FENCE, x: 1376, y: 350, w: 28, h: 180 },

    { ...CRATES, x: 86, y: 618, w: 120, h: 32 },
    { ...CRATES, x: 1394, y: 230, w: 120, h: 32 },
    { ...CRATES, x: 1130, y: 424, w: 130, h: 32 },
    { ...CRATES, x: 340, y: 424, w: 130, h: 32 },

    { ...BOOTH, x: 450, y: 104 },
    { ...BOOTH, x: 1150, y: 776 },
    { ...BOOTH, x: 1150, y: 104 },
    { ...BOOTH, x: 450, y: 776 },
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

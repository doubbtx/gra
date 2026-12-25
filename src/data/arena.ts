import type { Arena } from '../sim/types.ts';

/** Ogród pałacowy. Układ wygląda tak samo po obróceniu o 180 stopni, więc żadna strona nie ma przewagi. */
export const PALACE_GARDEN: Arena = {
  width: 1600,
  height: 880,
  solids: [
    { kind: 'disc', look: 'fountain', x: 800, y: 440, r: 78 },

    { kind: 'rect', look: 'balustrade', x: 330, y: 226, w: 240, h: 28 },
    { kind: 'rect', look: 'balustrade', x: 1030, y: 226, w: 240, h: 28 },
    { kind: 'rect', look: 'balustrade', x: 330, y: 626, w: 240, h: 28 },
    { kind: 'rect', look: 'balustrade', x: 1030, y: 626, w: 240, h: 28 },
    { kind: 'rect', look: 'balustrade', x: 786, y: 112, w: 28, h: 150 },
    { kind: 'rect', look: 'balustrade', x: 786, y: 618, w: 28, h: 150 },
    { kind: 'rect', look: 'balustrade', x: 196, y: 370, w: 28, h: 140 },
    { kind: 'rect', look: 'balustrade', x: 1376, y: 370, w: 28, h: 140 },

    { kind: 'disc', look: 'topiary', x: 530, y: 440, r: 27 },
    { kind: 'disc', look: 'topiary', x: 1070, y: 440, r: 27 },
    { kind: 'disc', look: 'topiary', x: 450, y: 104, r: 27 },
    { kind: 'disc', look: 'topiary', x: 1150, y: 104, r: 27 },
    { kind: 'disc', look: 'topiary', x: 450, y: 776, r: 27 },
    { kind: 'disc', look: 'topiary', x: 1150, y: 776, r: 27 },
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

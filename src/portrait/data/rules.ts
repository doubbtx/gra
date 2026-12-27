/** Liczby, którymi stroi się grę. Czas w tickach, 60 na sekundę. */
export const TICKS_PER_SECOND = 60;

/** Rzeczy, które da się podmienić na portrecie, w kolejności od głowy do stóp. Ich numery trafiają do stanu. */
export const PARTS = ['hat', 'moustache', 'nose', 'face', 'uniform', 'front', 'back', 'feet'] as const;
export type Part = (typeof PARTS)[number];

/**
 * Z czego się wybiera. To te same rzeczy, co w przebieralni, ale kolory są tylko takie, których nie da się pomylić.
 * Numer na liście trafia do stanu.
 */
export const THINGS: Readonly<Record<Part, readonly string[]>> = {
  hat: ['ushanka', 'hussar', 'chef', 'beret', 'garrison', 'hardhat', 'sidecap', 'rogatywka', 'pot', 'newspaper', 'cone', 'tophat', 'crown', 'propeller', 'highland', 'viking', 'duck'],
  moustache: ['handlebar', 'walrus', 'pencil', 'sideburns', 'beard', 'goatee', 'dangling', 'none'],
  nose: ['bulb', 'long', 'snub', 'red', 'hook', 'carrot'],
  face: ['none', 'glasses', 'monocle', 'patch', 'cigar', 'shades', 'pipe', 'plaster', 'rose'],
  uniform: ['#b23a34', '#e8862a', '#e3c12f', '#2f8f50', '#1c97a3', '#2f5fc4', '#7d55a6', '#dd5f9d', '#a06c35', '#2b2a33'],
  front: ['sash', 'medals', 'apron', 'vest', 'ammo', 'tie', 'plain'],
  back: ['none', 'wings', 'cape', 'pack', 'radio', 'guitar', 'rug', 'jet'],
  feet: ['boots', 'slippers', 'wellies', 'sandals', 'flippers', 'skates', 'barefoot'],
};

type Round = {
  /** O te rzeczy pyta zawsze, a o `more` innych losuje. */
  always: readonly Part[];
  more: number;
  /** Ile rzeczy leży w każdej szufladzie do wyboru, jeśli tyle ich jest. */
  options: number;
  spies: 1 | 2;
  /** Jak długo widać szpiega. */
  showTicks: number;
  buildTicks: number;
  /** Ile razy liczą się punkty z tej rundy. */
  worth: number;
};

export const RULES = {
  maxPlayers: 8,
  countdownTicks: 3 * TICKS_PER_SECOND,
  /** Tyle ticków przy pustej bramie, zanim szpieg wybiegnie. Mieści się w tym zapowiedź rundy. */
  readyTicks: 100,
  rounds: [
    { always: ['hat', 'uniform'], more: 1, options: 4, spies: 1, showTicks: 3 * TICKS_PER_SECOND, buildTicks: 18 * TICKS_PER_SECOND, worth: 1 },
    { always: ['hat', 'moustache', 'uniform'], more: 2, options: 4, spies: 1, showTicks: 3 * TICKS_PER_SECOND, buildTicks: 22 * TICKS_PER_SECOND, worth: 1 },
    { always: ['hat', 'moustache', 'uniform'], more: 3, options: 5, spies: 1, showTicks: 3 * TICKS_PER_SECOND, buildTicks: 25 * TICKS_PER_SECOND, worth: 1 },
    { always: PARTS, more: 0, options: 5, spies: 1, showTicks: 3 * TICKS_PER_SECOND, buildTicks: 30 * TICKS_PER_SECOND, worth: 1 },
    { always: ['hat', 'moustache', 'uniform'], more: 2, options: 5, spies: 2, showTicks: 4.5 * TICKS_PER_SECOND, buildTicks: 25 * TICKS_PER_SECOND, worth: 2 },
  ] as readonly Round[],

  /** Punkt za każdą zgodną rzecz. Kto ma komplet, dostaje premię według tego, który oddał. */
  bonus: [3, 2, 1],

  /** Kto dostał podmianę, tego przez tyle ticków nikt inny nie ruszy, a w całej rundzie najwyżej tyle razy. Bez tego wszystko spadałoby na najwolniejszego. */
  shieldTicks: 1.5 * TICKS_PER_SECOND,
  swaps: 2,

  /** Okazanie: chwila na spojrzenie, potem jedna rzecz po drugiej, a na końcu czas na śmiech. */
  reveal: { open: 100, each: 40, after: 190 },

  /** Niewyraźne zdjęcie ze sklepu: tyle ticków się wywołuje, zanim da się oddać portret. */
  photoTicks: 9 * TICKS_PER_SECOND,
} as const;

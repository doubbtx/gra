import type { Track } from '../sim/types.ts';

/** Zimowy poligon, 80 na 8 pól. Biegnie się w prawo, w stronę rosnących kolumn, a na końcu stoi wieża. To, co jest po drodze, układa co partię `sim/build.ts`. */
export const RANGE = {
  cell: 100,
  cols: 80,
  rows: 8,
  startX: 90,
  finishX: 7100,
  tower: { x: 7300, y: 50, w: 600, h: 700 },
} as const satisfies Partial<Track>;

/**
 * Odcinki, z których układa się tor.
 * `mine`, `logs` i `balls` to same pułapki na równym torze, a `ice` ma za sobą rów.
 * `doors`: mur dzieli tor. Po jednej stronie droga jest odśnieżona, ale z zapadniami, a po drugiej bezpieczna, ale w kopnym śniegu.
 * `bridge`: rozpadlina z mostem. Wieża może go zawalić i wtedy zostaje jeden klocek.
 * `stones`: przepaść, przez którą skacze się po klockach. Szerokie z palet może zrzucić wieża.
 * `hops`: trzy rowy jeden za drugim i kocioł w środku.
 * `beams`: dwie wąskie belki z zakrętem nad przepaścią i kocioł w połowie.
 */
export type Section = 'mine' | 'ice' | 'doors' | 'logs' | 'balls' | 'bridge' | 'stones' | 'hops' | 'beams';

/** Ile kolumn zajmuje odcinek. */
export const SECTION_COLS: Record<Section, number> = { mine: 4, ice: 4, doors: 8, logs: 10, balls: 4, bridge: 3, stones: 7, hops: 5, beams: 6 };

export const LAYOUT = {
  /** Między tymi kolumnami leżą odcinki. */
  from: 6,
  to: 70,
  /** Tyle równego toru zostaje między odcinkami na rozbieg. */
  rest: 2,
  /** To jest na każdym torze. Przed każdym takim odcinkiem stoi chorągiewka. */
  always: ['stones', 'hops', 'beams'],
  /** Z tego dobiera się resztę, dopóki jest miejsce. */
  pool: ['mine', 'ice', 'balls', 'doors', 'logs', 'bridge', 'mine', 'doors'],
  /** O tyle procent rzadziej się dobiega, gdy na torze stoi taki odcinek. Zmierzone na botach. To, co jest zawsze, nie robi różnicy. */
  hard: { mine: 5, ice: 15, balls: 3, doors: 9, logs: 7, bridge: 14, stones: 0, hops: 0, beams: 0 },
  /** Suma z całego toru ma się zmieścić między tymi liczbami, żeby każdy tor był podobnie trudny. */
  hardness: [29, 42],
  /** Karabin stoi między tymi miejscami, w jednostkach toru. */
  gun: [3500, 6600],
  /** Bok pojedynczego klocka i szerokość belki, w polach. */
  stone: 0.8,
  beam: 0.7,
} as const satisfies { always: readonly Section[]; pool: readonly Section[]; hard: Record<Section, number>; [key: string]: unknown };

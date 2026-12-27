/** Kolory magazynu broni: zielona farba olejna, skrzynie i jedna lampa nad stołem. */
export const LOOK = {
  wall: '#5d7058',
  dado: '#3f5344',
  floor: ['#8a7a63', '#7f705a', '#93836b'],
  seam: '#4d4437',
  table: ['#9c6a3e', '#8f5f36', '#a87446'],
  edge: '#5a3a22',
  wood: '#a0683a',
  woodDark: '#6e4425',
  crate: ['#8f7a4c', '#7d6b42', '#9c875a'],
  steel: '#a9b4bd',
  iron: '#525c66',
  dark: '#2e333a',
  brass: '#e8b23f',
  copper: '#c9673a',
  cloth: '#8c9468',
  clothDark: '#6d7550',
  red: '#cf3a35',
  white: '#f5efe2',
  green: '#5f7d45',
  glove: '#f3eadb',
  rubber: '#e8742c',
  lamp: '#ffe9b0',
  smoke: ['#6b6a68', '#8b8985', '#55534f'],
} as const;

/** Okrągły stół w metrach: gdzie stoją generałowie, jak szeroki jest blat i w jakiej odległości od środka leży cudza robota. */
export const TABLE = { ring: 3.4, radius: 2.8, top: 0.88, bench: 2.2 } as const;

/** Płachta przed graczem, w centymetrach. Środek jest w (0, 0), `y` rośnie w stronę rywali. */
export const BENCH = {
  width: 164,
  height: 46,
  gun: { x: 3, y: 7 },
  bullet: { x: 68, y: -17 },
  /** Miejsca na części: sześć pod bronią i cztery po prawej. Po lewej leży instrukcja. */
  places: [
    { x: -41, y: -15.5 }, { x: -24, y: -15.5 }, { x: -7, y: -15.5 }, { x: 10, y: -15.5 }, { x: 27, y: -15.5 }, { x: 45, y: -16 },
    { x: 49, y: 13 }, { x: 68, y: 13 }, { x: 49, y: -2 }, { x: 68, y: -2 },
  ],
  /** Części na płachcie są trochę mniejsze niż te w ręku i w broni. */
  small: 0.8,
} as const;

/** Połowa korpusu i gniazda z czterech stron, licząc od jego środka: przód, góra, tył i spód. */
export const BODY = { w: 8, h: 4.5 } as const;
export const SOCKETS = [{ x: -BODY.w, y: 0.6 }, { x: 0, y: BODY.h }, { x: BODY.w, y: 0.4 }, { x: -3, y: -BODY.h }] as const;
/** W którą stronę od korpusu odchodzą części z każdej strony. */
export const WAYS = [{ x: -1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }] as const;

/** Ile ekranu, w pikselach, zajmuje na dole płachta. */
export const benchHeight = (width: number, height: number): number => Math.round(Math.min(height * 0.55, (width * BENCH.height) / BENCH.width));

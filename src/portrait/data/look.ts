/** Kolory bramy nocą i ściany z portretami. */
export const LOOK = {
  night: '#1b2140',
  dusk: '#3a3a66',
  star: '#dfe6ff',
  plaster: ['#8d8a92', '#96929a', '#85828b'],
  brick: ['#9a5a48', '#a86450', '#8c5041'],
  coping: '#6d6a74',
  ground: ['#6c6a72', '#75727a', '#64626b'],
  kerb: '#a9a5a4',
  steel: '#5b6272',
  wire: '#a4a9b6',
  red: '#c8323c',
  white: '#f2ece0',
  dark: '#2b2932',
  lamp: '#ffd98a',
  beam: '#fff2c8',

  /** Izba tradycji: olejna lamperia do połowy ściany, a wyżej krem. */
  oil: '#5f7f74',
  oilLine: '#c9a24a',
  wall: '#d8cbb0',
  parquet: ['#8a5a38', '#96643f', '#7e5132'],
  gold: '#dba236',
  goldDark: '#a8741f',
  canvas: '#cfc6b4',
  curtain: ['#7d1f2c', '#8c2533', '#6e1a26'],
  crate: '#a37a4a',
} as const;

/** Tyle z biegu szpiega to wbieganie, stanie w świetle i ucieczka. */
export const RUN = { stop: 0.3, go: 0.74, far: 8.5, apart: 1.25 } as const;

/** Manekin, na którym wisi to, czego jeszcze nie wybrano, i reszta wyglądu, o którą gra nie pyta. */
export const BLANK = { uniform: '#b9b0a2', trim: '#f0e6d6', hair: '#4a3020' } as const;

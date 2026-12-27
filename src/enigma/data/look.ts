/** Kolory schronu szyfrantów: beton, mosiądz i zielone światło lampek. */
export const LOOK = {
  wall: '#4d6664',
  slab: ['#58736f', '#516b68', '#5f7b76'],
  seam: '#3a4f4e',
  floor: ['#7b8078', '#727770', '#848a81'],
  pipe: '#c98a3c',
  pipeDark: '#8f5f2b',
  steel: '#9fb0ad',
  dark: '#2b3436',
  wood: ['#8a5532', '#7c4a2b'],
  desk: ['#a77a4c', '#9b7045'],
  deskDark: '#5f4029',
  brass: '#e0b04c',
  paper: '#f7f1e3',
  red: '#d13b3f',
  green: '#7ddc6a',
  gold: '#ffc64a',
  off: '#3f4a4a',
  nose: '#dd7a58',
  smoke: ['#5b5f5e', '#747977', '#494d4c'],
} as const;

/** Po jednym kolorze na klawisz. Litera i tak jest zawsze widoczna. */
export const KEY_COLORS: readonly string[] = ['#d8433c', '#2f6fc4', '#f2b52c', '#43964a', '#7c4bb0', '#ec7a27', '#2aa7a4', '#e07fb0'];

/** Rząd biurek: odstęp i jak bardzo się wygina, w metrach. */
export const ROW = { gap: 1.52, bend: 0.03 } as const;
export const DESK = { top: 0.86, width: 1.26, at: 0.72 } as const;

/** Ile miejsca na ekranie zajmuje własna maszyna na dole i taśmy z próbami u góry, w pikselach. */
export const deskHeight = (height: number): number => (height > 700 ? 236 : 178);
export const tapeHeight = (height: number): number => (height > 700 ? 208 : 146);

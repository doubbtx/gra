/** Kolory bunkra: beton, zielona lamperia i jedna żarówka. */
export const LOOK = {
  wall: '#8d8f86',
  wallDark: '#75786f',
  dado: '#4c5f4d',
  trim: '#c9a13f',
  floor: '#55574f',
  bench: '#7d5637',
  benchDark: '#5b3d28',
  desk: '#9a653b',
  deskDark: '#6f4627',
  mat: '#3f6a55',
  dark: '#262a2c',
  case: '#7d9150',
  caseLight: '#7f9450',
  caseDark: '#5a6b39',
  back: '#3b433c',
  steel: '#a9b4bd',
  steelDark: '#6b7680',
  gun: '#3f4650',
  brass: '#e2ad3d',
  cream: '#f3e8d2',
  white: '#fbf6ea',
  ink: '#241f2b',
  red: '#c93a2e',
  redDark: '#8f241d',
  green: '#4fae5a',
  gold: '#ffbf3a',
  off: '#4b4a52',
  smoke: ['#7b7874', '#94908a', '#605d5c'],
} as const;

/** Kolory kabli, gałek i lampek, w kolejności z `texts.ts`. Każdy kabel ma też inne paski: `ring` to ich kolor, a `rings` liczba. */
export const COLOR = [
  { color: '#d5352b', ring: '#d5352b', rings: 0 },
  { color: '#2f6fd0', ring: '#ffffff', rings: 3 },
  { color: '#f2c02e', ring: '#241f2b', rings: 7 },
  { color: '#f4f1e8', ring: '#b9b4aa', rings: 1 },
] as const;

/** Bomba w metrach: szerokość boku, wysokość i okno na klapkę. Środek bomby to zero. */
export const BOX = { w: 2, h: 1.5, window: { w: 1.66, h: 0.94, y: 0.2, deep: 0.16 }, strip: { h: 0.28, y: -0.5 } } as const;

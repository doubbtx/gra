/** Kolory i światło letniego poligonu o zachodzie słońca. */
export const LOOK = {
  dirt: ['#a07a58', '#99734f', '#a6805c'],
  rut: '#87633f',
  /** Tarka na krawędzi drogi, na przemian. */
  curb: ['#c32633', '#f1e8d8'],
  grass: ['#8f9a49', '#87923f', '#97a14f'],
  field: '#7e8c40',
  bank: ['#6f5a3a', '#7a6340', '#665235'],
  bankTop: '#8b9448',
  mud: '#3d2a1f',
  mudRim: '#5c4230',
  soup: '#a8b23c',
  pea: '#6f8f2a',
  army: ['#5a6442', '#4d5738', '#68724c'],
  wood: ['#8a6848', '#7a5a3c', '#94714d'],
  dark: '#2b2932',
  steel: '#7b808c',
  red: '#c32633',
  white: '#f1e8d8',
  gold: '#ffbf3a',
  fire: ['#ff7a2a', '#ffb347', '#ff5722'],
  /** Dym spod kół i licznik punktów, dla każdego mnożnika od 1 do 5. Po kolorze dymu widać, kto ma dużo do stracenia. */
  combo: ['#f3ece0', '#62cdff', '#ffb02e', '#ff6bd6', '#ff5240'],
  leaf: ['#4f6b34', '#5b7a3a', '#6c8238', '#a5803a'],
  sun: '#ffc98a',
  skyTop: '#5a6fae',
  skyMid: '#e59a86',
  /** Kolor nieba tuż nad ziemią. Taka sama jest mgła, więc horyzont nie ma krawędzi. */
  haze: '#f0b28a',
} as const;

/** Kamera za pojazdem: ile metrów za nim, jak wysoko i jak daleko przed niego patrzy. Kąt widzenia rośnie z prędkością i z rozpędem po haku. */
export const CHASE = { back: 8.6, up: 5.1, ahead: 7, aim: 0.8, fov: 62, fast: 9, boost: 9 } as const;

/** Jak wygląda okolica trasy. Kolejność jest ta sama co w `COURSES`. */
export type Place = {
  dirt: readonly string[];
  rut: string;
  grass: readonly string[];
  field: string;
  patches: readonly string[];
  bank: readonly string[];
  bankTop: string;
  hills: readonly string[];
  /** Ściany urwiska i dno pod wodą. */
  rock: readonly string[];
  bed: string;
  /** Jak głęboka jest przepaść, jak daleko sięga i na jakiej wysokości stoi w niej woda. Null to sucho. */
  deep: number;
  wide: number;
  water: number | null;
  sea: string;
  skyTop: string;
  skyMid: string;
  haze: string;
};

const HOME: Place = {
  dirt: LOOK.dirt, rut: LOOK.rut, grass: LOOK.grass, field: LOOK.field, patches: ['#8c9646', '#6f7f39', '#a39a4d', '#87703f'], bank: LOOK.bank, bankTop: LOOK.bankTop, hills: ['#8d6a63', '#9a7468', '#7d6163'],
  rock: ['#9b7a52', '#8c6c46', '#a8855a'], bed: '#4a3a2a', deep: 9, wide: 30, water: -6.6, sea: '#5b5138', skyTop: LOOK.skyTop, skyMid: LOOK.skyMid, haze: LOOK.haze,
};

export const PLACES: readonly Place[] = [
  HOME,
  // Żwirownia: jasny piach i zielona woda na dnie.
  { ...HOME, dirt: ['#b89a6c', '#af9063', '#c0a375'], rut: '#9a7d52', grass: ['#a9a05c', '#a1964f', '#b3a968'], field: '#9c944f', patches: ['#b6a566', '#8f8a45', '#c4b077', '#a98f58'], bank: ['#a08050', '#ab8a58', '#957546'], bankTop: '#b8a866', rock: ['#c7a56c', '#b8955d', '#d2b27a'], bed: '#4f7a6c', deep: 11, wide: 60, water: -7.4, sea: '#2f9a94' },
  // Groble: woda prawie pod samą drogą.
  { ...HOME, dirt: ['#94765a', '#8b6d52', '#9c7f62'], rut: '#775b43', grass: ['#6f8f47', '#67863f', '#79994f'], field: '#64803c', patches: ['#74913f', '#5a7535', '#86994a', '#6e7f3c'], bank: ['#665a3c', '#706343', '#5d5236'], bankTop: '#76923f', hills: ['#6c6a86', '#77738e', '#5f5f7b'], rock: ['#6f5c45', '#7b674e', '#64533d'], bed: '#26465e', deep: 7, wide: 90, water: -2.4, sea: '#3d7ba3', skyTop: '#46609f', skyMid: '#c98fa0', haze: '#eebfa6' },
  // Serpentyna: sucho, skały i bardzo daleko na dół.
  { ...HOME, dirt: ['#9a6d56', '#91644e', '#a3765e'], rut: '#7d543f', grass: ['#8b8652', '#837d49', '#958f5b'], field: '#7d7946', patches: ['#8d8650', '#706c3d', '#9a8a58', '#80674a'], bank: ['#7b5746', '#855f4d', '#704e3e'], bankTop: '#8e8751', hills: ['#8f5f55', '#a06d5f', '#7c5450'], rock: ['#96695a', '#875c4f', '#a67767'], bed: '#5a3d35', deep: 17, wide: 34, water: null, skyTop: '#5d6bb0', skyMid: '#ee9a78', haze: '#f5b487' },
  // Zjazd: wysokie góry, szara skała i chłodne powietrze.
  { ...HOME, dirt: ['#9c8468', '#937b60', '#a58d71'], rut: '#7e6850', grass: ['#7d9a4c', '#749144', '#88a456'], field: '#718e46', patches: ['#83a052', '#64803d', '#8f9a5a', '#7b7a56'], bank: ['#7a7266', '#847c70', '#6f675c'], bankTop: '#84a052', hills: ['#8b94a8', '#9aa4b6', '#7a8398'], rock: ['#8f8a86', '#827d7a', '#9d9893'], bed: '#4b5058', deep: 13, wide: 26, water: null, skyTop: '#4a70b8', skyMid: '#a9c0dd', haze: '#e3d9cc' },
];

import type { PartKey } from './track.ts';

/** Kolory zjazdu: górska łąka w pełnym słońcu, a w drugim biegu późne popołudnie. */
export const LOOK = {
  dark: '#2b2932',
  ink: '#241f2b',
  red: '#d2342f',
  white: '#fbf3e2',
  gold: '#ffbf3a',
  steel: '#a9b2bd',
  iron: '#575d68',
  wood: ['#a9743f', '#935f33', '#bd8850'],
  army: ['#66713f', '#576235', '#76814b'],
  canvas: '#8a8d57',
  enamel: '#f6f1e6',
  brass: '#dfa53c',
  plush: '#a82f3f',
  sofa: '#3f8790',
  cabbage: '#9cc25a',
  hay: ['#e5bd55', '#cf9f3f'],
  rock: ['#9a948c', '#857f79', '#aaa49b'],
  leaf: ['#3f7040', '#4c8147', '#5f9150', '#86a04a'],
  soil: '#6b4b34',
  pit: '#2f2226',
  fire: ['#fff1b0', '#ffb02e', '#ff6a22'],
  smoke: ['#efe9dd', '#cfc7bb', '#a9a29a'],
  flesh: '#e9a98a',
} as const;

/** Kolory okolicy: droga, pobocze, zbocze niżej i wyżej, skała. */
export type Place = { road: readonly [string, string]; verge: string; near: string; far: string; rock: string; trees: number; built?: 'town' | 'tents' | 'rocks' };
const HILL: Place = { road: ['#cdb48b', '#c2a87e'], verge: '#8fb454', near: '#7fa84c', far: '#6b9745', rock: '#9b9389', trees: 1 };
export const PLACES: Record<PartKey, Place> = {
  start: { ...HILL, trees: 0.7 },
  meadow: { ...HILL, verge: '#a3c05a', near: '#95b851', far: '#7fa84c', trees: 0.35 },
  gates: { ...HILL, road: ['#a8a49c', '#9b978f'], trees: 0.7 },
  bends: { ...HILL, road: ['#c0ab8d', '#b49f81'], near: '#7d9a52', far: '#8b8f78', trees: 1.3 },
  fork: { ...HILL, trees: 1 },
  column: { ...HILL, road: ['#a59f95', '#999389'], verge: '#a5a866', near: '#979d5b', far: '#808d52', trees: 0.3, built: 'tents' },
  bridge: { ...HILL, near: '#7b9950', far: '#8a8f78', trees: 1.1 },
  cows: { ...HILL, verge: '#9cc45a', near: '#8dbb52', far: '#76a649', trees: 0.3 },
  train: { ...HILL, trees: 0.6 },
  market: { ...HILL, road: ['#b3a79b', '#a5998d'], verge: '#b9ab96', near: '#a8a07e', far: '#7f9a54', trees: 0.15, built: 'town' },
  tunnel: { ...HILL, road: ['#8d8a88', '#827f7d'], verge: '#8d8a84', near: '#86827b', far: '#6f8a4c', trees: 0.9 },
  quarry: { ...HILL, road: ['#dcc79e', '#d0ba90'], verge: '#cfb98c', near: '#c9b183', far: '#b59d73', rock: '#c0a77c', trees: 0.12, built: 'rocks' },
  goal: { ...HILL, trees: 0.5 },
};

/** Światło w kolejnych biegach. */
export type Mood = { top: string; middle: string; haze: string; sun: string; power: number; from: readonly [number, number, number]; above: string; below: string; fill: number; peaks: readonly [string, string, string] };
export const MOODS: readonly Mood[] = [
  { top: '#3f8fd6', middle: '#9fd3ee', haze: '#d9ecec', sun: '#fff3d6', power: 2.7, from: [-10, 17, 8], above: '#e5f3ff', below: '#8d8a5a', fill: 1.5, peaks: ['#8fa9bd', '#a8bfce', '#f6fafc'] },
  { top: '#5c5fa8', middle: '#f0a56f', haze: '#ffd3a0', sun: '#ffd09a', power: 2.6, from: [13, 10, 7], above: '#ffe3cf', below: '#7b6450', fill: 1.35, peaks: ['#8d7193', '#b08a98', '#ffe6cf'] },
];

/** Kamera za generałem: ile metrów za nim, jak wysoko i na co patrzy. Z prędkością kadr się rozszerza. */
export const CHASE = { back: 8.4, up: 4.7, ahead: 9, aim: 1.1, fov: 60, fast: 13 } as const;

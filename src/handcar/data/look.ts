/** Kolory Drezyny: boczna linia na prowincji, rdza, węgiel i pociąg z namalowaną paszczą. */
export const LOOK = {
  dark: '#2b2932',
  ink: '#241f2b',
  red: '#d2342f',
  white: '#fbf3e2',
  gold: '#ffbf3a',
  green: '#4f9a3d',
  steel: '#a9b2bd',
  iron: '#575d68',
  rust: '#8f5236',
  brass: '#dfa53c',
  wood: ['#a9743f', '#935f33', '#bd8850'],
  tie: '#5d4634',
  gravel: ['#a89c8c', '#998d7e', '#b5a998'],
  army: ['#66713f', '#576235', '#76814b'],
  train: ['#3d4a45', '#2f3a37', '#55655d'],
  mouth: '#7d1f24',
  hay: ['#e5bd55', '#cf9f3f'],
  rock: ['#9a948c', '#857f79', '#aaa49b'],
  leaf: ['#3f7040', '#4c8147', '#5f9150', '#86a04a'],
  flesh: '#e9a98a',
  skin: '#f0b48c',
  coal: '#26232b',
  smoke: ['#efe9dd', '#cfc7bb', '#a9a29a'],
  fire: ['#fff1b0', '#ffb02e', '#ff6a22'],
} as const;

/** Co rośnie i stoi przy torach. Zmienia się co kawałek trasy. */
export type Place = { verge: string; near: string; far: string; trees: number; built?: 'town' | 'rocks' | 'field' };
export const PLACES: readonly Place[] = [
  { verge: '#a3b455', near: '#93ad4c', far: '#7c9f49', trees: 0.35, built: 'field' },
  { verge: '#7f9a4c', near: '#6f9146', far: '#5d8342', trees: 1.5 },
  { verge: '#b4a88f', near: '#a7a077', far: '#84984f', trees: 0.15, built: 'town' },
  { verge: '#a79c78', near: '#9a9a62', far: '#7f8f52', trees: 0.35, built: 'rocks' },
];
/** Ile metrów ma jeden kawałek okolicy. */
export const PLACE_LONG = 165;

/** Światło w kolejnych rundach: przedpołudnie, zachód słońca i świt. */
export type Mood = { top: string; middle: string; haze: string; sun: string; power: number; from: readonly [number, number, number]; above: string; below: string; fill: number; peaks: readonly [string, string, string] };
export const MOODS: readonly Mood[] = [
  { top: '#3f8fd6', middle: '#9fd3ee', haze: '#d9ecec', sun: '#fff3d6', power: 2.6, from: [-12, 17, 6], above: '#e5f3ff', below: '#8d8a5a', fill: 1.5, peaks: ['#8fa9bd', '#a8bfce', '#f6fafc'] },
  { top: '#5c5fa8', middle: '#f0a56f', haze: '#ffd3a0', sun: '#ffd09a', power: 2.5, from: [14, 11, 5], above: '#ffe3cf', below: '#7b6450', fill: 1.35, peaks: ['#8d7193', '#b08a98', '#ffe6cf'] },
  { top: '#6a8fb8', middle: '#e8c9c0', haze: '#f2e2d2', sun: '#ffe2c0', power: 2.4, from: [-14, 10, -6], above: '#eef0fa', below: '#86805f', fill: 1.45, peaks: ['#93a3b8', '#b3b9c6', '#fbf1ea'] },
];

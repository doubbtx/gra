/** Ogródki działkowe w lipcowe południe. */
export const LOOK = {
  skyTop: '#3f8fd4',
  skyMid: '#a8d8ee',
  haze: '#f3ecd0',
  sun: '#fff1cf',
  alley: '#d2bd90',
  gravel: ['#c0a97b', '#dfcda4', '#a8946c'],
  /** Każda działka ma swoją trawę, w jasne i ciemne pasy po kosiarce. */
  grass: [['#7fb347', '#74a63f'], ['#8dbb4c', '#82ae44'], ['#6fa84c', '#659c43'], ['#97b64a', '#8caa42']],
  outside: '#8aa653',
  soil: '#7a5638',
  soilDark: '#644529',
  leaf: ['#4f8a3a', '#5f9a44', '#3f7a35'],
  trunk: '#75543a',
  apple: '#d8303c',
  cabbage: ['#a9cf6a', '#93bd5a'],
  tomato: '#e2452f',
  flowers: ['#ff6f91', '#ffd23f', '#f7eedf', '#b06be0'],
  walls: ['#c98a4b', '#7fb0a8', '#e3c06a', '#b8604a', '#8ea6c4', '#d9a3a0'],
  roofs: ['#a83e34', '#5a4a52', '#3f6b52', '#7a4a34'],
  fences: ['#f7eedf', '#8a5a3a', '#5f9a6a', '#d9b04a', '#6f8fc0', '#c96a5a'],
  brick: '#b5583f',
  wood: '#a5764a',
  woodDark: '#7a5433',
  concrete: '#bdb6a8',
  concreteDark: '#a39c8f',
  water: '#59c1e0',
  glass: '#bfe6e2',
  steel: '#8b919d',
  dark: '#2b2932',
  white: '#f7eedf',
  red: '#d8303c',
  gold: '#ffbf3a',
  smoke: '#5b555e',
  dust: '#d9c79c',
} as const;

/** Barwy czołgów: farba, dodatki i kolor na mapce. Wszystkie odcinają się od trawy. */
export const PAINTS = [
  { name: 'Czerwony', paint: '#cf4436', trim: '#8a2a26', dot: '#ff5a48' },
  { name: 'Niebieski', paint: '#3f7fc8', trim: '#274f85', dot: '#4da3ff' },
  { name: 'Żółty', paint: '#eab033', trim: '#a8741d', dot: '#ffcb3d' },
  { name: 'Fioletowy', paint: '#9058b8', trim: '#5c357c', dot: '#c58bff' },
  { name: 'Pomarańczowy', paint: '#e07a2c', trim: '#94471a', dot: '#ff9a4a' },
  { name: 'Biały', paint: '#e9e4da', trim: '#8f8a80', dot: '#ffffff' },
  { name: 'Różowy', paint: '#e07aa8', trim: '#96426a', dot: '#ff9cc8' },
  { name: 'Czarny', paint: '#4a4652', trim: '#24212a', dot: '#8f8a9c' },
] as const;

/** Kamera za czołgiem, w metrach. Działonowy patrzy z włazu na wysokości `hatch`, trochę w dół, a luneta zwęża obraz do `scope`. */
export const CAMERA = { fov: 62, rush: 74, back: 9.2, up: 5, ahead: 13, look: 1.1, hatch: 3.35, tilt: 0.27, scope: 32 } as const;

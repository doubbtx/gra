/** Kolory okrętu: przecięty kadłub w minii, każdy przedział pomalowany tym, co akurat było w magazynie. */
export const LOOK = {
  sea: ['#1f6f86', '#0c3147'],
  ray: '#8fd8dc',
  sand: '#7d8f6a',
  cut: '#c2452d',
  cutDark: '#8c2c1f',
  hull: '#566a5a',
  hullDark: '#3c4c42',
  rivet: '#7f937f',
  steel: '#b9c4cc',
  iron: '#4a525c',
  brass: '#e0a63a',
  wood: '#b5793f',
  woodDark: '#7d4c28',
  floor: '#6a5a4c',
  red: '#d2342f',
  gold: '#ffbf3a',
  paper: '#f7eedf',
  white: '#fbf6ea',
  ink: '#241f2b',
  water: '#2c93ae',
  surface: '#9be2e6',
  foam: '#e8fbfa',
  cloth: '#8c3a46',
  green: '#4f7d3e',
  drum: '#f0b93a',
  hot: '#ff5a24',
} as const;

/** Ściany kolejnych przedziałów, jasna i ciemna. */
export const WALLS: readonly (readonly [string, string])[] = [
  ['#cfd9b4', '#b4c197'],
  ['#e5cfa6', '#cfb586'],
  ['#b9d3d6', '#9abcc0'],
  ['#e3bdb0', '#cca294'],
  ['#d8c7dd', '#bda9c4'],
  ['#c7cfd6', '#a9b3bc'],
  ['#e6d98f', '#cdbf72'],
  ['#b7d2b8', '#98b99a'],
];

/** Przedział w metrach: wysokość, głębokość i to, jak wysoko są dziury. */
export const ROOM = { tall: 3.1, deep: 2.6, holes: [1.75, 2.35, 1.5, 2.3, 1.6, 2.2] } as const;

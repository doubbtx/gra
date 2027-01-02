import type { SportKey } from './rules.ts';

/** Biedny stadion w letnie popołudnie. */
export const LOOK = {
  sky: { top: '#3f8fd6', middle: '#86c3ea', haze: '#d8ebe2', peaks: ['#7fa98c', '#8fb8c6', '#f4f7f2'] as readonly [string, string, string] },
  grass: '#79ab4c',
  grassDark: '#6a9b42',
  track: '#c25a3c',
  trackDark: '#ab4b31',
  asphalt: '#6c7280',
  asphaltDark: '#5f6573',
  dirt: '#b98f5c',
  line: '#f4f0e4',
  red: '#d8342c',
  redDark: '#a32620',
  white: '#f6f1e4',
  gold: '#ffbf3a',
  goldDark: '#c98a1e',
  silver: '#cfd5de',
  bronze: '#c9783c',
  wood: '#a9763f',
  woodDark: '#7d5430',
  concrete: '#b9b4a8',
  concreteDark: '#98938a',
  steel: '#a9b3c4',
  steelDark: '#5b6478',
  ink: '#241f2b',
  blue: '#2f6fd0',
  water: '#3fb4dc',
  waterDeep: '#1f86b8',
  tile: '#dfeff2',
  tileDark: '#a9d3dc',
  snow: '#f4f8fb',
  snowShade: '#cfe0ea',
  straw: '#e2bd5c',
  strawDark: '#b98c34',
  helmet: '#56713f',
  skin: '#e9b58c',
  crowd: ['#5f7d45', '#6b8a4e', '#55703e', '#7c9458'],
  mat: '#4f7fb8',
  dust: ['#d9b48a', '#c79a6c', '#efe2c8'],
  splash: ['#ffffff', '#bfeaf7', '#7fd2ee'],
  spark: ['#fff6cf', '#ffd84d', '#ffffff'],
  snowdust: ['#ffffff', '#dfeaf2'],
  paper: ['#ffbf3a', '#d8342c', '#ffffff', '#2f6fd0', '#79ab4c'],
} as const;

/** Odległość między torami w metrach, a dla sportów na scenie zero. */
export const LANE: Record<SportKey, number> = { sprint: 1.8, walk: 1.8, horse: 1.75, vault: 2.6, hammer: 3.6, lift: 0, bike: 1.8, ski: 2.6, swim: 2.1, dive: 2.1, ribbon: 0, fence: 0 };
export const INDOOR = (sport: SportKey): boolean => sport === 'swim' || sport === 'dive';
/** Wieża do skoków i skocznia, w metrach. */
export const TOWER = 9;
export const HILL = { start: -50, top: 26, lip: 2.6, slope: 0.62, flat: 84, scale: 0.42, bump: 5 };
/** Dołek na tyczkę jest na końcu rozbiegu, a materac za nim. */
export const PIT = { box: 0.55, mat: 0.75 };
/** W kociołku metry są prawdziwe, tylko obraz jest ściśnięty. */
export const FIELD = 0.55;

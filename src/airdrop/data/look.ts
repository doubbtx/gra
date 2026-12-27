/** Trzy skoki o różnej porze. `deck` to wysokość, na której leżą chmury, a null to czyste niebo. */
export type Weather = { sky: string; haze: string; sun: string; power: number; from: readonly [number, number, number]; fill: string; ground: string; fillPower: number; exposure: number; deck: number | null };

export const WEATHER: readonly Weather[] = [
  { sky: '#8fd0f0', haze: '#cfe6ea', sun: '#fff0cf', power: 3, from: [-60, 120, 50], fill: '#dff0ff', ground: '#8b8a52', fillPower: 1.55, exposure: 1.04, deck: null },
  { sky: '#f4b98f', haze: '#efc6a2', sun: '#ffb066', power: 3.3, from: [-120, 62, 30], fill: '#c5b5ea', ground: '#7c5a4a', fillPower: 1.5, exposure: 1.08, deck: null },
  { sky: '#a9bccb', haze: '#c3d0d6', sun: '#f3f6ff', power: 2, from: [40, 120, 60], fill: '#dfe9f4', ground: '#76805e', fillPower: 1.9, exposure: 1.06, deck: 290 },
];

export const LOOK = {
  fields: ['#a9b44a', '#c9b04c', '#7f9e45', '#dcc66a', '#93a83f', '#b98f4a', '#6d8f42', '#e3d07c', '#8a6f45'],
  meadow: '#93a94c',
  poligon: '#c4a869',
  track: '#a88c55',
  road: '#8d8a88',
  water: '#4b93b5',
  bank: '#b9a56a',
  tree: ['#3f7a3b', '#4e8a3f', '#356b3a', '#5f9546'],
  trunk: '#6b4a34',
  walls: ['#efe3cb', '#e6cfa8', '#dcd8cf', '#e9b99a'],
  roofs: ['#b8492f', '#8f3b2e', '#6f6a70', '#c0653a'],
  army: '#66734a',
  smoke: '#ff7a2e',
  white: '#fbf4e6',
  red: '#d5303a',
  gold: '#ffbf3a',
  ring: '#ff3f6e',
  hole: '#4a3524',
  dirt: '#8d6b42',
} as const;

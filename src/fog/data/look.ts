/** Kolory Artylerii na ślepo: mgła jak mleko, błyski i to, co z mgły wystaje. */
export const LOOK = {
  ink: '#241f2b',
  dark: '#2e2b35',
  red: '#d2342f',
  white: '#fbf3e2',
  gold: '#ffbf3a',
  green: '#5fae46',
  steel: '#8c96a3',
  iron: '#4b515c',
  brass: '#dfa53c',
  wood: ['#a9743f', '#8b5a30', '#c08a50'],
  army: ['#66713f', '#525c31', '#7c8750'],
  grass: ['#86a24a', '#769644', '#98b057', '#6b8b40'],
  dirt: '#7b6242',
  burnt: '#5b4937',
  leaf: ['#3f7040', '#4c8147', '#5f9150', '#86a04a'],
  trunk: '#6a4a30',
  wall: ['#e9d9bb', '#d9c3a0', '#cfd6d8'],
  roof: ['#b5482f', '#93402f', '#6f4a3a'],
  water: '#4f93b4',
  hay: ['#e5bd55', '#cf9f3f'],
  cloth: ['#fbf3e2', '#d2342f'],
  fire: ['#fff6cf', '#ffc24a', '#ff7a2a', '#d8401f'],
  smoke: ['#5b5661', '#8a8490', '#3e3a44'],
} as const;

/** Światło w kolejnych rundach: świt, noc z księżycem i zachód. `glow` to kolor mgły w świetle, `shade` w cieniu. */
export type Mood = { sky: string; sun: string; power: number; from: readonly [number, number, number]; above: string; below: string; fill: number; fog: readonly [string, string, string] };
export const MOODS: readonly Mood[] = [
  { sky: '#cfdcea', sun: '#fff0cf', power: 2.5, from: [-14, 20, 9], above: '#eaf2ff', below: '#a9a5bd', fill: 1.5, fog: ['#eef2f6', '#dfe7f0', '#f7f5f0'] },
  { sky: '#3d4460', sun: '#dbe4ff', power: 1.75, from: [12, 20, -7], above: '#b4bedd', below: '#565a7c', fill: 1.2, fog: ['#b9bdd2', '#a9aec8', '#c9ccdd'] },
  { sky: '#f6d9a8', sun: '#ffdf9e', power: 2.5, from: [16, 13, 6], above: '#fff1dc', below: '#9d8fc0', fill: 1.45, fog: ['#fdf3dc', '#f7e6c8', '#fff8e8'] },
];

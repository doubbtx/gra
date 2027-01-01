/** Pora dnia i kolory każdego placu. Kolejność jak w `YARDS`. */
export type Mood = {
  name: string;
  top: string; low: string; fog: readonly [near: number, far: number];
  sun: string; power: number; from: readonly [x: number, y: number, z: number];
  sky: string; earth: string; fill: number;
  cloud: string; hill: string;
  ground: string; slabs: readonly string[]; dirt: string; line: string; track: string;
  /** Kałuże i zapalone reflektory. */
  wet: boolean; lit: boolean;
};
export const MOODS: readonly Mood[] = [
  {
    name: 'Skup złomu', top: '#4f6fb0', low: '#ffb06e', fog: [90, 250], sun: '#ffc07a', power: 3.5, from: [-62, 40, 30], sky: '#ffdcc0', earth: '#a0674a', fill: 1.75,
    cloud: '#ffc9a3', hill: '#8a5d55', ground: '#a97b5b', slabs: ['#b3876a', '#a87c5f', '#b98f70', '#9f7558'], dirt: '#7d543e', line: '#f4e3c4', track: '#6a4838', wet: false, lit: false,
  },
  {
    name: 'Nocna zmiana', top: '#10173a', low: '#4a4a86', fog: [80, 260], sun: '#dbe4ff', power: 2.9, from: [34, 66, 26], sky: '#a9b6ee', earth: '#5c5272', fill: 2.3,
    cloud: '#3b3f74', hill: '#2c2f5a', ground: '#5d6079', slabs: ['#666a85', '#5b5f78', '#6d718d', '#55586f'], dirt: '#454660', line: '#f2b632', track: '#3a3b52', wet: false, lit: true,
  },
  {
    name: 'Po deszczu', top: '#6b8698', low: '#dfe5dd', fog: [70, 230], sun: '#f3f0df', power: 2.5, from: [40, 60, -30], sky: '#e3eef2', earth: '#6c6a62', fill: 2.1,
    cloud: '#aab7bc', hill: '#6d7f78', ground: '#767a76', slabs: ['#80847f', '#747874', '#898d87', '#6b6f6c'], dirt: '#5a5c58', line: '#f4eee2', track: '#4b4d4c', wet: true, lit: false,
  },
  {
    name: 'Południe', top: '#2f86cf', low: '#cfe9f2', fog: [100, 280], sun: '#fff0cf', power: 3.5, from: [30, 70, 44], sky: '#e6f4ff', earth: '#b08a58', fill: 1.9,
    cloud: '#ffffff', hill: '#9b8a5c', ground: '#c4a273', slabs: ['#cfae80', '#c19f70', '#d6b88c', '#b79566'], dirt: '#98784f', line: '#fbf5e6', track: '#8a6a48', wet: false, lit: false,
  },
];

import type { GunKey } from './guns.ts';

/** Kolory letniej łąki po południu. */
export const LOOK = {
  skyTop: '#4f8fcf',
  skyMid: '#a9d3e6',
  /** Kolor nieba nad samą ziemią. Taka sama jest mgła, więc horyzont nie ma krawędzi. */
  haze: '#e9ecd2',
  sun: '#fff0c4',
  /** Łąka zmienia kolor co kilkadziesiąt metrów. Dzięki temu widać, jak daleko coś stoi. */
  fields: [
    ['#7fa043', '#87a94a', '#779839'],
    ['#a3ae4a', '#abb653', '#9aa542'],
    ['#6f9646', '#779f4e', '#688d3f'],
    ['#c3b45a', '#cbbd64', '#b9a950'],
    ['#7d9c4c', '#85a554', '#749345'],
    ['#b3a856', '#bbb15f', '#a99e4d'],
    ['#6a8d4a', '#729551', '#628442'],
  ],
  bank: ['#8a9c48', '#94a651', '#7f9140'],
  hills: ['#7d9a78', '#92ab8f', '#a9bda9'],
  blade: ['#6f8c34', '#86a03c', '#a8a548', '#5f7f35', '#c6b765'],
  leaf: ['#4d7336', '#5c8440', '#6b9148', '#47693a'],
  trunk: '#6d4e36',
  wood: ['#8a6848', '#7a5a3c', '#a07b54'],
  straw: ['#d9b55f', '#cda64f', '#e3c274'],
  sack: '#b79a6c',
  steel: '#8b919d',
  dark: '#2b2932',
  red: '#d8303c',
  white: '#f7eedf',
  gold: '#ffbf3a',
  skin: '#f0b48c',
  cow: ['#f5efe4', '#3a3038'],
  nose: '#e9a3a0',
  enamel: ['#3f78b8', '#c8463c', '#4b9c78', '#e8e2d2'],
  dust: ['#c4a878', '#a98c5e', '#8ba04c'],
  smoke: ['#f4f1ea', '#e4e2dc', '#d6d5d2'],
} as const;

/** Kąt widzenia gołym okiem, w stopniach, oraz jaką część wysokości pod paskiem z punktami zajmuje luneta. `bar` to wysokość paska. */
export const VIEW = { bare: 25, lens: 0.95, bar: 60 } as const;

/**
 * Luneta każdej broni. `fov` to kąt widzenia w stopniach: im większy, tym słabiej przybliża. `step` to co ile tysięcznych jest kreska.
 * Cyfr nie ma nigdzie, bo ile broń opada, trzeba zobaczyć samemu. `tilt` to o ile radianów krzywo siedzi krzyż, a `glass` barwi szkło.
 */
export type Scope = { fov: number; marks: 'ticks' | 'post' | 'rings' | 'dots'; step: number; tilt: number; ink: string; glass: string; cracked: boolean };
export const SCOPES: Readonly<Record<GunKey, Scope>> = {
  choice: { fov: 3.5, marks: 'ticks', step: 2, tilt: 0, ink: '#17131c', glass: '', cracked: false },
  veteran: { fov: 4.4, marks: 'post', step: 4, tilt: 0, ink: '#2a1a10', glass: 'rgba(150, 96, 24, 0.17)', cracked: false },
  air: { fov: 3.6, marks: 'rings', step: 5, tilt: 0, ink: '#b3202c', glass: '', cracked: false },
  tank: { fov: 3.5, marks: 'dots', step: 2, tilt: 0, ink: '#17131c', glass: 'rgba(70, 120, 90, 0.1)', cracked: false },
  tender: { fov: 3.7, marks: 'ticks', step: 3, tilt: -0.075, ink: '#17131c', glass: 'rgba(190, 210, 120, 0.12)', cracked: true },
};

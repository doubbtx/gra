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

/** Kąt widzenia gołym okiem i w lunecie, w stopniach, oraz jaką część wysokości pod paskiem z punktami zajmuje luneta. `bar` to wysokość paska. */
export const VIEW = { bare: 25, scope: 3.5, lens: 0.95, bar: 60 } as const;

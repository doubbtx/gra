/** Dziedziniec żandarmerii nocą: granat i biel, a świeci tylko tablica. Im wyżej złapane, tym bardziej złoty pas. */
export const LOOK = {
  bands: ['#dc9c35', '#dd7a38', '#d9c8a0'],
  bandEdge: '#33405f',
  gold: '#ffc63a',
  goldDark: '#c98a1e',
  navy: '#24345c',
  navyDark: '#182442',
  white: '#f2f0ea',
  steel: '#a9b3c4',
  steelDark: '#5b6478',
  black: '#1d1b22',
  rubber: '#2b2831',
  grenade: '#54703a',
  grenadeDark: '#364a26',
  extra: '#cf2f2b',
  extraDark: '#8c1c1a',
  lampOn: '#ff5a4a',
  lampOff: '#3a3440',
  blue: '#4da3ff',
  red: '#d8342c',
  wall: ['#3c4670', '#364068', '#424d79'],
  wallDark: '#272f52',
  roof: '#2a3152',
  window: '#ffc963',
  windowOff: '#2f3a60',
  ground: ['#454e72', '#3f486a', '#4c567c'],
  barrel: '#3e7a4a',
  spark: ['#fff6cf', '#ffd84d', '#ffffff'],
  dust: ['#8891ad', '#a5adc4'],
  soot: ['#2b2630', '#4a4450', '#ff8a2e', '#ffd84d'],
} as const;

/** Wymiary stojaka w metrach. Rzeczy wiszą środkiem na `top`, a na podeście leżą na `floor`. */
export type Rig = { rail: number; top: number; floor: number; step: number; half: number };
export const OWN_RIG: Rig = { rail: 4.5, top: 4.02, floor: 0.62, step: 0.66, half: 2.95 };
/** Cudze stojaki są niższe i węższe. */
export const OTHER_RIG: Rig = { rail: 3.35, top: 2.95, floor: 0.6, step: 0.37, half: 1.6 };
/** Wysokość podestu i odległość spadających rzeczy od środka. */
export const DECK = 0.3;
export const FRONT = 0.72;

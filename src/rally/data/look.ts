/** Kolory i światło letniego poligonu o zachodzie słońca. */
export const LOOK = {
  dirt: ['#a07a58', '#99734f', '#a6805c'],
  rut: '#87633f',
  /** Tarka na krawędzi drogi, na przemian. */
  curb: ['#c32633', '#f1e8d8'],
  grass: ['#8f9a49', '#87923f', '#97a14f'],
  field: '#7e8c40',
  bank: ['#6f5a3a', '#7a6340', '#665235'],
  bankTop: '#8b9448',
  mud: '#3d2a1f',
  mudRim: '#5c4230',
  soup: '#a8b23c',
  pea: '#6f8f2a',
  army: ['#5a6442', '#4d5738', '#68724c'],
  wood: ['#8a6848', '#7a5a3c', '#94714d'],
  dark: '#2b2932',
  steel: '#7b808c',
  red: '#c32633',
  white: '#f1e8d8',
  gold: '#ffbf3a',
  fire: ['#ff7a2a', '#ffb347', '#ff5722'],
  /** Dym spod kół i licznik punktów, dla każdego mnożnika od 1 do 5. Po kolorze dymu widać, kto ma dużo do stracenia. */
  combo: ['#f3ece0', '#62cdff', '#ffb02e', '#ff6bd6', '#ff5240'],
  leaf: ['#4f6b34', '#5b7a3a', '#6c8238', '#a5803a'],
  sun: '#ffc98a',
  skyTop: '#5a6fae',
  skyMid: '#e59a86',
  /** Kolor nieba tuż nad ziemią. Taka sama jest mgła, więc horyzont nie ma krawędzi. */
  haze: '#f0b28a',
} as const;

/** Kamera za pojazdem: ile metrów za nim, jak wysoko i jak daleko przed niego patrzy. Kąt widzenia rośnie z prędkością i z rozpędem po haku. */
export const CHASE = { back: 8.6, up: 5.1, ahead: 7, aim: 0.8, fov: 62, fast: 9, boost: 9 } as const;

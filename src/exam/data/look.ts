/** Kolory auli: boazeria, zielona tablica i ławki z czasów, gdy generałowie byli kadetami. */
export const LOOK = {
  wall: '#8d5a3b',
  panel: ['#a2694a', '#96603f', '#ab7452'],
  rail: '#5e3826',
  floor: ['#c69a66', '#ba8d5b', '#d0a673'],
  board: '#2f5a49',
  frame: '#d9a55b',
  desk: ['#d8a766', '#cf9c5a'],
  deskDark: '#7c5330',
  steel: '#a9b0b5',
  paper: '#f7f1e3',
  ink: '#241f2b',
  red: '#c8323c',
  green: '#6fc257',
  gold: '#ffc64a',
  off: '#4a4350',
  sponge: '#f0c74f',
  leaf: ['#4f7d45', '#3f6b3b', '#62904f'],
} as const;

/** Rząd ławek: odstęp i jak bardzo się wygina, w metrach. */
export const ROW = { gap: 1.52, bend: 0.03 } as const;
export const DESK = { top: 0.86, width: 1.24, at: 0.72 } as const;

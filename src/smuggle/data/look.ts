/** Kolory przejścia granicznego: lamperia, lastryko i taśma, która pamięta lepsze czasy. */
export const LOOK = {
  wall: '#e6dcc0',
  dado: '#6f9a86',
  rail: '#3f6354',
  floor: ['#a8a596', '#9f9c8e', '#b1ae9f'],
  steel: '#a9b0b5',
  steelDark: '#6c7479',
  rubber: '#37343d',
  rubberLight: '#4a4652',
  hazard: ['#ffc64a', '#241f2b'],
  wood: '#8a5a36',
  leather: ['#a4673b', '#8f5732', '#b57a49'],
  lining: '#c9405a',
  brass: '#e3b34c',
  paper: '#f7f1e3',
  ink: '#241f2b',
  red: '#c8323c',
  glass: '#cfe6ea',
  bottle: ['#5f9a63', '#4c8752', '#77ad72'],
  socks: ['#d94f4f', '#4d7fc4', '#e8b83c', '#7d5bb0', '#5a9c62'],
  dog: '#a8713f',
  dogDark: '#6d4526',
  leaf: ['#4f7d45', '#3f6b3b', '#62904f'],
} as const;

/** Rząd generałów za taśmą, w metrach. */
export const ROW = { gap: 1.45 } as const;
export const BELT = { top: 0.8, wide: 1.0, at: 0.92 } as const;
/** Skąd wjeżdżają walizki: z tunelu po lewej. */
export const TUNNEL = 2.6;

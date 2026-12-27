/** Kolory przejścia granicznego: lamperia, lastryko i taśma, która pamięta lepsze czasy. */
export const LOOK = {
  wall: '#e6dcc0',
  dado: '#6f9a86',
  rail: '#3f6354',
  floor: ['#a8a596', '#9f9c8e', '#b1ae9f'],
  table: ['#b98a5c', '#b08254', '#c19366'],
  felt: '#4d7566',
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
  leaf: ['#4f7d45', '#3f6b3b', '#62904f'],
} as const;

/** Kolory rzeczy ze stosu, których nie ma nigdzie indziej. */
export const THING = {
  iron: '#4b4a55',
  ironDark: '#2f2d38',
  steel: '#c3cad0',
  army: '#5f7348',
  armyDark: '#47583a',
  blue: '#4d7fc4',
  brown: '#7a4120',
  skin: '#f3c9a5',
  duck: '#ffd23e',
  beak: '#f0762c',
  sausage: '#a8402c',
  sausageDark: '#7d2a1f',
  sole: '#6b5a48',
  plaid: '#3f6f8f',
  cover: '#8f1f2b',
  brine: '#a9bb62',
  pickle: '#5d8a34',
  carp: '#8c9a5e',
  carpDark: '#66733f',
  seat: '#d9a35e',
} as const;

/** Hala: pośrodku monitor, a po bokach generałowie, z przodu i na podeście. W metrach. */
export const HALL = { screen: { w: 5.1, h: 3.4, y: 3.5, z: -1.1 }, machine: 2.5, step: 1.25, near: 3.45, gap: 1.2, front: 0.35, back: -0.95, half: 5.5, tall: 5.4 } as const;
export const BELT = { top: 0.8, wide: 1.16, at: 1.75 } as const;
/** Ile mniejsza jest w hali walizka, którą na stole mierzy się w decymetrach. */
export const SMALL = 0.235;

/** Stół do pakowania, w decymetrach od środka walizki. `y` rośnie w dół ekranu. */
export const DESK = {
  half: { left: -9.25, right: 8.75, top: -4.35, bottom: 4.35 },
  heap: { x: -6.35, y: 0, w: 5.3, h: 8.3, scale: 0.7 },
  bottles: { x: 0, y: -3.05, w: 6.6, h: 1.3, scale: 0.78 },
  screen: { x: 6.05, y: -2.65, w: 4.3, h: 2.87 },
  /** Walizka stoi trochę niżej niż środek stołu. */
  case: { x: 0, y: 0.95 },
} as const;
/** Tyle walizki i jej okolicy widać na monitorze, w decymetrach. */
export const FILM = { w: 7.5, h: 5 } as const;

/** Kolory i światło zimowego poligonu. */
export const LOOK = {
  /** Ubity śnieg na torze, na przemian, żeby było widać pola. */
  track: ['#d6dfeb', '#c2cfe0'],
  /** Świeży śnieg dookoła i czapy na wszystkim, co stoi. */
  snow: '#eef2f8',
  /** Kopny śnieg na torze: bielszy i cieplejszy niż ubity, żeby wolniejszą drogę było widać z daleka. */
  deep: '#fffaf2',
  bank: '#e8eef7',
  concrete: ['#8c8a92', '#989299', '#827f88', '#a09aa0'],
  /** Rów jest z ciemnej ziemi i desek, żeby odcinał się od śniegu. */
  earth: '#33261f',
  planks: ['#5a4231', '#4d382a', '#65493a', '#543c2c'],
  mud: '#1d1a1e',
  /** Woda na dnie przepaści i kra, która po niej pływa. */
  water: '#1f4c6e',
  floe: '#8fb4cf',
  red: '#c32633',
  white: '#f6f7fa',
  ink: '#24272f',
  steel: '#6b707c',
  dark: '#2b2d35',
  wood: ['#7a5a3c', '#8a6848', '#6b4d34', '#94714d'],
  army: ['#4f5a3c', '#5b6745', '#465136'],
  fire: ['#ff7a2a', '#ffb347', '#ff5722'],
  gold: '#ffbf3a',
  ice: '#4fa9dc',
  iceEdge: '#2f78ad',
} as const;

/**
 * Pora dnia w kolejnych biegach: mroźny poranek, południe, zachód i noc przy księżycu. Tor jest wtedy inny, więc ma to być widać od razu.
 * `haze` to niebo tuż nad ziemią i zarazem mgła, więc horyzont nie ma krawędzi. `air` i `ground` to światło z góry i odbite od śniegu.
 */
export const TIMES = [
  { sun: '#ffd6a6', power: 3.7, haze: '#d3dcec', top: '#4c86cc', glow: '#f8d0b8', air: '#a3bcff', ground: '#8f8799', fill: 2.05 },
  { sun: '#fff3dc', power: 4.1, haze: '#dfeaf6', top: '#2f7fd6', glow: '#cfe6fb', air: '#b4d2ff', ground: '#99a0ac', fill: 2 },
  { sun: '#ff9a55', power: 4, haze: '#e6b49c', top: '#54509a', glow: '#ff9d62', air: '#b39bdc', ground: '#a07a78', fill: 1.9 },
  { sun: '#a9c4ff', power: 2.9, haze: '#4d6294', top: '#131f48', glow: '#6b83bd', air: '#7f9cf0', ground: '#4f5a86', fill: 2.15 },
] as const;

/** Skąd świeci słońce, patrząc od środka kadru: nisko, zza pleców biegnących i z lewej. */
export const SUN = { x: -13, y: 17, z: -17 } as const;

/** Kamera za plecami biegnącego: ile metrów za nim, jak wysoko i jak daleko przed niego patrzy. */
export const CHASE = { back: 9, up: 8.7, ahead: 9.2, fov: 59 } as const;

/** Kamera sterującego: z boku toru, więc na ekranie biegnie się w prawo i widać wszystko, co przed biegnącymi. */
export const LEVER = { aside: 13.5, up: 20, ahead: 4.5, fov: 43 } as const;

/** Przelot nad torem w czasie odliczania: od wieży do startu. Wysokość i odległość w metrach, a `land` to część przelotu, po której kamera siada za plecami. */
export const TOUR = { up: 15, back: 13, ahead: 9, fov: 56, land: 0.72 } as const;

/** Widok znad karabinu: ile metrów za nim i jak wysoko, ile metrów ma mieć w kadrze wieża i jak wysoko nad jej podłogą jest środek obrazu. */
export const AIM = { back: 1.5, up: 5.6, high: 10.5, middle: 0.9 } as const;

/** Kamera bójki na wieży: sprzed wieży i z góry, w metrach od przedniej krawędzi i od podłogi. */
export const BRAWL = { back: 9.5, up: 11, fov: 49 } as const;

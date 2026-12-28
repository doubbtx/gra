/** Kolory kantyny po zamknięciu: bordowa lamperia, zielone sukno i jedna lampa nad stołem. */
export const LOOK = {
  wall: '#7d5a4e',
  dado: '#54302f',
  trim: '#c99a4d',
  tile: ['#8f7452', '#775c41'],
  seam: '#4a3728',
  wood: '#a0683a',
  woodDark: '#6a4024',
  felt: '#1f6b52',
  feltDark: '#17523f',
  brass: '#e8b23f',
  steel: '#a9b4bd',
  gun: '#474e5a',
  gunLight: '#6d7684',
  dark: '#2a2530',
  red: '#c32633',
  white: '#f5efe2',
  green: '#4f7d3e',
  glass: ['#4c8a57', '#9c5a2c', '#6f8fa8', '#c9a13f'],
  night: '#27345c',
  moon: '#ffe9a8',
  lamp: '#ffe9b0',
  smoke: ['#6b6a68', '#8b8985', '#55534f'],
} as const;

/** Owalny stół w metrach: gdzie siedzą rywale, jak głębokie jest sukno, ile razy jest szersze i jak wysoko leży blat. */
export const TABLE = { ring: 3, radius: 2.45, wide: 1.42, top: 0.94 } as const;

/** Karta w metrach, a obrazek na niej w pikselach. */
export const CARD = { w: 0.34, h: 0.48, round: 0.035, px: 256 } as const;

/** Barwy kart: kolor naramiennika i tła, od szeregowego do kucharza. */
export const SUITS = [
  { cloth: '#4f7d3e', back: '#f7eedf' },
  { cloth: '#2f66b5', back: '#f7eedf' },
  { cloth: '#c32633', back: '#f7eedf' },
  { cloth: '#ffffff', back: '#ffd873' },
] as const;

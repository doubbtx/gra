/** Kolory szopy za magazynem: świeże deski, trociny i popołudniowe słońce. */
export const LOOK = {
  wall: '#6f8f8c',
  wallDark: '#4d6b6b',
  floor: ['#b98f5e', '#a97f50'],
  wood: '#d9a35f',
  woodLight: '#e9bd7c',
  woodDark: '#8f5d34',
  gap: '#4c2f1d',
  stencil: '#7a2a22',
  steel: '#c3ccd6',
  steelDark: '#6d7684',
  iron: '#474e5a',
  brass: '#f0b93a',
  thread: '#a8741c',
  dark: '#2a2530',
  white: '#fbf6ea',
  sleeve: '#5f7d45',
  sore: '#e2392f',
  soreDark: '#a81d22',
  skin: '#f2b98f',
  red: '#c32633',
  sky: '#a9dcf2',
  sun: '#fff0c4',
  green: '#4f7d3e',
  beak: '#ff8a1f',
  slipper: ['#c98a4b', '#7b3f2b'],
} as const;

/** Skrzynia w metrach: wieko, pierścień z generałami i miejsca na gwoździe. */
export const CRATE = { w: 6.9, d: 4.5, top: 0.94, ring: 3, wide: 1.42, spot: 1.72, own: 1.3 } as const;

/** Gwóźdź: ile wystaje nad wieko na początku i na końcu. Własny jest większy, bo to na niego się patrzy. */
export const NAIL = { tall: 0.5, long: 0.98, flush: 0.035, own: 1.55 } as const;

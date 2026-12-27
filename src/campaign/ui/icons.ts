/** Znaki rozkazów i wojska, w kwadracie 24 na 24. Rysowane, bo emoji na każdym komputerze wyglądają inaczej. */
const PATHS = {
  soldier: 'M12 3C6.600 3 3 6.800 3 11.500V14h18v-2.500C21 6.800 17.400 3 12 3zM1.500 15.500h21V18h-21zM6 19.500h12V21H6z',
  tank: 'M6.500 6.500h8l1 2H23v2.200h-7.500V12H5zM2 13h19.500a2.500 2.500 0 0 1 0 6h-19a2.500 2.500 0 0 1-.500-6zM5 14.800a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600zm4.700 0a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600zm4.700 0a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600zm4.700 0a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600z',
  factory: 'M3 2.500h3.500L7.300 11 12 7.500V11l5-3.500V11l5-3.500V21H2zM5.500 14v3H8v-3zm5 0v3H13v-3zm5 0v3H18v-3z',
  barracks: 'M11 1.500l6 2-5 2V8h1l9 6v7h-7.500v-5h-5v5H2v-7l9-6z',
  fort: 'M2 4h4v3h3V4h6v3h3V4h4v17h-7.500v-4.500a2.500 2.500 0 0 0-5 0V21H2z',
  march: 'M2 8.500h10.500V3.500L22 12l-9.500 8.500v-5H2z',
  task: 'M2 5h20v14H2zM4.500 7l7.500 6 7.500-6zM4 8.700V17h16V8.700l-8 6.400z',
} as const;

export type Icon = keyof typeof PATHS;
export const icon = (name: Icon): string => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${PATHS[name]}"/></svg>`;

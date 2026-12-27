/**
 * Jak losuje się mapa. Woda i ziemia to pola sześciokątnej siatki, wiersze nieparzyste są przesunięte o pół pola w prawo.
 * Z ziarna robi z tego mapę `draw` w `sim/map.ts`, a które ziarna wchodzą do gry, mówi `data/maps.ts`.
 */
export const LAND = {
  cols: 19,
  rows: 12,
  /** Tyle pól jest ziemią i na tyle prowincji się dzieli. */
  cells: 164,
  provinces: 32,
  /** Najmniejsza i największa prowincja, w polach. */
  least: 4,
  most: 7,
  /** Ile zatok i półwyspów, jak szerokie i jak głębokie. */
  coast: { bumps: [6, 10], radius: [1.8, 4.2], depth: 1.3, rough: 0.16 },
  /** Najwyżej tyle jezior i taki mają promień. */
  lakes: { most: 2, radius: [0.9, 1.7] },
  /** Jak często mapę przecina cieśnina, w połowie jak szeroka i ile ma mostów. */
  strait: { chance: 0.4, half: 0.6, bridges: [2, 3] },
} as const;

/** Nazwy, które muszą pasować do miejsca: na samej północy, na samym zachodzie, przy wodzie z kajakiem i dwie wsie, z których jedna leży wyżej. */
export const FITTING = { north: 'I', west: 'J', harbour: 'E', upper: 'L', lower: 'K' } as const;

export const PROVINCE_NAMES: Readonly<Record<string, string>> = {
  A: 'Wzgórze Defiladowe',
  B: 'Trzy Szlabany',
  C: 'Kasyno Dolne',
  D: 'Stare Koszary',
  E: 'Przystań Kajakowa',
  F: 'Lufcin',
  G: 'Wartownia Wielka',
  H: 'Pryczów',
  I: 'Zadupie Północne',
  J: 'Zadupie Zachodnie',
  K: 'Dolna Grochówka',
  L: 'Górna Grochówka',
  M: 'Onucowo',
  N: 'Dolina Przetargów',
  O: 'Kwitowo',
  P: 'Pieczątkowo',
  Q: 'Mokre Kalesony',
  R: 'Bigosów',
  S: 'Urlopowo',
  T: 'Samowolka',
  U: 'Bimbrownia',
  V: 'Kacowo Wielkie',
  W: 'Zimna Kaloryfernia',
  X: 'Kapciowe Doły',
  Y: 'Łapówkowo',
  Z: 'Lewe Zwolnienie',
  '0': 'Poligon Zapomniany',
  '1': 'Pole Minowe (chyba)',
  '2': 'Rdzawe Czołgi',
  '3': 'Emerytowo',
  '4': 'Błoto Regulaminowe',
  '5': 'Las Bez Zasięgu',
};

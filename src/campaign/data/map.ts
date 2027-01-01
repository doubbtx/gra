/**
 * Jak losuje się mapa. Woda i ziemia to pola sześciokątnej siatki, wiersze nieparzyste są przesunięte o pół pola w prawo.
 * Z ziarna robi z tego mapę `draw` w `sim/map.ts`, a które ziarna wchodzą do gry, mówi `data/maps.ts`.
 */
export type LandSize = {
  /** Dla ilu graczy jest ta mapa. */
  players: readonly [least: number, most: number];
  /** Wierszy musi być parzyście wiele, bo inaczej mapy nie da się obrócić. */
  cols: number;
  rows: number;
  /** Tyle pól jest ziemią i na tyle prowincji się dzieli. */
  cells: number;
  provinces: number;
  /** Najmniejsza i największa prowincja, w polach. */
  least: number;
  most: number;
  /** Ile zatok i półwyspów, jak szerokie i jak głębokie. */
  coast: { bumps: readonly [number, number]; radius: readonly [number, number]; depth: number; rough: number };
  /** Najwyżej tyle jezior i taki mają promień. */
  lakes: { most: number; radius: readonly [number, number] };
  /** Jak często mapę przecina cieśnina, w połowie jak szeroka i ile ma mostów. */
  strait: { chance: number; half: number; bridges: readonly [number, number] };
};

/** Wielkości mapy. Przy czterech, ośmiu i szesnastu graczach każdy ma mniej więcej tyle samo ziemi do zajęcia. Najmniejsza doszła ostatnia, więc jest na końcu, żeby nie zmieniać numerów reszty. */
export const LANDS: readonly LandSize[] = [
  {
    players: [5, 8], cols: 19, rows: 12, cells: 164, provinces: 32, least: 4, most: 7,
    coast: { bumps: [6, 10], radius: [1.8, 4.2], depth: 1.3, rough: 0.16 },
    lakes: { most: 2, radius: [0.9, 1.7] },
    strait: { chance: 0.4, half: 0.6, bridges: [2, 3] },
  },
  {
    players: [9, 12], cols: 24, rows: 14, cells: 240, provinces: 46, least: 4, most: 7,
    coast: { bumps: [8, 13], radius: [1.8, 4.8], depth: 1.3, rough: 0.16 },
    lakes: { most: 3, radius: [0.9, 1.9] },
    strait: { chance: 0.4, half: 0.6, bridges: [3, 4] },
  },
  {
    players: [13, 16], cols: 27, rows: 16, cells: 308, provinces: 60, least: 4, most: 7,
    coast: { bumps: [10, 16], radius: [1.8, 5.2], depth: 1.3, rough: 0.16 },
    lakes: { most: 4, radius: [0.9, 2] },
    strait: { chance: 0.4, half: 0.6, bridges: [3, 5] },
  },
  {
    players: [3, 4], cols: 14, rows: 10, cells: 97, provinces: 19, least: 4, most: 7,
    coast: { bumps: [5, 8], radius: [1.6, 3.4], depth: 1.3, rough: 0.16 },
    lakes: { most: 1, radius: [0.9, 1.3] },
    strait: { chance: 0.35, half: 0.6, bridges: [2, 3] },
  },
];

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
  // Dalej nazwy, których trzeba dopiero na większych mapach.
  '6': 'Wąwóz Zgubionej Czapki',
  '7': 'Stara Latryna',
  '8': 'Nowa Latryna',
  '9': 'Bagno Meldunkowe',
  a: 'Menażkowo',
  b: 'Przepustkowo',
  c: 'Magazyn Niczego',
  d: 'Karna Kompania',
  e: 'Zaległy Żołd',
  f: 'Obierkowo',
  g: 'Trzecia Zmiana',
  h: 'Drzemkowo',
  i: 'Skarpetkowo',
  j: 'Pusty Bak',
  k: 'Kałuża Strategiczna',
  l: 'Szwagrowo',
  m: 'Okop Pod Ladą',
  n: 'Kontrolowany Przeciek',
  o: 'Ostatni Papieros',
  p: 'Kurz Paradny',
  q: 'Awansowo Małe',
  r: 'Kotłownia Polowa',
  s: 'Pierogowo',
  t: 'Wieża Bez Drabiny',
  u: 'Zupowo',
  v: 'Czyn Społeczny',
  w: 'Płot Od Strony Lasu',
  x: 'Remontowo',
  y: 'Suchary Stare',
  z: 'Kapelanowo',
};

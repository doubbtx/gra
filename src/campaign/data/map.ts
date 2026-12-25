/**
 * Mapa jako rysunek z sześciokątów. Każda litera to jeden sześciokąt, a te same litery tworzą prowincję.
 * Wiersze nieparzyste są przesunięte o pół pola w prawo. Kropka to woda, ta w środku to jezioro.
 * Kształt ułożył skrypt, który pilnował, żeby prowincje były podobnej wielkości.
 */
export const MAP_ROWS: readonly string[] = [
  '....Q00AANNWWWI....',
  '..QQQ0AAANNWWIIG...',
  '..FQQ00APNN22II5GG.',
  '.FFKKK0PPYY22I55GG.',
  '.FFFKKKPPPYY2OO55S.',
  'JJ11KEEE..YLOOO3SS.',
  'JJJ11UEE...LLLO33SS',
  'JTB1UURR..LLLVV33CC',
  'TTBBUURR444XHHVVZCC',
  'TTBBUMRD444XHHVZZCC',
  '...BMMMDDDXXXHVZZ..',
  '....MMMDDDXXH......',
];

/**
 * Które prowincje są stolicami przy danej liczbie graczy. Reszta to zwykła ziemia do wzięcia.
 * Zestawy znalazło szukanie po symulacjach, tak żeby żadna stolica nie dawała dużej przewagi.
 */
export const SEATS: Readonly<Record<number, string>> = {
  5: 'QUDCI',
  6: '0CFU5X',
  7: 'ABCRFGH',
  8: 'ABCRYF5H',
};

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

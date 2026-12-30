// Pozycje względem kierowcy. Kolumny idą od lewej do prawej, pierwszy rząd to przód.
export const slots = [
  [-1, 1],
  [0, 1],
  [1, 1],
  [-1, 0],
  [1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
  [0, 0],
] as const;
export const budget = 16;
export const parts = [
  ['Buggy', 1, 1, 'Lekkie, mocny odrzut'],
  ['Gąsienice', 6, 4, 'Odporne na wywrotkę'],
  ['Terenówka', 3, 2, 'Nie ślizga się na oleju'],
  ['Furgon', 4, 3, 'Dodatkowe 25 blachy'],
  ['Piła', 3, 3, 'Tnie także na postoju'],
  ['Klin', 2, 2, 'Z rakietą przewraca'],
  ['Kolce', 2, 2, 'Kłują przy kontakcie'],
  ['Pług', 4, 3, 'Osłania tę stronę'],
  ['Miotacz', 3, 3, 'Podpala rozlany olej'],
  ['Armatka', 2, 2, 'Moczy i gasi ogień'],
  ['Działo', 5, 5, 'Daleki strzał i odrzut'],
  ['Harpun', 2, 3, 'Ściąga na zderzak'],
  ['Olej', 2, 2, 'Poślizg i osłona od wody'],
  ['Prądnica', 4, 4, 'Podwójny cios na mokro'],
  ['Magnes', 3, 3, 'Przyciąga, zrywa harpun'],
  ['Rakieta', 2, 3, 'Zryw i mocny taran'],
  ['Młot', 6, 4, 'Podrzuca oba lekkie auta'],
] as const;
export const arenas = ['Plac pras', 'Skład opon', 'Zgniatarka'];
export const hints = ['Uciekaj z czerwonego pasa', 'Zielony krzyż naprawia auto', 'Uważaj na ruchome taśmy'];
export const isGun = (id: number) => id >= 8 && id <= 11;
export const isTool = (id: number) => id >= 12 && id <= 15;
export const span = (id: number) => [0.87, 1.14, 1, 1.08][id]!;
export const combos = [
  [8, 12],
  [9, 13],
  [4, 14],
  [5, 15],
  [10, 0],
  [11, 6],
];

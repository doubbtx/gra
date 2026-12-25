import type { Item } from '../sim/types.ts';

export const ITEM_KINDS: readonly Item[] = ['shield', 'trap', 'drop', 'choice'];

/** Nazwa, jasna instrukcja i osobno żart, który niczego nie tłumaczy. */
export const ITEMS: Readonly<Record<Item, { name: string; how: string; joke: string }>> = {
  shield: {
    name: 'Tarcza',
    how: 'Połóż na swojej prowincji. W tej rundzie nikt jej nie zabierze.',
    joke: 'Blacha z czołgu, bo czołg już nie jeździ.',
  },
  trap: {
    name: 'Pułapka',
    how: 'Połóż na swojej prowincji. Pierwszy, kto ją zaatakuje, traci ten i wszystkie dalsze ataki w tej rundzie.',
    joke: 'Wilczy dół. Kopał pluton karny.',
  },
  drop: {
    name: 'Desant',
    how: 'Dodatkowy atak na dowolną prowincję na mapie, oprócz stolic.',
    joke: 'Spadochronów jest mniej niż skoczków.',
  },
  choice: {
    name: 'Rozkaz dzienny',
    how: 'Wybierz, w jaką minigrę wszyscy zagrają w następnej rundzie.',
    joke: 'Podpisany in blanco, jak wszystko tutaj.',
  },
};

/** Minigry do wylosowania. Na razie same nazwy, działa tylko pierwsza. */
export const MINIGAMES: readonly string[] = ['Jeden nabój', 'Tor pułapek', 'Zamiana', 'Kto tu jest człowiekiem', 'Pętla'];

import { RULES } from './rules.ts';

/** Skąd wziąć bryłę: z walizki Przemytu, z części Warsztatu albo własną, z `ui/models.ts`. */
export type Shape = { smuggle: string } | { workshop: string } | { own: string };

/** Co kupują klienci: jedzenie, sprzęt, błyskotki z ciuchami, rzeczy do domu albo to, czego nikt inny nie chce. */
export const SORTS = ['food', 'gear', 'shiny', 'home', 'odd'] as const;
export type Sort = (typeof SORTS)[number];

/** Co bywa w skrzyniach. Cena jest jawna i zawsze ta sama, a kłopoty kosztują tego, kto je kupił. */
export type Thing = { key: string; name: string; value: number; sort: Sort; shape: Shape };

export const THINGS: readonly Thing[] = [
  { key: 'engine', name: 'Silnik do czołgu', value: 480, sort: 'gear', shape: { own: 'engine' } },
  { key: 'doll', name: 'Matrioszka ze złota', value: 500, sort: 'shiny', shape: { smuggle: 'doll' } },
  { key: 'safe', name: 'Kasa pułku', value: 450, sort: 'shiny', shape: { own: 'safe' } },
  { key: 'booze', name: 'Bimber szefa sztabu', value: 420, sort: 'food', shape: { smuggle: 'booze' } },
  { key: 'trumpet', name: 'Złota trąbka', value: 380, sort: 'shiny', shape: { smuggle: 'trumpet' } },
  { key: 'medals', name: 'Skrzynka medali', value: 360, sort: 'shiny', shape: { own: 'medals' } },
  { key: 'caviar', name: 'Kawior dla marszałka', value: 350, sort: 'food', shape: { own: 'caviar' } },
  { key: 'fuel', name: 'Ropa na lewo', value: 310, sort: 'gear', shape: { own: 'fuel' } },
  { key: 'ham', name: 'Kiełbasa z rezerwy', value: 300, sort: 'food', shape: { smuggle: 'sausage' } },
  { key: 'radio', name: 'Radiostacja', value: 280, sort: 'gear', shape: { workshop: 'radio' } },
  { key: 'syrup', name: 'Syrop, 60 procent', value: 260, sort: 'food', shape: { smuggle: 'syrup' } },
  { key: 'hat', name: 'Uszanka z niedźwiedzia', value: 190, sort: 'shiny', shape: { own: 'hat' } },
  { key: 'wheel', name: 'Koło od łazika', value: 160, sort: 'gear', shape: { workshop: 'wheel' } },
  { key: 'pickles', name: 'Ogórki kiszone', value: 140, sort: 'food', shape: { smuggle: 'pickles' } },
  { key: 'clock', name: 'Tykające budziki', value: 120, sort: 'shiny', shape: { smuggle: 'clock' } },
  { key: 'carp', name: 'Karp, jeszcze żywy', value: 110, sort: 'food', shape: { smuggle: 'carp' } },
  { key: 'iron', name: 'Żelazka na węgiel', value: 90, sort: 'home', shape: { smuggle: 'iron' } },
  { key: 'pin', name: 'Kręgle, brak kuli', value: 60, sort: 'home', shape: { smuggle: 'pin' } },
  { key: 'pan', name: 'Patelnie po bigosie', value: 40, sort: 'home', shape: { smuggle: 'pan' } },
  { key: 'helmet', name: 'Hełmy na dzieci', value: 30, sort: 'gear', shape: { smuggle: 'helmet' } },
  { key: 'slippers', name: '400 lewych kapci', value: 20, sort: 'shiny', shape: { smuggle: 'slippers' } },
  { key: 'thermos', name: 'Zupa z 1981 roku', value: 10, sort: 'food', shape: { smuggle: 'thermos' } },
  { key: 'duck', name: 'Kaczki bojowe', value: 20, sort: 'gear', shape: { smuggle: 'duck' } },
  { key: 'book', name: 'Regulamin, 200 sztuk', value: 0, sort: 'home', shape: { smuggle: 'book' } },
  { key: 'bricks', name: 'Cegły, 40 kilo', value: 10, sort: 'gear', shape: { own: 'bricks' } },
  { key: 'seat', name: 'Deska z kibla', value: 10, sort: 'home', shape: { smuggle: 'seat' } },
  { key: 'sleeper', name: 'Szeregowy, śpi od maja', value: -60, sort: 'odd', shape: { own: 'sleeper' } },
  { key: 'goat', name: 'Koza, zjada dokumenty', value: -90, sort: 'odd', shape: { own: 'goat' } },
  { key: 'bees', name: 'Ul, pszczoły w środku', value: -110, sort: 'odd', shape: { own: 'bees' } },
  { key: 'mine', name: 'Mina, chyba rozbrojona', value: -120, sort: 'odd', shape: { own: 'mine' } },
  { key: 'grenade', name: 'Granat bez zawleczki', value: -140, sort: 'odd', shape: { own: 'grenade' } },
  { key: 'waste', name: 'Beczka „Nie otwierać”', value: -150, sort: 'odd', shape: { own: 'waste' } },
];

/** Cztery rodzaje: 0 to skarb, 1 rzecz średnia, 2 grat, a 3 kłopot. */
export const KINDS = ['rich', 'fair', 'junk', 'trouble'] as const;
export type Kind = (typeof KINDS)[number];
export const kindOf = (item: number): number => {
  const { value } = THINGS[item]!;
  return value >= RULES.rich ? 0 : value >= RULES.fair ? 1 : value >= 0 ? 2 : 3;
};
export const OF_KIND: readonly (readonly number[])[] = KINDS.map((_, kind) => THINGS.flatMap((_, i) => (kindOf(i) === kind ? [i] : [])));
/** Ile średnio warta jest rzecz każdego rodzaju. */
export const USUAL: readonly number[] = OF_KIND.map((items) => items.reduce((sum, i) => sum + THINGS[i]!.value, 0) / items.length);
/** Ile klient danego rodzaju dopłaci za te rzeczy. */
export const extraOf = (items: readonly number[], client: number): number => RULES.client * items.filter((item) => THINGS[item]?.sort === SORTS[client]).length;
/** Ile taka rzecz jest średnio warta dla kogoś, kto ma takiego klienta: najpierw rodzaj rzeczy, potem numer klienta. */
export const USUAL_FOR: readonly (readonly number[])[] = OF_KIND.map((items, kind) => SORTS.map((_, client) => USUAL[kind]! + extraOf(items, client) / items.length));

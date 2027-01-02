import { RULES } from './rules.ts';

/** Skąd wziąć bryłę: z walizki Przemytu, z części Warsztatu albo własną, z `ui/models.ts`. */
export type Shape = { smuggle: string } | { workshop: string } | { own: string };

/** Co bywa w skrzyniach. Cena jest jawna i zawsze ta sama, a kłopoty kosztują tego, kto je kupił. */
export type Thing = { key: string; name: string; value: number; shape: Shape };

export const THINGS: readonly Thing[] = [
  { key: 'engine', name: 'Silnik do czołgu', value: 480, shape: { own: 'engine' } },
  { key: 'doll', name: 'Matrioszka ze złota', value: 500, shape: { smuggle: 'doll' } },
  { key: 'safe', name: 'Kasa pułku', value: 450, shape: { own: 'safe' } },
  { key: 'booze', name: 'Bimber szefa sztabu', value: 420, shape: { smuggle: 'booze' } },
  { key: 'trumpet', name: 'Złota trąbka', value: 380, shape: { smuggle: 'trumpet' } },
  { key: 'medals', name: 'Skrzynka medali', value: 360, shape: { own: 'medals' } },
  { key: 'caviar', name: 'Kawior dla marszałka', value: 350, shape: { own: 'caviar' } },
  { key: 'fuel', name: 'Ropa na lewo', value: 310, shape: { own: 'fuel' } },
  { key: 'ham', name: 'Kiełbasa z rezerwy', value: 300, shape: { smuggle: 'sausage' } },
  { key: 'radio', name: 'Radiostacja', value: 280, shape: { workshop: 'radio' } },
  { key: 'syrup', name: 'Syrop, 60 procent', value: 260, shape: { smuggle: 'syrup' } },
  { key: 'hat', name: 'Uszanka z niedźwiedzia', value: 190, shape: { own: 'hat' } },
  { key: 'wheel', name: 'Koło od łazika', value: 160, shape: { workshop: 'wheel' } },
  { key: 'pickles', name: 'Ogórki kiszone', value: 140, shape: { smuggle: 'pickles' } },
  { key: 'clock', name: 'Budziki, wszystkie tykają', value: 120, shape: { smuggle: 'clock' } },
  { key: 'carp', name: 'Karp, jeszcze żywy', value: 110, shape: { smuggle: 'carp' } },
  { key: 'iron', name: 'Żelazka na węgiel', value: 90, shape: { smuggle: 'iron' } },
  { key: 'pin', name: 'Kręgle, brak kuli', value: 60, shape: { smuggle: 'pin' } },
  { key: 'pan', name: 'Patelnie po bigosie', value: 40, shape: { smuggle: 'pan' } },
  { key: 'helmet', name: 'Hełmy na dzieci', value: 30, shape: { smuggle: 'helmet' } },
  { key: 'slippers', name: '400 lewych kapci', value: 20, shape: { smuggle: 'slippers' } },
  { key: 'thermos', name: 'Zupa z 1981 roku', value: 10, shape: { smuggle: 'thermos' } },
  { key: 'duck', name: 'Kaczki bojowe', value: 20, shape: { smuggle: 'duck' } },
  { key: 'book', name: 'Regulamin, 200 sztuk', value: 0, shape: { smuggle: 'book' } },
  { key: 'bricks', name: 'Cegły, 40 kilo', value: 10, shape: { own: 'bricks' } },
  { key: 'seat', name: 'Deska klozetowa, używana', value: 10, shape: { smuggle: 'seat' } },
  { key: 'sleeper', name: 'Szeregowy, śpi od maja', value: -60, shape: { own: 'sleeper' } },
  { key: 'goat', name: 'Koza, zjada dokumenty', value: -90, shape: { own: 'goat' } },
  { key: 'bees', name: 'Ul, pszczoły w środku', value: -110, shape: { own: 'bees' } },
  { key: 'mine', name: 'Mina, chyba rozbrojona', value: -120, shape: { own: 'mine' } },
  { key: 'grenade', name: 'Granat bez zawleczki', value: -140, shape: { own: 'grenade' } },
  { key: 'waste', name: 'Beczka „Nie otwierać”', value: -150, shape: { own: 'waste' } },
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

import { RULES } from './rules.ts';

/** Skąd wziąć bryłę: z walizki Przemytu, z części Warsztatu albo własną, z `ui/models.ts`. */
export type Shape = { smuggle: string } | { workshop: string } | { own: string };

/**
 * Co bywa w skrzyniach. `traits` to kolejno: waga (lekka, ciężka), odgłos (cisza, brzęczy, chlupie),
 * pochodzenie (z kraju, z NRD, z ZSRR) i zapach (smar, jedzenie, naftalina).
 */
export type Thing = { key: string; name: string; value: number; traits: readonly [number, number, number, number]; shape: Shape };

const [LIGHT, HEAVY] = [0, 1];
const [QUIET, CLANK, SLOSH] = [0, 1, 2];
const [HOME, GDR, USSR] = [0, 1, 2];
const [GREASE, FOOD, MOTH] = [0, 1, 2];

export const THINGS: readonly Thing[] = [
  { key: 'engine', name: 'Silnik do czołgu', value: 480, traits: [HEAVY, CLANK, USSR, GREASE], shape: { own: 'engine' } },
  { key: 'doll', name: 'Matrioszka ze złota', value: 500, traits: [HEAVY, CLANK, USSR, MOTH], shape: { smuggle: 'doll' } },
  { key: 'safe', name: 'Kasa pułku', value: 450, traits: [HEAVY, CLANK, HOME, GREASE], shape: { own: 'safe' } },
  { key: 'booze', name: 'Bimber szefa sztabu', value: 420, traits: [HEAVY, SLOSH, HOME, FOOD], shape: { smuggle: 'booze' } },
  { key: 'trumpet', name: 'Złota trąbka', value: 380, traits: [LIGHT, CLANK, GDR, GREASE], shape: { smuggle: 'trumpet' } },
  { key: 'medals', name: 'Skrzynka medali', value: 360, traits: [LIGHT, CLANK, HOME, MOTH], shape: { own: 'medals' } },
  { key: 'caviar', name: 'Kawior dla marszałka', value: 350, traits: [LIGHT, QUIET, USSR, FOOD], shape: { own: 'caviar' } },
  { key: 'fuel', name: 'Ropa na lewo', value: 310, traits: [HEAVY, SLOSH, USSR, GREASE], shape: { own: 'fuel' } },
  { key: 'ham', name: 'Kiełbasa z rezerwy', value: 300, traits: [HEAVY, QUIET, HOME, FOOD], shape: { smuggle: 'sausage' } },
  { key: 'radio', name: 'Radiostacja', value: 280, traits: [HEAVY, QUIET, GDR, GREASE], shape: { workshop: 'radio' } },
  { key: 'syrup', name: 'Syrop, 60 procent', value: 260, traits: [LIGHT, SLOSH, GDR, FOOD], shape: { smuggle: 'syrup' } },
  { key: 'hat', name: 'Uszanka z niedźwiedzia', value: 190, traits: [LIGHT, QUIET, USSR, MOTH], shape: { own: 'hat' } },
  { key: 'wheel', name: 'Koło od łazika', value: 160, traits: [HEAVY, QUIET, HOME, GREASE], shape: { workshop: 'wheel' } },
  { key: 'pickles', name: 'Ogórki kiszone', value: 140, traits: [LIGHT, SLOSH, HOME, FOOD], shape: { smuggle: 'pickles' } },
  { key: 'clock', name: 'Budziki, wszystkie tykają', value: 120, traits: [LIGHT, CLANK, USSR, GREASE], shape: { smuggle: 'clock' } },
  { key: 'carp', name: 'Karp, jeszcze żywy', value: 110, traits: [HEAVY, SLOSH, GDR, FOOD], shape: { smuggle: 'carp' } },
  { key: 'iron', name: 'Żelazka na węgiel', value: 90, traits: [HEAVY, CLANK, GDR, MOTH], shape: { smuggle: 'iron' } },
  { key: 'pin', name: 'Kręgle, brak kuli', value: 60, traits: [HEAVY, CLANK, GDR, GREASE], shape: { smuggle: 'pin' } },
  { key: 'pan', name: 'Patelnie po bigosie', value: 40, traits: [HEAVY, CLANK, HOME, FOOD], shape: { smuggle: 'pan' } },
  { key: 'helmet', name: 'Hełmy na dzieci', value: 30, traits: [LIGHT, CLANK, GDR, MOTH], shape: { smuggle: 'helmet' } },
  { key: 'slippers', name: '400 lewych kapci', value: 20, traits: [LIGHT, QUIET, HOME, MOTH], shape: { smuggle: 'slippers' } },
  { key: 'thermos', name: 'Zupa z 1981 roku', value: 10, traits: [LIGHT, SLOSH, USSR, FOOD], shape: { smuggle: 'thermos' } },
  { key: 'duck', name: 'Kaczki bojowe', value: 20, traits: [LIGHT, QUIET, GDR, MOTH], shape: { smuggle: 'duck' } },
  { key: 'book', name: 'Regulamin, 200 sztuk', value: 0, traits: [HEAVY, QUIET, HOME, MOTH], shape: { smuggle: 'book' } },
  { key: 'seat', name: 'Deska klozetowa, używana', value: 10, traits: [LIGHT, QUIET, GDR, GREASE], shape: { smuggle: 'seat' } },
  { key: 'sleeper', name: 'Szeregowy, śpi od maja', value: -60, traits: [HEAVY, QUIET, HOME, MOTH], shape: { own: 'sleeper' } },
  { key: 'mine', name: 'Mina, chyba rozbrojona', value: -120, traits: [HEAVY, QUIET, USSR, GREASE], shape: { own: 'mine' } },
  { key: 'waste', name: 'Beczka „Nie otwierać”', value: -150, traits: [HEAVY, SLOSH, GDR, GREASE], shape: { own: 'waste' } },
];

/** 0 to skarb, 1 rzecz średnia, a 2 grat. Każdy dostaje jeden skarb, jedną rzecz średnią i dwa graty. */
export const tierOf = (item: number): number => (THINGS[item]!.value >= RULES.rich ? 0 : THINGS[item]!.value >= RULES.fair ? 1 : 2);
export const TIERS: readonly (readonly number[])[] = [0, 1, 2].map((tier) => THINGS.flatMap((_, i) => (tierOf(i) === tier ? [i] : [])));

/** Ile cech dwie rzeczy mają takich samych. */
export const alike = (a: number, b: number): number => THINGS[a]!.traits.filter((v, k) => v === THINGS[b]!.traits[k]).length;

/** Taniej niż za tyle nikt nie udaje, bo nie ma po co. */
const WORTH_FAKING = 250;

/**
 * Jakie etykiety można przybić do danej rzeczy: prawdziwą, a potem dwa skarby i jedną rzecz średnią, które najmniej się od niej różnią.
 * Zawsze te same, więc z czasem wiadomo, co się pod czym chowa.
 */
export const LABELS: readonly (readonly number[])[] = THINGS.map((_, item) => {
  const like = (tier: readonly number[], count: number) =>
    tier.filter((i) => i !== item && THINGS[i]!.value >= WORTH_FAKING).sort((a, b) => alike(b, item) - alike(a, item) || THINGS[b]!.value - THINGS[a]!.value).slice(0, count);
  return [item, ...like(TIERS[0]!, 2), ...like(TIERS[1]!, 1)];
});

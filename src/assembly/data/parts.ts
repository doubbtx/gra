/** Z której strony korpusu dochodzi część: z przodu, z góry, z tyłu albo od spodu. */
export const STACKS = ['front', 'top', 'back', 'bottom'] as const;
export type Stack = 0 | 1 | 2 | 3;
/** Jak się ją mocuje. Każdy ruch robi się inaczej. */
export type Move = 'screw' | 'spring' | 'slide' | 'fist';

export type PartType = {
  key: 'coil' | 'barrel' | 'muzzle' | 'spring' | 'bolt' | 'sight' | 'stock' | 'nut' | 'magazine';
  stack: Stack;
  /** Najpierw to, co w środku: niższe piętro musi już siedzieć, zanim wejdzie wyższe. */
  level: number;
  move: Move;
  /** Okrągłe pasuje w każdą stronę, a resztę trzeba obrócić. */
  round: boolean;
  /** Nazwy odmian. Tylko jedna jest z tej broni, a każdy inny wariant wejdzie tak samo gładko i wybuchnie przy strzale. */
  names: readonly string[];
};

/** Lufa i kolba są w każdej broni, a resztę losuje się co rundę. */
export const TYPES: readonly PartType[] = [
  { key: 'coil', stack: 0, level: 0, move: 'spring', round: true, names: ['Sprężyna'] },
  { key: 'barrel', stack: 0, level: 1, move: 'slide', round: false, names: ['Krótka lufa', 'Długa lufa', 'Lejek', 'Dwie lufy', 'Gruba rura', 'Rura od odkurzacza'] },
  { key: 'muzzle', stack: 0, level: 2, move: 'screw', round: true, names: ['Nakrętka', 'Tłumik z puszki', 'Sitko od prysznica'] },
  { key: 'spring', stack: 1, level: 0, move: 'spring', round: true, names: ['Sprężynka'] },
  { key: 'bolt', stack: 1, level: 1, move: 'slide', round: false, names: ['Zamek', 'Bęben', 'Młynek do kawy'] },
  { key: 'sight', stack: 1, level: 2, move: 'fist', round: false, names: ['Muszka', 'Luneta', 'Dzwonek rowerowy', 'Kogut'] },
  { key: 'stock', stack: 2, level: 0, move: 'fist', round: false, names: ['Kolba', 'Rękojeść', 'Noga od krzesła', 'Rączka od parasola'] },
  { key: 'nut', stack: 2, level: 1, move: 'screw', round: true, names: ['Śruba'] },
  { key: 'magazine', stack: 3, level: 0, move: 'fist', round: false, names: ['Magazynek', 'Magazynek łukowy', 'Konserwa', 'Bidon'] },
];
export const BARREL = 1;
export const STOCK = 6;
/** Jak nazywa się broń z taką lufą. */
export const GUN_NAMES = ['Pistolet', 'Karabin', 'Garłacz', 'Dubeltówka', 'Rakietnica', 'Z przetargu'] as const;

/**
 * Miasteczko garnizonowe. Budynek to klocki po 6 × 6 × 5 metrów, a to, które jeszcze stoją, trzyma jedna liczba:
 * bit na klocek. Dlatego całe zburzone miasto mieści się w kilkunastu liczbach.
 */
export const CHUNK = { wide: 6, tall: 5 } as const;
/** Odstęp między środkami działek. */
export const LOT = 27;

/** `block` blok, `house` kamienica z dachem, `barracks` koszary, `staff` sztab, `tower` wieża ciśnień, `canteen` stołówka, `statue` pomnik. */
export type Kind = 'block' | 'house' | 'barracks' | 'staff' | 'tower' | 'canteen' | 'statue';
export type Building = { kind: Kind; x: number; y: number; w: number; d: number; h: number; paint: number };
export type Town = { buildings: readonly Building[]; /** Wolne działki: parking, park, boisko. */ yards: readonly { x: number; y: number; look: number }[]; pots: readonly { x: number; y: number }[] };

const SIZES: Record<Kind, readonly [number, number, number]> = {
  block: [2, 2, 6], house: [2, 2, 4], barracks: [3, 2, 3], staff: [3, 3, 3], tower: [1, 1, 5], canteen: [3, 2, 1], statue: [1, 1, 2],
};
/** Od tylu osób gra się w większym mieście: siedem na siedem działek zamiast pięciu na pięć. */
export const CROWD = 9;
/** Numery miast od tej liczby w górę to duże miasta, więc sam numer wystarcza, żeby odtworzyć całą mapę. */
const BIG = 1e6;
export const townNumber = (players: number, number: number): number => number + (players >= CROWD ? BIG : 0);
/**
 * Wymiary miasta: ile działek jest od rynku do brzegu, gdzie kończy się budżet (`radius`, a `hard` to już ściana), jak daleko od rynku się zaczyna
 * i jak daleko od środka można spaść z nieba.
 */
export const edgeOf = (town: number): { lots: number; radius: number; hard: number; start: number; drop: number } =>
  town < BIG ? { lots: 2, radius: 90, hard: 96, start: 70, drop: 42 } : { lots: 3, radius: 117, hard: 123, start: 97, drop: 62 };

/** Dwadzieścia cztery działki dookoła rynku. Zawsze ten sam skład, tylko w innym miejscu. Duże miasto ma wszystkiego dwa razy tyle. */
const LOTS: readonly (Kind | 'yard')[] = [
  'block', 'block', 'block', 'block', 'block', 'block', 'house', 'house', 'house', 'house', 'house', 'house',
  'barracks', 'barracks', 'barracks', 'staff', 'tower', 'tower', 'canteen', 'canteen', 'yard', 'yard', 'yard', 'yard',
];

const made = new Map<number, Town>();

export function townOf(seed: number): Town {
  const ready = made.get(seed);
  if (ready) return ready;
  let rng = seed >>> 0;
  const random = () => (rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296;
  const { lots: reach } = edgeOf(seed);
  const lots = reach > 2 ? [...LOTS, ...LOTS] : [...LOTS];
  for (let i = lots.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [lots[i], lots[j]] = [lots[j]!, lots[i]!];
  }
  const buildings: Building[] = [{ kind: 'statue', x: 0, y: 0, w: 1, d: 1, h: 2, paint: 0 }];
  const yards: { x: number; y: number; look: number }[] = [];
  let next = 0;
  for (let row = -reach; row <= reach; row++) {
    for (let column = -reach; column <= reach; column++) {
      if (!row && !column) continue;
      const lot = lots[next++]!;
      const [x, y] = [column * LOT, row * LOT];
      if (lot === 'yard') {
        yards.push({ x, y, look: yards.length });
        continue;
      }
      const [a, b, h] = SIZES[lot];
      const [w, d] = random() < 0.5 ? [a, b] : [b, a];
      const slack = (size: number) => Math.round((random() * 2 - 1) * Math.max(0, (18 - size * CHUNK.wide) / 2 + 1.5) * 2) / 2;
      buildings.push({ kind: lot, x: x + slack(w), y: y + slack(d), w, d, h: lot === 'block' ? h - Math.floor(random() * 2) : h, paint: Math.floor(random() * 5) });
    }
  }
  const town = { buildings, yards, pots: yards.slice(0, reach > 2 ? 6 : 3).map(({ x, y }) => ({ x, y })) };
  if (made.size > 8) made.clear();
  made.set(seed, town);
  return town;
}

export const fullMask = (b: Building): number => (1 << (b.w * b.d * b.h)) - 1;

import { MAP_ROWS } from '../data/map.ts';

export type Province = {
  id: number;
  key: string;
  /** Pola siatki: kolumna i wiersz. */
  cells: { c: number; r: number }[];
  /** Numery sąsiednich prowincji, rosnąco. */
  next: number[];
};

/** Sąsiednie pola sześciokątnej siatki, w której wiersze nieparzyste są przesunięte w prawo. */
export function around(c: number, r: number): { c: number; r: number }[] {
  const left = r % 2 ? c : c - 1;
  return [
    { c: c + 1, r },
    { c: left + 1, r: r + 1 },
    { c: left, r: r + 1 },
    { c: c - 1, r },
    { c: left, r: r - 1 },
    { c: left + 1, r: r - 1 },
  ];
}

const at = (c: number, r: number): string => MAP_ROWS[r]?.[c] ?? '.';

function readMap(): Province[] {
  const found = new Map<string, Province>();
  for (const key of [...new Set(MAP_ROWS.join('').replaceAll('.', ''))].sort()) found.set(key, { id: found.size, key, cells: [], next: [] });
  MAP_ROWS.forEach((row, r) => [...row].forEach((key, c) => found.get(key)?.cells.push({ c, r })));
  for (const province of found.values()) {
    const next = new Set<number>();
    for (const { c, r } of province.cells) {
      for (const side of around(c, r)) {
        const other = found.get(at(side.c, side.r));
        if (other && other !== province) next.add(other.id);
      }
    }
    province.next = [...next].sort((a, b) => a - b);
  }
  return [...found.values()];
}

export const PROVINCES: readonly Province[] = readMap();
export const provinceByKey = (key: string): Province => PROVINCES.find((p) => p.key === key)!;

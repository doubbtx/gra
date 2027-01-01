import { nextRandom } from '../../sim/rng.ts';
import { FITTING, LANDS, PROVINCE_NAMES, type LandSize } from '../data/map.ts';
import { ATLAS, type MapEntry } from '../data/maps.ts';

/** Pole siatki: kolumna i wiersz. */
export type Cell = { c: number; r: number };

export type Province = {
  id: number;
  /** Klucz nazwy z `PROVINCE_NAMES`. Na każdej mapie ta sama nazwa leży gdzie indziej. */
  key: string;
  cells: Cell[];
  /** Numery sąsiednich prowincji, rosnąco. Most też jest granicą. */
  next: number[];
  /** Czy leży nad morzem albo nad jeziorem. */
  coast: boolean;
};

/** Most przez cieśninę, od brzegu do brzegu. Między tymi polami jest jedno pole wody. */
export type Bridge = { from: Cell; to: Cell };

export type WorldMap = {
  provinces: readonly Province[];
  bridges: readonly Bridge[];
  /** Pole wody, na którym pływa kajak. */
  kayak: Cell;
};

/** Sąsiednie pola sześciokątnej siatki, w której wiersze nieparzyste są przesunięte w prawo. */
export function around(c: number, r: number): Cell[] {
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

/** Odstęp między wierszami, gdy pole ma szerokość 1. */
const ROW = 0.8660254037844386;
const WATER = -1;

type Random = { rng: number };
const between = (random: Random, [from, to]: readonly [number, number]): number => from + nextRandom(random) * (to - from);
const whole = (random: Random, [from, to]: readonly [number, number]): number => from + Math.floor(nextRandom(random) * (to - from + 1));

export type Layout = { parts: number[][]; links: { from: number; to: number }[] };

type Grid = ReturnType<typeof gridOf>;

/** Układanie map jednej wielkości. */
function gridOf(size: LandSize) {
  const { cols, rows } = size;
  const index = (c: number, r: number): number => r * cols + c;
  const cellOf = (i: number): Cell => ({ c: i % cols, r: Math.floor(i / cols) });
  const xOf = (i: number): number => (i % cols) + (Math.floor(i / cols) % 2 ? 0.5 : 0);
  const yOf = (i: number): number => Math.floor(i / cols) * ROW;
  const far = (a: number, b: number): number => Math.sqrt((xOf(a) - xOf(b)) * (xOf(a) - xOf(b)) + (yOf(a) - yOf(b)) * (yOf(a) - yOf(b)));
  /** Ostatnia kolumna przesuniętych wierszy zawsze jest wodą. Dzięki temu mapę można odbić w lustrze. */
  const usable = (i: number): boolean => !(Math.floor(i / cols) % 2 && i % cols === cols - 1);
  /** Sąsiednie pola, które są na planszy. */
  const NEXT: readonly (readonly number[])[] = Array.from({ length: cols * rows }, (_, i) => {
    const { c, r } = cellOf(i);
    return around(c, r).filter((n) => n.c >= 0 && n.r >= 0 && n.c < cols && n.r < rows).map((n) => index(n.c, n.r));
  });

  /** Kawałki, które razem tworzą te pola. Największy jest pierwszy. */
  function pieces(cells: readonly number[]): number[][] {
    const left = new Set(cells);
    const found: number[][] = [];
    for (const first of cells) {
      if (!left.delete(first)) continue;
      const piece = [first];
      for (const i of piece) for (const n of NEXT[i]!) if (left.delete(n)) piece.push(n);
      found.push(piece);
    }
    return found.sort((a, b) => b.length - a.length);
  }

  /** Brzeg: owal z zatokami i półwyspami, do tego jeziora i czasem cieśnina. Im wyższa liczba, tym głębsza woda. */
  function coast(random: Random): { land: number[]; strait: boolean } {
    const [w, h] = [(cols - 1) / 2, ((rows - 1) * ROW) / 2];
    const { bumps, radius, depth, rough } = size.coast;
    const shore = Array.from({ length: whole(random, bumps as unknown as [number, number]) }, () => {
      const along = nextRandom(random) * 2 - 1;
      const side = nextRandom(random) < 0.5 ? -1 : 1;
      const [u, v] = nextRandom(random) < 0.6 ? [along, side] : [side, along];
      return { x: w + u * w * 0.95, y: h + v * h * 0.95, r: between(random, radius as unknown as [number, number]), deep: (nextRandom(random) * 1.6 - 0.6) * depth };
    });
    const strait = nextRandom(random) < size.strait.chance;
    const lakes = Array.from({ length: Math.floor(nextRandom(random) * (size.lakes.most + (strait ? 0 : 1))) }, () => ({
      x: w + (nextRandom(random) * 1.2 - 0.6) * w,
      y: h + (nextRandom(random) * 0.8 - 0.4) * h,
      r: between(random, size.lakes.radius as unknown as [number, number]),
    }));
    // Cieśnina biegnie z góry na dół przez trzy punkty.
    const bend = [0, 1, 2].map(() => w + (nextRandom(random) * 2 - 1) * w * 0.38);
    const score = Array.from({ length: cols * rows }, (_, i) => {
      const [x, y] = [xOf(i), yOf(i)];
      const u = Math.abs(x - w - 0.25) / w;
      const v = Math.abs(y - h) / h;
      let e = u * u * u + v * v * v + nextRandom(random) * rough;
      for (const b of shore) {
        const near = 1 - Math.sqrt((x - b.x) * (x - b.x) + (y - b.y) * (y - b.y)) / b.r;
        if (near > 0) e += b.deep * near;
      }
      for (const l of lakes) if (Math.sqrt((x - l.x) * (x - l.x) + (y - l.y) * (y - l.y)) < l.r) e += 9;
      if (strait) {
        const t = y / h;
        const at = t < 1 ? bend[0]! + (bend[1]! - bend[0]!) * t : bend[1]! + (bend[2]! - bend[1]!) * (t - 1);
        if (Math.abs(x - at) < size.strait.half) e += 9;
      }
      return { i, e };
    });
    const land = score.filter((s) => usable(s.i) && s.e < 5).sort((a, b) => a.e - b.e || a.i - b.i).slice(0, size.cells).map((s) => s.i);
    return { land, strait };
  }

  /** Dzieli ziemię na prowincje: zawsze rośnie najmniejsza, a z sąsiednich pól bierze to, które ma najbliżej środka. */
  function grow(land: readonly number[], centres: readonly number[]): number[][] {
    const free = new Set(land);
    const parts = centres.map((c) => [c]);
    for (const c of centres) free.delete(c);
    const open = new Set(parts.keys());
    while (open.size) {
      let k = -1;
      for (const p of open) if (k < 0 || parts[p]!.length < parts[k]!.length) k = p;
      let best = -1;
      for (const i of parts[k]!) for (const n of NEXT[i]!) if (free.has(n) && (best < 0 || far(n, centres[k]!) < far(best, centres[k]!) - 1e-9)) best = n;
      if (best < 0) {
        open.delete(k);
        continue;
      }
      free.delete(best);
      parts[k]!.push(best);
    }
    return parts;
  }

  /** Pole prowincji, które leży najbliżej jej środka. */
  function middle(part: readonly number[]): number {
    const x = part.reduce((sum, i) => sum + xOf(i), 0) / part.length;
    const y = part.reduce((sum, i) => sum + yOf(i), 0) / part.length;
    const off = (i: number) => (xOf(i) - x) * (xOf(i) - x) + (yOf(i) - y) * (yOf(i) - y);
    return part.reduce((best, i) => (off(i) < off(best) - 1e-9 ? i : best));
  }

  /** Pole po drugiej stronie wody, prosto przed siebie w jednym z sześciu kierunków. */
  function across(i: number, way: number): { water: number; to: number } | null {
    const { c, r } = cellOf(i);
    const one = around(c, r)[way]!;
    const two = around(one.c, one.r)[way]!;
    if ([one, two].some((n) => n.c < 0 || n.r < 0 || n.c >= cols || n.r >= rows)) return null;
    return { water: index(one.c, one.r), to: index(two.c, two.r) };
  }

  /** Układa mapę z ziarna albo oddaje null, gdy wyszła brzydka albo niegrywalna. Sama liczba daje wszędzie tę samą mapę. */
  function draw(seed: number): Layout | null {
    const random = { rng: seed | 0 };
    for (let i = 0; i < 3; i++) nextRandom(random);
    const { land, strait } = coast(random);
    const islands = pieces(land);
    if (land.length < size.cells || islands.length !== (strait ? 2 : 1) || islands.some((p) => p.length < size.cells / 4)) return null;

    // Środki daleko od siebie, a potem dwa razy przesunięte na środek tego, co wyrosło.
    let centres = [land[Math.floor(nextRandom(random) * land.length)]!];
    while (centres.length < size.provinces) {
      let [best, most] = [land[0]!, -1];
      for (const i of land) {
        const room = Math.min(...centres.map((c) => far(c, i))) * (0.85 + nextRandom(random) * 0.3);
        if (room > most) [best, most] = [i, room];
      }
      centres.push(best);
    }
    let parts = grow(land, centres);
    for (let i = 0; i < 3; i++) {
      centres = parts.map(middle);
      parts = grow(land, centres);
    }
    if (parts.some((p) => p.length < size.least || p.length > size.most)) return null;
    // Prowincja z dziurą w środku nie miałaby jednego brzegu.
    const owner = ownerOf(parts);
    if (owner.some((o, i) => NEXT[i]!.length === 6 && owner[NEXT[i]![0]!]! >= 0 && o !== owner[NEXT[i]![0]!] && NEXT[i]!.every((n) => owner[n] === owner[NEXT[i]![0]!]))) return null;

    const links = strait ? bridges(random, owner, islands[0]!) : [];
    if (!links) return null;
    const layout = { parts, links };
    return bordersOf(layout).every((next) => next.length >= 2) ? layout : null;
  }

  function ownerOf(parts: readonly (readonly number[])[]): number[] {
    const owner = new Array<number>(cols * rows).fill(WATER);
    parts.forEach((part, id) => part.forEach((i) => (owner[i] = id)));
    return owner;
  }

  /** Mosty między wyspami, możliwie daleko od siebie i każdy między inną parą prowincji. */
  function bridges(random: Random, owner: readonly number[], island: readonly number[]): Layout['links'] | null {
    const mainland = new Set(island);
    let options = island.flatMap((from) => [0, 1, 2, 3, 4, 5].flatMap((way) => {
      const over = across(from, way);
      return over && owner[over.water] === WATER && owner[over.to]! >= 0 && !mainland.has(over.to) ? [{ from, to: over.to }] : [];
    }));
    const [least, most] = size.strait.bridges;
    const links: Layout['links'] = [];
    const goal = whole(random, [least, most]);
    while (links.length < goal && options.length) {
      const room = (o: { from: number }) => (links.length ? Math.min(...links.map((l) => far(l.from, o.from))) : nextRandom(random));
      const [best] = options.map((o) => ({ o, room: room(o) })).sort((a, b) => b.room - a.room || a.o.from - b.o.from || a.o.to - b.o.to);
      if (links.length && best!.room < 2.5) break;
      links.push(best!.o);
      options = options.filter((o) => !links.some((l) => owner[l.from] === owner[o.from] || owner[l.to] === owner[o.to]));
    }
    return links.length >= least ? links : null;
  }

  /** Sąsiedzi każdej prowincji, rosnąco. */
  function bordersOf({ parts, links }: Layout): number[][] {
    const owner = ownerOf(parts);
    const next = parts.map((part, id) => new Set(part.flatMap((i) => NEXT[i]!.map((n) => owner[n]!)).filter((o) => o !== WATER && o !== id)));
    for (const { from, to } of links) {
      next[owner[from]!]!.add(owner[to]!);
      next[owner[to]!]!.add(owner[from]!);
    }
    return next.map((set) => [...set].sort((a, b) => a - b));
  }

  /** To samo pole na mapie odbitej w lustrze (`way` 1), obróconej (2) albo jedno i drugie (3). */
  function turned(i: number, way: number): number {
    let { c, r } = cellOf(i);
    if (way & 1) c = cols - 1 - c - (r % 2);
    if (way & 2) [c, r] = [cols - 1 - c, rows - 1 - r];
    return index(c, r);
  }

  /** Kajak pływa po jeziorze, a gdy go nie ma, to po zatoce możliwie blisko środka. */
  function kayakSpot(owner: readonly number[]): number {
    const water = [...owner.keys()].filter((i) => owner[i] === WATER);
    const lakes = new Set(pieces(water).filter((p) => p.length > 2 && p.every((i) => NEXT[i]!.length === 6)).flat());
    const worth = (i: number) => {
      const open = 6 - NEXT[i]!.filter((n) => owner[n] !== WATER).length;
      return open + (lakes.has(i) ? 4 : 0) - far(i, index(Math.floor(cols / 2), Math.floor(rows / 2))) * 0.12;
    };
    return water.reduce((best, i) => (worth(i) > worth(best) + 1e-9 ? i : best));
  }

  /** Rozdaje nazwy. Pięć z nich musi pasować do miejsca, a resztą rządzi los. */
  function names(random: Random, provinces: Province[], kayak: Cell): void {
    const mid = provinces.map((p) => middle(p.cells.map(({ c, r }) => index(c, r))));
    const free = new Set(provinces.map((p) => p.id));
    const give = (id: number, key: string) => {
      provinces[id]!.key = key;
      free.delete(id);
    };
    const least = (ids: readonly number[], by: (id: number) => number) => ids.reduce((best, id) => (by(id) < by(best) - 1e-9 ? id : best));
    const height = (id: number) => provinces[id]!.cells.reduce((sum, { r }) => sum + r, 0) / provinces[id]!.cells.length;
    give(least([...free], (id) => height(id)), FITTING.north);
    give(least([...free], (id) => xOf(mid[id]!)), FITTING.west);
    give(least([...free], (id) => Math.min(...provinces[id]!.cells.map(({ c, r }) => far(index(c, r), index(kayak.c, kayak.r))))), FITTING.harbour);
    const pairs = [...free].flatMap((id) => provinces[id]!.next.filter((n) => free.has(n) && height(n) - height(id) > 1).map((n) => [id, n] as const));
    const [upper, lower] = pairs[Math.floor(nextRandom(random) * pairs.length)] ?? [...free];
    give(upper!, FITTING.upper);
    give(lower!, FITTING.lower);
    const rest = Object.keys(PROVINCE_NAMES).filter((key) => !Object.values<string>(FITTING).includes(key)).sort();
    for (const id of [...free].sort((a, b) => a - b)) give(id, rest.splice(Math.floor(nextRandom(random) * rest.length), 1)[0]!);
  }

  /** Czy pole leży przy wodzie. Brzeg planszy też jest wodą. */
  const coastal = (i: number, dry: ReadonlySet<number>): boolean => NEXT[i]!.length < 6 || NEXT[i]!.some((n) => !dry.has(n));

  return { cellOf, draw, bordersOf, turned, kayakSpot, names, coastal, ownerOf };
}

const grids = new Map<number, Grid>();
function grid(size: number): Grid {
  let found = grids.get(size);
  if (!found) grids.set(size, (found = gridOf(LANDS[size]!)));
  return found;
}

/** Układa mapę z ziarna albo oddaje null, gdy wyszła brzydka albo niegrywalna. `size` to miejsce w `LANDS`. */
export const draw = (seed: number, size: number): Layout | null => grid(size).draw(seed);
export const bordersOf = (layout: Layout, size: number): number[][] => grid(size).bordersOf(layout);

/** Która wielkość mapy jest dla tylu graczy. */
export const sizeFor = (players: number): number => LANDS.findIndex(({ players: [least, most] }) => players >= least && players <= most);

/** Każda mapa ma cztery strony: zwykłą, lustrzaną, obróconą i obróconą lustrzaną. */
const SIDES = 4;
/** Numery map tej wielkości idą jeden za drugim: pierwszy i ile ich jest. */
export function mapsFor(size: number): { first: number; count: number } {
  const before = ATLAS.slice(0, size).reduce((sum, maps) => sum + maps.length, 0);
  return { first: before * SIDES, count: ATLAS[size]!.length * SIDES };
}

/** Wielkość mapy o tym numerze i jej wpis w `data/maps.ts`. */
function entryOf(id: number): { size: number; entry: MapEntry; side: number } {
  let at = Math.floor(id / SIDES);
  for (let size = 0; size < ATLAS.length; size++) {
    const entry = ATLAS[size]![at];
    if (entry) return { size, entry, side: id % SIDES };
    at -= ATLAS[size]!.length;
  }
  throw new Error(`Nie ma mapy ${id}`);
}
export const landOfMap = (id: number): LandSize => LANDS[entryOf(id).size]!;

const known = new Map<number, WorldMap>();

/** Mapa o tym numerze. Stan wojny pamięta tylko numer. */
export function mapOf(id: number): WorldMap {
  const ready = known.get(id);
  if (ready) return ready;
  const { size, entry, side } = entryOf(id);
  const { cellOf, turned, kayakSpot, names, coastal, ownerOf } = grid(size);
  const layout = draw(entry[0], size);
  if (!layout) throw new Error(`Nie ma mapy ${id}`);
  const parts = layout.parts.map((part) => part.map((i) => turned(i, side)).sort((a, b) => a - b));
  const links = layout.links.map(({ from, to }) => ({ from: turned(from, side), to: turned(to, side) }));
  const next = bordersOf({ parts, links }, size);
  const dry = new Set(parts.flat());
  const provinces = parts.map((part, at) => ({ id: at, key: '', cells: part.map(cellOf), next: next[at]!, coast: part.some((i) => coastal(i, dry)) }));
  const kayak = cellOf(kayakSpot(ownerOf(parts)));
  names({ rng: id * 7919 + 17 }, provinces, kayak);
  const map = { provinces, bridges: links.map(({ from, to }) => ({ from: cellOf(from), to: cellOf(to) })), kayak };
  known.set(id, map);
  return map;
}

/** Numer prowincji zapisany jednym znakiem. Pierwsze 36 znaków jest takich jak w `toString(36)`. */
const SIGNS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
export const codeOf = (province: number): string => SIGNS[province]!;
const read = (code: string): number[] => [...code].map((sign) => SIGNS.indexOf(sign));

/** Stolice przy tej liczbie graczy, w `data/maps.ts` jedna za drugą, od najmniejszej liczby. */
export function seatsOf(id: number, players: number): number[] {
  const { size, entry } = entryOf(id);
  let from = 0;
  for (let n = LANDS[size]!.players[0]; n < players; n++) from += n;
  return read(entry[1].slice(from, from + players));
}

/** Trzy sklepy przy tej liczbie graczy. */
export function shopsOf(id: number, players: number): number[] {
  const { size, entry } = entryOf(id);
  const at = (players - LANDS[size]!.players[0]) * 3;
  return read(entry[2].slice(at, at + 3));
}

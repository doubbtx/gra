import * as THREE from 'three';
import { part } from '../../ui/kit.ts';
import { LANDS, type LandSize } from '../data/map.ts';
import { around, landOfMap, mapOf, type Cell, type Province } from '../sim/map.ts';

// Kształt prowincji w przestrzeni. Jedno pole siatki ma szerokość 1, a mapa leży na płaszczyźnie y = 0.

export type Flat = { x: number; z: number };

/** Wysokość brzegu prowincji. Środki pól są trochę wyżej, stąd fałdy terenu. */
export const RIM = 0.42;
const ROW = Math.sqrt(3) / 2;
const RADIUS = 1 / Math.sqrt(3);
const GAP = 0.055;

const sizeOf = ({ cols, rows }: LandSize) => ({ width: cols, depth: (rows - 1) * ROW + 2 * RADIUS });
/** Tyle miejsca na mapę jest na stole. Stół jest zawsze taki sam, więc większe mapy leżą na nim w mniejszej skali. */
export const MAP_SIZE = sizeOf(LANDS[0]!);
export function scaleOf(map: number): number {
  const { width, depth } = sizeOf(landOfMap(map));
  return Math.min(MAP_SIZE.width / width, MAP_SIZE.depth / depth);
}

/** Stała „losowość” z numeru, żeby mapa zawsze wyglądała tak samo. */
export function noise(a: number, b: number, salt = 0): number {
  let t = Math.imul(a + 101, 374761393) ^ Math.imul(b + 57, 668265263) ^ Math.imul(salt + 13, 1274126177);
  t = Math.imul(t ^ (t >>> 13), 1274126177);
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}

export const center = ({ c, r }: Cell, { cols, rows }: LandSize): Flat => ({
  x: c + (r % 2 ? 0.5 : 0) + 0.5 - cols / 2,
  z: (r - (rows - 1) / 2) * ROW,
});

type Corner = Flat & { key: string };

/** Rogi pola. Sąsiednie pola liczą ten sam róg tak samo, więc po przesunięciu dalej do siebie pasują. */
function corners(c: number, r: number, land: LandSize): Corner[] {
  const mid = center({ c, r }, land);
  return Array.from({ length: 6 }, (_, k) => {
    const angle = ((k * 60 - 30) * Math.PI) / 180;
    const x = mid.x + Math.cos(angle) * RADIUS;
    const z = mid.z + Math.sin(angle) * RADIUS;
    const a = Math.round(x * 2 + 100);
    const b = Math.round((z / RADIUS) * 2 + 100);
    return { x: x + (noise(a, b) - 0.5) * 0.3, z: z + (noise(a, b, 1) - 0.5) * 0.3, key: `${a},${b}` };
  });
}

export type Shape = {
  /** Brzeg prowincji, już odsunięty od sąsiadów. */
  rim: Flat[];
  /** Środki pól od najbliższego do najdalszego od środka prowincji. */
  spots: Flat[];
  cells: { mid: Flat; high: number; ring: Flat[] }[];
};

function shapeOf(province: Province, land: LandSize): Shape {
  const mine = new Set(province.cells.map(({ c, r }) => `${c},${r}`));
  const next = new Map<string, Corner>();
  const where = new Map<string, Corner>();
  for (const { c, r } of province.cells) {
    const ring = corners(c, r, land);
    around(c, r).forEach((side, k) => {
      where.set(ring[k]!.key, ring[k]!);
      if (!mine.has(`${side.c},${side.r}`)) next.set(ring[k]!.key, ring[(k + 1) % 6]!);
    });
  }
  const first = where.get([...next.keys()][0]!)!;
  const loop = [first];
  for (let at = next.get(first.key)!; at.key !== first.key; at = next.get(at.key)!) loop.push(at);
  const rim = inset(loop, GAP);
  const moved = new Map(loop.map((corner, i) => [corner.key, rim[i]!]));

  const cells = province.cells.map(({ c, r }) => ({
    mid: center({ c, r }, land),
    high: RIM + 0.05 + noise(c, r, 2) * 0.2,
    ring: corners(c, r, land).map((corner) => moved.get(corner.key) ?? corner),
  }));
  const x = cells.reduce((sum, cell) => sum + cell.mid.x, 0) / cells.length;
  const z = cells.reduce((sum, cell) => sum + cell.mid.z, 0) / cells.length;
  const spots = cells.map((cell) => cell.mid).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  return { rim, spots, cells };
}

/** Odsuwa brzeg do środka. Brzeg biegnie zgodnie z zegarem, patrząc z góry. */
export function inset(loop: readonly Flat[], by: number): Flat[] {
  return loop.map((at, i) => {
    const before = loop[(i + loop.length - 1) % loop.length]!;
    const after = loop[(i + 1) % loop.length]!;
    const normal = (a: Flat, b: Flat) => {
      const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return { x: -(b.z - a.z) / length, z: (b.x - a.x) / length };
    };
    const n1 = normal(before, at);
    const n2 = normal(at, after);
    const x = n1.x + n2.x;
    const z = n1.z + n2.z;
    const scale = by / Math.max(0.5, (x * x + z * z) / 2);
    return { x: at.x + x * scale, z: at.z + z * scale };
  });
}

/** Kształty wszystkich prowincji na mapie o tym numerze. */
export const shapesOf = (map: number): readonly Shape[] => mapOf(map).provinces.map((province) => shapeOf(province, landOfMap(map)));

function mesh(points: number[], color: string, finish?: 'glow'): THREE.Mesh {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return part(geometry, color, finish);
}

/** Wierzch prowincji: pofałdowany teren z trójkątów. */
export function ground(shape: Shape, color: string): THREE.Mesh {
  const points: number[] = [];
  for (const { mid, high, ring } of shape.cells) {
    ring.forEach((a, k) => {
      const b = ring[(k + 1) % 6]!;
      points.push(mid.x, high, mid.z, b.x, RIM, b.z, a.x, RIM, a.z);
    });
  }
  return mesh(points, color);
}

/** Ściany boczne od brzegu do stołu. */
export function cliff(shape: Shape, color: string): THREE.Mesh {
  const points: number[] = [];
  shape.rim.forEach((a, i) => {
    const b = shape.rim[(i + 1) % shape.rim.length]!;
    points.push(a.x, RIM, a.z, b.x, RIM, b.z, b.x, 0, b.z, a.x, RIM, a.z, b.x, 0, b.z, a.x, 0, a.z);
  });
  return mesh(points, color);
}

/** Świecąca obwódka, którą widać z góry i z boku. */
export function outline(shape: Shape, color: string, width = 0.13, y = RIM + 0.07): THREE.Mesh {
  const outer = inset(shape.rim, -0.03);
  const inner = inset(shape.rim, width);
  const points: number[] = [];
  outer.forEach((a, i) => {
    const j = (i + 1) % outer.length;
    const b = outer[j]!;
    const c = inner[i]!;
    const d = inner[j]!;
    points.push(a.x, y, a.z, c.x, y, c.z, b.x, y, b.z, b.x, y, b.z, c.x, y, c.z, d.x, y, d.z);
    points.push(a.x, y, a.z, b.x, y, b.z, b.x, y - 0.12, b.z, a.x, y, a.z, b.x, y - 0.12, b.z, a.x, y - 0.12, a.z);
  });
  return mesh(points, color, 'glow');
}

/** Strzałka lecąca łukiem z prowincji do prowincji. Pocisk leci wyżej (`high`). */
export function arrow(from: Flat, to: Flat, color: string, edge: string, high = false): THREE.Mesh[] {
  const length = Math.hypot(to.x - from.x, to.z - from.z) || 1;
  const dx = (to.x - from.x) / length;
  const dz = (to.z - from.z) / length;
  const start = Math.min(0.45, length * 0.2);
  const stop = length - 0.12;
  const top = (0.35 + length * 0.16) * (high ? 2.2 : 1);
  const at = (t: number, side: number, lift: number): [number, number, number] => {
    const along = start + (stop - start) * t;
    return [from.x + dx * along - dz * side, RIM + 0.5 + lift + top * 4 * t * (1 - t), from.z + dz * along + dx * side];
  };
  const ribbon = (grow: number, lift: number, paint: string) => {
    const points: number[] = [];
    const head = 1 - Math.min(0.45, 0.62 / (stop - start));
    const steps = 9;
    const w = (high ? 0.06 : 0.13) + grow;
    for (let i = 0; i < steps; i++) {
      const a = (head * i) / steps - (i === 0 ? grow / length : 0);
      const b = (head * (i + 1)) / steps;
      points.push(...at(a, -w, lift), ...at(b, w, lift), ...at(b, -w, lift), ...at(a, -w, lift), ...at(a, w, lift), ...at(b, w, lift));
    }
    const h = (high ? 0.22 : 0.36) + grow * 1.7;
    points.push(...at(head - grow / length, -h, lift), ...at(head - grow / length, h, lift), ...at(1 + (grow * 2) / length, 0, lift));
    return mesh(points, paint, 'glow');
  };
  return [ribbon(0.06, -0.02, edge), ribbon(0, 0, color)];
}

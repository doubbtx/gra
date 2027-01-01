import type { Vec } from '../../sim/types.ts';
import { BAYS, carBox, HALL, hallAt, HEAP, SHELVES, shiftAt, TABLES, type Bay, type Box } from '../data/hall.ts';
import { CAR, type SlotSpot } from '../data/parts.ts';
import { RULES } from '../data/rules.ts';

export const dist = (ax: number, ay: number, bx: number, by: number): number => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
const clamp = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));

/** Punkt pojazdu na podłodze hali. */
export const inHall = (bay: Bay, x: number, y: number): Vec => ({ x: bay.x - bay.side * x, y: bay.y - bay.side * y });

/** Gdzie stanąć, żeby dosięgnąć tego miejsca: przy najbliższym boku pojazdu. */
export function standBy(bay: Bay, spot: { x: number; y: number }): Vec {
  const gap = 0.6;
  const side = CAR.w - Math.abs(spot.x);
  const end = CAR.l - Math.abs(spot.y);
  return side < end ? inHall(bay, (spot.x < 0 ? -1 : 1) * (CAR.w + gap), spot.y) : inHall(bay, spot.x, (spot.y < 0 ? -1 : 1) * (CAR.l + gap));
}
/** Korba jest z przodu pojazdu. */
export const CRANK = { x: 0, y: CAR.l, z: 0.5 };
export const slotSpot = (bay: Bay, slot: SlotSpot): Vec => inHall(bay, slot.x, slot.y);

const FIXED: readonly Box[] = [...TABLES, ...SHELVES];
/** Obie hale są takie same, więc wszystko liczy się tak, jakby działo się w pierwszej. */
const HOME = BAYS.slice(0, 8);

/** Wypycha kółko z przeszkód. `gone` to stanowiska, z których pojazd już wyjechał. */
export function settle(at: Vec, r: number, gone: (bay: number) => boolean): Vec {
  const shift = shiftAt(at.x);
  const first = hallAt(at.x) * 8;
  let { x, y } = at;
  x -= shift;
  const push = (box: Box): void => {
    const nx = clamp(x, box.x - box.w, box.x + box.w);
    const ny = clamp(y, box.y - box.h, box.y + box.h);
    const d = dist(x, y, nx, ny);
    if (d >= r) return;
    if (d > 1e-6) {
      x = nx + ((x - nx) / d) * r;
      y = ny + ((y - ny) / d) * r;
      return;
    }
    // Środek kółka jest w środku skrzyni: wychodzi najbliższym bokiem.
    const [left, right, down, up] = [x - box.x + box.w, box.x + box.w - x, y - box.y + box.h, box.y + box.h - y];
    const least = Math.min(left, right, down, up);
    if (least === left) x = box.x - box.w - r;
    else if (least === right) x = box.x + box.w + r;
    else if (least === down) y = box.y - box.h - r;
    else y = box.y + box.h + r;
  };
  HOME.forEach((bay, i) => gone(first + i) || push(carBox(bay)));
  FIXED.forEach(push);
  const d = dist(x, y, HEAP.x, HEAP.y);
  if (d < HEAP.r + r) {
    const k = (HEAP.r + r) / Math.max(d, 1e-6);
    x = d > 1e-6 ? HEAP.x + (x - HEAP.x) * k : HEAP.x + HEAP.r + r;
    y = HEAP.y + (y - HEAP.y) * k;
  }
  return { x: clamp(x, -HALL.w + r, HALL.w - r) + shift, y: clamp(y, -HALL.h + r, HALL.h - r) };
}

/** Czy odcinek omija skrzynię powiększoną o `pad`. */
function misses(ax: number, ay: number, bx: number, by: number, box: Box, pad: number): boolean {
  let [from, to] = [0, 1];
  for (const [a, d, mid, half] of [[ax, bx - ax, box.x, box.w + pad], [ay, by - ay, box.y, box.h + pad]] as const) {
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(a - mid) >= half) return true;
      continue;
    }
    const [one, two] = [(mid - half - a) / d, (mid + half - a) / d];
    from = Math.max(from, Math.min(one, two));
    to = Math.min(to, Math.max(one, two));
    if (from >= to) return true;
  }
  return false;
}
const PAD = RULES.body - 0.02;
export function isClear(ax: number, ay: number, bx: number, by: number): boolean {
  const shift = shiftAt(ax);
  return shift === shiftAt(bx) && isOpen(ax - shift, ay, bx - shift, by);
}
function isOpen(ax: number, ay: number, bx: number, by: number): boolean {
  const long = (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
  const t = long < 1e-9 ? 0 : clamp(((HEAP.x - ax) * (bx - ax) + (HEAP.y - ay) * (by - ay)) / long, 0, 1);
  if (dist(ax + (bx - ax) * t, ay + (by - ay) * t, HEAP.x, HEAP.y) < HEAP.r + PAD) return false;
  return HOME.every((bay) => misses(ax, ay, bx, by, carBox(bay), PAD)) && FIXED.every((box) => misses(ax, ay, bx, by, box, PAD));
}

type Net = { nodes: Vec[]; far: number[][] };
let net: Net | null = null;
/** Punkty, przez które chodzą boty, i odległości między nimi. Hala jest zawsze ta sama, więc liczy się to raz. */
function paths(): Net {
  if (net) return net;
  const nodes: Vec[] = [];
  const corners = (box: Box) => {
    const [w, h] = [box.w + RULES.body + 0.1, box.h + RULES.body + 0.1];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) nodes.push({ x: box.x + i * w, y: box.y + j * h });
  };
  HOME.forEach((bay) => corners(carBox(bay)));
  FIXED.forEach(corners);
  const ring = HEAP.r + RULES.body + 0.35;
  for (const [i, j] of [[1, 0], [0.71, 0.71], [0, 1], [-0.71, 0.71], [-1, 0], [-0.71, -0.71], [0, -1], [0.71, -0.71]] as const) nodes.push({ x: HEAP.x + i * ring, y: HEAP.y + j * ring });
  const inside = nodes.filter((n) => Math.abs(n.x) < HALL.w - RULES.body && Math.abs(n.y) < HALL.h - RULES.body && isClear(n.x, n.y, n.x, n.y));
  const far = inside.map((a) => inside.map((b) => (isClear(a.x, a.y, b.x, b.y) ? dist(a.x, a.y, b.x, b.y) : Infinity)));
  for (let k = 0; k < inside.length; k++) for (let i = 0; i < inside.length; i++) for (let j = 0; j < inside.length; j++) far[i]![j] = Math.min(far[i]![j]!, far[i]![k]! + far[k]![j]!);
  return (net = { nodes: inside, far });
}

/** Ile jest do przejścia i dokąd iść najpierw. */
export function route(ax: number, ay: number, bx: number, by: number): { x: number; y: number; far: number } {
  const shift = shiftAt(ax);
  if (shift !== shiftAt(bx)) return { x: ax, y: ay, far: Infinity };
  const { x, y, far } = walk(ax - shift, ay, bx - shift, by);
  return { x: x + shift, y, far };
}
function walk(ax: number, ay: number, bx: number, by: number): { x: number; y: number; far: number } {
  if (isClear(ax, ay, bx, by)) return { x: bx, y: by, far: dist(ax, ay, bx, by) };
  const { nodes, far } = paths();
  const ends = nodes.map((n) => (isClear(n.x, n.y, bx, by) ? dist(n.x, n.y, bx, by) : Infinity));
  let best = { x: bx, y: by, far: Infinity };
  nodes.forEach((n, i) => {
    const first = dist(ax, ay, n.x, n.y);
    // Punkt, na którym się już stoi, nigdzie nie prowadzi.
    if (first < 0.15 || first > 9 || !isClear(ax, ay, n.x, n.y)) return;
    for (let j = 0; j < nodes.length; j++) {
      const all = first + far[i]![j]! + ends[j]!;
      if (all < best.far) best = { x: n.x, y: n.y, far: all };
    }
  });
  return best.far < Infinity ? best : { x: bx, y: by, far: dist(ax, ay, bx, by) + 3 };
}

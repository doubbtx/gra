import { nextRandom } from '../../sim/rng.ts';
import { COVERS, RULES, type CoverKind } from '../data/rules.ts';
import type { Bucket, Cover, Puddle } from './types.ts';

type Point = { x: number; y: number };
/** Kwadrat odległości. */
export const far2 = (a: Point, b: Point): number => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
const KINDS: readonly CoverKind[] = ['sheet', 'bags', 'barrels', 'boxes'];
/** Rzędy osłon, od koszar do sklepu. Między nimi zawsze jest kawałek gołego placu. */
const ROWS = [6.4, 10.6, 14.8, 19];

/** Plac: szerokość i osłony. */
export type Yard = { h: number; covers: readonly Cover[] };
export const isBig = (h: number): boolean => h > RULES.yard.h[0];
/** Gdzie stoi kapral. */
export const guardSpot = (h: number): Point => ({ x: RULES.guard.x, y: h / 2 });

/** Osłony, wiadra i kałuże na jedną noc. */
export function layout(holder: { rng: number }, h: number, night = 0): { covers: Cover[]; buckets: Bucket[]; puddles: Puddle[] } {
  const big = isBig(h);
  const pick = (): CoverKind => KINDS[Math.floor(nextRandom(holder) * KINDS.length)]!;
  const covers = ROWS.flatMap((x, row): Cover[] => {
    // Raz jedna osłona pośrodku, raz dwie po bokach, więc nie da się przejść całego placu w jednym cieniu.
    const lone = row % 2 === (nextRandom(holder) < 0.5 ? 0 : 1);
    const at = (from: number, to: number): Cover => ({ x: x + (nextRandom(holder) - 0.5) * 1.2, y: from + nextRandom(holder) * (to - from), kind: pick() });
    // Na szerokim placu w rzędzie jest o jedną osłonę więcej.
    if (big) return lone ? [at(3.8, 5.8), at(h - 5.8, h - 3.8)] : [at(1.9, 3.4), at(h / 2 - 1, h / 2 + 1), at(h - 3.4, h - 1.9)];
    return lone ? [at(3.4, h - 3.4)] : [at(1.9, 3.4), at(h - 3.4, h - 1.9)];
  });
  const buckets: Bucket[] = [];
  while (buckets.length < RULES.bucket.count[big ? 1 : 0]) {
    const spot = { x: 5 + nextRandom(holder) * 16, y: 1 + nextRandom(holder) * (h - 2) };
    const free = covers.every((c) => Math.abs(c.x - spot.x) > COVERS[c.kind].w / 2 + 0.9 || Math.abs(c.y - spot.y) > COVERS[c.kind].h / 2 + 0.9);
    if (free && buckets.every((b) => far2(b, spot) > 9)) buckets.push({ ...spot, vx: 0, vy: 0 });
  }
  const puddles: Puddle[] = [];
  const [least, most] = RULES.puddle.size;
  while (night && puddles.length < RULES.puddle.count[big ? 1 : 0]) {
    const r = least + nextRandom(holder) * (most - least);
    const spot = { x: 4.6 + nextRandom(holder) * 16.5, y: r + nextRandom(holder) * (h - 2 * r), r };
    const free = covers.every((c) => Math.abs(c.x - spot.x) > COVERS[c.kind].w / 2 + r * 0.6 || Math.abs(c.y - spot.y) > COVERS[c.kind].h / 2 + r * 0.6);
    if (free && puddles.every((p) => far2(p, spot) > (p.r + r) * (p.r + r))) puddles.push(spot);
  }
  return { covers, buckets, puddles };
}

/** Czy stoi w kałuży. */
export const isWet = (puddles: readonly Puddle[], x: number, y: number): boolean => puddles.some((p) => far2(p, { x, y }) < p.r * p.r);

/** Jaką część drogi z `a` do `b` da się przejść, zanim trafi się na osłonę powiększoną o `grow`. 1, gdy nic nie stoi na drodze. */
export function reachOf(a: Point, b: Point, cover: Cover, grow = 0): number {
  const { w, h } = COVERS[cover.kind];
  let [from, to] = [0, 1];
  for (const [start, end, middle, half] of [[a.x, b.x, cover.x, w / 2 + grow], [a.y, b.y, cover.y, h / 2 + grow]] as const) {
    const way = end - start;
    const [low, high] = [middle - half, middle + half];
    if (Math.abs(way) < 1e-9) {
      if (start <= low || start >= high) return 1;
      continue;
    }
    const [t1, t2] = [(low - start) / way, (high - start) / way];
    from = Math.max(from, Math.min(t1, t2));
    to = Math.min(to, Math.max(t1, t2));
  }
  return from < to ? from : 1;
}

/** Czy kapral widzi to miejsce, gdy patrzy na plac. Z tego samego rysuje się światło latarki. */
export const isLit = ({ h, covers }: Yard, x: number, y: number): boolean => x > RULES.home && covers.every((c) => reachOf(guardSpot(h), { x, y }, c) === 1);

/** Wypycha koło z osłon, z kaprala i z murów. Oddaje, czy o coś się oparło. */
export function settle({ h: wide, covers }: Yard, body: { x: number; y: number; vx: number; vy: number }, radius: number): boolean {
  let hit = false;
  const push = (nx: number, ny: number, by: number) => {
    hit = true;
    body.x += nx * by;
    body.y += ny * by;
    const into = body.vx * nx + body.vy * ny;
    if (into < 0) {
      body.vx -= into * nx;
      body.vy -= into * ny;
    }
  };
  for (const cover of covers) {
    const { w, h } = COVERS[cover.kind];
    const [ox, oy] = [body.x - cover.x, body.y - cover.y];
    const [cx, cy] = [Math.max(-w / 2, Math.min(w / 2, ox)), Math.max(-h / 2, Math.min(h / 2, oy))];
    const [gx, gy] = [ox - cx, oy - cy];
    const far2 = gx * gx + gy * gy;
    if (far2 >= radius * radius) continue;
    if (far2 > 1e-9) {
      const far = Math.sqrt(far2);
      push(gx / far, gy / far, radius - far);
    } else if (w / 2 - Math.abs(ox) < h / 2 - Math.abs(oy)) push(ox < 0 ? -1 : 1, 0, w / 2 - Math.abs(ox) + radius);
    else push(0, oy < 0 ? -1 : 1, h / 2 - Math.abs(oy) + radius);
  }
  const guard = guardSpot(wide);
  const [gx, gy] = [body.x - guard.x, body.y - guard.y];
  const far = Math.sqrt(gx * gx + gy * gy);
  const least = radius + RULES.guard.radius;
  if (far < least) push(far > 1e-6 ? gx / far : -1, far > 1e-6 ? gy / far : 0, least - far);
  if (body.x < radius) push(1, 0, radius - body.x);
  if (body.x > RULES.yard.w - radius) push(-1, 0, body.x - RULES.yard.w + radius);
  if (body.y < radius) push(0, 1, radius - body.y);
  if (body.y > wide - radius) push(0, -1, body.y - wide + radius);
  return hit;
}

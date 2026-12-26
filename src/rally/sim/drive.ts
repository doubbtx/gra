import type { Point, Racer } from './types.ts';

/** Skręt kierownicy w stronę punktu, od -1 do 1. */
export function steerTo(r: Racer, goal: Point): number {
  const dx = goal.x - r.x;
  const dy = goal.y - r.y;
  const far = Math.sqrt(dx * dx + dy * dy) || 1;
  const cross = (r.hx * dy - r.hy * dx) / far;
  if (r.hx * dx + r.hy * dy < 0) return cross >= 0 ? 1 : -1;
  return Math.max(-1, Math.min(1, cross * 3.4));
}

/** Mały obrót wektora bez funkcji trygonometrycznych. W prawo jest dodatni. */
export function rotate(v: { hx: number; hy: number }, angle: number): void {
  const t = angle / 2;
  const down = 1 + t * t;
  const cos = (1 - t * t) / down;
  const sin = (2 * t) / down;
  const { hx, hy } = v;
  v.hx = hx * cos - hy * sin;
  v.hy = hx * sin + hy * cos;
}

/** Sinus i cosinus kąta poślizgu: o ile maska wyprzedza kierunek jazdy. W prawo jest dodatni. */
export function slipOf(r: Pick<Racer, 'hx' | 'hy' | 'vx' | 'vy'>): { sin: number; cos: number } {
  const speed = Math.sqrt(r.vx * r.vx + r.vy * r.vy);
  if (speed < 0.5) return { sin: 0, cos: 1 };
  return { sin: (r.vx * r.hy - r.vy * r.hx) / speed, cos: (r.vx * r.hx + r.vy * r.hy) / speed };
}

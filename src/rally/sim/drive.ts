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

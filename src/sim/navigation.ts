import { RULES } from '../data/rules.ts';
import { distance, hasClearPath, isFree } from './geometry.ts';
import type { Arena, Vec } from './types.ts';

const CELL = 40;
const WALK_RADIUS = RULES.playerRadius + 2;

export type Grid = { arena: Arena; cols: number; rows: number; free: boolean[] };

export function buildGrid(arena: Arena): Grid {
  const cols = Math.floor(arena.width / CELL);
  const rows = Math.floor(arena.height / CELL);
  const free: boolean[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      free.push(isFree(arena, (col + 0.5) * CELL, (row + 0.5) * CELL, WALK_RADIUS));
    }
  }
  return { arena, cols, rows, free };
}

function centerOf(grid: Grid, cell: number): Vec {
  return { x: ((cell % grid.cols) + 0.5) * CELL, y: (Math.floor(cell / grid.cols) + 0.5) * CELL };
}

/** Najbliższe wolne pole, z którego widać dany punkt, żeby nie wybrać pola po drugiej stronie muru. */
function nearestCell(grid: Grid, point: Vec): number {
  const col = Math.floor(point.x / CELL);
  const row = Math.floor(point.y / CELL);
  let best = -1;
  let bestDistance = Infinity;
  for (let r = Math.max(0, row - 2); r <= Math.min(grid.rows - 1, row + 2); r++) {
    for (let c = Math.max(0, col - 2); c <= Math.min(grid.cols - 1, col + 2); c++) {
      const cell = r * grid.cols + c;
      if (!grid.free[cell]) continue;
      const center = centerOf(grid, cell);
      const d = distance(center, point);
      if (d < bestDistance && hasClearPath(grid.arena, center, point, 2)) {
        best = cell;
        bestDistance = d;
      }
    }
  }
  return best;
}

/**
 * Punkt, w którego stronę trzeba iść, żeby dojść do celu, omijając przeszkody.
 * Zawsze zwraca nowy obiekt: cel bywa nabojem albo graczem, a bot nie może trzymać żywego kawałka stanu gry.
 */
export function nextWaypoint(grid: Grid, from: Vec, goal: Vec): Vec {
  if (distance(from, goal) < 50 || hasClearPath(grid.arena, from, goal, WALK_RADIUS)) return { x: goal.x, y: goal.y };
  const start = nearestCell(grid, from);
  const end = nearestCell(grid, goal);
  if (start < 0 || end < 0 || start === end) return { x: goal.x, y: goal.y };

  const { cols, rows, free } = grid;
  const steps = new Array<number>(free.length).fill(-1);
  const queue = [end];
  steps[end] = 0;
  for (let head = 0; head < queue.length && steps[start] === -1; head++) {
    const cell = queue[head]!;
    for (const next of neighbours(cell, cols, rows, free)) {
      if (steps[next] !== -1) continue;
      steps[next] = steps[cell]! + 1;
      queue.push(next);
    }
  }
  if (steps[start] === -1) return { x: goal.x, y: goal.y };

  // Idziemy po polach do celu i skracamy drogę do najdalszego, które widać w linii prostej.
  let cell = start;
  let waypoint = centerOf(grid, start);
  for (let i = 0; i < 12 && cell !== end; i++) {
    let best = cell;
    for (const next of neighbours(cell, cols, rows, free)) {
      if (steps[next]! >= 0 && steps[next]! < steps[best]!) best = next;
    }
    if (best === cell) break;
    cell = best;
    const center = centerOf(grid, cell);
    // Na sąsiednie pole wchodzimy nawet wtedy, gdy trzeba otrzeć się o narożnik. Inaczej bot stałby na swoim polu do końca meczu.
    const nextDoor = i === 0 && distance(from, waypoint) < CELL * 0.71;
    if (!nextDoor && !hasClearPath(grid.arena, from, center, WALK_RADIUS)) break;
    waypoint = center;
  }
  return waypoint;
}

function neighbours(cell: number, cols: number, rows: number, free: boolean[]): number[] {
  const col = cell % cols;
  const row = Math.floor(cell / cols);
  const open = (c: number, r: number) => c >= 0 && r >= 0 && c < cols && r < rows && free[r * cols + c]!;
  const result: number[] = [];
  const left = open(col - 1, row);
  const right = open(col + 1, row);
  const up = open(col, row - 1);
  const down = open(col, row + 1);
  if (left) result.push(cell - 1);
  if (right) result.push(cell + 1);
  if (up) result.push(cell - cols);
  if (down) result.push(cell + cols);
  // Na ukos tylko wtedy, gdy oba sąsiednie pola są wolne, żeby nie ścinać narożników.
  if (left && up && open(col - 1, row - 1)) result.push(cell - cols - 1);
  if (right && up && open(col + 1, row - 1)) result.push(cell - cols + 1);
  if (left && down && open(col - 1, row + 1)) result.push(cell + cols - 1);
  if (right && down && open(col + 1, row + 1)) result.push(cell + cols + 1);
  return result;
}

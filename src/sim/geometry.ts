import type { Arena, Solid, Vec } from './types.ts';

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function distance(a: Vec, b: Vec): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Wypycha koło z jednej przeszkody. Zwraca kierunek wypchnięcia albo null, gdy się nie stykają. */
function pushOutOfSolid(solid: Solid, body: Vec, radius: number): Vec | null {
  if (solid.kind === 'disc') {
    const dx = body.x - solid.x;
    const dy = body.y - solid.y;
    const reach = solid.r + radius;
    const d2 = dx * dx + dy * dy;
    if (d2 >= reach * reach) return null;
    const d = Math.sqrt(d2);
    const nx = d > 0 ? dx / d : 1;
    const ny = d > 0 ? dy / d : 0;
    body.x = solid.x + nx * reach;
    body.y = solid.y + ny * reach;
    return { x: nx, y: ny };
  }

  const nearX = clamp(body.x, solid.x, solid.x + solid.w);
  const nearY = clamp(body.y, solid.y, solid.y + solid.h);
  const dx = body.x - nearX;
  const dy = body.y - nearY;
  const d2 = dx * dx + dy * dy;
  if (d2 >= radius * radius) return null;

  if (d2 > 0) {
    const d = Math.sqrt(d2);
    body.x = nearX + (dx / d) * radius;
    body.y = nearY + (dy / d) * radius;
    return { x: dx / d, y: dy / d };
  }

  // Środek koła jest wewnątrz prostokąta: wychodzimy najbliższą ścianą.
  const left = body.x - solid.x;
  const right = solid.x + solid.w - body.x;
  const top = body.y - solid.y;
  const bottom = solid.y + solid.h - body.y;
  const least = Math.min(left, right, top, bottom);
  if (least === left) {
    body.x = solid.x - radius;
    return { x: -1, y: 0 };
  }
  if (least === right) {
    body.x = solid.x + solid.w + radius;
    return { x: 1, y: 0 };
  }
  if (least === top) {
    body.y = solid.y - radius;
    return { x: 0, y: -1 };
  }
  body.y = solid.y + solid.h + radius;
  return { x: 0, y: 1 };
}

/**
 * Wypycha koło ze wszystkich przeszkód i do środka areny. Woła `onContact` dla każdego zetknięcia.
 * Przeszkody niższe niż `z` pomija. Żywopłot wokół areny zatrzymuje wszystko, bez względu na wysokość.
 */
export function resolveContacts(
  arena: Arena,
  body: Vec,
  radius: number,
  z = 0,
  onContact?: (normal: Vec) => void,
): void {
  // Tam, gdzie dwie ściany się stykają, jedna potrafi wepchnąć w drugą. Dlatego sprawdzamy jeszcze raz, aż będzie wolne.
  for (let pass = 0; pass < 3; pass++) {
    if (!pushOut(arena, body, radius, z, onContact)) return;
  }
}

function pushOut(arena: Arena, body: Vec, radius: number, z: number, onContact?: (normal: Vec) => void): boolean {
  let touched = false;
  const contact = (normal: Vec) => {
    touched = true;
    onContact?.(normal);
  };
  for (const solid of arena.solids) {
    if (z >= solid.height) continue;
    const normal = pushOutOfSolid(solid, body, radius);
    if (normal) contact(normal);
  }
  if (body.x < radius) {
    body.x = radius;
    contact({ x: 1, y: 0 });
  } else if (body.x > arena.width - radius) {
    body.x = arena.width - radius;
    contact({ x: -1, y: 0 });
  }
  if (body.y < radius) {
    body.y = radius;
    contact({ x: 0, y: 1 });
  } else if (body.y > arena.height - radius) {
    body.y = arena.height - radius;
    contact({ x: 0, y: -1 });
  }
  return touched;
}

/** Przeszkoda, nad którą albo w której jest dany punkt. */
export function solidAt(arena: Arena, at: Vec, radius: number): Solid | null {
  for (const solid of arena.solids) {
    if (pushOutOfSolid(solid, { x: at.x, y: at.y }, radius)) return solid;
  }
  return null;
}

/** W szparze przy murze węższej od tego nic nie wyląduje. */
const LEDGE = 24;

/** Którędy najbliżej zejść z wierzchu przeszkody na ziemię, a nie w mur albo na sąsiednią przeszkodę, która odesłałaby rzecz z powrotem. */
export function wayOff(arena: Arena, solid: Solid, at: Vec): Vec {
  const nearest = pushOutOfSolid(solid, { x: at.x, y: at.y }, 0.01) ?? { x: 0, y: 0 };
  if (solid.kind === 'disc') return nearest;
  const exits = [
    { way: { x: -1, y: 0 }, far: at.x - solid.x },
    { way: { x: 1, y: 0 }, far: solid.x + solid.w - at.x },
    { way: { x: 0, y: -1 }, far: at.y - solid.y },
    { way: { x: 0, y: 1 }, far: solid.y + solid.h - at.y },
  ];
  let best: Vec | null = null;
  let least = Infinity;
  for (const { way, far } of exits) {
    if (far >= least) continue;
    const to = { x: at.x + way.x * (far + 1), y: at.y + way.y * (far + 1) };
    if (to.x < LEDGE || to.y < LEDGE || to.x > arena.width - LEDGE || to.y > arena.height - LEDGE) continue;
    const next = solidAt(arena, to, 0.01);
    if (next && next.height >= solid.height) continue;
    best = way;
    least = far;
  }
  return best ?? nearest;
}

/** Czy koło w tym punkcie nie zachodzi na przeszkodę ani na mur. */
export function isFree(arena: Arena, x: number, y: number, radius: number): boolean {
  if (x < radius || y < radius || x > arena.width - radius || y > arena.height - radius) return false;
  for (const solid of arena.solids) {
    const nearX = solid.kind === 'disc' ? solid.x : clamp(x, solid.x, solid.x + solid.w);
    const nearY = solid.kind === 'disc' ? solid.y : clamp(y, solid.y, solid.y + solid.h);
    const reach = solid.kind === 'disc' ? solid.r + radius : radius;
    const dx = x - nearX;
    const dy = y - nearY;
    if (dx * dx + dy * dy < reach * reach) return false;
  }
  return true;
}

export type RayHit = { distance: number; normal: Vec };

/**
 * Jak daleko koło o danym promieniu doleci w linii prostej, zanim czegoś dotknie.
 * Narożniki prostokątów są liczone jako kwadratowe, co wystarcza do celowania i widoczności.
 * Z podanym `flight` promień leci na wysokości `z`, wznosi się o `slope` i mija przeszkody górą.
 */
export function castRay(
  arena: Arena,
  from: Vec,
  dirX: number,
  dirY: number,
  radius: number,
  flight?: { z: number; slope: number },
): RayHit {
  const passesOver = (solid: Solid, enter: number, exit: number) =>
    flight !== undefined &&
    flight.z + flight.slope * Math.max(0, enter) >= solid.height &&
    flight.z + flight.slope * exit >= solid.height;
  let best = Infinity;
  let normal: Vec = { x: 0, y: 0 };

  if (dirX < 0) {
    best = (radius - from.x) / dirX;
    normal = { x: 1, y: 0 };
  } else if (dirX > 0) {
    best = (arena.width - radius - from.x) / dirX;
    normal = { x: -1, y: 0 };
  }
  const toY = dirY < 0 ? (radius - from.y) / dirY : dirY > 0 ? (arena.height - radius - from.y) / dirY : Infinity;
  if (toY < best) {
    best = toY;
    normal = { x: 0, y: dirY < 0 ? 1 : -1 };
  }

  for (const solid of arena.solids) {
    if (solid.kind === 'disc') {
      const ox = from.x - solid.x;
      const oy = from.y - solid.y;
      const reach = solid.r + radius;
      const b = ox * dirX + oy * dirY;
      const c = ox * ox + oy * oy - reach * reach;
      const under = b * b - c;
      if (b >= 0 || under < 0) continue;
      const half = Math.sqrt(under);
      const t = Math.max(0, -b - half);
      if (t < best && !passesOver(solid, t, -b + half)) {
        best = t;
        normal = { x: (ox + dirX * t) / reach, y: (oy + dirY * t) / reach };
      }
      continue;
    }

    const minX = solid.x - radius;
    const maxX = solid.x + solid.w + radius;
    const minY = solid.y - radius;
    const maxY = solid.y + solid.h + radius;
    let enter = -Infinity;
    let exit = Infinity;
    let hitNormal: Vec = { x: 0, y: 0 };
    if (dirX === 0) {
      if (from.x <= minX || from.x >= maxX) continue;
    } else {
      const t1 = (minX - from.x) / dirX;
      const t2 = (maxX - from.x) / dirX;
      enter = Math.min(t1, t2);
      exit = Math.max(t1, t2);
      hitNormal = { x: dirX > 0 ? -1 : 1, y: 0 };
    }
    if (dirY === 0) {
      if (from.y <= minY || from.y >= maxY) continue;
    } else {
      const t1 = (minY - from.y) / dirY;
      const t2 = (maxY - from.y) / dirY;
      const near = Math.min(t1, t2);
      if (near > enter) {
        enter = near;
        hitNormal = { x: 0, y: dirY > 0 ? -1 : 1 };
      }
      exit = Math.min(exit, Math.max(t1, t2));
    }
    if (enter > exit || exit <= 0) continue;
    const t = Math.max(0, enter);
    if (t < best && !passesOver(solid, t, exit)) {
      best = t;
      normal = hitNormal;
    }
  }

  return { distance: Math.max(0, best), normal };
}

export function hasClearPath(arena: Arena, from: Vec, to: Vec, radius: number): boolean {
  const d = distance(from, to);
  if (d < 1) return true;
  return castRay(arena, from, (to.x - from.x) / d, (to.y - from.y) / d, radius).distance >= d;
}

/** Czy nabój wystrzelony z wysokości `fromZ` doleci do punktu na wysokości `toZ`. */
export function hasClearShot(arena: Arena, from: Vec, fromZ: number, to: Vec, toZ: number, radius: number): boolean {
  const d = distance(from, to);
  if (d < 1) return true;
  const flight = { z: fromZ, slope: (toZ - fromZ) / d };
  return castRay(arena, from, (to.x - from.x) / d, (to.y - from.y) / d, radius, flight).distance >= d;
}

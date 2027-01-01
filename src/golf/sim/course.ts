import { LAYOUTS, type Block } from '../data/rules.ts';

// Zawsze wysokość w świecie, także przy locie nad przepaścią.
export function elevation(id: number, x: number, y: number) {
  if (id === 3) {
    for (const a of LAYOUTS[3]!.islands) {
      const dx = x - a.x,
        dy = y - a.y;
      if (dx * dx + dy * dy <= a.r * a.r) return a.z;
    }
    return -16;
  }
  const ramp = (v: number) => Math.max(0, Math.min(1, v));
  if (id === 0) return 9 * ramp((y - 52) / 12);
  if (id === 1) return 6 * ramp((10 - y) / 7);
  return 8 * ramp((6 - y) / 5);
}

/** Bryła, nad którą albo w której jest ten punkt. */
export const blockAt = (id: number, x: number, y: number) => LAYOUTS[id]!.blocks.find((b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(y - b.y) < b.d / 2);
/** Wysokość dachu. Stodoła ma dach spadzisty, reszta płaski, więc można na nim stanąć. */
export const roofOf = (id: number, b: Block, x: number) => elevation(id, b.x, b.y) + (b.kind === 'barn' ? 7.6 - 0.57 * Math.abs(x - b.x) : b.h);

// Liczby dla widoku i kolizji liczymy z tego samego zegara.
export const gateHeight = (tick: number) => 16 * Math.min(1, Math.max(0, (Math.abs((tick % 360) - 180) - 40) / 95));
export const trainX = (tick: number) => ((tick + 100) % 360) * 0.38 - 64;
export const blade = (tick: number) => {
  const u = (tick % 135) / 135;
  const d = Math.sqrt(u * u + (1 - u) * (1 - u));
  return { x: (1 - u) / d, y: u / d };
};
export const MILL = { x: -4, y: 26, z: 11, r: 10 };
export const TRACK = 49;
export const GATE = 25;
export function obstacle(id: number, tick: number, x: number, y: number, z: number) {
  if (id === 0 && Math.abs(y - GATE) < 0.6 && Math.abs(x) < 6 && z < gateHeight(tick)) return 'gate';
  if (id === 1 && Math.abs(y - MILL.y) < 0.8) {
    const b = blade(tick),
      dx = x - MILL.x,
      dz = z - MILL.z;
    const along = Math.abs(dx * b.x + dz * b.y),
      side = Math.abs(dx * b.y - dz * b.x);
    if (Math.min(along, side) < 1.25 && Math.max(along, side) < MILL.r) return 'sail';
  }
  if (id === 2 && Math.abs(y - TRACK) < 1.75 && z < 5.4 && x > trainX(tick) - 15 && x < trainX(tick) + 15) return 'train';
  return null;
}

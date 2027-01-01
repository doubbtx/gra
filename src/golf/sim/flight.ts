import { blockAt, elevation, GATE, MILL, obstacle, roofOf } from './course.ts';
import { LAYOUTS, RULES as R, type Patch } from '../data/rules.ts';

/** To, co leci. Tej samej fizyki używa gra, podgląd lądowania i bot. */
export type Body = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  sliding: boolean;
  /** Parasol otwarty w tym locie. */
  braked: boolean;
  /** Mina, siano i krowa wyrzucają raz na lot. */
  boosted: boolean;
  /** Do tego ticku ruchome przeszkody i rywale już nie zaczepiają. */
  bumped: number;
};
export type Bounce = 'wall' | 'roof' | 'gate' | 'sail' | 'train' | Patch['kind'];
export type Outcome = Bounce | 'land' | 'out' | null;

export const length = (x: number, y: number) => Math.sqrt(x * x + y * y);

/** Najdalsze lądowanie na równym polu przy tym nachyleniu lufy. */
export function farthest(slope: number) {
  const v = R.speed * R.speed,
    k = R.gravity * (1 + slope * slope);
  return (v * slope + Math.sqrt(v * v * slope * slope + 2 * k * v * R.muzzle)) / k;
}
/** Dokąd doleci strzał po tylu tickach trzymania. Dochodzi do końca zasięgu i wraca. */
export function reachOf(charge: number, slope: number) {
  const span = farthest(slope) - R.shortest;
  const u = (charge * R.sweep) % (2 * span);
  return R.shortest + (u < span ? u : 2 * span - u);
}
/** Prędkość wylotu, przy której na równym polu ląduje się dokładnie `reach` metrów dalej. */
export function velocity(p: { dx: number; dy: number; slope: number }, reach: number) {
  const s = p.slope;
  const speed = Math.min(R.speed, Math.sqrt((R.gravity * reach * reach * (1 + s * s)) / (2 * (reach * s + R.muzzle))));
  const flat = speed / length(1, s);
  return { vx: p.dx * flat, vy: p.dy * flat, vz: s * flat };
}
export function open(b: Body) {
  b.braked = true;
  b.vx *= R.umbrella.keep;
  b.vy *= R.umbrella.keep;
  b.vz = Math.min(b.vz * 0.3, 2);
}

/**
 * Jeden tick lotu. Bez `tick` nie ma ruchomych przeszkód, tak liczy się podgląd.
 * Po `land` i `out` lot się kończy. Po reszcie leci się dalej, już odbitym.
 */
export function advance(id: number, ground: readonly Patch[], b: Body, wind: number, tick = -1): Outcome {
  const was = { x: b.x, y: b.y, z: b.z };
  if (!b.sliding) {
    b.vx += wind / 60;
    b.vz -= R.gravity / 60;
    if (b.braked && b.vz < -R.umbrella.fall) b.vz = -R.umbrella.fall;
  }
  b.x += b.vx / 60;
  b.y += b.vy / 60;
  b.z += b.vz / 60;
  const layout = LAYOUTS[id]!;
  const floor = elevation(id, b.x, b.y);
  if (Math.abs(b.x) > 33 || b.y < -14 || b.y > layout.cup.y + 17 || (floor === -16 ? b.z <= -9 : id === 3 && b.z < floor - 0.9)) return 'out';

  const block = blockAt(id, b.x, b.y);
  if (block) {
    const top = roofOf(id, block, b.x);
    const above = was.z >= top - 0.7 && blockAt(id, was.x, was.y) === block;
    if (b.z < top && (above || was.z >= top)) {
      b.z = top;
      if (block.kind !== 'barn') return 'land';
      // Ze spadzistego dachu zjeżdża się na bok.
      b.vx = b.x < block.x ? -6 : 6;
      b.vy *= 0.4;
      b.vz = 3.5;
      return 'roof';
    }
    if (b.z < top) {
      const dx = b.x - block.x,
        dy = b.y - block.y;
      // Mur odbija, a pod nim zostaje miejsce na armatę.
      if (block.w / 2 - Math.abs(dx) < block.d / 2 - Math.abs(dy)) {
        b.x = block.x + (dx < 0 ? -1 : 1) * (block.w / 2 + 0.6);
        b.vx *= -0.35;
        b.vy *= 0.5;
      } else {
        b.y = block.y + (dy < 0 ? -1 : 1) * (block.d / 2 + 0.6);
        b.vy *= -0.35;
        b.vx *= 0.5;
      }
      b.vz = Math.min(b.vz, 2);
      b.sliding = false;
      return 'wall';
    }
  }

  const hit = tick >= 0 && b.bumped <= tick ? obstacle(id, tick, b.x, b.y, b.z + 0.55) : null;
  if (hit) {
    b.bumped = tick + 40;
    b.sliding = false;
    if (hit === 'train') {
      b.vx = 20;
      b.vy *= 0.2;
      b.vz = 9;
    } else {
      const from = was.y < (hit === 'gate' ? GATE : MILL.y) ? -1 : 1;
      b.y += from * 0.9;
      b.vy = from * (hit === 'gate' ? 0.35 : 0.55) * Math.abs(b.vy);
      if (hit === 'sail') {
        b.vx += b.x < MILL.x ? -5 : 5;
        b.vz = Math.max(b.vz, 0) + 5;
      }
    }
    return hit;
  }

  if (b.z > floor) return null;
  b.z = floor;
  let patch: Patch | undefined;
  for (const a of ground) if (length(b.x - a.x, b.y - a.y) < a.r) patch = a;
  if (patch?.kind === 'ice' && length(b.vx, b.vy) > 2.5) {
    const first = !b.sliding;
    b.sliding = true;
    b.vz = 0;
    b.vx *= 0.976;
    b.vy *= 0.976;
    return first ? 'ice' : null;
  }
  if (patch && !b.boosted && (patch.kind === 'hay' || patch.kind === 'cow' || patch.kind === 'mine')) {
    b.boosted = true;
    b.sliding = false;
    b.z = floor + 0.1;
    // Mina i siano wyrzucają dalej, krowa oddaje z powrotem.
    const [up, on] = patch.kind === 'mine' ? [12, 1] : patch.kind === 'hay' ? [8, 0.6] : [7, -0.43];
    b.vz = up!;
    b.vx *= on!;
    b.vy *= on!;
    return patch.kind;
  }
  return 'land';
}

export type Preview = { x: number; y: number; z: number; ok: boolean; path: { x: number; y: number; z: number }[]; ticks: number };
/** Gdzie skończy się ten lot. Zły koniec to mur, przepaść albo poza polem. */
export function foresee(id: number, ground: readonly Patch[], from: Body, wind: number): Preview {
  const b: Body = { x: from.x, y: from.y, z: from.z, vx: from.vx, vy: from.vy, vz: from.vz, sliding: from.sliding, braked: from.braked, boosted: from.boosted, bumped: 0 };
  const path: Preview['path'] = [];
  for (let t = 1; t < 900; t++) {
    const end = advance(id, ground, b, wind);
    if (t % 6 === 0) path.push({ x: b.x, y: b.y, z: b.z });
    if (end && end !== 'ice') return { x: b.x, y: b.y, z: b.z, ok: end !== 'out' && end !== 'wall', path, ticks: t };
  }
  return { x: b.x, y: b.y, z: b.z, ok: false, path, ticks: 900 };
}

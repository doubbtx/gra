import type { Vec } from '../../sim/types.ts';
import { CROWD, RULES } from '../data/rules.ts';
import { ROOF, roofAt, SILL, SQUARE, streetOf, windowSpot } from '../data/square.ts';
import { isDown, ministerAt, type Person } from './crowd.ts';
import type { Player, Point, Target, VipState } from './types.ts';

export const isJailed = (state: Pick<VipState, 'tick'>, p: Player): boolean => state.tick < p.jailUntil;
export const isOnStairs = (p: Player): boolean => p.stairsAt >= 0;
/** Stoi na ulicy, a nie w oknie, na dachu, na schodach ani w radiowozie. */
export const isOnStreet = (state: Pick<VipState, 'tick'>, p: Player): boolean => p.window < 0 && !p.roof && p.stairsAt < 0 && !isJailed(state, p);
/** Strzelec wystaje z okna, gdy mierzy, i jeszcze chwilę po strzale. Schowanego nie widać. */
export const isExposed = (state: Pick<VipState, 'tick'>, p: Player): boolean => p.window >= 0 && !isJailed(state, p) && p.stairsAt < 0 && (p.scopeAt >= 0 || state.tick < p.seenUntil);

/** Na jakiej wysokości stoją nogi. */
export const heightOf = (state: Pick<VipState, 'routes'>, p: Player): number => (p.window >= 0 ? streetOf(state).windows[p.window]!.z : p.roof ? roofAt(streetOf(state), p.y < 0 ? -1 : 1, p.x) : 0);
/** Skąd patrzy i skąd leci kula. */
export const eyeOf = (state: Pick<VipState, 'routes'>, p: Player): Point => ({ x: p.x, y: p.window >= 0 ? (p.y < 0 ? -1 : 1) * (SQUARE.h - SILL.out) : p.y, z: heightOf(state, p) + (p.window >= 0 ? SILL.eye : p.roof ? ROOF.eye : 1.4) });

const hitAgo = (state: Pick<VipState, 'tick' | 'minister'>): number => (state.minister.hitAt < 0 ? Infinity : state.tick - state.minister.hitAt);
/** Właśnie zamieniają ministra na sobowtóra i nic mu nie można zrobić. */
export const isSwapped = (state: Pick<VipState, 'tick' | 'minister'>): boolean => hitAgo(state) < RULES.minister.swapTicks + RULES.minister.safeTicks;
/** Obstawa trzyma go na ziemi, więc kule lecą górą. */
export const isPushed = (state: Pick<VipState, 'tick' | 'minister'>): boolean => state.minister.downAt >= 0 && state.tick < state.minister.downAt + RULES.minister.downTicks;

/** Czy rozkłada teraz ręce i zasłania ministra. */
export const shields = (p: Player, minister: Vec): boolean => p.role === 'suit' && p.guard && p.stairsAt < 0 && (p.x - minister.x) * (p.x - minister.x) + (p.y - minister.y) * (p.y - minister.y) < RULES.shield.near * RULES.shield.near;

type Body = { x: number; y: number; r: number; low: number; high: number; target: Target; who: number };

/** Wszystko, co może zatrzymać kulę, oprócz ziemi i ścian. */
function bodies(state: VipState, shooter: number, people: readonly Person[], skip: number): Body[] {
  const at = ministerAt(state);
  const list: Body[] = streetOf(state).cover.map((c) => ({ x: c.x, y: c.y, r: c.r, low: 0, high: c.tall ?? 2, target: 'wall', who: -1 }));
  if (!isSwapped(state) && !isPushed(state)) {
    list.push({ x: at.x, y: at.y, r: RULES.minister.body, low: 0, high: RULES.minister.tall, target: 'minister', who: -1 });
  }
  people.forEach((p, who) => list.push({ x: p.x, y: p.y, r: 0.34, low: 0, high: state.bystanders.some((b) => b.who === who && isDown(b, state.tick)) ? 0.5 : 1.75, target: 'person', who }));
  state.players.forEach((p, i) => {
    if (i === shooter || i === skip || isJailed(state, p) || isOnStairs(p) || (p.window >= 0 && !isExposed(state, p))) return;
    const z = heightOf(state, p);
    const lying = p.downAt >= 0 && state.tick < p.stuckUntil;
    if (p.window >= 0) list.push({ x: p.x, y: p.y, r: 0.46, low: z + SILL.low, high: z + SILL.high, target: 'person', who: CROWD + i });
    else list.push({ x: p.x, y: p.y, r: !lying && shields(p, at) ? RULES.shield.wide : 0.42, low: z, high: z + (lying ? 0.5 : 1.85), target: 'person', who: CROWD + i });
  });
  return list;
}

export type Trace = { target: Target; who: number; at: Point; far: number };

/** Leci od razu, po prostej. Oddaje pierwszą rzecz na drodze. `skip` to gracz, przez którego kula przechodzi na wylot. */
export function trace(state: VipState, shooter: number, from: Point, to: Point, reach: number, people: readonly Person[], skip = -1): Trace {
  let [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const long = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  [dx, dy, dz] = [dx / long, dy / long, dz / long];
  const flat = dx * dx + dy * dy || 1e-9;
  let best: Trace = { target: 'air', who: -1, at: from, far: reach };
  // Ziemia, a dalej ściany kamienic po obu stronach. Strzelec siedzi już za ścianą, więc własna go nie zatrzymuje.
  if (dz < 0 && from.z / -dz < best.far) best = { target: 'wall', who: -1, at: from, far: from.z / -dz };
  const face = (SQUARE.h + 0.2 - (dy > 0 ? from.y : -from.y)) / Math.max(1e-9, Math.abs(dy));
  if (face > 0.6 && face < best.far) {
    const [x, z] = [from.x + dx * face, from.z + dz * face];
    const side = dy > 0 ? 1 : -1;
    const street = streetOf(state);
    const house = street.houses.find((h) => h.side === side && Math.abs(x - h.x) < h.half);
    const open = street.windows.some((w, i) => windowSpot(street, i).side === side && Math.abs(x - w.x) < 0.75 && z > w.z + 0.5 && z < w.z + 2.3);
    if (house && z < house.roof && !open) best = { target: 'wall', who: -1, at: from, far: face };
  }
  for (const b of bodies(state, shooter, people, skip)) {
    const [ox, oy] = [b.x - from.x, b.y - from.y];
    const middle = (ox * dx + oy * dy) / flat;
    const aside = (ox * dy - oy * dx) * (ox * dy - oy * dx) / flat;
    if (aside > b.r * b.r || middle < 0) continue;
    const half = Math.sqrt((b.r * b.r - aside) / flat);
    const [near, away] = [Math.max(0, middle - half), middle + half];
    const [z0, z1] = [from.z + dz * near, from.z + dz * away];
    if (Math.max(z0, z1) < b.low || Math.min(z0, z1) > b.high || near >= best.far) continue;
    // Kula wpadająca z góry trafia dopiero tam, gdzie jest na wysokości czapki.
    const far = z0 > b.high ? (from.z - b.high) / -dz : near;
    if (far < best.far) best = { target: b.target, who: b.who, at: from, far };
  }
  return { ...best, at: { x: from.x + dx * best.far, y: from.y + dy * best.far, z: from.z + dz * best.far } };
}

/** Jak dobrze wymierzone: od 0 zaraz po przyłożeniu oka do 1. Podczas przeładowania czas stoi. */
export function steadyOf(state: Pick<VipState, 'tick'>, p: Player, now = state.tick): number {
  if (p.scopeAt < 0) return 0;
  const ticks = RULES.rifle.steadyTicks[p.window >= 0 ? 'window' : 'roof'] * (p.fizz ? RULES.fizz.time : 1);
  return Math.max(0, Math.min(1, (now - Math.max(p.scopeAt, p.readyAt)) / ticks));
}

/** O ile metrów na metr ucieka teraz strzał. */
export const spreadOf = (p: Player, steady: number): number => {
  const { loose, steady: tight } = RULES.rifle;
  return tight + (p.fizz ? RULES.fizz.shake : 0) + (loose[p.roof ? 'roof' : 'window'] - tight) * (1 - steady) * (1 - steady);
};

/** Czyją kamienicę widać z bramy, przy której stoi, albo -1. */
export const gateAt = (state: Pick<VipState, 'routes'>, p: Vec): number => streetOf(state).houses.findIndex((h) => Math.abs(p.x - h.x) < RULES.gate.reach && p.y * h.side > SQUARE.h - RULES.gate.reach);

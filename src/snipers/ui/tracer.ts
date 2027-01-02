import { GUNS } from '../data/guns.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { flightOf, laneOf, slow } from '../sim/flight.ts';
import type { Bullet } from '../sim/types.ts';

// Rysowany pocisk. W zasadach wychodzi z oka strzelca i w pierwszym ticku jest już kilkanaście metrów dalej, więc na ekranie przeskakiwałby
// od razu pod krzyż. Tutaj wychodzi z wylotu lufy, przez pierwsze metry widać go wolniej, a zanim doleci do najbliższego celu, jest dokładnie tam, gdzie w zasadach.

/** Punkt w metrach, jak w zasadach: `x` w bok, `y` w głąb, `z` w górę. */
export type Point = { x: number; y: number; z: number };
export type Tracer = {
  player: number;
  gun: number;
  /** W którym ticku padł strzał i od którego widać pocisk. Przez internet cudzy widać z opóźnieniem. */
  born: number;
  seen: number;
  /** Droga z zasad, od oka strzelca. */
  path: Point[];
  /** Wylot lufy i o ile leży obok drogi z zasad. Ta różnica znika tam, na ile ustawiona jest luneta. */
  from: number;
  bore: { x: number; z: number };
  /** Pocisk już w coś trafił, więc droga się nie wydłuży. */
  over: boolean;
  /** Dokąd go narysowano: tick i odległość. */
  drawn: number;
  reach: number;
};

/** Najbliższy cel stoi za tą odległością, więc tu rysowany pocisk musi już dogonić ten z zasad. */
const CAUGHT = 85;

/** Jak daleko jest pocisk z każdej broni po kolejnych tickach. */
const FAR = GUNS.map((gun) => {
  const far = [0];
  for (const b = { vx: 0, vy: gun.speed, vz: 0 }; far.at(-1)! < RULES.bullet.range; far.push(far.at(-1)! + b.vy / TICKS_PER_SECOND)) slow(b, gun, 0);
  return far;
});
function farAt(gun: number, ticks: number): number {
  const far = FAR[gun]!;
  const from = Math.max(0, Math.min(far.length - 2, Math.floor(ticks)));
  return far[from]! + (far[from + 1]! - far[from]!) * Math.max(0, Math.min(1, ticks - from));
}

/** Miejsce na drodze z zasad w tej odległości. */
function along(path: readonly Point[], y: number): Point {
  const next = path.findIndex((p) => p.y >= y);
  if (next === 0) return path[0]!;
  const [a, b] = next < 0 ? [path.at(-2)!, path.at(-1)!] : [path[next - 1]!, path[next]!];
  const t = next < 0 ? 1 : (y - a.y) / (b.y - a.y);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}

/** W którym ticku wystrzelono pocisk, który teraz jest w tym miejscu. */
export const bornAt = (b: Pick<Bullet, 'y' | 'gun'>, tick: number): number => tick - Math.round(flightOf(b.gun).ticksTo(b.y));

/** Nowa smuga. `muzzle` to wylot lufy na świecie. */
export function startTracer(b: Bullet, players: number, tick: number, muzzle: Point): Tracer {
  const eye = { x: laneOf(b.player, players), y: 0, z: RULES.eye };
  const path = [eye, { x: b.x, y: b.y, z: b.z }];
  const line = along(path, Math.min(muzzle.y, b.y));
  const way = (at: 'x' | 'z') => eye[at] + ((line[at] - eye[at]) * muzzle.y) / line.y;
  const off = 1 - muzzle.y / RULES.bullet.zero;
  return {
    player: b.player, gun: b.gun, born: bornAt(b, tick), seen: tick - 1, path, from: muzzle.y,
    bore: { x: (muzzle.x - way('x')) / off, z: (muzzle.z - way('z')) / off }, over: false, drawn: tick - 1, reach: muzzle.y,
  };
}

/** Dopisuje następny punkt drogi. */
export function extend(t: Tracer, p: Point): void {
  if (p.y > t.path.at(-1)!.y) t.path.push({ x: p.x, y: p.y, z: p.z });
}

/** Jak daleko widać pocisk w tym ticku. */
export function reachOf(t: Tracer, tick: number): number {
  const real = Math.max(t.from, Math.min(farAt(t.gun, tick - t.born), t.path.at(-1)!.y));
  // Na ekranie lufa dzieli się przez odległość, więc równo idzie nie odległość, tylko jej odwrotność.
  const left = Math.max(0, 1 - (tick - t.seen) / flightOf(t.gun).ticksTo(CAUGHT)) ** 2;
  return 1 / (left / t.from + (1 - left) / real);
}

/** Gdzie narysować pocisk, gdy jest w tej odległości. */
export function spotOf(t: Tracer, y: number): Point {
  const p = along(t.path, y);
  const off = Math.max(0, 1 - y / RULES.bullet.zero);
  return { x: p.x + t.bore.x * off, y, z: p.z + t.bore.z * off };
}

/** Czy pocisk doleciał na rysunku do końca swojej drogi. */
export const landed = (t: Tracer): boolean => t.over && t.reach >= t.path.at(-1)!.y - 0.01;

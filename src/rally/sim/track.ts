import { COURSES, LEDGE, type Course, type Leg } from '../data/track.ts';
import { rotate } from './drive.ts';
import type { Mark, Point, Track } from './types.ts';

/** Mniej więcej co tyle metrów leżą punkty trasy. */
const SPACING = 2;
/** Tyle miejsca od krawędzi zostawia sobie najlepszy tor jazdy. */
const MARGIN = 1.9;
/** Hopka przed wyrwą kończy się tyle metrów przed jej krawędzią. */
const LIP = 0.4;

/** Przejeżdża odcinki po kolei i zostawia za sobą punkty. */
function walk(path: readonly Leg[]): Point[] {
  const points: Point[] = [];
  const way = { hx: 1, hy: 0 };
  let [x, y] = [0, 0];
  for (const leg of path) {
    const angle = 'straight' in leg ? 0 : ((('right' in leg ? leg.right : -leg.left) * Math.PI) / 180);
    const long = 'straight' in leg ? leg.straight : Math.abs(angle) * leg.radius;
    const n = Math.max(1, Math.round(long * 2));
    for (let i = 0; i < n; i++) {
      points.push({ x, y });
      rotate(way, angle / n / 2);
      x += (way.hx * long) / n;
      y += (way.hy * long) / n;
      rotate(way, angle / n / 2);
    }
  }
  // Centymetry, o które koniec mija się z początkiem, rozkładają się po całej trasie.
  return points.map((p, i) => ({ x: p.x - (x * i) / points.length, y: p.y - (y * i) / points.length }));
}

/** Z odcinków robi zamkniętą trasę z równymi odstępami. */
export function buildTrack(course: Course): Track {
  const rough = walk(course.path);
  const legs = rough.map((p, i) => gap(p, rough[(i + 1) % rough.length]!));
  const length = legs.reduce((sum, g) => sum + g, 0);
  const count = Math.round(length / SPACING);
  const step = length / count;

  const points: Point[] = [];
  let i = 0;
  let passed = 0;
  for (let k = 0; k < count; k++) {
    const want = (course.start + k * step) % length;
    if (want < passed) {
      i = 0;
      passed = 0;
    }
    while (passed + legs[i]! < want) passed += legs[i++]!;
    const t = (want - passed) / legs[i]!;
    const [a, b] = [rough[i]!, rough[(i + 1) % rough.length]!];
    points.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  const ways = points.map((_, k) => {
    const [a, b] = [points[(k - 1 + count) % count]!, points[(k + 1) % count]!];
    const far = gap(a, b);
    return { tx: (b.x - a.x) / far, ty: (b.y - a.y) / far };
  });
  const road = bestLine(points, ways, course.half - MARGIN);
  const wide = bestLine(points, ways, course.half + course.verge - MARGIN - 0.6);
  const gaps = course.gaps.map(([from, to]) => ({ from: Math.round(from / step) * step, to: Math.round(to / step) * step }));
  const open = (k: number, side: -1 | 1) => course.cliffs.some(([from, to, where]) => (where === 0 || where === side) && k * step >= from && k * step <= to);
  const marks: Mark[] = points.map((p, k) => ({ ...p, ...ways[k]!, left: open(k, -1), right: open(k, 1), line: road.side[k]!, bend: road.bend[k]!, cut: wide.side[k]!, cutBend: wide.bend[k]! }));
  const track: Track = { marks, step, length, half: course.half, verge: course.verge, mud: [], ramps: [...course.ramps, ...gaps.map((g) => g.from - LIP)], gaps, pits: [], posts: course.posts.map(([x, y]) => ({ x, y })) };
  return {
    ...track,
    mud: course.mud.map(([meters, side, r]) => ({ ...pointAt(track, meters, side), r })),
    pits: course.pits.map(([meters, side]) => ({ ...pointAt(track, meters, side), meters, side })),
  };
}

const gap = (a: Point, b: Point) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));

/** Układa w drodze sprężysty pręt. Wychodzi z tego tor od zewnętrznej przez środek zakrętu, z jak najłagodniejszym skrętem. `bend` to odwrotność promienia. */
function bestLine(points: readonly Point[], ways: readonly { tx: number; ty: number }[], most: number): { side: number[]; bend: number[] } {
  const n = points.length;
  const side = new Array<number>(n).fill(0);
  const spot = (i: number) => {
    const k = (i + n) % n;
    return { x: points[k]!.x - ways[k]!.ty * side[k]!, y: points[k]!.y + ways[k]!.tx * side[k]! };
  };
  const REACH = 4;
  for (let round = 0; round < 500; round++) {
    // Najpierw duże łuki, potem dokładniej.
    const reach = round < 200 ? REACH * 2 : REACH;
    for (let k = 0; k < n; k++) {
      const [a, b, far, away, me] = [spot(k - reach), spot(k + reach), spot(k - 2 * reach), spot(k + 2 * reach), spot(k)];
      const pull = (axis: 'x' | 'y') => (4 * (a[axis] + b[axis]) - far[axis] - away[axis]) / 6 - me[axis];
      side[k] = Math.min(most, Math.max(-most, side[k]! - pull('x') * ways[k]!.ty + pull('y') * ways[k]!.tx));
    }
  }
  // Sąsiednie punkty liczyły się osobno, więc trzeba je jeszcze wygładzić.
  for (let round = 0; round < 6; round++) side.splice(0, n, ...side.map((s, k) => (side[(k - 1 + n) % n]! + 2 * s + side[(k + 1) % n]!) / 4));
  const bend = side.map((_, k) => {
    const [a, b, c] = [spot(k - REACH), spot(k), spot(k + REACH)];
    const twice = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
    return (2 * twice) / (gap(a, b) * gap(b, c) * gap(a, c));
  });
  return { side, bend };
}

/** Miejsce na trasie: tyle metrów od startu i tyle w prawo od środka drogi. */
export function pointAt(track: Track, meters: number, side: number): Point {
  const { marks, step, length } = track;
  const s = (((meters % length) + length) % length) / step;
  const i = Math.floor(s) % marks.length;
  const [a, b, t] = [marks[i]!, marks[(i + 1) % marks.length]!, s - Math.floor(s)];
  return { x: a.x + (b.x - a.x) * t - a.ty * side, y: a.y + (b.y - a.y) * t + a.tx * side };
}

/** Szuka najbliższego punktu trasy w pobliżu poprzedniego. Dzięki temu nikt nie przeskoczy na inną część okrążenia. */
export function nearest(track: Track, p: Point, last: number): number {
  const { marks } = track;
  const n = marks.length;
  let best = last;
  let least = Infinity;
  for (let k = last - 5; k <= last + 5; k++) {
    const i = (k + n) % n;
    const m = marks[i]!;
    const d = (m.x - p.x) * (m.x - p.x) + (m.y - p.y) * (m.y - p.y);
    if (d < least) {
      least = d;
      best = i;
    }
  }
  return best;
}

export type Ground = 'road' | 'verge' | 'mud';

export function groundAt(track: Track, p: Point, side: number): Ground {
  for (const m of track.mud) if ((m.x - p.x) * (m.x - p.x) + (m.y - p.y) * (m.y - p.y) < m.r * m.r) return 'mud';
  return Math.abs(side) > track.half ? 'verge' : 'road';
}

/** O ile skręca droga od kilku metrów za pojazdem do kilkunastu przed nim. W prawo dodatnie, a na prostej prawie zero. */
export function cornerAt(track: Track, at: number): number {
  const n = track.marks.length;
  const a = track.marks[(at + n - 2) % n]!;
  const b = track.marks[(at + 5) % n]!;
  return a.tx * b.ty - a.ty * b.tx;
}

/** Czy z tej strony drogi zamiast wału jest przepaść. */
export const isOpen = (track: Track, at: number, side: number): boolean => (side < 0 ? track.marks[at]!.left : track.marks[at]!.right);

/** Jak daleko od środka drogi jest z tej strony wał albo krawędź urwiska. */
export const edgeAt = (track: Track, at: number, side: number): number => track.half + (isOpen(track, at, side) ? Math.min(LEDGE, track.verge) : track.verge);

/** Wyrwa w drodze na tym metrze trasy. */
export function gapAt(track: Track, travel: number): Track['gaps'][number] | undefined {
  const lap = ((travel % track.length) + track.length) % track.length;
  return track.gaps.find((g) => lap > g.from && lap < g.to);
}

const built: (Track | undefined)[] = [];

/** Trasa o tym numerze. Liczy się raz i zostaje w pamięci. */
export const trackOf = (course: number): Track => (built[course] ??= buildTrack(COURSES[course]!));

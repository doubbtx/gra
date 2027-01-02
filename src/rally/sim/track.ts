import { RULES } from '../data/rules.ts';
import { ALL, LEDGE, type Course, type Leg } from '../data/track.ts';
import { rotate } from './drive.ts';
import type { Mark, Point, Track } from './types.ts';

/** Mniej więcej co tyle metrów leżą punkty trasy. */
const SPACING = 2;
/** Tyle miejsca od krawędzi zostawia sobie najlepszy tor jazdy. */
const MARGIN = 1.9;
/** Hopka przed wyrwą kończy się tyle metrów przed jej krawędzią. */
const LIP = 0.4;
/** Na ilu metrach w każdą stronę zaokrągla się załamanie drogi na górce. */
const ROUND = 2;

/** Przejeżdża odcinki po kolei i zostawia za sobą punkty. */
function walk(path: readonly Leg[], open: boolean): Point[] {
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
  if (open) return [...points, { x, y }];
  // Centymetry, o które koniec mija się z początkiem, rozkładają się po całej trasie.
  return points.map((p, i) => ({ x: p.x - (x * i) / points.length, y: p.y - (y * i) / points.length }));
}

/** Z odcinków robi trasę z równymi odstępami. Pierwszy punkt leży na linii startu, a to, co jest przed nią, trafia na koniec listy. */
export function buildTrack(course: Course): Track {
  const open = !!course.leap;
  const rough = walk(course.path, open);
  const legs = rough.slice(0, open ? -1 : undefined).map((p, i) => gap(p, rough[(i + 1) % rough.length]!));
  const length = legs.reduce((sum, g) => sum + g, 0);
  const count = Math.round(length / SPACING);
  const step = length / count;
  // Trasa bez okrążeń nie ma dokąd zawinąć, więc układa się od swojego początku, a dopiero na końcu przestawia na linię startu.
  const from = open ? 0 : course.start;
  const near = (k: number) => (open ? Math.max(0, Math.min(count - 1, k)) : (k + count) % count);

  const points: Point[] = [];
  let i = 0;
  let passed = 0;
  for (let k = 0; k < count; k++) {
    const want = (from + k * step) % length;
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
    const [a, b] = [points[near(k - 1)]!, points[near(k + 1)]!];
    const far = gap(a, b);
    return { tx: (b.x - a.x) / far, ty: (b.y - a.y) / far };
  });
  const road = bestLine(points, ways, course.half - MARGIN, near);
  const wide = bestLine(points, ways, course.half + course.verge - MARGIN - 0.6, near);
  const first = open ? Math.round(course.start / step) : 0;
  const turned = <T>(list: readonly T[]): T[] => [...list.slice(first), ...list.slice(0, first)];

  const gaps = course.gaps.map(([from, to]) => ({ from: Math.round(from / step) * step, to: Math.round(to / step) * step }));
  // Próg skoczni to też wyrwa: droga urywa się na nim, a wraca niżej i dalej.
  const lip = course.leap ? Math.round(course.leap.at / step) : -1;
  if (course.leap) gaps.push({ from: lip * step, to: Math.round((course.leap.at + course.leap.gap) / step) * step });
  const cliff = (k: number, side: -1 | 1) => course.cliffs.some(([from, to, where]) => (where === 0 || where === side) && k * step >= from && k * step <= to);
  const end = open ? (count - first) * step : 0;
  const hills = profile(course, count, step, lip, end);
  const marks: Mark[] = turned(points.map((p, k) => ({ ...p, ...ways[k]!, line: road.side[k]!, bend: road.bend[k]!, cut: wide.side[k]!, cutBend: wide.bend[k]! }))).map((m, k) => ({ ...m, left: cliff(k, -1), right: cliff(k, 1), ...hills[k]! }));
  const laps = open ? 1 : RULES.laps;
  const track: Track = { marks, step, length, laps, goal: open ? lip * step : laps * length, end, half: course.half, verge: course.verge, mud: [], ramps: [...course.ramps, ...gaps.slice(0, course.gaps.length).map((g) => g.from - LIP)], gaps, pits: [], posts: course.posts.map(([x, y]) => ({ x, y })), reach: RULES.mortar.reach * (course.reach ?? 1) };
  return {
    ...track,
    mud: course.mud.map(([meters, side, r]) => ({ ...pointAt(track, meters, side), r })),
    pits: course.pits.map(([meters, side]) => ({ ...pointAt(track, meters, side), meters, side })),
  };
}

/** Wysokość i nachylenie w każdym punkcie trasy. Załamania są zaokrąglone, ale próg skoczni zostaje ostry. */
function profile(course: Course, count: number, step: number, lip: number, end: number): Pick<Mark, 'high' | 'slope'>[] {
  const { hills } = course;
  const flat = { high: 0, slope: 0 };
  if (!hills) return new Array(count).fill(flat);
  const length = count * step;
  // Na trasie bez okrążeń ostatnie punkty listy leżą przed linią startu.
  const metersOf = (k: number) => (end && k * step >= end ? k * step - length : k * step);
  const raw = Array.from({ length: count }, (_, k) => {
    const s = metersOf(k);
    const i = hills.findIndex(([meters]) => meters > s);
    if (i <= 0) return hills.at(i)![1];
    const [[a, low], [b, top]] = [hills[i - 1]!, hills[i]!];
    return low + ((top - low) * (s - a)) / (b - a);
  });
  const part = (k: number) => (lip >= 0 && k > lip && metersOf(k) > 0 ? 1 : 0);
  /** Sąsiedni punkt, ale nigdy po drugiej stronie progu ani za końcem drogi. */
  const beside = (k: number, by: number) => {
    const j = (k + by + count) % count;
    return part(j) === part(k) && (metersOf(j) - metersOf(k)) * by > 0 ? j : !end && by ? j : k;
  };
  const reach = Math.round(ROUND / step);
  let high = raw;
  for (let round = 0; round < 2; round++) {
    const before = high;
    high = before.map((h, k) => {
      let [sum, weight] = [h, 1];
      for (let by = 1; by <= reach; by++) {
        // Po równo z obu stron, żeby prosta droga została prosta.
        const [a, b] = [beside(k, -by), beside(k, by)];
        if ((a === k || b === k) && end) break;
        sum += before[a]! + before[b]!;
        weight += 2;
      }
      return sum / weight;
    });
  }
  return high.map((h, k) => {
    const [a, b] = [beside(k, -1), beside(k, 1)];
    return { high: h, slope: (high[b]! - high[a]!) / (step * ((a === k ? 0 : 1) + (b === k ? 0 : 1))) };
  });
}

const gap = (a: Point, b: Point) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));

/** Układa w drodze sprężysty pręt. Wychodzi z tego tor od zewnętrznej przez środek zakrętu, z jak najłagodniejszym skrętem. `bend` to odwrotność promienia. */
function bestLine(points: readonly Point[], ways: readonly { tx: number; ty: number }[], most: number, near: (k: number) => number): { side: number[]; bend: number[] } {
  const n = points.length;
  const side = new Array<number>(n).fill(0);
  const spot = (i: number) => {
    const k = near(i);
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
  for (let round = 0; round < 6; round++) side.splice(0, n, ...side.map((s, k) => (side[near(k - 1)]! + 2 * s + side[near(k + 1)]!) / 4));
  const bend = side.map((_, k) => {
    const [a, b, c] = [spot(k - REACH), spot(k), spot(k + REACH)];
    const twice = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
    return (2 * twice) / Math.max(1e-6, gap(a, b) * gap(b, c) * gap(a, c));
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

const between = (track: Track, meters: number, key: 'high' | 'slope'): number => {
  const { marks, step, length } = track;
  const s = (((meters % length) + length) % length) / step;
  const i = Math.floor(s) % marks.length;
  const [a, b] = [marks[i]![key], marks[(i + 1) % marks.length]![key]];
  return a + (b - a) * (s - Math.floor(s));
};

/** Wysokość drogi i jej nachylenie na tym metrze trasy. */
export const highAt = (track: Track, meters: number): number => between(track, meters, 'high');
export const slopeAt = (track: Track, meters: number): number => between(track, meters, 'slope');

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
export const trackOf = (course: number): Track => (built[course] ??= buildTrack(ALL[course]!));

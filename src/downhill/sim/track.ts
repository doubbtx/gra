import { nextRandom } from '../../sim/rng.ts';
import { GOAL, type Kind, type Part, type PartKey, PARTS, PARTS_PER_RACE, START } from '../data/track.ts';

/** Rzecz na drodze, już w metrach. `flip` to strona, na którą odwrócił się odcinek. */
export type Thing = { id: number; kind: Kind; y: number; x: number; w: number; long: number; v: number; up: number };
export type Fork = { from: number; to: number; x: number; short: -1 | 1; rate: number };
export type Track = {
  length: number;
  /** Co metr: łuk, spadek, połowa szerokości i gdzie nie ma płotu (-1 lewa, 1 prawa, 0 nigdzie). */
  bend: readonly number[];
  drop: readonly number[];
  half: readonly number[];
  open: readonly number[];
  /** Posortowane po `y`. */
  things: readonly Thing[];
  forks: readonly Fork[];
  parts: readonly { key: PartKey; from: number; to: number; flip: -1 | 1 }[];
};

/** Za metą droga idzie jeszcze kawałek, żeby było gdzie się zatrzymać. */
export const RUNOUT = 90;
const cache = new Map<string, Track>();

/** Zjazd z ziarna. Dwa biegi tej samej partii dostają inne odcinki, dopóki starcza nowych. */
export function trackOf(seed: number, race: number, wide: boolean): Track {
  const key = `${seed}:${race}:${wide}`;
  const found = cache.get(key);
  if (found) return found;
  const holder = { rng: seed ^ 0x3c6ef372 };
  const bag = [...PARTS];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(holder) * (i + 1));
    [bag[i], bag[j]] = [bag[j]!, bag[i]!];
  }
  // Drugi bieg bierze najpierw to, czego nie było w pierwszym, i układa resztę w innej kolejności.
  const list = race ? [...bag.slice(PARTS_PER_RACE), ...bag.slice(0, PARTS_PER_RACE).reverse()].slice(0, PARTS_PER_RACE) : bag.slice(0, PARTS_PER_RACE);
  if (race) for (let i = 0; i < 3; i++) list.push(list.splice(Math.floor(nextRandom(holder) * 3), 1)[0]!);
  const flips = list.map((): -1 | 1 => (nextRandom(holder) < 0.5 ? -1 : 1));
  const track = lay([START, ...list, GOAL], [1, ...flips, 1], wide ? 1.3 : 1);
  if (cache.size > 24) cache.clear();
  cache.set(key, track);
  return track;
}

function lay(parts: readonly Part[], flips: readonly (-1 | 1)[], wider: number): Track {
  const bend: number[] = [], drop: number[] = [], half: number[] = [], open: number[] = [];
  const things: Thing[] = [];
  const forks: Fork[] = [];
  const spans: Track['parts'][number][] = [];
  let from = 0;
  parts.forEach((part, n) => {
    const flip = flips[n]!;
    const wide = part.half * wider;
    const arcs = part.bends.flatMap(([long, k]) => Array.from({ length: long }, () => k * flip));
    for (let i = 0; i < part.long; i++) {
      bend.push(arcs[i] ?? 0);
      drop.push(part.drop);
      half.push(wide);
      open.push((part.open ?? 0) * flip);
    }
    for (const it of part.things) things.push({ id: 0, kind: it.kind, y: from + it.y, x: (it.x ?? 0) * wide * flip || 0, w: (it.w ?? 0) * wide, long: it.long ?? 0, v: it.v ?? 0, up: it.up ?? 0 });
    if (part.fork) forks.push({ from: from + part.fork[0], to: from + part.fork[1], x: 0, short: flip, rate: part.fork[2] });
    spans.push({ key: part.key, from, to: from + part.long, flip });
    from += part.long;
  });
  const length = from;
  for (let i = 0; i < RUNOUT; i++) {
    bend.push(0);
    drop.push(0.02);
    half.push(8 * wider);
    open.push(0);
  }
  things.sort((a, b) => a.y - b.y);
  things.forEach((it, i) => (it.id = i));
  return { length, bend: ease(bend, 14), drop: ease(drop, 20), half: ease(half, 12), open, things, forks, parts: spans };
}

/** Wygładza skoki między odcinkami: średnia z okolicy, po tyle metrów w obie strony. */
function ease(list: readonly number[], reach: number): number[] {
  let sum = 0;
  const at = (i: number) => list[Math.max(0, Math.min(list.length - 1, i))]!;
  for (let i = -reach; i <= reach; i++) sum += at(i);
  return list.map((_, i) => {
    const mean = sum / (reach * 2 + 1);
    sum += at(i + reach + 1) - at(i - reach);
    return mean;
  });
}

const pick = (list: readonly number[], y: number): number => list[Math.max(0, Math.min(list.length - 1, Math.floor(y)))]!;
export const bendAt = (track: Track, y: number): number => pick(track.bend, y);
export const dropAt = (track: Track, y: number): number => pick(track.drop, y);
export const halfAt = (track: Track, y: number): number => pick(track.half, y);
export const openAt = (track: Track, y: number): number => pick(track.open, y);
export const forkAt = (track: Track, y: number): Fork | undefined => track.forks.find((f) => y >= f.from && y < f.to);

/** Numer pierwszej rzeczy od danego metra. */
export function firstFrom(track: Track, y: number): number {
  let [low, high] = [0, track.things.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (track.things[middle]!.y < y) low = middle + 1;
    else high = middle;
  }
  return low;
}

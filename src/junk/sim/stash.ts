import { nextRandom } from '../../sim/rng.ts';
import type { Vec } from '../../sim/types.ts';
import { RULES } from '../data/rules.ts';
import { KINDS, PLACES, RACKS, type Box } from '../data/things.ts';

export type Thing = { x: number; y: number; kind: number; /** Obrót jako kierunek długości 1. */ dirX: number; dirY: number };
export type Stash = { racks: readonly Box[]; things: readonly Thing[]; /** Kratki, na których da się stać i do których da się dojść od drzwi. */ open: Uint8Array };

const { hall, lobby } = RULES;
/** Bok kratki, po której chodzą boty. */
export const CELL = 0.4;
export const COLS = Math.round((2 * hall.w) / CELL);
export const ROWS = Math.round((2 * hall.h) / CELL);
/** Tyle miejsca potrzebuje najgrubszy grat. */
const ROOM = 0.42;
/** Szpara między przeszkodami jest albo żadna, albo taka, że każdy przejdzie. */
const GAP = 0.96;
const TOUCH = 0.12;

export const DOOR: Vec = { x: -hall.w + 0.9, y: 0 };
export const dist = (ax: number, ay: number, bx: number, by: number): number => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
const clamp = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));

/** Odległość punktu od prostokąta. W środku zero. */
const toBox = (x: number, y: number, box: Box): number => dist(x, y, clamp(x, box.x - box.w, box.x + box.w), clamp(y, box.y - box.h, box.y + box.h));

/** Numer miejsca, w którym jest ta runda. Siedzi w ziarnie. */
export const placeOf = (seed: number): number => seed % PLACES.length;

const known = new Map<number, Stash>();
/** Sala z ziarna: regały i graty. Zawsze taki sam dla tego samego ziarna, więc w stanie wystarczy ziarno. */
export function stashOf(seed: number): Stash {
  let stash = known.get(seed);
  if (!stash) {
    if (known.size > 24) known.clear();
    known.set(seed, (stash = build(seed)));
  }
  return stash;
}

function build(seed: number): Stash {
  const holder = { rng: seed | 0 };
  const random = () => nextRandom(holder);
  const flip = random() < 0.5 ? -1 : 1;
  const racks = RACKS[Math.floor(random() * RACKS.length)]!.map((b) => ({ ...b, y: b.y * flip }));
  const kinds = PLACES[placeOf(seed)]!.counts.flatMap(([from, to], kind) => Array.from({ length: from + Math.floor(random() * (to - from + 1)) }, () => kind));
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j]!, kinds[i]!];
  }
  const things: Thing[] = [];
  const fits = (x: number, y: number, r: number): boolean => {
    if (Math.abs(x) > hall.w - r || Math.abs(y) > hall.h - r || (x < -hall.w + lobby.x && Math.abs(y) < lobby.y)) return false;
    // Pod oknami jest pusto, żeby dało się podejść.
    if (RULES.exits.some((e) => dist(x, y, e.x, e.y) < RULES.exit.reach + r + 0.25)) return false;
    const gaps = [hall.w - Math.abs(x) - r, hall.h - Math.abs(y) - r, ...racks.map((b) => toBox(x, y, b) - r), ...things.map((t) => dist(x, y, t.x, t.y) - r - KINDS[t.kind]!.r)];
    return gaps.every((gap) => gap >= -0.001 && (gap < TOUCH || gap > GAP));
  };
  for (const kind of kinds) {
    const { r } = KINDS[kind]!;
    for (let tries = 0; tries < 90; tries++) {
      const [a, b, roll] = [random(), random(), random()];
      const off = r + 0.03 + b * 0.06;
      let at: Vec;
      if (roll < 0.34 && things.length) {
        // Obok czegoś, co już stoi: tak robią się kupki.
        const other = things[Math.floor(a * things.length)]!;
        const [dx, dy] = [random() * 2 - 1, random() * 2 - 1];
        const long = Math.sqrt(dx * dx + dy * dy) || 1;
        const far = KINDS[other.kind]!.r + off;
        at = { x: other.x + (dx / long) * far, y: other.y + (dy / long) * far };
      } else if (roll < 0.62) {
        const box = racks[Math.floor(a * racks.length)]!;
        const along = random() * 2 - 1;
        const side = random() < 0.5 ? -1 : 1;
        at = box.h > box.w || (box.h === box.w && b < 0.5) ? { x: box.x + side * (box.w + off), y: box.y + along * box.h } : { x: box.x + along * box.w, y: box.y + side * (box.h + off) };
      } else if (roll < 0.86) {
        const side = random() < 0.5 ? -1 : 1;
        at = a < 0.72 ? { x: (random() * 2 - 1) * hall.w, y: side * (hall.h - off) } : { x: side * (hall.w - off), y: (random() * 2 - 1) * hall.h };
      } else at = { x: (a * 2 - 1) * hall.w, y: (random() * 2 - 1) * hall.h };
      if (!fits(at.x, at.y, r)) continue;
      const [dx, dy] = [random() * 2 - 1, random() * 2 - 1];
      const long = Math.sqrt(dx * dx + dy * dy) || 1;
      things.push({ ...at, kind, dirX: dx / long, dirY: dy / long });
      break;
    }
  }
  return { racks, things, open: reach(racks, things) };
}

export const cellOf = (x: number, y: number): number => clamp(Math.floor((y + hall.h) / CELL), 0, ROWS - 1) * COLS + clamp(Math.floor((x + hall.w) / CELL), 0, COLS - 1);
export const middleOf = (cell: number): Vec => ({ x: ((cell % COLS) + 0.5) * CELL - hall.w, y: (Math.floor(cell / COLS) + 0.5) * CELL - hall.h });

function reach(racks: readonly Box[], things: readonly Thing[]): Uint8Array {
  const open = new Uint8Array(COLS * ROWS);
  const free = open.map((_, cell) => {
    const { x, y } = middleOf(cell);
    const clear = Math.abs(x) <= hall.w - ROOM && Math.abs(y) <= hall.h - ROOM && racks.every((b) => toBox(x, y, b) >= ROOM - 0.06) && things.every((t) => dist(x, y, t.x, t.y) >= KINDS[t.kind]!.r + ROOM - 0.06);
    return clear ? 1 : 0;
  });
  const queue = [cellOf(DOOR.x, DOOR.y)];
  open[queue[0]!] = 1;
  for (let i = 0; i < queue.length; i++) {
    for (const next of around(queue[i]!)) {
      if (open[next] || !free[next]) continue;
      open[next] = 1;
      queue.push(next);
    }
  }
  return open;
}

/** Cztery sąsiednie kratki. */
export function around(cell: number): number[] {
  const col = cell % COLS;
  const list: number[] = [];
  if (col > 0) list.push(cell - 1);
  if (col < COLS - 1) list.push(cell + 1);
  if (cell >= COLS) list.push(cell - COLS);
  if (cell < COLS * (ROWS - 1)) list.push(cell + COLS);
  return list;
}

/** Wypycha kółko z regałów, gratów i ścian. Zmienia podany punkt. */
export function settle(stash: Stash, gone: readonly number[], at: Vec, r: number): void {
  for (const box of stash.racks) {
    const nx = clamp(at.x, box.x - box.w, box.x + box.w);
    const ny = clamp(at.y, box.y - box.h, box.y + box.h);
    const far = dist(at.x, at.y, nx, ny);
    if (far >= r) continue;
    if (far > 1e-6) {
      at.x = nx + ((at.x - nx) / far) * r;
      at.y = ny + ((at.y - ny) / far) * r;
      continue;
    }
    const [left, right, up, down] = [at.x - box.x + box.w, box.x + box.w - at.x, at.y - box.y + box.h, box.y + box.h - at.y];
    const least = Math.min(left, right, up, down);
    if (least === left) at.x = box.x - box.w - r;
    else if (least === right) at.x = box.x + box.w + r;
    else if (least === up) at.y = box.y - box.h - r;
    else at.y = box.y + box.h + r;
  }
  stash.things.forEach((t, i) => {
    const least = KINDS[t.kind]!.r + r;
    const [dx, dy] = [at.x - t.x, at.y - t.y];
    const far2 = dx * dx + dy * dy;
    if (far2 >= least * least || gone.includes(i)) return;
    const far = Math.sqrt(far2);
    at.x = far > 1e-6 ? t.x + (dx / far) * least : t.x + least;
    at.y = far > 1e-6 ? t.y + (dy / far) * least : t.y;
  });
  at.x = clamp(at.x, -hall.w + r, hall.w - r);
  at.y = clamp(at.y, -hall.h + r, hall.h - r);
}

/** Jaka część odcinka zostaje przed pierwszym regałem: 1, gdy nic nie stoi na drodze. Regały są wyższe od człowieka. */
export function sightOf(racks: readonly Box[], ax: number, ay: number, bx: number, by: number): number {
  let first = 1;
  for (const box of racks) {
    let [from, to] = [0, 1];
    let miss = false;
    for (const [a, d, mid, half] of [[ax, bx - ax, box.x, box.w], [ay, by - ay, box.y, box.h]] as const) {
      if (Math.abs(d) < 1e-9) {
        if (Math.abs(a - mid) >= half) miss = true;
        continue;
      }
      const [one, two] = [(mid - half - a) / d, (mid + half - a) / d];
      from = Math.max(from, Math.min(one, two));
      to = Math.min(to, Math.max(one, two));
    }
    if (!miss && from < to) first = Math.min(first, from);
  }
  return first;
}

/** Kolejne kratki najkrótszej drogi, już bez zbędnych zakrętów. Pusta lista, gdy drogi nie ma. */
export function routeTo(stash: Stash, from: Vec, to: Vec): Vec[] {
  const goal = nearestOpen(stash, to);
  const start = nearestOpen(stash, from);
  if (goal < 0 || start < 0) return [];
  // Od celu do startu, żeby potem iść po śladach już we właściwą stronę.
  const back = new Int32Array(COLS * ROWS).fill(-1);
  const queue = [goal];
  back[goal] = goal;
  for (let i = 0; i < queue.length && back[start]! < 0; i++) {
    for (const next of around(queue[i]!)) {
      if (back[next]! >= 0 || !stash.open[next]) continue;
      back[next] = queue[i]!;
      queue.push(next);
    }
  }
  if ((back[start] ?? -1) < 0) return [];
  const steps = [start];
  while (steps.at(-1) !== goal) steps.push(back[steps.at(-1)!]!);
  // Prosto, dokąd się da: zostają tylko te kratki, za którymi trzeba skręcić.
  const path: Vec[] = [];
  let at = 0;
  while (at < steps.length - 1) {
    let next = steps.length - 1;
    while (next > at + 1 && !straight(stash, steps[at]!, steps[next]!)) next--;
    path.push(middleOf(steps[next]!));
    at = next;
  }
  return path.length ? path : [middleOf(goal)];
}

function straight(stash: Stash, a: number, b: number): boolean {
  const [p, q] = [middleOf(a), middleOf(b)];
  const count = Math.ceil(dist(p.x, p.y, q.x, q.y) / 0.15);
  for (let i = 1; i < count; i++) if (!stash.open[cellOf(p.x + ((q.x - p.x) * i) / count, p.y + ((q.y - p.y) * i) / count)]) return false;
  return true;
}

/** Najbliższa kratka, na której da się stać. */
export function nearestOpen(stash: Stash, at: Vec): number {
  const own = cellOf(at.x, at.y);
  if (stash.open[own]) return own;
  let best = -1;
  let least = 9;
  for (let row = -4; row <= 4; row++) for (let col = -4; col <= 4; col++) {
    const cell = cellOf(at.x + col * CELL, at.y + row * CELL);
    if (!stash.open[cell]) continue;
    const middle = middleOf(cell);
    const far = dist(at.x, at.y, middle.x, middle.y);
    if (far < least) [least, best] = [far, cell];
  }
  return best;
}

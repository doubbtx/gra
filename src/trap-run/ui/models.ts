import * as THREE from 'three';
import { bake, ball, box, group, limb, put, sign, tube } from '../../ui/kit.ts';
import { UNITS } from '../../ui/yard.ts';
import { LOOK } from '../data/look.ts';
import { TRAP_SIZE } from '../data/rules.ts';
import { WALL_HEIGHT } from '../sim/track.ts';
import type { Track } from '../sim/types.ts';
import { cap, coil, dice, sheet, striped } from './shapes.ts';

// Tor i wszystko, co na nim stoi. Wymiary w metrach, tor biegnie w stronę +x.
// Zasada: co wygląda na przeszkodę, to nią jest. Ozdoby stoją dopiero za zaspami.

const m = (units: number) => units / UNITS;

/** Tak szeroka jest zaspa wzdłuż toru. */
export const BANK = 3.4;

/** Kolejne liczby od `from` do `to`, mniej więcej co `step`. */
export function span(from: number, to: number, step: number): number[] {
  const n = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
}

/** Zaspa wzdłuż osi x. Pionowa ściana w z = 0 zatrzymuje biegnących, dalej śnieg opada w stronę -z. */
function bank(length: number, seed: number): THREE.Mesh {
  const random = dice(seed);
  const us = span(0, length, 1.15);
  const noise = us.map(() => Array.from({ length: 7 }, () => random() - 0.5));
  // Odległość od toru i wysokość, od zewnątrz do toru
  const profile = [[BANK, -0.3], [2.9, 0.34], [2.1, 0.86], [1.25, 1.24], [0.62, 1.16], [0.22, 0.78], [0, -0.1]] as const;
  return sheet(us, profile.map((_, i) => i), (u, v) => {
    const i = us.indexOf(u);
    const [off, high] = profile[v]!;
    const wild = v === 6 ? 0 : v === 5 ? 0.12 : 0.42;
    const n = noise[i]!;
    return [u, high + n[v]! * wild, v > 4 ? -off : -off - n[(v + 3) % 7]! * 0.4];
  }, LOOK.bank);
}

/** Płot z drutu na zaspie, wzdłuż osi x. */
function wireFence(length: number, seed: number): THREE.Group {
  const random = dice(seed);
  const g = group();
  const posts = span(0.6, length - 0.6, 3.9);
  const tops = posts.map(() => [(random() - 0.5) * 0.25, 2.35 + random() * 0.2] as const);
  posts.forEach((x, i) => {
    const [lean, top] = tops[i]!;
    g.add(limb([x, 0.7, 0], [x + lean, top, 0], 0.06, LOOK.wood[i % 4]!, 'matte', 5), put(ball(0.1, LOOK.snow, 'matte', [1, 0.7, 1]), x + lean, top + 0.07, 0));
    if (!i) return;
    for (const down of [0.12, 0.55]) {
      const [a, b] = [tops[i - 1]!, tops[i]!];
      g.add(limb([posts[i - 1]! + a[0], a[1] - down, 0], [x + b[0], b[1] - down, 0], 0.018, LOOK.dark, 'matte', 3));
    }
  });
  return g;
}

/** Rów od krawędzi do krawędzi: deski, błoto i taśma na brzegu. */
function ditch(cell: number, width: number, seed: number): THREE.Group {
  const random = dice(seed);
  const g = group(put(box(cell, 0.1, width, LOOK.mud), 0, -1.9, width / 2));
  for (const s of [-1, 1]) {
    g.add(put(box(0.05, 1.9, width, LOOK.earth), s * (cell / 2 - 0.02), -1, width / 2));
    const planks = Math.round(width / 0.42);
    for (let i = 0; i < planks; i++) {
      const tall = 1.62 + random() * 0.16;
      g.add(put(box(0.06, tall, width / planks - 0.05, LOOK.planks[Math.floor(random() * 4)]!), s * (cell / 2 - 0.07), -1.94 + tall / 2, ((i + 0.5) * width) / planks, 0, 0, s * 0.03));
    }
    g.add(put(limb([0, 0, 0.1], [0, 0, width - 0.1], 0.07, LOOK.wood[0]!, 'matte', 5), s * (cell / 2 - 0.13), -0.42, 0));
    for (let i = 0; i < 24; i++) g.add(put(box(0.24, 0.03, width / 24, i % 2 ? LOOK.white : LOOK.red), s * (cell / 2 + 0.12), 0.012, ((i + 0.5) * width) / 24));
  }
  // Zamknięte końce, żeby spod zaspy nie prześwitywała pustka
  for (const z of [0.02, width - 0.02]) g.add(put(box(cell, 1.95, 0.06, LOOK.earth), 0, -0.98, z));
  // Na dnie zamarznięta woda i zgubiony but
  for (let i = 0; i < Math.round(width / 4.6); i++) g.add(put(tube(0.5, 0.5, 0.02, '#46586f', 'shiny', 7), (random() - 0.5) * 0.9, -1.835, 1.5 + i * 4.6 + random() * 2, 0, random() * 3));
  g.add(put(box(0.16, 0.34, 0.16, LOOK.ink), 0.2, -1.68, width * 0.3, 0, 0.6, 0.2), put(box(0.17, 0.13, 0.34, LOOK.ink), 0.2, -1.78, width * 0.3 + 0.1, 0, 0.6));
  return g;
}

/** Pasy na narożnikach od strony biegnących. Po nich widać, gdzie jest przejście. */
function corners(d: number, h: number, x: number): THREE.Group {
  const g = group();
  for (const s of [-1, 1]) g.add(put(striped(h, 0.2, 5), x, 0, s * (d / 2 - 0.09)));
  return g;
}

/** Śnieg na murze nie sięga brzegów. Inaczej z góry mur zlewałby się z torem. */
function roof(w: number, d: number, h: number): THREE.Group {
  return put(cap(w * 0.6, d * 0.8, 0.26), 0, h, 0);
}

/** Betonowy schron z otworem strzelniczym. Środek podstawy w (0, 0, 0). */
function bunker(w: number, d: number, h: number, seed: number): THREE.Group {
  const random = dice(seed);
  const g = group(put(box(w - 0.12, h, d - 0.12, LOOK.concrete[0]!), 0, h / 2, 0));
  const rows = 3;
  const cols = Math.max(2, Math.round(d / 1.5));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [z, y] = [((c + 0.5) / cols - 0.5) * (d - 0.4), ((r + 0.5) * h) / rows];
    for (const s of [-1, 1]) g.add(put(box(0.08, h / rows - 0.06, (d - 0.4) / cols - 0.06, LOOK.concrete[Math.floor(random() * 4)]!), s * (w / 2 - 0.04), y, z));
  }
  for (const s of [-1, 1]) for (let r = 0; r < rows; r++) g.add(put(box(w - 0.3, h / rows - 0.06, 0.08, LOOK.concrete[Math.floor(random() * 4)]!), 0, ((r + 0.5) * h) / rows, s * (d / 2 - 0.04)));
  const slit = Math.min(2.6, d * 0.42);
  g.add(put(box(0.06, 0.34, slit, '#17161c'), -w / 2 - 0.01, h * 0.66, 0), put(box(0.12, 0.1, slit + 0.3, LOOK.concrete[3]!), -w / 2 - 0.02, h * 0.66 + 0.24, 0));
  return g.add(corners(d, h, -w / 2), roof(w, d, h));
}

/** Sterta bali ze słupkami. */
function logs(w: number, d: number, h: number, seed: number): THREE.Group {
  const random = dice(seed);
  const g = group();
  const r = 0.295;
  const layers = Math.floor(h / (r * 1.78));
  const across = 4;
  for (let y = 0; y < layers; y++) for (let i = 0; i < across; i++) {
    // Środka sterty nikt nie zobaczy.
    if (i > 0 && i < across - 1 && y < layers - 1) {
      if (y % 2) continue;
    }
    const x = (i - (across - 1) / 2) * ((w - 2 * r) / (across - 1));
    const at = r + y * ((h - 2 * r) / (layers - 1));
    const tone = LOOK.wood[Math.floor(random() * 4)]!;
    g.add(put(tube(r, r, d - 0.06, tone, 'matte', 8), x, at, 0, Math.PI / 2, random() * 0.7));
    for (const s of [-1, 1]) g.add(put(tube(r * 0.74, r * 0.74, 0.03, '#d9b98a', 'matte', 8), x, at, s * (d / 2 - 0.02), Math.PI / 2));
  }
  g.add(put(box(w - 0.7, h - 0.5, d - 0.3, '#3d2c22'), 0, h / 2, 0));
  return g.add(corners(d, h, -w / 2 + 0.02), roof(w, d, h));
}

/** Skrzynie pod plandeką. */
function crates(w: number, d: number, h: number, seed: number): THREE.Group {
  const random = dice(seed);
  const g = group(put(box(w - 0.2, h - 0.2, d - 0.2, '#3d3a2a'), 0, h / 2, 0));
  const cols = Math.max(2, Math.round(d / 1.5));
  const rows = 3;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [dz, dy] = [d / cols, h / rows];
    const [y, z] = [(r + 0.5) * dy, ((c + 0.5) / cols - 0.5) * d];
    const wood = ['#7b7245', '#6d683f', '#867b4b'][Math.floor(random() * 3)]!;
    g.add(put(box(w - 0.06, dy - 0.05, dz - 0.05, wood), 0, y, z));
    for (const k of [-1, 1]) g.add(put(box(w + 0.02, dy - 0.05, 0.1, '#565232'), 0, y, z + k * (dz / 2 - 0.13)));
    g.add(put(box(w + 0.01, 0.1, dz - 0.1, '#8d8252'), 0, y, z));
  }
  return g.add(corners(d, h, -w / 2 - 0.03), roof(w, d, h));
}

export function trackModel(track: Track): THREE.Group {
  const cell = m(track.cell);
  const width = track.rows * cell;
  const length = track.cols * cell;
  const high = m(WALL_HEIGHT);
  const random = dice(23);
  const floor = group();
  const solid = group();

  for (let col = 0; col < track.cols; col++) {
    const x = (col + 0.5) * cell;
    if (track.ditches.includes(col)) {
      floor.add(put(ditch(cell, width, 31 + col), x, 0, 0));
      continue;
    }
    // Pod klapą zapadni jest prawdziwa dziura.
    const pits = track.traps.filter((t) => t.kind === 'trapdoor' && t.col === col);
    const isPit = (row: number) => pits.some((t) => row >= t.row && row < t.row + TRAP_SIZE.trapdoor.rows);
    for (const t of pits) floor.add(put(ditch(cell, TRAP_SIZE.trapdoor.rows * cell, 90 + col), x, 0, t.row * cell));
    if (!pits.length) floor.add(put(box(cell, 2, width, '#8a93a6'), x, -1.03, width / 2));
    for (let row = 0; row < track.rows; row++) {
      if (isPit(row)) continue;
      if (pits.length) floor.add(put(box(cell, 2, cell, '#8a93a6'), x, -1.03, (row + 0.5) * cell));
      floor.add(put(box(cell, 0.06, cell, LOOK.track[(col + row) % 2]!), x, -0.03, (row + 0.5) * cell));
    }
    // Ślady butów prowadzą tam, gdzie się biegnie.
    for (let i = 0; i < 5; i++) {
      const z = 1 + random() * (width - 2);
      if (isPit(Math.floor(z / cell))) continue;
      const turn = (random() - 0.5) * 0.7;
      for (const s of [-1, 1]) floor.add(put(box(0.3, 0.006, 0.13, '#aeb9cc'), x + s * 0.28 + (random() - 0.5) * 0.6, 0.004, z + s * 0.13, 0, turn));
    }
  }

  const kinds = [bunker, logs, crates];
  // Bramy z dwóch murów w jednej kolumnie są z tego samego.
  const columns = [...new Set(track.walls.map((w) => w.col))];
  track.walls.forEach((w, i) => {
    // Mur jest z każdej strony o dłoń mniejszy niż w zasadach, żeby łokcie w nim nie znikały. Tylko do zaspy dochodzi na styk.
    const from = w.row === 0 ? -0.5 : w.row * cell + 0.1;
    const to = w.row + w.rows === track.rows ? width + 0.5 : (w.row + w.rows) * cell - 0.1;
    const model = kinds[columns.indexOf(w.col) % kinds.length]!(w.cols * cell - 0.2, to - from, high, 11 + i * 7);
    solid.add(put(model, (w.col + w.cols / 2) * cell, 0, (from + to) / 2));
  });

  // Zaspy zatrzymują tak samo, jak wyglądają. Na nich płot, żeby było wiadomo, że dalej to już nie tor.
  solid.add(
    put(bank(length + 2 * BANK, 3), -BANK, 0, 0), put(bank(length + 2 * BANK, 8), length + BANK, 0, width, 0, Math.PI),
    put(bank(width + 2 * BANK, 14), 0, 0, width + BANK, 0, Math.PI / 2), put(bank(width + 2 * BANK, 19), length, 0, -BANK, 0, -Math.PI / 2),
    put(wireFence(length, 5), 0, 0, -1.7), put(wireFence(length, 9), 0, 0, width + 1.7),
  );
  for (const z of [-1.7, width + 1.7]) for (const x of [length * 0.18, length * 0.44, length * 0.71]) solid.add(put(coil(5.2, 0.42, 14, 0.024), x, 1.5, z, 0, Math.PI / 2));

  const finish = m(track.finishX);
  for (let i = 0; i < track.rows * 4; i++) for (let k = 0; k < 2; k++) {
    floor.add(put(box(cell / 4, 0.02, cell / 4, (i + k) % 2 ? LOOK.ink : LOOK.white), finish + (k - 0.5) * (cell / 4), 0.012, (i + 0.5) * (cell / 4)));
  }
  floor.add(put(box(0.16, 0.02, width, LOOK.red), m(track.startX) + 0.75, 0.012, width / 2));

  // Brama mety: dwie wieżyczki ze światłem i szyld nad torem
  for (const s of [-1, 1]) {
    const z = width / 2 + s * (width / 2 + 0.75);
    for (const dx of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) solid.add(limb([finish + dx, 0.4, z + dz], [finish + dx * 0.7, 5.2, z + dz * 0.7], 0.1, LOOK.wood[0]!, 'matte', 5));
    solid.add(
      put(box(1.7, 0.14, 1.7, LOOK.wood[1]!), finish, 5.2, z), put(box(1.6, 0.8, 1.6, LOOK.wood[3]!), finish, 5.64, z),
      put(tube(0.06, 1.35, 0.7, LOOK.wood[2]!, 'matte', 4), finish, 7.35, z, 0, Math.PI / 4), put(tube(0.04, 1.2, 0.66, LOOK.snow, 'matte', 4), finish, 7.47, z, 0, Math.PI / 4),
      put(box(0.5, 0.36, 0.5, LOOK.gold, 'glow'), finish, 6.3, z),
    );
    for (const dx of [-0.65, 0.65]) for (const dz of [-0.65, 0.65]) solid.add(put(box(0.1, 1.1, 0.1, LOOK.wood[2]!), finish + dx, 6.5, z + dz));
  }
  solid.add(put(box(0.34, 1.5, width + 0.3, LOOK.red), finish, 5.7, width / 2), put(cap(0.4, width + 0.2, 0.2), finish, 6.45, width / 2));
  for (let i = 0; i < 26; i++) solid.add(put(box(0.36, 0.2, width / 26, i % 2 ? LOOK.white : LOOK.red), finish, 4.88, ((i + 0.5) * width) / 26));

  const root = group(bake(floor, { vary: 0.022 }), bake(solid, { vary: 0.05 }));
  // Płaska podłoga nie rzuca cienia na nic.
  root.children[0]!.traverse((o) => (o.castShadow = false));
  root.add(put(sign(8.6, 1.3, LOOK.red, '#f7eedf', [['META', 0.78]]), finish - 0.19, 5.7, width / 2, 0, -Math.PI / 2));
  return root;
}

/** Ramię szlabanu. Leży wzdłuż +z, zawias jest w (0, 0, 0). */
export function gateArm(length: number): THREE.Group {
  return bake(group(
    put(striped(length, 0.17, 11), 0, 0, 0, Math.PI / 2),
    put(box(0.5, 0.6, 0.7, LOOK.dark), 0, 0, -0.55),
    put(tube(0.3, 0.3, 0.08, LOOK.red, 'matte', 10), 0, 0, length * 0.55, 0, 0, Math.PI / 2),
    put(tube(0.2, 0.2, 0.1, LOOK.white, 'matte', 10), 0, 0, length * 0.55, 0, 0, Math.PI / 2),
  ));
}

/** Podium ze skrzynek po amunicji. Zwycięzca staje pośrodku, frontem do -x. */
export const PODIUM = [{ z: 0, y: 0.95 }, { z: -1.75, y: 0.62 }, { z: 1.75, y: 0.36 }] as const;

export function podiumModel(): THREE.Group {
  const g = group();
  const root = group();
  PODIUM.forEach(({ z, y }, i) => {
    g.add(put(box(1.5, y, 1.62, ['#7b7245', '#6d683f', '#867b4b'][i]!), 0, y / 2, z));
    for (const s of [-1, 1]) g.add(put(box(1.56, y + 0.01, 0.12, '#565232'), 0, y / 2, z + s * 0.7));
    g.add(put(box(1.56, 0.05, 1.68, LOOK.red), 0, y, z));
    const face = Math.min(0.62, y - 0.06);
    root.add(put(sign(face * 1.25, face, '#f3e9d8', LOOK.red, [[String(i + 1), 0.86]], false), -0.79, y / 2 - 0.01, z, 0, -Math.PI / 2));
  });
  return root.add(bake(g));
}

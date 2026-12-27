import * as THREE from 'three';
import { bake, ball, box, group, limb, part, put, sign, tube } from '../../ui/kit.ts';
import { UNITS } from '../../ui/yard.ts';
import { LOOK } from '../data/look.ts';
import { TRAP_SIZE } from '../data/rules.ts';
import { WALL_HEIGHT } from '../sim/track.ts';
import type { Gap, Stone, Track } from '../sim/types.ts';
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

/** Kopny śnieg. Generał brodzi w nim po kolana, bo stoi na torze, a śnieg leży wyżej. */
function deepSnow(long: number, wide: number, seed: number): THREE.Mesh {
  const random = dice(seed);
  const us = span(0, long, 0.75);
  const vs = span(0, wide, 0.75);
  const high = new Map<string, number>();
  for (const u of us) for (const v of vs) {
    const rim = Math.min(u, long - u, v, wide - v);
    high.set(`${u}:${v}`, rim < 0.1 ? 0.01 : 0.2 + random() * 0.42);
  }
  return sheet(us, vs, (u, v) => [u, high.get(`${u}:${v}`)!, v], LOOK.deep);
}

/** Chorągiewki na zaspach i linia w poprzek toru. Tu wraca ten, kogo złapała pułapka. */
function checkpoint(width: number): THREE.Group {
  const g = group();
  for (const z of [-0.7, width + 0.7]) {
    g.add(put(striped(3.4, 0.13, 8), 0, 0.5, z), put(ball(0.13, LOOK.gold), 0, 3.95, z));
    const cloth = new THREE.Shape([[0, 0], [1.5, 0.42], [0, 0.84]].map(([x, y]) => new THREE.Vector2(x, y)));
    for (const turn of [0, Math.PI]) g.add(put(part(new THREE.ShapeGeometry(cloth), LOOK.gold), 0, 2.95, z, 0, Math.PI / 2 + turn));
  }
  for (let i = 0; i < 16; i++) if (i % 2) g.add(put(box(0.22, 0.02, width / 16, LOOK.gold), 0, 0.012, ((i + 0.5) * width) / 16));
  return g;
}

/** Rów od krawędzi do krawędzi: deski, błoto i taśma na brzegu. `deep` to przepaść z zimną wodą na dnie. */
function ditch(cell: number, width: number, seed: number, deep = false): THREE.Group {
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
  if (deep) {
    // Woda z krą: z daleka widać, że to nie jest zwykły rów.
    g.add(put(box(cell - 0.1, 0.06, width, LOOK.water), 0, -1.55, width / 2));
    for (let i = 0; i < Math.round((cell * width) / 14); i++) {
      const r = 0.35 + random() * 0.6;
      g.add(put(tube(r, r * 0.94, 0.1, LOOK.floe, 'matte', 5 + Math.floor(random() * 3)), (random() - 0.5) * (cell - 1.8), -1.5, 0.9 + random() * (width - 1.8), 0, random() * 3));
    }
    return g;
  }
  // Na dnie zamarznięta woda i zgubiony but
  for (let i = 0; i < Math.round(width / 4.6); i++) g.add(put(tube(0.5, 0.5, 0.02, '#46586f', 'shiny', 7), (random() - 0.5) * 0.9, -1.835, 1.5 + i * 4.6 + random() * 2, 0, random() * 3));
  g.add(put(box(0.16, 0.34, 0.16, LOOK.ink), 0.2, -1.68, width * 0.3, 0, 0.6, 0.2), put(box(0.17, 0.13, 0.34, LOOK.ink), 0.2, -1.78, width * 0.3 + 0.1, 0, 0.6));
  return g;
}

/** Pojedynczy klocek: betonowy słup z jasnym wierzchem i pasem dookoła, żeby było widać, gdzie się kończy. */
function stump(long: number, wide: number, seed: number): THREE.Group {
  const random = dice(seed);
  const g = group(put(box(long, 0.16, wide, LOOK.white), 0, -0.08, 0), put(box(long - 0.34, 0.04, wide - 0.34, LOOK.concrete[1]!), 0, 0.002, 0));
  for (let i = 0; i < 4; i++) g.add(put(box(long - 0.12, 0.42, wide - 0.12, LOOK.concrete[Math.floor(random() * 4)]!), 0, -0.38 - i * 0.44, 0, 0, (random() - 0.5) * 0.05));
  g.add(put(box(long + 0.02, 0.08, wide + 0.02, LOOK.gold), 0, -0.2, 0));
  return g;
}

/** Pas ziemi w poprzek toru, między dwoma rowami. */
function strip(long: number, wide: number, cells: number): THREE.Group {
  const g = group(put(box(long, 1.9, wide, LOOK.earth), 0, -0.98, 0));
  for (let i = 0; i < cells; i++) g.add(put(box(long, 0.06, wide / cells, LOOK.track[i % 2]!), 0, -0.03, ((i + 0.5) / cells - 0.5) * wide));
  for (const s of [-1, 1]) for (let i = 0; i < 24; i++) g.add(put(box(0.16, 0.02, wide / 24, i % 2 ? LOOK.white : LOOK.red), s * (long / 2 - 0.08), 0.008, ((i + 0.5) / 24 - 0.5) * wide));
  return g;
}

/** Belka nad przepaścią: stalowa szyna i deski wzdłuż dłuższego boku. */
function beam(long: number, wide: number, drop: number): THREE.Group {
  const across = wide > long;
  const [l, w] = across ? [wide, long] : [long, wide];
  const g = group(put(box(l, 0.34, w * 0.5, LOOK.steel), 0, -0.3 - drop, 0));
  const planks = Math.max(2, Math.round(l / 0.55));
  for (let i = 0; i < planks; i++) g.add(put(box(l / planks - 0.04, 0.12, w, LOOK.wood[(i * 3) % 4]!), ((i + 0.5) / planks - 0.5) * l, -0.06 - drop, 0));
  for (const s of [-1, 1]) g.add(put(box(l, 0.03, 0.1, LOOK.white), 0, 0.012 - drop, s * (w / 2 - 0.06)));
  return put(group(g), 0, 0, 0, 0, across ? Math.PI / 2 : 0);
}

/** Wszystko, co stoi nad dziurą na stałe. Palety, które mogą spaść, rysuje pole pułapek. */
function crossing(gap: Gap, cell: number, rows: number): THREE.Group {
  const g = group();
  gap.stones.forEach((s: Stone, i) => {
    if (s.loose) return;
    const [long, wide] = [s.cols * cell, s.rows * cell];
    const model = gap.paths ? beam(long, wide, (i % 3 === 1 ? 1 : 0) * 0.012) : s.rows === rows ? strip(long, wide, rows) : stump(long, wide, 40 + i * 3 + gap.col);
    g.add(put(model, (s.col + s.cols / 2) * cell, 0, (s.row + s.rows / 2) * cell, 0, model.rotation.y));
  });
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
    const gap = track.gaps.find((g) => col >= g.col && col < g.col + g.cols);
    if (gap) {
      if (col === gap.col) floor.add(put(ditch(gap.cols * cell, width, 31 + col, gap.stones.length > 0), (col + gap.cols / 2) * cell, 0, 0));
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

  // Mur dzieli tor na dwie drogi: na czole schron, za nim skrzynie.
  track.walls.forEach((w, i) => {
    // Z każdej strony jest o dłoń mniejszy niż w zasadach, żeby łokcie w nim nie znikały.
    const pieces = Math.max(1, Math.round(w.cols / 2));
    const long = (w.cols * cell) / pieces;
    for (let k = 0; k < pieces; k++) solid.add(put((k ? crates : bunker)(long - 0.06, w.rows * cell - 0.2, high, 11 + i * 7 + k), w.col * cell + (k + 0.5) * long, 0, (w.row + w.rows / 2) * cell));
  });
  track.snow.forEach((s, i) => solid.add(put(deepSnow(s.cols * cell, s.rows * cell, 51 + i), s.col * cell, 0, s.row * cell)));
  for (const x of track.flags.slice(1)) solid.add(put(checkpoint(width), m(x), 0, 0));
  for (const gap of track.gaps) solid.add(crossing(gap, cell, track.rows));

  // Zaspy zatrzymują tak samo, jak wyglądają. Na nich płot, żeby było wiadomo, że dalej to już nie tor.
  solid.add(
    put(bank(length + 2 * BANK, 3), -BANK, 0, 0), put(bank(length + 2 * BANK, 8), length + BANK, 0, width, 0, Math.PI),
    put(bank(width + 2 * BANK, 14), 0, 0, width + BANK, 0, Math.PI / 2), put(bank(width + 2 * BANK, 19), length, 0, -BANK, 0, -Math.PI / 2),
    put(wireFence(length, 5), 0, 0, -1.7), put(wireFence(length, 9), 0, 0, width + 1.7),
  );
  for (const z of [-1.7, width + 1.7]) for (const x of [0.12, 0.31, 0.47, 0.68, 0.86].map((at) => at * length)) solid.add(put(coil(5.2, 0.42, 14, 0.024), x, 1.5, z, 0, Math.PI / 2));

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
  const banner = group(put(box(0.34, 1.5, width + 0.3, LOOK.red), finish, 5.7, width / 2), put(cap(0.4, width + 0.2, 0.2), finish, 6.45, width / 2));
  for (let i = 0; i < 26; i++) banner.add(put(box(0.36, 0.2, width / 26, i % 2 ? LOOK.white : LOOK.red), finish, 4.88, ((i + 0.5) * width) / 26));

  const root = group(bake(floor, { vary: 0.022 }), bake(solid, { vary: 0.05 }));
  // Płaska podłoga nie rzuca cienia na nic.
  root.children[0]!.traverse((o) => (o.castShadow = false));
  // Szyld jest osobno, bo znad karabinu zasłaniałby wieżę.
  const top = group(bake(banner, { vary: 0.05 }), put(sign(8.6, 1.3, LOOK.red, '#f7eedf', [['META', 0.78]]), finish - 0.19, 5.7, width / 2, 0, -Math.PI / 2));
  top.name = 'szyld';
  root.add(top);
  return root;
}

/** Stary karabin na dwóch workach, lufą w stronę wieży, czyli w +x. */
export function rifleRest(): THREE.Group {
  const g = group();
  for (const [x, y, z, turn] of [[0.1, 0.2, -0.36, 0.1], [0.1, 0.2, 0.36, -0.08], [0.1, 0.52, 0, 0.05]] as const) g.add(put(ball(0.42, LOOK.wood[3]!, 'matte', [0.8, 0.5, 1], 1), x, y, z, 0, turn));
  g.add(put(oldRifle(), 0.1, 0.86, 0));
  return bake(g);
}

/** Sam karabin: długa lufa, drewno owinięte taśmą i dzwonek od roweru zamiast muszki. */
export function oldRifle(): THREE.Group {
  const steel = LOOK.dark;
  return group(
    limb([0.1, 0.05, 0], [1.75, 0.07, 0], 0.045, steel, 'shiny', 8), limb([1.62, 0.07, 0], [1.8, 0.07, 0], 0.065, steel, 'shiny', 8),
    put(box(1.25, 0.13, 0.13, LOOK.wood[0]!), 0.35, -0.02, 0), put(box(0.55, 0.26, 0.12, LOOK.wood[2]!), -0.55, -0.12, 0, 0, 0, 0.2),
    put(box(0.5, 0.12, 0.12, steel, 'shiny'), 0.05, 0.09, 0), limb([-0.05, 0.12, 0], [-0.1, 0.02, 0.24], 0.03, LOOK.steel, 'shiny', 6), put(ball(0.05, LOOK.steel, 'shiny'), -0.1, 0.02, 0.26),
    ...[0.5, 0.62, 0.74].map((x) => put(box(0.07, 0.17, 0.17, LOOK.white), x, -0.01, 0)), put(ball(0.07, LOOK.gold, 'shiny'), 1.5, 0.15, 0),
  );
}

/** Podstawka pod nabój: czerwona chorągiewka, żeby widać było z daleka, że coś tam leży. */
export function bulletFlag(): THREE.Group {
  return bake(group(limb([0, 0, 0.42], [0, 1.5, 0.42], 0.035, LOOK.wood[1]!, 'matte', 5), put(box(0.03, 0.3, 0.46, LOOK.gold), 0, 1.33, 0.2)));
}

/** Na tej wysokości, w metrach, jest podłoga wieży. */
export const TOWER_HEIGHT = 5;

/** Wieża za metą: podłoga na palach, bez barierek. Dźwignie wiszą na zewnątrz krawędzi, więc nikt się o nie nie potyka. */
export function towerModel(track: Track): THREE.Group {
  const { tower } = track;
  const [w, d, h] = [m(tower.w), m(tower.h), TOWER_HEIGHT];
  const g = group();
  const planks = Math.round(d / 0.62);
  for (let i = 0; i < planks; i++) g.add(put(box(w, 0.16, d / planks - 0.04, LOOK.wood[(i * 5) % 4]!), 0, h - 0.08, ((i + 0.5) / planks - 0.5) * d));
  for (const x of [-0.42, 0, 0.42]) g.add(put(box(0.36, 0.42, d, LOOK.planks[0]!), x * w, h - 0.36, 0));
  // Pasy na krawędzi: dalej jest już tylko zaspa.
  const edge = (long: number, x: number, z: number, turn: number) => {
    const n = Math.round(long / 0.62);
    for (let i = 0; i < n; i++) g.add(put(group(put(box(long / n, 0.05, 0.3, i % 2 ? LOOK.white : LOOK.red), ((i + 0.5) / n - 0.5) * long, 0, 0)), x, h + 0.015, z, 0, turn));
  };
  for (const s of [-1, 1]) {
    edge(w, 0, s * (d / 2 - 0.15), 0);
    edge(d - 0.6, s * (w / 2 - 0.15), 0, Math.PI / 2);
  }
  const legs = [-0.44, 0, 0.44];
  for (const x of [-0.42, 0.42]) for (const z of legs) g.add(limb([x * w * 1.06, -0.3, z * d * 1.03], [x * w, h - 0.4, z * d], 0.24, LOOK.wood[0]!, 'matte', 7));
  for (const x of [-0.43, 0.43]) for (const k of [0, 1]) for (const flip of [0, 1]) g.add(limb([x * w, flip ? 0.5 : h - 0.7, legs[k]! * d], [x * w, flip ? h - 0.7 : 0.5, legs[k + 1]! * d], 0.1, LOOK.wood[2]!, 'matte', 5));
  // Klapa, którą wpadają biegnący, i drabina pod nią
  const hatch = w * 0.2;
  g.add(put(box(2.2, 0.05, 2.9, LOOK.steel), hatch, h + 0.01, 0), put(box(1.9, 0.06, 2.6, LOOK.ink), hatch, h + 0.015, 0));
  for (const s of [-1, 1]) g.add(limb([hatch - 1, 0, s * 0.5], [hatch - 0.4, h, s * 0.5], 0.08, LOOK.wood[3]!, 'matte', 5));
  for (let i = 1; i < 9; i++) g.add(put(box(0.09, 0.09, 1, LOOK.wood[1]!), hatch - 1 + i * 0.066, i * 0.56, 0));
  // Dwa pulpity z dźwigniami
  for (const z of [-0.18, 0.18]) {
    g.add(put(box(0.5, 0.9, 2.6, LOOK.army[0]!), -w / 2 - 0.3, h + 0.1, z * d), put(box(0.56, 0.1, 2.7, LOOK.army[2]!), -w / 2 - 0.3, h + 0.58, z * d));
    for (let i = 0; i < 5; i++) g.add(limb([-w / 2 - 0.3, h + 0.6, z * d + (i - 2) * 0.48], [-w / 2 - 0.3 - 0.18 + (i % 2) * 0.36, h + 1.15, z * d + (i - 2) * 0.48], 0.05, LOOK.steel, 'matte', 5), put(ball(0.12, i % 2 ? LOOK.gold : LOOK.red), -w / 2 - 0.48 + (i % 2) * 0.36, h + 1.2, z * d + (i - 2) * 0.48));
  }
  // Maszt za tylnym rogiem
  g.add(limb([w / 2 + 0.4, 0, -d / 2 - 0.4], [w / 2 + 0.4, h + 6, -d / 2 - 0.4], 0.1, LOOK.steel, 'matte', 6), put(box(0.06, 0.8, 2.6, LOOK.white), w / 2 + 0.4, h + 5.4, -d / 2 + 0.95), put(box(0.06, 0.8, 2.6, LOOK.red), w / 2 + 0.4, h + 4.6, -d / 2 + 0.95));
  // Zaspy dookoła, w które się spada
  const random = dice(67);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    g.add(put(ball(0.9 + random() * 0.6, LOOK.snow, 'matte', [1.4, 0.42, 1.2], 1), Math.cos(a) * (w / 2 + 1.1), 0.02, Math.sin(a) * (d / 2 - 0.4), 0, random() * 3));
  }
  const root = bake(g);
  root.position.set(m(tower.x + tower.w / 2), 0, m(tower.y + tower.h / 2));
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

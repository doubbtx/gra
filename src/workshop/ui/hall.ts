import * as THREE from 'three';
import { bake, ball, box, group, limb, paintLast, path, put, sign, tube } from '../../ui/kit.ts';
import { BAYS, HALL, HEAP, SHELF_Z, SHELVES, TABLE_Z, TABLES } from '../data/hall.ts';
import { LOOK } from '../data/look.ts';
import { TEXTS } from '../data/texts.ts';
import { trackParts, wheelParts } from './parts.ts';

const { PI } = Math;
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Wysokość ścian i brama: połowa szerokości i wysokość. */
export const ROOF = 5.6;
export const GATE = { w: 1.55, h: 2.7 };

/** Hala bez pojazdów: podłoga, ściany z bramami, dach na kratownicach, stoły, regały i sterta złomu. */
export function hallModel(): THREE.Group {
  const root = new THREE.Group();
  const random = dice(77);
  const { w, h } = HALL;

  const floor = group();
  for (let x = -w - 0.5; x < w + 1; x += 3) for (let z = -h; z < h + 1; z += 2.4) floor.add(put(box(2.96, 0.1, 2.36, LOOK.floor[Math.floor(random() * 3)]!), x + 1.5, -0.05, z + 1.2));
  floor.add(put(box(2 * w + 1, 0.04, 2 * h + 1, LOOK.seam), 0, -0.08, 0));
  root.add(paintLast(bake(floor, { vary: 0.02 })));

  const paint = group();
  for (const bay of BAYS) {
    for (const s of [-1, 1]) paint.add(put(box(0.1, 0.012, 4.4, LOOK.line), bay.x + s * 1.75, 0.006, bay.y - bay.side * -0.35));
    paint.add(put(tube(0.3 + random() * 0.3, 0.3 + random() * 0.3, 0.01, LOOK.oil, 'matte', 9), bay.x + (random() - 0.5) * 1.6, 0.006, bay.y - bay.side * 2.5));
  }
  paint.add(put(group(...Array.from({ length: 28 }, (_, i) => put(box(0.34, 0.012, 0.1, i % 2 ? LOOK.dark : LOOK.line), Math.cos((i / 28) * PI * 2) * (HEAP.r + 0.28), 0.007, Math.sin((i / 28) * PI * 2) * (HEAP.r + 0.28), 0, -(i / 28) * PI * 2 + PI / 2))), 0, 0, 0));
  root.add(bake(paint, { vary: 0.03 }));

  const walls = group();
  const strip = (x: number, z: number, long: number, turn: number, low: number, high: number, color: string, thick = 0.24) => walls.add(put(box(long, high - low, thick, color), x, (low + high) / 2, z, 0, turn));
  for (const s of [-1, 1]) {
    const z = s * (h + 0.12);
    // Ściana z czterema bramami: filary między nimi i pas z oknami nad nimi.
    const edges = [-w - 0.3, ...[-9, -3, 3, 9].flatMap((x) => [x - GATE.w, x + GATE.w]), w + 0.3];
    for (let i = 0; i < edges.length; i += 2) {
      const [a, b] = [edges[i]!, edges[i + 1]!];
      strip((a + b) / 2, z, b - a, 0, 0, GATE.h, LOOK.wall);
      strip((a + b) / 2, z, b - a, 0, 0, 1.15, LOOK.dado, 0.28);
      strip((a + b) / 2, z, b - a, 0, 1.15, 1.23, LOOK.white, 0.3);
    }
    strip(0, z, 2 * w + 0.6, 0, GATE.h, ROOF, LOOK.wall);
    for (const x of [-9, -3, 3, 9]) {
      strip(x, z - s * 0.1, 2 * GATE.w + 0.3, 0, GATE.h, GATE.h + 0.16, LOOK.woodDark, 0.2);
      for (const k of [-1, 1]) walls.add(put(box(0.16, GATE.h, 0.2, LOOK.woodDark), x + k * (GATE.w + 0.07), GATE.h / 2, z - s * 0.1));
      walls.add(put(box(2.9, 0.85, 0.1, LOOK.window, 'glow'), x, 4.55, z - s * 0.1), ...[-0.97, 0, 0.97].map((k) => put(box(0.07, 0.95, 0.16, LOOK.woodDark), x + k, 4.55, z - s * 0.1)), put(box(3.1, 0.1, 0.2, LOOK.woodDark), x, 4.08, z - s * 0.1), put(box(3.1, 0.1, 0.2, LOOK.woodDark), x, 5.02, z - s * 0.1));
    }
    const x = s * (w + 0.12);
    strip(x, 0, 2 * h + 0.6, PI / 2, 0, ROOF, LOOK.wall);
    strip(x, 0, 2 * h + 0.6, PI / 2, 0, 1.15, LOOK.dado, 0.28);
    strip(x, 0, 2 * h + 0.6, PI / 2, 1.15, 1.23, LOOK.white, 0.3);
  }
  root.add(paintLast(bake(walls, { vary: 0.025, shadows: false })));

  // Za bramami jest plac, trawa i niebo.
  const outside = group();
  for (const s of [-1, 1]) outside.add(put(box(2 * w + 30, 0.1, 9, LOOK.floor[1]), 0, -0.06, s * (h + 4.7)), put(box(2 * w + 60, 0.1, 40, LOOK.grass), 0, -0.1, s * (h + 28)), put(box(2 * w + 80, 30, 0.2, LOOK.sky, 'glow'), 0, 14, s * (h + 34)), ...Array.from({ length: 12 }, (_, i) => put(group(put(tube(0.2, 0.26, 1.4, LOOK.woodDark), 0, 0.7, 0), put(ball(1.5, i % 2 ? '#6f9a4c' : '#7da858'), 0, 2.4, 0)), -22 + i * 4 + (i % 3), 0, s * (h + 15 + (i % 4) * 2))));
  root.add(paintLast(bake(outside, { vary: 0.03, shadows: false }), 2));

  const roof = group(put(box(2 * w + 0.6, 0.1, 2 * h + 0.6, LOOK.roof), 0, ROOF + 0.05, 0));
  for (let x = -w; x <= w; x += 1.35) roof.add(put(box(0.09, 0.09, 2 * h, '#7d8791'), x, ROOF - 0.03, 0));
  for (const x of [-6, 0, 6]) roof.add(put(box(0.2, 0.14, 2 * h, LOOK.beam), x, 4.75, 0), put(box(0.2, 0.14, 2 * h, LOOK.beam), x, 5.45, 0), ...Array.from({ length: 14 }, (_, i) => limb([x, 4.8, -h + i * 1.38 + 0.1], [x, 5.4, -h + i * 1.38 + (i % 2 ? -0.6 : 0.8)], 0.05, LOOK.beam)));
  for (const x of [-9, -3, 3, 9]) for (const z of [-4.6, 4.6]) roof.add(limb([x, 5.5, z], [x, 4.3, z], 0.02, LOOK.dark), put(tube(0.1, 0.42, 0.26, '#3f7a63', 'matte', 14), x, 4.2, z), put(tube(0.34, 0.34, 0.03, LOOK.lamp, 'glow', 14), x, 4.07, z));
  root.add(paintLast(bake(roof, { vary: 0.02, shadows: false })));

  const things = group();
  for (const table of TABLES) {
    const [tw, th] = [table.w * 2, table.h * 2];
    things.add(put(box(tw, 0.09, th, LOOK.wood), table.x, TABLE_Z - 0.045, table.y), put(box(tw - 0.2, 0.06, th - 0.16, LOOK.woodDark), table.x, 0.26, table.y), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => put(box(0.12, TABLE_Z - 0.08, 0.12, LOOK.woodDark), table.x + i * (tw / 2 - 0.1), (TABLE_Z - 0.08) / 2, table.y + j * (th / 2 - 0.1)))));
    // Imadło i skrzynka pod blatem.
    things.add(put(group(box(0.2, 0.2, 0.2, LOOK.blue), put(box(0.24, 0.12, 0.06, LOOK.steel, 'shiny'), 0, 0.14, 0.09), put(box(0.24, 0.12, 0.06, LOOK.steel, 'shiny'), 0, 0.14, -0.05), limb([0, 0, 0.12], [0, 0, 0.34], 0.02, LOOK.steel, 'shiny')), table.x + Math.sign(table.x) * (table.w - 0.14), TABLE_Z + 0.1, table.y), put(box(0.7, 0.3, 0.44, LOOK.red), table.x - 0.4, 0.44, table.y));
  }
  for (const shelf of SHELVES) {
    const s = Math.sign(shelf.x);
    for (const y of [0.22, SHELF_Z, 1.75]) things.add(put(box(shelf.w * 2, 0.06, shelf.h * 2, LOOK.wood), shelf.x, y - 0.03, shelf.y));
    for (const z of [-1, 0, 1]) for (const k of [-1, 1]) things.add(put(box(0.08, 2.2, 0.08, LOOK.woodDark), shelf.x + k * (shelf.w - 0.04), 1.1, shelf.y + z * (shelf.h - 0.04)));
    for (let i = 0; i < 9; i++) things.add(put(i % 3 ? tube(0.14, 0.14, 0.3, [LOOK.red, LOOK.blue, LOOK.gold, LOOK.tank][i % 4]!, 'shiny', 12) : box(0.4, 0.32, 0.42, LOOK.plank[i % 3]!), shelf.x + (random() - 0.5) * 0.2, 1.91, -1.9 + i * 0.48), put(i % 2 ? box(0.5, 0.34, 0.4, LOOK.plank[i % 3]!) : tube(0.17, 0.17, 0.36, LOOK.iron, 'shiny', 12), shelf.x, 0.4, -1.9 + i * 0.48));
    // Tablica z narzędziami i opony w kącie.
    for (const k of [-1, 1]) {
      things.add(put(box(0.06, 1.3, 2.3, LOOK.woodDark), s * (w - 0.04), 2, k * 4.6), ...[0, 1, 2, 3, 4].map((i) => put(box(0.05, 0.62 - (i % 3) * 0.12, 0.07, i % 2 ? LOOK.steel : LOOK.red, 'shiny'), s * (w - 0.1), 2.1, k * 4.6 - 0.86 + i * 0.43)));
      for (let i = 0; i < 3; i++) things.add(put(wheelParts(), s * (w - 0.55), 0.13 + i * 0.25, k * 8.4, 0, i, PI / 2));
      things.add(put(tube(0.3, 0.3, 0.86, [LOOK.blue, LOOK.rust][k > 0 ? 0 : 1]!, 'matte', 14), s * (w - 0.5), 0.43, k * 6.9), ...[0.2, 0.62].map((y) => put(tube(0.31, 0.31, 0.04, LOOK.dark, 'matte', 14), s * (w - 0.5), y, k * 6.9)));
    }
  }
  root.add(bake(things, { vary: 0.06, grounded: true }), bake(heap(), { vary: 0.08, grounded: true }));

  const { signs } = TEXTS;
  root.add(
    put(sign(1.5, 0.5, LOOK.gold, LOOK.dark, [[signs.heap, 0.62]]), 0, 2.72, 0.05), put(sign(1.5, 0.5, LOOK.gold, LOOK.dark, [[signs.heap, 0.62]]), 0, 2.72, -0.05, 0, PI),
    put(sign(2.5, 0.8, LOOK.white, LOOK.red, [[signs.rule[0], 0.25], [signs.rule[1], 0.25]]), -w + 0.02, 3.5, 0, 0, PI / 2), put(sign(1.9, 0.8, LOOK.dado, LOOK.white, [[signs.days[0], 0.2], [signs.days[1], 0.4]]), w - 0.02, 3.5, 0, 0, -PI / 2),
    ...[-1, 1].flatMap((s) => [put(sign(1.6, 0.7, LOOK.cream, LOOK.dark, [[signs.wrench[0], 0.22], [signs.wrench[1], 0.15]]), 6 * s, 2, -s * (h - 0.02), 0, s > 0 ? 0 : PI), put(sign(1.5, 0.6, LOOK.red, LOOK.white, [[signs.smoke, 0.24]]), -6 * s, 2, -s * (h - 0.02), 0, s > 0 ? 0 : PI), put(sign(1.7, 0.6, LOOK.white, LOOK.blue, [[signs.brew, 0.17]]), 0, 2, -s * (h - 0.02), 0, s > 0 ? 0 : PI)]),
  );
  return root;
}

/** Sterta złomu: wanna, lodówka, rury i dużo blachy. */
function heap(): THREE.Group {
  const random = dice(2024);
  const colors = [LOOK.rust, LOOK.iron, LOOK.steel, LOOK.dark, LOOK.tank, LOOK.copper, '#8c5a3c', '#6f7c8a'];
  const color = () => colors[Math.floor(random() * colors.length)]!;
  const pile = group(put(ball(HEAP.r * 0.92, '#6b5a4c', 'matte', [1, 0.62, 1], 2), 0, 0, 0));
  for (let i = 0; i < 74; i++) {
    const a = random() * PI * 2;
    const r = Math.sqrt(random()) * HEAP.r * 0.92;
    const y = (1 - (r / HEAP.r) ** 2) * 0.98 + 0.06;
    const kind = random();
    const bit = kind < 0.42 ? box(0.2 + random() * 0.55, 0.05 + random() * 0.14, 0.2 + random() * 0.4, color()) : kind < 0.72 ? tube(0.05 + random() * 0.05, 0.05 + random() * 0.05, 0.5 + random() * 0.7, color(), random() < 0.5 ? 'shiny' : 'matte', 9) : tube(0.14 + random() * 0.12, 0.14 + random() * 0.12, 0.05 + random() * 0.2, color(), 'matte', 10);
    pile.add(put(bit, Math.cos(a) * r, y, Math.sin(a) * r, random() * 3, random() * 3, random() * 3));
  }
  pile.add(
    put(group(box(0.62, 1.15, 0.56, LOOK.white), put(box(0.58, 0.74, 0.05, '#e6e0d2'), 0, -0.16, 0.29), put(box(0.05, 0.3, 0.06, LOOK.steel, 'shiny'), 0.22, 0.02, 0.33)), -0.5, 1.02, -0.3, 0.5, 0.6, 0.5),
    put(group(put(tube(0.4, 0.3, 0.42, LOOK.white, 'shiny', 16), 0, 0, 0), put(tube(0.35, 0.3, 0.02, '#8f8a80', 'matte', 16), 0, 0.2, 0)), 0.72, 0.86, 0.5, 0.5, 0, -0.5), put(wheelParts(), 0.6, 0.86, -0.75, 0.6, 0.4, 0.8), put(trackParts(1.3, 0.5, 0.26), -0.85, 0.55, 0.75, 0.3, 0.7, 0.9),
    path([[-1.3, 0.2, 0.2], [-0.8, 1.1, 0.4], [-0.2, 1.35, 0.2], [0.1, 1.9, 0.1]], 0.05, LOOK.copper, 'shiny'), put(limb([0, 0, 0], [0, 1.9, 0], 0.045, LOOK.iron), 0, 0.85, 0), put(group(put(tube(0.02, 0.17, 0.3, LOOK.gold, 'matte', 10), 0, 0, 0)), 0.2, 1.32, 0.42, 0.3),
  );
  return pile;
}

/** Skrzydło bramy z desek. Zawias ma w punkcie 0, a deski idą w prawo. */
export function gateModel(): THREE.Group {
  const { w, h } = GATE;
  const door = group(...Array.from({ length: 5 }, (_, i) => put(box(w / 5 - 0.02, h - 0.04, 0.07, LOOK.plank[i % 3]!), (i + 0.5) * (w / 5), h / 2, 0)));
  for (const y of [0.5, h - 0.5]) door.add(put(box(w - 0.1, 0.17, 0.12, LOOK.woodDark), w / 2, y, 0));
  door.add(limb([0.14, 0.56, 0.05], [w - 0.14, h - 0.56, 0.05], 0.06, LOOK.woodDark), limb([0.14, 0.56, -0.05], [w - 0.14, h - 0.56, -0.05], 0.06, LOOK.woodDark), put(box(0.05, 0.3, 0.2, LOOK.iron, 'shiny'), w - 0.14, 1.25, 0));
  return bake(door, { vary: 0.07 });
}

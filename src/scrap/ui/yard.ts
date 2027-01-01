import * as THREE from 'three';
import { bake, ball, box, group, limb, paintLast, put, sign, tube } from '../../ui/kit.ts';
import { RULES as R, YARDS } from '../data/rules.ts';

const PAINTS = ['#c0532f', '#3f6f8f', '#d9a441', '#6b7a3f', '#8a4a6a', '#9aa3ad', '#b8443a', '#4f8f7a', '#7c5a3c'];
const DARK = '#332e38';
const STEEL = '#8d939c';
const TYRE = '#26232b';
const YELLOW = '#f2b632';

/** Przypadek, który za każdym razem wygląda tak samo. */
function dice(seed: number): () => number {
  let s = seed * 7919 + 13;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Auto zgniecione w kostkę. */
function cube(random: () => number, size = 2): THREE.Group {
  const paint = PAINTS[Math.floor(random() * PAINTS.length)]!;
  const g = group(put(box(size, size * 0.86, size, paint), 0, size * 0.43, 0));
  for (let i = 0; i < 5; i++) {
    const [w, h] = [size * (0.3 + random() * 0.5), size * (0.12 + random() * 0.2)];
    const side = Math.floor(random() * 4) * (Math.PI / 2);
    const plate = put(box(w, h, 0.14, [DARK, STEEL, PAINTS[Math.floor(random() * PAINTS.length)]!][i % 3]!), 0, size * (0.15 + random() * 0.6), size * 0.5, (random() - 0.5) * 0.3, 0, (random() - 0.5) * 0.6);
    g.add(put(group(plate), 0, 0, 0, 0, side));
  }
  if (random() < 0.6) g.add(put(tube(0.36, 0.36, 0.22, TYRE, 'matte', 10), size * 0.1, size * 0.5, size * 0.52, Math.PI / 2 + 0.2));
  return g;
}

/** Sterta złomu, w którą lepiej nie wjeżdżać. */
function heap(r: number, seed: number): THREE.Group {
  const random = dice(seed);
  const g = group(put(tube(r * 0.55, r * 1.02, 1.1, '#6a5443', 'matte', 11), 0, 0.5, 0));
  for (let i = 0; i < 9 + r * 5; i++) {
    const a = random() * Math.PI * 2;
    const far = Math.sqrt(random()) * r * 0.82;
    const y = 0.35 + (1 - far / r) * r * 1.05 + random() * 0.3;
    const color = PAINTS[Math.floor(random() * PAINTS.length)]!;
    const kind = i % 5;
    const thing = kind === 0 ? tube(0.42, 0.42, 0.3, TYRE, 'matte', 11) : kind === 1 ? tube(0.34, 0.34, 0.95, color, 'matte', 10) : kind === 2 ? box(1.3, 0.1, 0.9, color) : kind === 3 ? box(0.8, 0.7, 0.7, color) : tube(0.06, 0.06, 2.2, STEEL, 'matte', 6);
    g.add(put(thing, Math.sin(a) * far, y, Math.cos(a) * far, random() * 2, random() * 6, random() * 1.4));
  }
  return bake(g, { grounded: true });
}

/** Jedna ściana prasy: stalowa płyta w żółte pasy, a za nią kostki ze zgniecionych aut. Patrzy w stronę +z. */
function press(seed: number): THREE.Group {
  const random = dice(seed);
  const long = R.yard.half * 2 + 8;
  const g = group(put(box(long, 1.5, 0.4, STEEL), 0, 0.75, -0.2), put(box(long, 0.16, 0.5, DARK), 0, 1.52, -0.2), put(box(long, 0.2, 0.5, DARK), 0, 0.1, -0.2));
  for (let x = -long / 2 + 1; x < long / 2; x += 1.5) g.add(put(box(0.5, 1.2, 0.06, YELLOW), x, 0.76, 0.02, 0, 0, 0.5));
  for (let x = -long / 2 + 1; x < long / 2; x += 2.15) {
    g.add(put(cube(random), x, 0, -1.6, 0, (random() - 0.5) * 0.3));
    if (random() < 0.85) g.add(put(cube(random, 1.9), x + (random() - 0.5) * 0.5, 1.72, -1.7, 0, (random() - 0.5) * 0.4));
    if (random() < 0.4) g.add(put(cube(random, 1.8), x + (random() - 0.5) * 0.6, 3.35, -1.8, 0, random()));
  }
  for (const x of [-24, -8, 8, 24]) g.add(put(tube(0.5, 0.5, 30, STEEL, 'matte', 10), x, 1.1, -17.5, Math.PI / 2), put(tube(0.8, 0.8, 3, DARK, 'matte', 10), x, 1.1, -4, Math.PI / 2));
  return bake(g);
}

/** To, co widać za prasą: hałdy, dźwigi i komin. */
function horizon(): THREE.Group {
  const random = dice(5);
  const g = group();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + random() * 0.1;
    const far = 66 + random() * 22;
    const size = 9 + random() * 9;
    g.add(put(ball(size, ['#8a6a50', '#7c6150', '#96745a'][i % 3]!, 'matte', [1.5, 0.62 + random() * 0.5, 1.2], 1), Math.sin(a) * far, -1, Math.cos(a) * far, 0, random() * 6));
  }
  for (const [x, z, turn] of [[-46, -58, 0.5], [58, -40, -0.8], [40, 60, 2.4]] as const) {
    const crane = group(put(box(3.4, 1.4, 4.4, DARK), 0, 0.7, 0), put(box(3, 2.6, 3.4, YELLOW), 0, 2.7, 0), put(box(1, 1.4, 0.1, '#bcd6de'), 0.8, 3.1, 1.75), limb([0, 3, 1], [0, 25, 15], 0.34, YELLOW), limb([0, 4, -1], [0, 25, 15], 0.12, DARK), limb([0, 25, 15], [0, 12, 15], 0.09, DARK), put(tube(1.3, 1.3, 0.5, DARK, 'matte', 12), 0, 11.6, 15));
    g.add(put(crane, x, 0, z, 0, turn));
  }
  g.add(put(tube(1.6, 2.4, 30, '#b8644a', 'matte', 12), 62, 15, 22), put(tube(1.75, 1.75, 3, '#f4eee2', 'matte', 12), 62, 26, 22), put(tube(1.66, 1.66, 2.4, '#c32633', 'matte', 12), 62, 30, 22));
  return bake(g, { shadows: false });
}

function floor(): THREE.Group {
  const random = dice(9);
  const g = group(put(box(260, 0.2, 260, '#a5805b'), 0, -0.1, 0));
  for (let i = 0; i < 46; i++) {
    const [x, z] = [(random() - 0.5) * 84, (random() - 0.5) * 84];
    const size = 1.4 + random() * 4;
    g.add(put(tube(size, size, 0.02, ['#96714f', '#b28c66', '#8c6a4c', '#6d5547'][i % 4]!, 'matte', 9), x, 0.012 + i * 0.0006, z, 0, random() * 6));
  }
  // Stare koleiny
  for (let i = 0; i < 9; i++) {
    const a = random() * 6;
    const [x, z] = [(random() - 0.5) * 44, (random() - 0.5) * 44];
    for (const side of [-0.95, 0.95]) g.add(put(box(0.36, 0.02, 15, '#7f6148'), x + Math.cos(a) * side, 0.05, z - Math.sin(a) * side, 0, a));
  }
  return paintLast(bake(g, { vary: 0.02 }));
}

/** Plac, sterty i prasa. */
export class Yard {
  readonly root = new THREE.Group();
  private readonly walls: THREE.Group[] = [];
  private readonly heaps: { mesh: THREE.Group; x: number; y: number }[][];

  constructor() {
    this.root.add(floor(), horizon());
    for (let i = 0; i < 4; i++) {
      const wall = press(i + 20);
      wall.rotation.y = (i * Math.PI) / 2;
      this.walls.push(wall);
      this.root.add(wall);
    }
    const title = sign(9, 2.2, '#35493f', '#f4eee2', [['Skup złomu', 0.5], ['płacimy byle czym', 0.26]]);
    title.position.set(0, 6.3, -1);
    this.walls[0]!.add(title);
    this.heaps = YARDS.map((yard, k) => yard.flatMap(([x, y, r], i) => ([[x, y], [y, -x], [-x, -y], [-y, x]] as const).map(([px, py], j) => {
      const mesh = heap(r, k * 100 + i * 10 + j);
      mesh.position.set(px, 0, -py);
      this.root.add(mesh);
      return { mesh, x: px, y: py };
    })));
  }

  /** Ustawia ściany i sterty. Zgarnięta sterta znika pod prasą. */
  set(yard: number, half: number, shake: number): void {
    this.walls.forEach((wall, i) => {
      const a = (i * Math.PI) / 2;
      const far = half + (shake ? Math.sin(performance.now() / 23 + i) * 0.03 : 0);
      wall.position.set(-Math.sin(a) * far, 0, -Math.cos(a) * far);
    });
    this.heaps.forEach((heaps, k) => heaps.forEach(({ mesh, x, y }) => {
      const free = half - Math.max(Math.abs(x), Math.abs(y));
      mesh.visible = k === yard && free > -1.5;
      mesh.scale.y = free > 0 ? 1 : 1 + free * 0.6;
    }));
  }
}

/** Złom z dźwigu. */
export const JUNK: readonly (() => THREE.Group)[] = [
  () => bake(group(put(box(1.4, 2.4, 1.3, '#f4eee2'), 0, 0, 0), put(box(1.42, 0.06, 1.34, DARK), 0, 0.35, 0), limb([0.5, 0.6, 0.68], [0.5, 1, 0.68], 0.05, STEEL), limb([0.5, -0.5, 0.68], [0.5, 0.1, 0.68], 0.05, STEEL))),
  () => bake(cube(dice(3), 2.4)),
  () => bake(group(put(tube(1.1, 1.1, 1.7, '#3f6f8f', 'matte', 14), 0, 0, 0), ...[-0.5, 0.5].map((y) => put(tube(1.16, 1.16, 0.12, DARK, 'matte', 14), 0, y, 0)), put(tube(0.2, 0.2, 0.3, YELLOW, 'matte', 8), 0.5, 0.95, 0))),
  () => bake(group(...[-0.9, -0.3, 0.3, 0.9].map((y, i) => put(tube(1.05, 1.05, 0.55, i % 2 ? '#34303a' : TYRE, 'matte', 14), (i % 2) * 0.16, y, 0)))),
];

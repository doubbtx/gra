import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, paintLast, put, slab, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';
import type { Solid } from '../data/lots.ts';
import { LOTS } from '../data/rules.ts';
import type { Garden, Thing } from '../sim/garden.ts';

type Kind = Thing['kind'];
/** Rzecz, która leży albo leci po rozjechaniu. */
type Fallen = { thing: number; t: number; dx: number; dy: number; spin: number; far: number };

/** Kości do ozdób. Widok może losować po swojemu, byle dwa razy tak samo dla tej samej mapy. */
function dice(seed: number): () => number {
  let s = (seed % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const one = (root: THREE.Object3D, vary = 0.05): THREE.Mesh => bake(root, { only: 'matte', vary }).children[0] as THREE.Mesh;

/** Altanka: ściany z desek, dwuspadowy dach, drzwi, okno i coś jeszcze, na co było Pana Zenka stać. */
function shed({ w, h }: { w: number; h: number }, roll: () => number): THREE.Group {
  const g = group();
  const pick = <T,>(list: readonly T[]) => list[Math.floor(roll() * list.length)]!;
  const wall = pick(LOOK.walls);
  const roof = pick(LOOK.roofs);
  const long = Math.max(w, h) - 0.3;
  const wide = Math.min(w, h) - 0.3;
  const high = 2.35;
  g.add(put(box(long, high, wide, wall), 0, high / 2, 0), put(box(long + 0.16, 0.24, wide + 0.16, LOOK.concrete), 0, 0.12, 0));
  for (let y = 0.5; y < high; y += 0.37) for (const s of [-1, 1]) g.add(put(box(long + 0.03, 0.045, 0.03, LOOK.dark), 0, y, s * (wide / 2 + 0.005)));
  for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) g.add(put(box(0.16, high, 0.16, LOOK.white), x * (long / 2), high / 2, z * (wide / 2)));
  // Szczyt i dach.
  const rise = wide * 0.36;
  const gable = slab((s) => void s.moveTo(-wide / 2, 0).lineTo(wide / 2, 0).lineTo(0, rise), long, 0, wall);
  g.add(put(gable, 0, high, 0, 0, Math.PI / 2));
  const slope = Math.sqrt((wide / 2) ** 2 + rise ** 2) + 0.42;
  const tilt = Math.atan2(rise, wide / 2);
  for (const s of [-1, 1]) {
    g.add(put(box(long + 0.7, 0.13, slope, roof), 0, high + rise / 2 - 0.02, s * (wide / 4 + 0.08), s * tilt));
    for (let i = 0; i <= Math.floor(long / 0.7); i++) g.add(put(box(0.07, 0.07, slope, LOOK.dark), -long / 2 + i * 0.7, high + rise / 2 + 0.07, s * (wide / 4 + 0.08), s * tilt));
  }
  // Drzwi z sercem i okno ze skrzynką na kwiaty.
  const front = wide / 2 + 0.03;
  g.add(put(box(0.92, 1.85, 0.08, LOOK.woodDark), -long * 0.2, 1.05, front), put(box(0.24, 0.24, 0.04, LOOK.gold), -long * 0.2, 1.5, front + 0.05, 0, 0, Math.PI / 4), put(ball(0.06, LOOK.gold), -long * 0.2 + 0.34, 1, front + 0.07));
  g.add(put(box(1.05, 0.85, 0.08, LOOK.white), long * 0.24, 1.42, front), put(box(0.86, 0.66, 0.05, LOOK.glass), long * 0.24, 1.42, front + 0.04), put(box(0.06, 0.7, 0.07, LOOK.white), long * 0.24, 1.42, front + 0.05), put(box(1.1, 0.2, 0.26, LOOK.woodDark), long * 0.24, 0.9, front + 0.12));
  for (let i = 0; i < 4; i++) g.add(put(ball(0.11, pick(LOOK.flowers), 'matte', [1, 1, 1], 1), long * 0.24 - 0.39 + i * 0.26, 1.06, front + 0.13));
  if (roll() < 0.6) g.add(put(box(0.42, 1, 0.42, LOOK.brick), long * 0.28, high + rise + 0.05, -wide * 0.16), put(box(0.54, 0.12, 0.54, LOOK.concreteDark), long * 0.28, high + rise + 0.56, -wide * 0.16));
  // Talerz satelitarny jest większy niż okno, bo tak wyszło taniej.
  if (roll() < 0.55) g.add(put(lathe([[0.001, 0], [0.4, 0.06], [0.66, 0.2], [0.68, 0.24]], LOOK.white, 'matte', 12), -long / 2 - 0.3, 2.2, wide * 0.2, 0.9, 0.6), limb([-long / 2, 1.9, wide * 0.2], [-long / 2 - 0.28, 2.2, wide * 0.2], 0.04, LOOK.steel));
  else {
    g.add(limb([long / 2 + 0.1, 0, front], [long / 2 + 0.1, 4.4, front], 0.045, LOOK.steel));
    g.add(put(box(1.1, 0.35, 0.04, LOOK.white), long / 2 + 0.66, 4.18, front), put(box(1.1, 0.35, 0.04, LOOK.red), long / 2 + 0.66, 3.83, front));
  }
  if (h > w) g.rotation.y = Math.PI / 2;
  return group(g);
}

function solidModel(solid: Solid, roll: () => number): THREE.Object3D {
  if (solid.kind === 'shed') return shed(solid, roll);
  if (solid.kind === 'tree') return group(limb([0, 0, 0], [0.1, 3, 0], 0.3, LOOK.trunk), limb([0.06, 2, 0], [0.8, 3.2, 0.3], 0.14, LOOK.trunk), limb([0.06, 2.2, 0], [-0.7, 3.2, -0.3], 0.13, LOOK.trunk), put(tube(0.36, 0.52, 0.3, LOOK.white, 'matte', 8), 0, 0.15, 0), put(tube(0.34, 0.34, 0.5, LOOK.white, 'matte', 8), 0.02, 0.6, 0));
  if (solid.kind === 'well') return group(
    put(tube(1.05, 1.1, 0.95, LOOK.concrete, 'matte', 12), 0, 0.47, 0), put(tube(0.85, 0.85, 0.04, LOOK.dark, 'matte', 12), 0, 0.96, 0),
    ...[-1, 1].map((s) => put(box(0.14, 2.2, 0.14, LOOK.woodDark), s * 0.9, 1.6, 0)), limb([-0.9, 1.9, 0], [0.9, 1.9, 0], 0.11, LOOK.wood),
    ...[-1, 1].map((s) => put(box(2.5, 0.1, 1.05, LOOK.roofs[0]), 0, 2.86, s * 0.42, s * 0.6)), put(tube(0.2, 0.16, 0.34, LOOK.steel, 'matte', 9), 0.1, 1.35, 0), limb([0.1, 1.5, 0], [0.1, 1.9, 0], 0.025, LOOK.dark),
  );
  if ('r' in solid) return group();
  const { w, h } = solid;
  if (solid.kind === 'compost') {
    const g = group(put(box(w - 0.2, 0.7, h - 0.2, LOOK.soilDark), 0, 0.45, 0), put(ball(0.8, LOOK.soil, 'matte', [w / 2.2, 0.62, h / 2.4], 2), 0, 0.8, 0));
    for (let y = 0; y < 3; y++) g.add(...[-1, 1].flatMap((s) => [put(box(w, 0.26, 0.1, LOOK.wood), 0, 0.2 + y * 0.36, s * (h / 2 - 0.05)), put(box(0.1, 0.26, h, LOOK.wood), s * (w / 2 - 0.05), 0.2 + y * 0.36, 0)]));
    for (let i = 0; i < 7; i++) g.add(put(ball(0.16, [LOOK.tomato, LOOK.cabbage[0], LOOK.gold][i % 3]!, 'matte', [1, 0.8, 1], 1), (roll() - 0.5) * w * 0.6, 1.2, (roll() - 0.5) * h * 0.4));
    return g;
  }
  // Murowany grill, chluba sąsiedztwa.
  const g = group(put(box(w, 1, h, LOOK.brick), 0, 0.5, 0), put(box(w + 0.1, 0.12, h + 0.1, LOOK.concrete), 0, 1.04, 0), put(box(w * 0.36, 1.9, h * 0.8, LOOK.brick), -w * 0.28, 1.95, 0), put(box(w * 0.42, 0.14, h * 0.92, LOOK.concreteDark), -w * 0.28, 2.9, 0), put(box(w * 0.4, 0.06, h * 0.7, LOOK.dark), w * 0.2, 1.13, 0));
  for (let i = 0; i < 4; i++) g.add(put(limb([-0.16, 0, 0], [0.16, 0, 0], 0.07, '#a8432f'), w * 0.2 + (i % 2 ? 0.2 : -0.2), 1.22, (i < 2 ? -1 : 1) * 0.22, 0, 0.3 * i));
  if (h > w) g.rotation.y = Math.PI / 2;
  return group(g);
}

const MODELS: Record<Kind, () => THREE.Object3D> = {
  fence: () => {
    const g = group();
    const long = LOTS.fence;
    for (const y of [0.35, 0.85]) g.add(put(box(long, 0.1, 0.06, LOOK.white), 0, y, -0.05));
    for (let i = 0; i < 8; i++) g.add(put(box(0.24, 1.05 + (i % 2) * 0.08, 0.06, LOOK.white), (i - 3.5) * (long / 8), 0.56, 0.02), put(box(0.17, 0.17, 0.055, LOOK.white), (i - 3.5) * (long / 8), 1.08 + (i % 2) * 0.08, 0.02, 0, 0, Math.PI / 4));
    g.add(put(box(0.14, 1.25, 0.14, LOOK.white), -long / 2, 0.62, -0.05));
    return g;
  },
  gnome: () => group(
    put(tube(0.3, 0.36, 0.42, '#3f6fb0', 'matte', 9), 0, 0.3, 0), put(ball(0.27, '#e8b48c', 'matte', [1, 0.95, 1], 1), 0, 0.68, 0), put(ball(0.24, LOOK.white, 'matte', [1, 1.2, 0.8], 1), 0, 0.55, 0.13),
    put(tube(0.01, 0.31, 0.62, LOOK.red, 'matte', 9), 0, 1.06, -0.03, -0.12), put(ball(0.08, '#d98a6a', 'matte', [1, 1, 1], 1), 0, 0.72, 0.27), ...[-1, 1].map((s) => put(ball(0.14, LOOK.dark, 'matte', [1, 0.7, 1.5], 1), s * 0.15, 0.09, 0.1)),
  ),
  flamingo: () => group(
    ...[-1, 1].map((s) => limb([s * 0.08, 0, 0], [s * 0.05, 0.7, 0], 0.025, LOOK.steel)), put(ball(0.3, '#ff7fa8', 'matte', [0.75, 0.75, 1.25], 1), 0, 0.88, 0),
    limb([0, 0.95, 0.3], [0, 1.4, 0.42], 0.075, '#ff7fa8'), put(ball(0.12, '#ff7fa8', 'matte', [1, 1, 1.2], 1), 0, 1.46, 0.46), limb([0, 1.44, 0.56], [0, 1.34, 0.68], 0.04, LOOK.dark), put(ball(0.18, '#ff9fbe', 'matte', [1.5, 0.5, 1.2], 1), 0, 0.95, -0.18),
  ),
  pool: () => group(put(tube(1.65, 1.6, 0.62, '#4f8fd0', 'matte', 18), 0, 0.31, 0), put(tube(1.72, 1.72, 0.12, LOOK.white, 'matte', 18), 0, 0.62, 0), put(tube(1.5, 1.5, 0.05, LOOK.water, 'matte', 18), 0, 0.67, 0), put(lathe([[0.28, -0.1], [0.42, 0], [0.28, 0.1]], LOOK.gold, 'matte', 10), 0.5, 0.74, 0.3), put(ball(0.18, LOOK.red, 'matte', [1, 1, 1], 1), -0.6, 0.82, -0.4)),
  bench: () => group(...[-0.2, 0.05, 0.3].map((z) => put(box(1.9, 0.08, 0.2, LOOK.wood), 0, 0.5, z)), ...[0.8, 1.05].map((y) => put(box(1.9, 0.16, 0.07, LOOK.wood), 0, y, -0.34, -0.15)), ...[-1, 1].map((s) => put(box(0.12, 0.5, 0.6, LOOK.dark), s * 0.75, 0.25, 0.05)), put(tube(0.05, 0.07, 0.3, '#4a7a3a', 'matte', 7), 0.5, 0.69, 0.05), put(tube(0.05, 0.07, 0.3, '#4a7a3a', 'matte', 7), 0.66, 0.69, 0.12)),
  glass: () => {
    const g = group(put(box(3, 0.3, 2.2, LOOK.brick), 0, 0.15, 0), put(box(2.7, 1.3, 1.9, LOOK.glass), 0, 0.95, 0));
    for (const s of [-1, 1]) g.add(put(box(2.9, 0.06, 1.28, LOOK.glass), 0, 1.92, s * 0.52, s * 0.6));
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.add(put(box(0.08, 1.4, 0.08, LOOK.white), -1.4 + i * 0.933, 0.95, s * 0.98), put(box(0.08, 0.09, 1.34, LOOK.white), -1.4 + i * 0.933, 1.94, s * 0.52, s * 0.6));
    for (const s of [-1, 1]) g.add(put(box(2.9, 0.09, 0.09, LOOK.white), 0, 1.6, s * 0.98));
    g.add(put(box(2.9, 0.1, 0.1, LOOK.white), 0, 2.27, 0), ...[-0.8, 0, 0.8].flatMap((x) => [put(ball(0.32, LOOK.leaf[1], 'matte', [1, 1.5, 1], 1), x, 0.85, 0.72), put(ball(0.11, LOOK.tomato, 'matte', [1, 1, 1], 1), x + 0.1, 1.05, 1)]));
    return g;
  },
};
const FLAT: Record<Kind, number> = { fence: 1, gnome: 1, flamingo: 1, pool: 0.16, bench: 0.3, glass: 0.12 };

const dummy = new THREE.Object3D();
let kits: Record<Kind, THREE.Mesh> | null = null;

/** Działki, płoty i reszta. To, co się rozjeżdża, ma jedną bryłę na rodzaj, więc cały ogród kosztuje kilkanaście rysowań. */
export class Plots {
  readonly root = new THREE.Group();
  private readonly garden: Garden;
  private readonly kinds: Partial<Record<Kind, { mesh: THREE.InstancedMesh; ids: number[] }>> = {};
  private readonly crowns: THREE.InstancedMesh;
  private readonly trees: { x: number; y: number; size: number; shown: number }[] = [];
  private readonly fallen = new Map<number, Fallen>();
  private readonly turns: number[];
  private readonly own: THREE.BufferGeometry[] = [];

  constructor(garden: Garden, seed: number) {
    this.garden = garden;
    const roll = dice(Math.abs(seed));
    const { width, height, solids, things, beds } = garden;
    const pitch = LOTS.size + LOTS.alley;

    const floor = group(put(box(width + 2, 0.4, height + 2, LOOK.alley), width / 2, -0.2, height / 2));
    const columns = Math.round((width - LOTS.alley) / pitch);
    for (let row = 0; row < LOTS.rows; row++) {
      for (let col = 0; col < columns; col++) {
        const [light, dark] = LOOK.grass[Math.floor(roll() * LOOK.grass.length)]!;
        const along = roll() < 0.5;
        for (let i = 0; i < 6; i++) {
          const at = (i + 0.5) * (LOTS.size / 6);
          const strip = along ? box(LOTS.size, 0.1, LOTS.size / 6, i % 2 ? dark : light) : box(LOTS.size / 6, 0.1, LOTS.size, i % 2 ? dark : light);
          floor.add(put(strip, LOTS.alley + col * pitch + (along ? LOTS.size / 2 : at), 0, LOTS.alley + row * pitch + (along ? at : LOTS.size / 2)));
        }
      }
    }
    for (let i = 0; i < 260; i++) floor.add(put(box(0.2 + roll() * 0.35, 0.02, 0.16 + roll() * 0.3, LOOK.gravel[i % 3]!), roll() * width, 0.005, roll() * height, 0, roll() * 3));
    for (const bed of beds) floor.add(put(box(bed.w, 0.16, bed.h, LOOK.soil), bed.x, 0.05, bed.y));
    const flat = bake(floor, { vary: 0.03 });
    flat.traverse((o) => (o.castShadow = false));
    this.root.add(paintLast(flat));

    const crops = group();
    for (const { x, y, w, h, crop } of beds) {
      for (let a = 0.6; a < w - 0.3; a += 0.95) {
        for (let b = 0.6; b < h - 0.3; b += 0.85) {
          const at = [x - w / 2 + a + (roll() - 0.5) * 0.14, y - h / 2 + b + (roll() - 0.5) * 0.14] as const;
          if (crop === 'cabbage') crops.add(put(ball(0.3, LOOK.cabbage[0], 'matte', [1, 0.85, 1], 1), at[0], 0.3, at[1]), put(ball(0.4, LOOK.cabbage[1], 'matte', [1, 0.32, 1], 1), at[0], 0.2, at[1], 0, roll()));
          else if (crop === 'tomato') crops.add(put(ball(0.3, LOOK.leaf[1], 'matte', [0.8, 1.5, 0.8], 1), at[0], 0.5, at[1]), put(ball(0.11, LOOK.tomato, 'matte', [1, 1, 1], 1), at[0] + 0.2, 0.6, at[1] + 0.12), put(ball(0.11, LOOK.tomato, 'matte', [1, 1, 1], 1), at[0] - 0.2, 0.42, at[1] - 0.1));
          else crops.add(limb([at[0], 0.1, at[1]], [at[0], 0.5, at[1]], 0.03, LOOK.leaf[0], 'matte', 4), put(ball(0.17, LOOK.flowers[Math.floor(roll() * 4)]!, 'matte', [1, 0.6, 1], 1), at[0], 0.56, at[1]));
        }
      }
    }
    for (const solid of solids) crops.add(put(solidModel(solid, roll), solid.x, 0, solid.y));
    // Betonowy płot dookoła ogródków, taki z kółkami na górze.
    const panel = (x: number, z: number, turn: number) => crops.add(put(group(put(box(2.9, 1.7, 0.14, LOOK.concrete), 0, 0.85, 0), put(box(2.9, 0.36, 0.12, LOOK.concreteDark), 0, 1.95, 0), ...[-1, 0, 1].map((i) => put(tube(0.2, 0.2, 0.18, LOOK.concrete, 'matte', 9), i * 0.85, 1.95, 0, Math.PI / 2)), put(box(0.22, 2.3, 0.22, LOOK.concreteDark), -1.5, 1.15, 0)), x, 0, z, 0, turn));
    for (let x = 1.5; x < width; x += 3) panel(x, -0.4, 0), panel(x, height + 0.4, Math.PI);
    for (let z = 1.5; z < height; z += 3) panel(-0.4, z, Math.PI / 2), panel(width + 0.4, z, -Math.PI / 2);
    this.root.add(bake(crops, { grounded: true }));

    kits ??= Object.fromEntries(Object.entries(MODELS).map(([kind, build]) => [kind, one(build(), kind === 'fence' ? 0.12 : 0.05)])) as Record<Kind, THREE.Mesh>;
    this.turns = things.map((thing) => (thing.kind === 'fence' ? (thing.along ? 0 : Math.PI / 2) : roll() * 6));
    const tint = new THREE.Color();
    for (const kind of Object.keys(MODELS) as Kind[]) {
      const ids = things.flatMap((thing, i) => (thing.kind === kind ? [i] : []));
      if (!ids.length) continue;
      const mesh = new THREE.InstancedMesh(kits[kind].geometry as THREE.BufferGeometry, kits[kind].material as THREE.Material, ids.length);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.kinds[kind] = { mesh, ids };
      this.root.add(mesh);
      ids.forEach((id, slot) => {
        this.stand(kind, slot, id);
        if (kind !== 'fence') return;
        // Każda działka ma płot w swoim kolorze.
        mesh.setColorAt(slot, tint.set(LOOK.fences[Math.abs(this.lotOf(things[id]!, pitch) * 5 + seed) % LOOK.fences.length]!));
      });
    }

    for (const s of solids) if (s.kind === 'tree') this.trees.push({ x: s.x, y: s.y, size: 0.9 + roll() * 0.25, shown: 1 });
    const crown = group(...[[0, 0, 0, 1.5], [1.1, -0.3, 0.3, 1], [-0.9, -0.2, -0.6, 1.1], [0.1, -0.4, 1.1, 0.95], [0, 0.8, -0.2, 1.05]].map(([x, y, z, r], i) => put(ball(r!, LOOK.leaf[i % 3]!, 'matte', [1, 0.85, 1], 1), x!, y!, z!)));
    for (let i = 0; i < 14; i++) crown.add(put(ball(0.15, LOOK.apple, 'matte', [1, 1, 1], 1), Math.sin(i * 2.4) * 1.55, -0.5 + (i % 5) * 0.22, Math.cos(i * 2.4) * 1.55));
    const leaves = one(crown, 0.08);
    this.own.push(leaves.geometry as THREE.BufferGeometry);
    this.crowns = new THREE.InstancedMesh(leaves.geometry as THREE.BufferGeometry, leaves.material as THREE.Material, Math.max(1, this.trees.length));
    this.crowns.count = this.trees.length;
    this.crowns.castShadow = this.crowns.receiveShadow = true;
    this.crowns.frustumCulled = false;
    this.root.add(this.crowns);
    this.leaf();
  }

  private lotOf({ x, y }: Thing, pitch: number): number {
    // Płot stoi na samym brzegu działki, więc liczy się najbliższy jej środek.
    const middle = (at: number) => Math.round((at - LOTS.alley - LOTS.size / 2) / pitch);
    return middle(x) * 4 + middle(y);
  }

  private stand(kind: Kind, slot: number, id: number): void {
    const { x, y } = this.garden.things[id]!;
    dummy.position.set(x, 0, y);
    dummy.rotation.set(0, this.turns[id]!, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    this.kinds[kind]!.mesh.setMatrixAt(slot, dummy.matrix);
    this.kinds[kind]!.mesh.instanceMatrix.needsUpdate = true;
  }

  private leaf(): void {
    this.trees.forEach(({ x, y, size, shown }, i) => {
      dummy.position.set(x, 4.4, y);
      dummy.rotation.set(0, i * 1.7, 0);
      dummy.scale.setScalar(size * shown);
      dummy.updateMatrix();
      this.crowns.setMatrixAt(i, dummy.matrix);
    });
    this.crowns.instanceMatrix.needsUpdate = true;
  }

  /** Rozjechane: płot się kładzie, krasnal i flaming lecą, a reszta zostaje na placek. */
  topple(thing: number, dx: number, dy: number): void {
    const { kind } = this.garden.things[thing]!;
    const flies = kind === 'gnome' || kind === 'flamingo';
    this.fallen.set(thing, { thing, t: 0, dx, dy, spin: (thing % 7) - 3, far: flies ? 5 + (thing % 5) : 0.5 });
  }

  /** Ustawia wszystko tak, jak mówi stan: po wejściu do partii i gdy przewidywanie się pomyliło. */
  sync(broken: (thing: number) => boolean): void {
    this.garden.things.forEach((thing, id) => {
      const down = broken(id);
      if (down === this.fallen.has(id)) return;
      if (down) return this.topple(id, (id % 3) - 1 || 1, (id % 5) - 2);
      this.fallen.delete(id);
      this.stand(thing.kind, this.kinds[thing.kind]!.ids.indexOf(id), id);
    });
  }

  update(dt: number, eye: THREE.Vector3, from: { x: number; y: number }): void {
    const touched = new Set<Kind>();
    for (const f of this.fallen.values()) {
      if (f.t >= 1) continue;
      const thing = this.garden.things[f.thing]!;
      const { kind } = thing;
      const flies = f.far > 1;
      f.t = Math.min(1, f.t + dt / (flies ? 1.1 : 0.32));
      const { t } = f;
      const slot = this.kinds[kind]!.ids.indexOf(f.thing);
      dummy.position.set(thing.x + f.dx * f.far * t, flies ? Math.sin(t * Math.PI) * 4.5 + 0.12 : 0.02 + (f.thing % 5) * 0.008, thing.y + f.dy * f.far * t);
      dummy.scale.set(1, 1 + (FLAT[kind] - 1) * t, 1);
      dummy.rotation.set(0, this.turns[f.thing]!, 0);
      dummy.updateMatrix();
      if (kind === 'fence' || flies) {
        // Przewraca się w stronę, w którą jechał czołg. W locie robi jeszcze parę salt.
        const axis = new THREE.Vector3(f.dy, 0, -f.dx).normalize();
        const turn = new THREE.Quaternion().setFromAxisAngle(axis, (Math.PI / 2) * (flies ? 1 + 4 * Math.round(1 + Math.abs(f.spin)) : 0.97) * t * (flies ? 1 : t));
        dummy.quaternion.premultiply(turn);
        dummy.updateMatrix();
      }
      this.kinds[kind]!.mesh.setMatrixAt(slot, dummy.matrix);
      touched.add(kind);
    }
    for (const kind of touched) this.kinds[kind]!.mesh.instanceMatrix.needsUpdate = true;

    // Korona znika, gdy stoi między kamerą a czołgiem.
    let moved = false;
    for (const tree of this.trees) {
      const [ax, ay] = [eye.x - from.x, eye.z - from.y];
      const along = Math.max(0, Math.min(1.15, ((tree.x - from.x) * ax + (tree.y - from.y) * ay) / (ax * ax + ay * ay || 1)));
      const [gx, gy] = [from.x + ax * along - tree.x, from.y + ay * along - tree.y];
      const goal = gx * gx + gy * gy < 7.3 ? 0.001 : 1;
      if (Math.abs(goal - tree.shown) < 0.002) continue;
      tree.shown += (goal - tree.shown) * Math.min(1, dt * 14);
      moved = true;
    }
    if (moved) this.leaf();
  }

  dispose(): void {
    const shared = new Set(Object.values(kits ?? {}).map((m) => m.geometry));
    this.root.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (o instanceof THREE.Mesh && !shared.has(o.geometry)) (o.geometry as THREE.BufferGeometry).dispose();
    });
  }
}

/** Fasada z wielkiej płyty: okna, balkony i pranie. */
function facade(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const fill = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  fill('#d8cdb8', 0, 0, 512, 512);
  fill('#c98f66', 0, 0, 128, 512);
  fill('#8fb0a4', 384, 0, 128, 512);
  const roll = dice(77);
  for (let y = 0; y < 8; y++) {
    fill('#b8ad98', 0, y * 64, 512, 3);
    for (let x = 0; x < 8; x++) {
      const [px, py] = [x * 64 + 12, y * 64 + 14];
      fill('#f7eedf', px - 3, py - 3, 46, 38);
      fill(roll() < 0.2 ? '#ffe2a0' : '#6f8ba0', px, py, 40, 32);
      fill('#f7eedf', px + 19, py, 3, 32);
      if (x % 4 !== 1) continue;
      fill(roll() < 0.5 ? '#8a9c6a' : '#b0705a', px - 6, py + 24, 52, 20);
      if (roll() < 0.6) for (let i = 0; i < 4; i++) fill(['#fff', '#d8303c', '#6f8fc0', '#ffd23f'][i]!, px + i * 11, py + 8, 8, 13);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Osiedle za płotem: trawa po horyzont, drzewa i bloki. */
export function buildEstate(): THREE.Group {
  const root = group();
  const ground = new THREE.Mesh(new THREE.CircleGeometry(420, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: LOOK.outside }));
  ground.position.y = -0.25;
  ground.receiveShadow = true;
  root.add(paintLast(ground, 2));
  const wall = new THREE.MeshLambertMaterial({ map: facade() });
  const cap = new THREE.MeshLambertMaterial({ color: '#8d8478' });
  const roll = dice(41);
  const blocks = 13;
  for (let i = 0; i < blocks; i++) {
    const a = ((i + roll() * 0.4) / blocks) * Math.PI * 2;
    const far = 118 + roll() * 46;
    const tall = 26 + Math.floor(roll() * 3) * 9;
    const long = 30 + roll() * 22;
    const block = new THREE.Mesh(new THREE.BoxGeometry(long, tall, 12), [wall, wall, cap, cap, wall, wall]);
    block.position.set(Math.sin(a) * far, tall / 2 - 0.3, Math.cos(a) * far);
    block.rotation.y = a + (roll() - 0.5) * 0.7;
    root.add(block);
  }
  const trees = group();
  for (let i = 0; i < 120; i++) {
    const a = roll() * Math.PI * 2;
    const far = 76 + roll() * 36;
    const r = 2.6 + roll() * 2.4;
    const [x, z] = [Math.sin(a) * far, Math.cos(a) * far];
    trees.add(put(ball(r, LOOK.leaf[i % 3]!, 'matte', [1, 1.15, 1], 1), x, r + 1.4, z), limb([x, 0, z], [x, 2.6, z], 0.35, LOOK.trunk, 'matte', 5));
  }
  const wood = bake(trees, { shadows: false });
  root.add(paintLast(wood));
  return root;
}

export function skyDome(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const fade = ctx.createLinearGradient(0, 0, 0, 512);
  fade.addColorStop(0, LOOK.skyTop);
  fade.addColorStop(0.36, LOOK.skyMid);
  fade.addColorStop(0.52, LOOK.haze);
  fade.addColorStop(1, LOOK.haze);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 4, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

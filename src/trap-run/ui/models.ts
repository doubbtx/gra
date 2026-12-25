import * as THREE from 'three';
import { bake, box, group, limb, put, sign, tube } from '../../ui/kit.ts';
import { UNITS } from '../../ui/yard.ts';
import { RULES, TRAP_SIZE } from '../data/rules.ts';
import { WALL_HEIGHT } from '../sim/track.ts';
import type { Track, TrapKind } from '../sim/types.ts';

// Wersja robocza na prostych klockach. Wymiary w metrach, tor biegnie w stronę +x.

const m = (units: number) => units / UNITS;
const SNOW = ['#d4d9e2', '#c8ced9'] as const;
const CONCRETE = '#8f939d';
const STEEL = '#6b707c';

export function trackModel(track: Track): THREE.Group {
  const cell = m(track.cell);
  const width = track.rows * cell;
  const length = track.cols * cell;
  const root = group();
  for (let col = 0; col < track.cols; col++) {
    const x = (col + 0.5) * cell;
    if (track.ditches.includes(col)) {
      root.add(put(box(cell, 0.1, width, '#1d222c'), x, -1.9, width / 2));
      // Ciemne ściany i taśma na brzegu. Bez nich dalsza ściana rowu wygląda z daleka jak niski murek.
      for (const s of [-1, 1]) {
        root.add(put(box(0.06, 1.9, width, s > 0 ? '#2b313d' : '#1d222c'), x + s * (cell / 2 - 0.03), -0.98, width / 2));
        for (let i = 0; i < track.rows * 3; i++) {
          root.add(put(box(0.2, 0.03, cell / 3, i % 2 ? '#f6f7fa' : '#c32633'), x + s * (cell / 2 + 0.1), 0.012, (i + 0.5) * (cell / 3)));
        }
      }
      continue;
    }
    root.add(put(box(cell, 2, width, '#aab0bd'), x, -1.03, width / 2));
    for (let row = 0; row < track.rows; row++) {
      root.add(put(box(cell, 0.06, cell, SNOW[(col + row) % 2]!), x, -0.03, (row + 0.5) * cell));
    }
  }
  for (const w of track.walls) {
    root.add(put(box(w.cols * cell, m(WALL_HEIGHT), w.rows * cell, CONCRETE), (w.col + w.cols / 2) * cell, m(WALL_HEIGHT) / 2, (w.row + w.rows / 2) * cell));
  }
  // Zaspy po bokach i na końcu zatrzymują tak samo, jak wyglądają.
  for (const z of [-0.6, width + 0.6]) root.add(put(box(length + 2.4, 1.1, 1.2, '#b4c0d4'), length / 2, 0.5, z));
  root.add(put(box(1.2, 1.1, width, '#b4c0d4'), length + 0.6, 0.5, width / 2), put(box(1.2, 1.1, width, '#b4c0d4'), -0.6, 0.5, width / 2));
  root.add(put(box(600, 0.1, 400, '#8fa1bd'), length / 2, -2.2, 0));

  const finish = m(track.finishX);
  for (let i = 0; i < track.rows * 4; i++) for (let k = 0; k < 2; k++) {
    root.add(put(box(cell / 4, 0.02, cell / 4, (i + k) % 2 ? '#24272f' : '#f6f7fa'), finish + (k - 0.5) * (cell / 4), 0.012, (i + 0.5) * (cell / 4)));
  }
  root.add(put(box(0.14, 0.02, width, '#c32633'), m(track.startX) + 0.75, 0.012, width / 2));
  for (const z of [-0.5, width + 0.5]) root.add(put(box(0.4, 5.2, 0.4, STEEL), finish, 2.6, z));
  root.add(put(box(0.3, 1.5, width + 1.4, '#c32633'), finish, 5.2, width / 2));
  const banner = put(sign(8, 1.3, '#c32633', '#f7eedf', [['META', 0.74]]), finish - 0.17, 5.2, width / 2);
  banner.rotation.y = -Math.PI / 2;
  root.add(banner);
  return bake(root, { vary: 0.03 });
}

/** Bryła pułapki ze środkiem w (0, 0, 0). `hat` to miejsce na czapkę właściciela, żeby było widać, czyja to robota. */
export type TrapModel = { root: THREE.Group; hat: readonly [x: number, y: number, z: number] };

export function trapModel(kind: TrapKind): TrapModel {
  const long = m(TRAP_SIZE[kind].cols * 100);
  const wide = m(TRAP_SIZE[kind].rows * 100);
  if (kind === 'mine') {
    return {
      root: bake(group(
        put(tube(m(RULES.mineTrigger), m(RULES.mineTrigger), 0.08, '#c32633', 'matte', 12), 0, 0.04, 0),
        put(tube(0.62, 0.74, 0.24, '#4d5548', 'matte', 10), 0, 0.18, 0),
        put(tube(0.2, 0.2, 0.12, '#ffbf3a', 'matte', 8), 0, 0.34, 0),
      )),
      hat: [0, 0.4, 0],
    };
  }
  if (kind === 'wire') {
    const root = group();
    const high = m(RULES.wireHeight);
    const deep = m(RULES.wireDepth) / 2;
    const posts = 6;
    for (let i = 0; i <= posts; i++) {
      const z = -wide / 2 + 0.15 + (i / posts) * (wide - 0.3);
      root.add(limb([-deep, 0, z], [deep, high, z], 0.05, '#7a5a3c', 'matte', 5), limb([deep, 0, z], [-deep, high, z], 0.05, '#7a5a3c', 'matte', 5));
      if (i === posts) continue;
      const next = z + (wide - 0.3) / posts;
      for (const [y, s] of [[high, 1], [high, -1], [high * 0.5, 0], [0.14, 1], [0.14, -1]] as const) {
        root.add(limb([s * deep, y, z], [-s * deep, y, next], 0.028, '#3a3e48', 'matte', 4));
      }
    }
    return { root: bake(root), hat: [0, high, 0] };
  }
  if (kind === 'ice') {
    return {
      root: bake(group(
        put(box(long, 0.03, wide, '#8fd0ee', 'shiny'), 0, 0.015, 0),
        put(box(long * 0.7, 0.012, 0.06, '#f2fbff'), 0.1, 0.034, -0.7, 0, 0.5),
        put(box(long * 0.5, 0.012, 0.06, '#f2fbff'), -0.4, 0.034, 0.9, 0, -0.7),
        put(box(long * 0.4, 0.012, 0.06, '#f2fbff'), 0.8, 0.034, 0.5, 0, 1.2),
      )),
      hat: [long / 2 - 0.5, 0.03, -wide / 2 + 0.5],
    };
  }
  const r = m(RULES.kettleRadius);
  return {
    root: bake(group(
      put(tube(r, r * 0.86, 1.15, '#4a5140', 'matte', 12), 0, 0.85, 0),
      put(tube(r * 0.86, r * 1.02, 0.18, STEEL, 'shiny', 12), 0, 1.5, 0),
      ...[-1, 1].flatMap((s) => [-0.55, 0.55].map((z) => put(tube(0.27, 0.27, 0.14, '#25272d', 'matte', 10), s * 0.5, 0.27, z, 0, 0, Math.PI / 2))),
    )),
    hat: [0, 1.62, 0],
  };
}

/** Szyny pod kuchnią. Leżą płasko i pokazują, dokąd dojeżdża. */
export function railsModel(): THREE.Group {
  const wide = m(TRAP_SIZE.kettle.rows * 100);
  const root = group(...[-1, 1].map((s) => put(box(0.09, 0.05, wide, STEEL), s * 0.5, 0.025, 0)));
  for (let z = -wide / 2 + 0.4; z < wide / 2; z += 0.8) root.add(put(box(1.5, 0.03, 0.2, '#6d5540'), 0, 0.012, z));
  return bake(root);
}

import * as THREE from 'three';
import { ball, bake, box, group, limb, paintLast, put, sign, tube } from '../../ui/kit.ts';
import { birch, dice, pine, UNITS } from '../../ui/yard.ts';
import { TEXTS } from '../data/texts.ts';

// Dach koszar w słoneczne przedpołudnie po balu. Wymiary w metrach, kamera jest po stronie +z. Dookoła wisi siatka z remontu.

/** Wysokość siatki i jak daleko wystaje za dach. */
export const NET = -1.35;
export const NET_WIDE = 2.6;
const GROUND = -9;
const TAR = ['#6d7382', '#666c7b', '#747a88'] as const;
const PLASTER = '#e2b98c';
const BRICK = '#b4573f';
const ROPE = '#ff8d3f';
const STEEL = '#8d95a3';
const PLANK = '#a9793f';
const INK = '#2b2630';

export function roofModel(W: number, D: number): THREE.Group {
  const root = new THREE.Group();
  root.add(paintLast(deck(W, D)), net(W, D), paintLast(ground(W, D), 2));
  return root;
}

/** Sam dach: pasy papy, łaty i ostrzegawczy brzeg, za którym nie ma już nic. */
function deck(W: number, D: number): THREE.Group {
  const random = dice(41);
  const root = group(put(box(W + 0.5, 0.3, D + 0.5, '#4d525f'), W / 2, -0.21, D / 2));
  const rows = 9;
  const deep = D / rows;
  for (let r = 0; r < rows; r++) {
    // Papa leży pasami, a każdy zaczyna się gdzie indziej.
    let x = 0;
    while (x < W) {
      const w = Math.min(W - x, x ? 5 + random() * 3 : 1.5 + random() * 4);
      root.add(put(box(w - 0.04, 0.06, deep - 0.05, TAR[Math.floor(random() * 3)]!), x + w / 2, -0.03, (r + 0.5) * deep));
      x += w;
    }
  }
  // Łaty, klapa na strych i kałuża po nocnym deszczu.
  for (const [x, z, w, d, turn] of [[3.2, 9.4, 1.5, 1, 0.2], [14.6, 2.3, 1.8, 1.1, -0.15], [8.1, 10.3, 1.1, 0.8, 0.5], [16.9, 5.2, 1, 1.3, 0.1]] as const) root.add(put(box(w, 0.014, d, '#565b69'), x, 0.004, z, 0, turn));
  root.add(put(box(1.5, 0.05, 1.3, STEEL), 2.1, 0.01, 6.6), put(box(1.3, 0.05, 1.1, '#717a89'), 2.1, 0.03, 6.6), put(box(0.4, 0.05, 0.08, INK), 2.1, 0.06, 7));
  root.add(put(tube(1, 1, 0.012, '#93b7cf', 'shiny', 16), 11.6, 0.004, 9.4), put(tube(0.6, 0.6, 0.012, '#93b7cf', 'shiny', 14), 12.6, 0.005, 9.9));
  // Brzeg w żółto-czarne pasy.
  const edge = (length: number, place: (along: number) => [x: number, z: number], turned: boolean) => {
    const count = Math.round(length / 0.62);
    for (let i = 0; i < count; i++) {
      const [x, z] = place(((i + 0.5) / count) * length);
      root.add(put(box(turned ? 0.3 : length / count, 0.13, turned ? length / count : 0.3, i % 2 ? '#ffc23d' : INK), x, 0.015, z));
    }
  };
  edge(W + 0.6, (a) => [a - 0.3, -0.15], false);
  edge(W + 0.6, (a) => [a - 0.3, D + 0.15], false);
  edge(D, (a) => [-0.15, a], true);
  edge(D, (a) => [W + 0.15, a], true);
  const paint = put(sign(4.6, 1, TAR[1], '#a9b0be', [[TEXTS.signs.roof, 0.5]], false), 15.2, 0.006, 10.9);
  paint.rotation.x = -Math.PI / 2;
  root.add(paint);
  return bake(root, { vary: 0.04 });
}

/** Siatka na słupkach, taka od remontu. Kto spadnie, tego podrzuci z powrotem. */
function net(W: number, D: number): THREE.Group {
  const root = group();
  const far = NET_WIDE;
  const thin = 0.045;
  const [left, right, back, front] = [-far, W + far, -far, D + far];
  const line = (x0: number, z0: number, x1: number, z1: number, y = NET) => root.add(put(box(Math.max(thin, x1 - x0), thin, Math.max(thin, z1 - z0), ROPE), (x0 + x1) / 2, y, (z0 + z1) / 2));
  const step = 0.52;
  for (let x = left; x <= right + 0.01; x += step) {
    line(x, back, x, -0.2);
    line(x, D + 0.2, x, front);
  }
  for (let z = back; z <= front + 0.01; z += step) {
    const inside = z > -0.2 && z < D + 0.2;
    if (!inside) line(left, z, right, z);
    else {
      line(left, z, -0.2, z);
      line(W + 0.2, z, right, z);
    }
  }
  for (let i = 0; i * step < far; i++) {
    const at = i * step;
    line(-far + at, -0.2, -far + at, D + 0.2);
    line(W + far - at, -0.2, W + far - at, D + 0.2);
  }
  const rail = (a: readonly [number, number, number], b: readonly [number, number, number], r = 0.07) => root.add(limb(a, b, r, STEEL, 'shiny'));
  const y = NET + 0.02;
  rail([left, y, back], [right, y, back]);
  rail([left, y, front], [right, y, front]);
  rail([left, y, back], [left, y, front]);
  rail([right, y, back], [right, y, front]);
  // Wsporniki idą w dół, do ściany.
  for (let i = 0; i <= 5; i++) {
    const x = (i / 5) * W;
    rail([x, y, back], [x, NET - 2, -0.1], 0.05);
    rail([x, y, front], [x, NET - 2, D + 0.1], 0.05);
  }
  for (let i = 0; i <= 3; i++) {
    const z = (i / 3) * D;
    rail([left, y, z], [-0.1, NET - 2, z], 0.05);
    rail([right, y, z], [W + 0.1, NET - 2, z], 0.05);
  }
  const { signs } = TEXTS;
  const board = (w: number, x: number, lines: [string, number][]) => {
    root.add(put(sign(w, 0.95, '#f3ead8', INK, lines), x, NET + 1.05, back - 0.05, -0.3));
    for (const s of [-1, 1]) root.add(put(box(0.08, 1.4, 0.08, STEEL), x + s * (w / 2 - 0.25), NET + 0.6, back - 0.2, -0.3));
  };
  board(3.7, 3.4, [[signs.repair, 0.42], [signs.repairSince, 0.27]]);
  board(3.7, W - 3.4, [[signs.jump, 0.42], [signs.jumpRule, 0.27]]);
  return bake(root, { vary: 0 });
}

/** Koszary pod dachem i podwórze daleko w dole. */
function ground(W: number, D: number): THREE.Group {
  const random = dice(97);
  const root = group(put(box(W, -GROUND, D, PLASTER), W / 2, GROUND / 2 - 0.3, D / 2));
  for (let floor = 0; floor < 2; floor++) for (let i = 0; i < 9; i++) {
    const x = ((i + 0.5) / 9) * W;
    const y = -3.4 - floor * 3;
    root.add(put(box(1.3, 1.7, 0.1, '#fbf3e2'), x, y, D + 0.03), put(box(1.05, 1.45, 0.12, '#5f7f99'), x, y, D + 0.04), put(box(0.07, 1.45, 0.14, '#fbf3e2'), x, y, D + 0.05));
  }
  const flat = (x: number, z: number, w: number, d: number, color: string, up: number, turn = 0) => root.add(put(box(w, 0.06, d, color), x, GROUND + up, z, 0, turn));
  flat(W / 2, D / 2 - 14, 190, 120, '#93ad62', 0);
  flat(W / 2, D + 6, 190, 5, '#c7b591', 0.05);
  flat(-9.5, D / 2 - 20, 4.5, 90, '#c7b591', 0.04);
  flat(W + 11, D / 2 - 6, 10, 15, '#8b8f98', 0.05);
  // Plac apelowy z liniami i to, co zostało po balu: stoły, leżaki i czyjeś gacie na sznurku.
  for (let i = 0; i < 4; i++) flat(W + 7.6 + i * 2.3, D / 2 - 8, 0.12, 7, '#f1eee4', 0.1);
  const truck = (x: number, z: number, turn: number, color: string) => root.add(put(group(put(box(2.2, 1.7, 3.6, color), 0, 1.7, -0.8), put(box(2.1, 1.3, 1.5, '#5f6b45'), 0, 1.3, 1.9), put(box(2, 0.5, 5.4, INK), 0, 0.55, 0.2), put(box(1.8, 0.6, 0.1, '#a9d3e4', 'shiny'), 0, 1.6, 2.66)), x, GROUND, z, 0, turn));
  truck(W + 8.2, D / 2 + 3, 0.2, '#6f7d4e');
  truck(W + 12, D / 2 + 2.4, -0.1, '#7a8757');
  for (const [x, z, turn] of [[-5.4, 9, 0.3], [-6, 4.4, -0.2]] as const) root.add(put(group(put(tent(), 0, 0, 0)), x, GROUND, z, 0, turn));
  root.add(limb([-4.6, GROUND, -1], [-4.6, GROUND + 2.6, -1], 0.07, PLANK), limb([-9, GROUND, -3], [-9, GROUND + 2.6, -3], 0.07, PLANK), limb([-4.6, GROUND + 2.5, -1], [-9, GROUND + 2.5, -3], 0.025, '#f1eee4'));
  for (const [i, color] of ['#f7f1e4', '#d8504f', '#f7f1e4', '#6f9bd6'].entries()) {
    const k = (i + 0.8) / 4.6;
    root.add(put(box(0.8, 0.9, 0.05, color), -4.6 - 4.4 * k, GROUND + 2.05, -1 - 2 * k, 0, 0.43));
  }
  for (const [x, z] of [[-13, 12], [-14, 3], [-12.5, -6], [-7, -9], [-1, -13], [6, -11], [13, -14], [20, -10], [28, -7], [35, 1], [34, 11], [-20, -14], [24, -20], [-4, -24], [12, -26], [-15, 19], [32, 19]] as const) {
    const tree = (random() < 0.6 ? birch : pine)(random, 5 + random() * 2.4);
    root.add(put(tree, x, GROUND, z));
  }
  for (let i = 0; i < 12; i++) root.add(put(ball(9 + random() * 7, ['#7f9b5c', '#8aa566', '#75915a'][i % 3]!, 'matte', [1.6, 0.5, 1], 1), W / 2 + (i - 5.5) * 13, GROUND - 1.5, -58 - random() * 14));
  return bake(root, { vary: 0.05, shadows: false });
}

/** Namiot: dwie płachty. */
function tent(): THREE.Group {
  const g = group();
  for (const s of [-1, 1]) g.add(put(box(2.1, 0.08, 3.4, s < 0 ? '#7d8a55' : '#6f7c4a'), s * 0.72, 0.95, 0, 0, 0, -s * 0.92));
  return g;
}

/** Komin z bocianim gniazdem. Stoi na środku i zatrzymuje czapki. */
export function chimneyModel(radius: number): THREE.Group {
  const r = radius / UNITS;
  const white = '#fbf8f0';
  const red = '#e2553b';
  const g = group(put(tube(r * 0.98, r, 1.1, BRICK, 'matte', 10), 0, 0.55, 0));
  for (let i = 0; i < 4; i++) g.add(put(tube(r * 1.005, r * 1.015, 0.035, '#d99a80', 'matte', 10), 0, 0.2 + i * 0.25, 0));
  g.add(put(tube(r * 1.1, r * 1.04, 0.14, '#cbb9a4', 'matte', 10), 0, 1.15, 0));
  // Gniazdo z patyków
  g.add(put(tube(0.74, 0.5, 0.26, '#7a5a3a', 'matte', 11), 0, 1.34, 0));
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4;
    g.add(put(box(0.75, 0.045, 0.045, i % 2 ? '#8f6b45' : '#66492e'), Math.sin(a) * 0.6, 1.36 + (i % 4) * 0.04, Math.cos(a) * 0.6, 0, a + 0.4 + (i % 3) * 0.3, 0.12));
  }
  // Bocian siedzi i nie jest zachwycony
  g.add(
    put(ball(0.32, white, 'matte', [0.85, 0.75, 1.25], 2), 0, 1.62, -0.05), put(ball(0.24, INK, 'matte', [1.15, 0.5, 1.1], 1), 0, 1.6, -0.36),
    limb([0, 1.7, 0.24], [0, 2.02, 0.32], 0.08, white), put(ball(0.14, white, 'matte', [0.9, 0.95, 1.05], 1), 0, 2.08, 0.35),
    limb([0, 2.06, 0.42], [0, 1.94, 0.86], 0.04, red),
    ...[-1, 1].map((s) => put(ball(0.028, INK), s * 0.1, 2.12, 0.42)), put(box(0.24, 0.035, 0.05, INK), 0, 2.17, 0.42, 0.2),
  );
  return bake(g);
}

const pigeon = (color: string) => group(put(ball(0.13, color, 'matte', [0.85, 0.85, 1.35], 1), 0, 0.12, 0), put(ball(0.075, '#5f6b86', 'matte', [1, 1, 1], 1), 0, 0.27, 0.14), put(box(0.03, 0.03, 0.07, '#e9a23b'), 0, 0.26, 0.23), put(box(0.12, 0.03, 0.16, '#5f6470'), 0, 0.12, -0.2, 0.2));

/** Gołębnik. Można w niego kimś trafić. */
export function coopModel(radius: number): THREE.Group {
  const r = radius / UNITS;
  const g = group(put(box(r * 1.5, 0.78, r * 1.3, PLANK), 0, 0.6, 0));
  for (let i = 0; i < 5; i++) g.add(put(box(0.035, 0.8, 0.02, '#7d5628'), (i - 2) * r * 0.3, 0.6, r * 0.655));
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) g.add(put(box(0.12, 0.26, 0.12, '#7d5628'), s * r * 0.62, 0.12, z * r * 0.5));
    g.add(put(box(r * 1.05, 0.08, r * 1.6, '#c9503f'), s * r * 0.44, 1.14, 0, 0, 0, -s * 0.5));
  }
  g.add(put(box(r * 1.48, 0.34, r * 1.28, '#94682f'), 0, 1.02, 0));
  for (const [x, y] of [[-0.34, 0.76], [0.34, 0.76], [0, 0.46]] as const) {
    g.add(put(tube(0.15, 0.15, 0.04, '#3a2a22', 'matte', 10), x, y, r * 0.66, Math.PI / 2), put(box(0.32, 0.04, 0.16, '#d9a86a'), x, y - 0.18, r * 0.72));
  }
  g.add(put(pigeon('#c9ced8'), -0.3, 1.27, 0.1, 0, 0.5), put(pigeon('#9aa3b5'), 0.12, 1.4, -0.18, 0, -0.9), put(pigeon('#f3f1ec'), 0.02, 0.4, r * 0.82, 0, 0.2));
  return bake(g);
}

/** Po gołębniku zostają deski i pierze. */
export function coopWreck(radius: number): THREE.Group {
  const r = radius / UNITS;
  const random = dice(13);
  const g = group(put(box(r * 1.4, 0.07, r * 0.5, PLANK), 0.1, 0.08, -0.2, 0.06, 0.5, 0.05), put(box(r * 1.2, 0.07, r * 0.4, '#94682f'), -0.25, 0.1, 0.3, -0.06, -0.4, 0.06), put(box(r * 1, 0.07, r * 0.8, '#c9503f'), 0.35, 0.16, 0.3, 0.1, 1, -0.08));
  for (let i = 0; i < 12; i++) g.add(put(ball(0.07, i % 3 ? '#ffffff' : '#c9ced8', 'matte', [0.7, 0.25, 1.8], 1), (random() - 0.5) * 2 * r, 0.05 + random() * 0.12, (random() - 0.5) * 2 * r, 0, random() * 3));
  return bake(g);
}

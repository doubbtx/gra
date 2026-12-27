import * as THREE from 'three';
import { bake, ball, box, group, limb, path, put, sign, slab, tube } from '../../ui/kit.ts';
import { ITEMS } from '../data/items.ts';
import type { Item } from '../sim/types.ts';
import { cliff, ground, inset, MAP_SIZE, noise, RIM, type Flat, type Shape } from './shape.ts';

const WOOD = '#c99a5b';
const DARK_WOOD = '#6f4527';
const STEEL = '#9aa3b2';

const darker = (color: string, by: number) => `#${new THREE.Color(color).multiplyScalar(by).getHexString()}`;

function tree(x: number, y: number, z: number, size: number, tone: number): THREE.Group {
  const parts = group(
    put(tube(0.03, 0.045, 0.18, DARK_WOOD, 'matte', 5), 0, 0.07, 0),
    put(tube(0.05, 0.17, 0.26, tone > 0.5 ? '#4c6b3c' : '#5d7a3f', 'matte', 6), 0, 0.27, 0),
    put(tube(0, 0.12, 0.24, tone > 0.5 ? '#567845' : '#6a8848', 'matte', 6), 0, 0.46, 0),
  );
  parts.scale.setScalar(size);
  return put(parts, x, y, z, 0, tone * 6, 0);
}

function hut(x: number, y: number, z: number, turn: number, wall: string, roof: string, w = 0.36, h = 0.2, d = 0.26): THREE.Group {
  const top = slab((s) => {
    s.moveTo(-d / 2 - 0.04, 0);
    s.lineTo(0, 0.15);
    s.lineTo(d / 2 + 0.04, 0);
  }, w + 0.06, 0, roof);
  return put(group(
    put(box(w, h, d, wall), 0, h / 2, 0),
    put(top, 0, h, 0, 0, Math.PI / 2),
    put(box(0.07, 0.12, 0.02, DARK_WOOD), 0.06, 0.06, d / 2 + 0.01),
    put(box(0.05, 0.14, 0.05, '#8a4a3a'), -w * 0.28, h + 0.13, 0),
  ), x, y, z, 0, turn, 0);
}

/** Blok z wielkiej płyty, bo każda prowincja ma swoje osiedle wojskowe. */
function flats(x: number, y: number, z: number, turn: number): THREE.Group {
  const parts = group(put(box(0.44, 0.44, 0.17, '#cdc3b0'), 0, 0.22, 0), put(box(0.46, 0.03, 0.19, '#7d746a'), 0, 0.455, 0));
  for (let floor = 0; floor < 3; floor++) {
    for (let i = 0; i < 4; i++) parts.add(put(box(0.055, 0.06, 0.012, noise(floor, i) > 0.6 ? '#ffd27a' : '#5b6480'), -0.15 + i * 0.1, 0.1 + floor * 0.13, 0.088));
  }
  return put(parts, x, y, z, 0, turn, 0);
}

/** Ziemia prowincji razem z drzewami i domkami. Kolor należy do właściciela. */
export function landMesh(shape: Shape, id: number, color: string, capital: boolean): THREE.Group {
  const root = group(ground(shape, color), cliff(shape, darker(color, 0.5)));
  shape.spots.forEach((at, i) => {
    // Na pierwszym polu stoi czapka albo generał, na drugim ląduje skrzynia.
    if (i < 2) return;
    const kind = noise(id, i, 3);
    const turn = (noise(id, i, 4) - 0.5) * 1.1;
    const y = RIM + 0.05;
    if (capital && i === 2) root.add(hut(at.x, y, at.z, turn * 0.5, '#e6dcc6', '#a03d30', 0.56, 0.3, 0.32));
    else if (kind < 0.55) {
      for (let k = 0; k < 3; k++) {
        const angle = turn * 5 + k * 2.1;
        root.add(tree(at.x + Math.sin(angle) * 0.2, y, at.z + Math.cos(angle) * 0.2, 0.85 + noise(id, i, k + 9) * 0.5, noise(id, k, i + 20)));
      }
    } else if (kind < 0.76) root.add(hut(at.x, y, at.z, turn, '#e0d3b8', '#8f5136'), tree(at.x + 0.28, y, at.z - 0.1, 0.8, kind));
    else if (kind < 0.88) root.add(flats(at.x, y, at.z, turn));
    else root.add(put(ball(0.17, '#8d877c', 'matte', [1.2, 0.8, 1], 0), at.x, y + 0.04, at.z), put(ball(0.11, '#a19a8d', 'matte', [1, 0.8, 1.2], 0), at.x + 0.2, y + 0.02, at.z + 0.1));
  });
  return bake(root, { vary: 0.055 });
}

/** Płot ze sztachet wzdłuż granicy. */
export function fenceMesh(shape: Shape): THREE.Group {
  const line = inset(shape.rim, 0.13);
  const root = group();
  line.forEach((a, i) => {
    const b = line[(i + 1) % line.length]!;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const turn = Math.atan2(-(b.z - a.z), b.x - a.x);
    const side = group(put(box(length, 0.035, 0.025, '#b98a4e'), 0, 0.1, 0), put(box(length, 0.035, 0.025, '#b98a4e'), 0, 0.22, 0));
    const count = Math.max(1, Math.round(length / 0.17));
    for (let k = 0; k < count; k++) {
      const high = 0.3 + noise(i, k, count) * 0.07;
      side.add(put(box(0.085, high, 0.03, k % 2 ? '#e9cf9c' : '#dcbd84'), ((k + 0.5) / count - 0.5) * length, high / 2, 0.02, 0, 0, (noise(k, i) - 0.5) * 0.12));
    }
    root.add(put(side, (a.x + b.x) / 2, RIM - 0.01, (a.z + b.z) / 2, 0, turn, 0));
  });
  return bake(root, { vary: 0.07 });
}

/** Kij, na którym wisi czapka właściciela. */
export const poleMesh = (): THREE.Group => bake(group(
  put(tube(0.035, 0.045, 0.62, '#8a5a33', 'matte', 6), 0, 0.31, 0),
  put(tube(0.17, 0.2, 0.06, '#d8cdb8', 'matte', 7), 0, 0.03, 0),
));

export const pedestalMesh = (color: string, trim: string): THREE.Group => bake(group(
  put(tube(0.44, 0.5, 0.14, '#d8cdb8', 'matte', 8), 0, 0.07, 0),
  put(tube(0.4, 0.42, 0.06, color, 'matte', 8), 0, 0.16, 0),
  put(tube(0.455, 0.47, 0.03, trim, 'matte', 8), 0, 0.12, 0),
));

/** Skrzynia z tabliczką pochyloną do gracza, więc zawartość widać bez legendy. */
export function crateMesh(item: Item): THREE.Group {
  const wood = group(put(box(0.86, 0.5, 0.56, WOOD), 0, 0.25, 0), put(box(1.3, 0.56, 0.05, DARK_WOOD), 0, 0.72, 0.1, -0.75));
  for (const x of [-0.41, 0.41]) wood.add(put(box(0.08, 0.54, 0.61, DARK_WOOD), x, 0.26, 0));
  const words = ITEMS[item].name.toUpperCase().split(' ');
  const text = words.map((word) => [word, words.length > 1 ? 0.41 : 0.5] as const);
  return group(bake(wood), put(sign(1.22, 0.48, '#f7eedf', '#241f2b', text, false), 0, 0.74, 0.13, -0.75));
}

/** Kiosk z pasiastym daszkiem i szyldem pochylonym do gracza. */
export function shopMesh(name: string): THREE.Group {
  const root = group(
    put(box(1.02, 0.62, 0.6, '#3f7f86'), 0, 0.31, 0),
    put(box(0.78, 0.26, 0.03, '#2b2430'), 0, 0.4, 0.3),
    put(box(0.94, 0.05, 0.2, WOOD), 0, 0.25, 0.37),
    put(box(1.12, 0.06, 0.7, DARK_WOOD), 0, 0.65, 0),
  );
  for (let i = 0; i < 7; i++) root.add(put(box(0.16, 0.035, 0.36, i % 2 ? '#f7eedf' : '#c32633'), (i - 3) * 0.16, 0.6, 0.45, 0.5));
  for (const [x, color] of [[-0.25, '#ffbf3a'], [0, '#7ea05a'], [0.24, '#d8cdb8']] as const) root.add(put(tube(0.05, 0.06, 0.13, color, 'shiny', 7), x, 0.33, 0.36));
  return group(bake(root), put(sign(1.36, 0.42, '#ffbf3a', '#241f2b', [[name.split(' ')[0]!.toUpperCase(), 0.62]]), 0, 0.92, 0.02, -0.6));
}

export const chuteMesh = (): THREE.Group => bake(group(
  put(ball(0.62, '#f1e7d2', 'matte', [1, 0.55, 1], 1), 0, 1.35, 0),
  ...[-1, 1].flatMap((x) => [-1, 1].map((z) => limb([x * 0.45, 1.25, z * 0.4], [x * 0.3, 0.5, z * 0.2], 0.012, '#7d746a', 'matte', 4))),
));

/** Tarcza: kawał blachy z czołgu, przyspawany do dwóch nóg. */
export const shieldMesh = (): THREE.Group => bake(group(
  put(slab((s) => {
    s.moveTo(-0.4, 0.75);
    s.lineTo(0.4, 0.75);
    s.lineTo(0.4, 0.3);
    s.lineTo(0, 0);
    s.lineTo(-0.4, 0.3);
  }, 0.07, 0.02, STEEL, 'shiny'), 0, 0.08, 0),
  put(box(0.82, 0.12, 0.1, '#c32633'), 0, 0.58, 0.02),
  ...[-0.3, 0.3].map((x) => put(ball(0.045, '#dfe4ec', 'shiny'), x, 0.42, 0.08)),
), { vary: 0.09 });

/** Pułapka: zębate szczęki otwarte na ziemi. */
export function trapMesh(): THREE.Group {
  const root = group(put(tube(0.4, 0.44, 0.05, '#3b3540', 'matte', 10), 0, 0.03, 0), put(tube(0.13, 0.15, 0.05, '#c32633', 'matte', 8), 0, 0.07, 0));
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    root.add(put(tube(0, 0.06, 0.24, STEEL, 'shiny', 4), Math.sin(angle) * 0.38, 0.15, Math.cos(angle) * 0.38, Math.cos(angle) * 0.35, 0, -Math.sin(angle) * 0.35));
  }
  return bake(root);
}

/** Kajak z przetargu. */
export const kayakMesh = (): THREE.Group => bake(group(
  slab((s) => {
    s.moveTo(-0.62, 0);
    s.quadraticCurveTo(0, 0.24, 0.62, 0);
    s.quadraticCurveTo(0, -0.24, -0.62, 0);
  }, 0.1, 0.03, '#e2572b').rotateX(-Math.PI / 2),
  put(tube(0.1, 0.1, 0.03, '#3b2620', 'matte', 8), 0, 0.09, 0),
  limb([-0.1, 0.16, -0.32], [0.12, 0.16, 0.34], 0.018, '#e9cf9c', 'matte', 5),
));

/** Most pontonowy przez cieśninę, od brzegu do brzegu. */
export function bridgeMesh(from: Flat, to: Flat): THREE.Group {
  const root = group();
  // Tyle z drogi między środkami pól zajmuje woda, z zakładką na obu brzegach.
  const long = 1.36;
  const planks = 9;
  for (let i = 0; i < planks; i++) root.add(put(box(long / planks - 0.025, 0.05, 0.5, i % 2 ? WOOD : '#b98a55'), ((i + 0.5) / planks - 0.5) * long, 0, (noise(i, 5) - 0.5) * 0.05));
  for (const side of [-0.24, 0.24]) {
    root.add(put(box(long, 0.035, 0.04, DARK_WOOD), 0, 0.2, side));
    for (const x of [-0.6, -0.2, 0.2, 0.6]) root.add(put(box(0.05, 0.24, 0.05, DARK_WOOD), x, 0.1, side));
  }
  for (const x of [-0.27, 0.27]) root.add(put(tube(0.13, 0.13, 0.66, STEEL, 'shiny', 8), x, -0.2, 0, Math.PI / 2));
  const mesh = bake(root);
  mesh.position.set((from.x + to.x) / 2, RIM + 0.05, (from.z + to.z) / 2);
  mesh.rotation.y = -Math.atan2(to.z - from.z, to.x - from.x);
  return mesh;
}

/** Stół w sztabie: taca z wodą, sukno i to, co zwykle leży obok mapy. */
export function tableMesh(): THREE.Group {
  const { width, depth } = MAP_SIZE;
  const w = width + 2.4;
  const d = depth + 2;
  const root = group();

  const water = new THREE.PlaneGeometry(w, d, 30, 18).rotateX(-Math.PI / 2);
  const at = water.getAttribute('position');
  for (let i = 0; i < at.count; i++) at.setXYZ(i, at.getX(i) + (noise(i, 1) - 0.5) * 0.4, noise(i, 2) * 0.09 - 0.02, at.getZ(i) + (noise(i, 3) - 0.5) * 0.4);
  const sea = put(box(1, 1, 1, '#2d5a73'), 0, 0, 0);
  sea.geometry = water;
  root.add(sea);

  const frame = '#80502e';
  for (const s of [-1, 1]) {
    root.add(put(box(w + 0.9, 0.46, 0.45, frame), 0, 0.02, s * (d / 2 + 0.2)), put(box(0.45, 0.46, d, frame), s * (w / 2 + 0.2), 0.02, 0));
    for (const t of [-1, 1]) root.add(put(box(0.6, 0.5, 0.6, '#d9a441', 'shiny'), s * (w / 2 + 0.17), 0.03, t * (d / 2 + 0.17)));
  }
  root.add(put(box(w + 60, 0.4, d + 60, '#33503f'), 0, -0.42, 0));

  const edge = w / 2 + 1.9;
  // Kubek po kawie, który nikt nie umył od zeszłej wojny.
  root.add(put(group(
    put(tube(0.52, 0.46, 0.95, '#f1e7d2', 'shiny', 12), 0, 0.47, 0),
    put(tube(0.44, 0.44, 0.02, '#3a2116', 'matte', 12), 0, 0.95, 0),
    put(tube(0.53, 0.525, 0.14, '#c32633', 'shiny', 12), 0, 0.62, 0),
    path([[0.46, 0.74, 0], [0.86, 0.7, 0], [0.82, 0.3, 0], [0.45, 0.26, 0]], 0.07, '#f1e7d2', 'shiny', 10),
  ), -edge - 0.1, -0.22, 3.1));
  // Pieczątka i papiery
  for (let i = 0; i < 5; i++) root.add(put(box(1.5, 0.025, 2, i % 2 ? '#f3ecdc' : '#e6dbc3'), edge + 0.35, -0.2 + i * 0.03, 2.7, 0, 0.15 + noise(i, 8) * 0.35, 0));
  root.add(put(group(
    put(box(0.62, 0.16, 0.4, '#2b2430'), 0, 0.08, 0),
    put(tube(0.09, 0.15, 0.36, DARK_WOOD, 'shiny', 8), 0, 0.32, 0),
    put(ball(0.18, DARK_WOOD, 'shiny'), 0, 0.58, 0),
  ), edge + 0.3, -0.05, 2.4, 0, -0.4, 0));
  // Czerwony telefon do sojuszników
  root.add(put(group(
    put(tube(0.42, 0.75, 0.42, '#c32633', 'shiny', 4), 0, 0.22, 0, 0, Math.PI / 4),
    put(tube(0.25, 0.25, 0.05, '#f1e7d2', 'matte', 12), 0, 0.42, 0.2, 0.55),
    limb([-0.62, 0.62, -0.1], [0.62, 0.62, -0.1], 0.1, '#a81e2a', 'shiny'),
    ...[-1, 1].map((s) => put(ball(0.2, '#a81e2a', 'shiny'), s * 0.62, 0.54, -0.1)),
  ), edge + 0.2, -0.22, -2.4, 0, -0.5, 0));
  return bake(root, { vary: 0.05 });
}

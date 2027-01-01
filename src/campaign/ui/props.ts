import * as THREE from 'three';
import { bake, ball, box, group, limb, path, put, sign, slab, tube } from '../../ui/kit.ts';
import type { Building } from '../sim/types.ts';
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
    // Na pierwszym polu stoi czapka albo generał, na drugim budynek albo sklep, a na trzecim wojsko.
    if (i < 3) return;
    const kind = noise(id, i, 3);
    const turn = (noise(id, i, 4) - 0.5) * 1.1;
    const y = RIM + 0.05;
    if (capital && i === 3) root.add(hut(at.x, y, at.z, turn * 0.5, '#e6dcc6', '#a03d30', 0.56, 0.3, 0.32));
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

/** Fortyfikacje: betonowy mur wzdłuż granicy, z basztami na rogach i drutem kolczastym. */
export function fortMesh(shape: Shape): THREE.Group {
  const line = inset(shape.rim, 0.14);
  const root = group();
  line.forEach((a, i) => {
    const b = line[(i + 1) % line.length]!;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const turn = Math.atan2(-(b.z - a.z), b.x - a.x);
    const side = group(put(box(length, 0.2, 0.12, '#a49d90'), 0, 0.1, 0));
    const count = Math.max(1, Math.round(length / 0.24));
    for (let k = 0; k < count; k++) side.add(put(box((length / count) * 0.58, 0.1, 0.14, k % 2 ? '#b8b1a3' : '#948d80'), ((k + 0.5) / count - 0.5) * length, 0.25, 0));
    root.add(put(side, (a.x + b.x) / 2, RIM - 0.01, (a.z + b.z) / 2, 0, turn, 0));
    if (i % 3) return;
    root.add(put(tube(0.13, 0.16, 0.42, '#8d8679', 'matte', 7), a.x, RIM + 0.2, a.z), put(tube(0.17, 0.15, 0.08, '#c8c1b2', 'matte', 7), a.x, RIM + 0.44, a.z), put(box(0.16, 0.05, 0.06, '#c32633'), a.x, RIM + 0.52, a.z));
  });
  return bake(root, { vary: 0.08 });
}

const BRICK = '#b0553c';
/** Fabryka: hala z dachem w zęby, dwa kominy i dym, którego nikt nie filtruje. */
function factoryMesh(): THREE.Group {
  const root = group(put(box(0.92, 0.34, 0.56, BRICK), 0, 0.17, 0), put(box(0.98, 0.05, 0.62, '#7c3a2b'), 0, 0.02, 0));
  for (const x of [-0.31, 0, 0.31]) {
    root.add(put(slab((s) => {
      s.moveTo(-0.155, 0);
      s.lineTo(-0.155, 0.2);
      s.lineTo(0.155, 0);
    }, 0.56, 0, '#d8cdb8'), x, 0.34, 0));
    root.add(put(box(0.012, 0.13, 0.44, '#7fb0c4', 'shiny'), x - 0.158, 0.43, 0), put(box(0.16, 0.13, 0.015, '#ffd27a'), x, 0.2, 0.285));
  }
  for (const [x, z, high] of [[-0.3, -0.36, 0.95], [0.06, -0.38, 0.78]] as const) {
    root.add(put(tube(0.065, 0.095, high, '#c9b8a2', 'matte', 8), x, high / 2, z));
    for (const [at, color] of [[0.84, '#c32633'], [0.95, '#f7eedf']] as const) root.add(put(tube(0.074, 0.076, 0.08, color, 'matte', 8), x, high * at, z));
    root.add(put(ball(0.12, '#cfc8c4', 'matte', [1, 0.8, 1], 0), x + 0.07, high + 0.12, z), put(ball(0.16, '#dcd6d2', 'matte', [1.1, 0.8, 1], 0), x + 0.2, high + 0.28, z));
  }
  return bake(root, { vary: 0.05 });
}

/** Koszary: blaszany barak, wartownik z worków i flaga. */
function barracksMesh(): THREE.Group {
  const root = group(
    put(tube(0.3, 0.3, 0.92, '#7a8450', 'matte', 12), 0, 0.02, 0, 0, 0, Math.PI / 2),
    put(tube(0.255, 0.255, 0.94, '#4c5434', 'matte', 12), 0, 0.02, 0, 0, 0, Math.PI / 2),
    put(box(1, 0.04, 0.72, '#8a7a5c'), 0, 0.01, 0),
  );
  for (const x of [-0.3, 0, 0.3]) root.add(put(tube(0.31, 0.31, 0.05, '#626b3f', 'matte', 12), x, 0.02, 0, 0, 0, Math.PI / 2));
  root.add(put(box(0.03, 0.2, 0.16, DARK_WOOD), 0.475, 0.12, 0), put(tube(0.018, 0.022, 0.95, '#d8cdb8', 'matte', 5), -0.56, 0.47, 0.18));
  root.add(put(box(0.3, 0.09, 0.015, '#f7eedf'), -0.4, 0.88, 0.18), put(box(0.3, 0.09, 0.015, '#c32633'), -0.4, 0.79, 0.18));
  for (let i = 0; i < 5; i++) root.add(put(ball(0.075, i % 2 ? '#c8b385' : '#b7a273', 'matte', [1.3, 0.7, 0.9], 0), 0.38 + (i % 3) * 0.13, 0.05 + Math.floor(i / 3) * 0.09, 0.36));
  return bake(root, { vary: 0.05 });
}
/** Bateria: gruba haubica za workami, skrzynki z pociskami i nikogo, kto czytał instrukcję. */
function batteryMesh(): THREE.Group {
  const root = group(
    put(tube(0.56, 0.6, 0.05, '#8a7a5c', 'matte', 10), 0, 0.02, 0),
    limb([0, 0.3, -0.18], [0, 0.78, 0.5], 0.085, '#3a4030', 'shiny', 10),
    limb([0, 0.7, 0.39], [0, 0.82, 0.55], 0.115, '#2b2430', 'shiny', 10),
    put(box(0.3, 0.24, 0.34, '#59633f'), 0, 0.27, -0.12, -0.6),
    put(box(0.56, 0.34, 0.04, '#6b764a'), 0, 0.42, 0.12, -0.25),
    limb([-0.08, 0.16, -0.2], [-0.3, 0.05, -0.56], 0.045, '#4c5434', 'matte', 6),
    limb([0.08, 0.16, -0.2], [0.3, 0.05, -0.56], 0.045, '#4c5434', 'matte', 6),
  );
  for (const x of [-0.25, 0.25]) root.add(put(tube(0.2, 0.2, 0.09, '#2b2430', 'matte', 12), x, 0.21, -0.02, 0, 0, Math.PI / 2), put(tube(0.1, 0.1, 0.1, '#d9a441', 'shiny', 8), x, 0.21, -0.02, 0, 0, Math.PI / 2));
  for (let i = 0; i < 9; i++) {
    const angle = -1.25 + i * 0.31;
    root.add(put(ball(0.1, i % 2 ? '#c8b385' : '#b7a273', 'matte', [1.35, 0.75, 0.9], 0), Math.sin(angle) * 0.56, 0.07, Math.cos(angle) * 0.56, 0, angle, 0));
    if (i % 2) root.add(put(ball(0.09, '#c8b385', 'matte', [1.35, 0.75, 0.9], 0), Math.sin(angle) * 0.55, 0.18, Math.cos(angle) * 0.55, 0, angle, 0));
  }
  root.add(put(box(0.3, 0.16, 0.2, WOOD), -0.48, 0.1, -0.22, 0, 0.4, 0));
  for (const x of [-0.56, -0.47, -0.38]) root.add(put(tube(0, 0.035, 0.14, '#d9a441', 'shiny', 6), x, 0.25, -0.22));
  return bake(root, { vary: 0.05 });
}
const BUILDING = { factory: factoryMesh, barracks: barracksMesh, battery: batteryMesh } as const;
export const buildingMesh = (what: Building): THREE.Group => BUILDING[what]();

/** Szpieg: prochowiec po kostki, kapelusz na oczy i gazeta z dziurami. */
export const agentMesh = (): THREE.Group => bake(group(
  put(tube(0.17, 0.18, 0.045, '#f1e7d2', 'matte', 9), 0, 0.02, 0),
  put(tube(0.09, 0.17, 0.42, '#3a3342', 'matte', 8), 0, 0.25, 0),
  put(ball(0.095, '#e8b48c'), 0, 0.52, 0.01),
  put(tube(0.17, 0.18, 0.025, '#241f2b', 'matte', 10), 0, 0.57, 0),
  put(tube(0.09, 0.11, 0.1, '#241f2b', 'matte', 9), 0, 0.63, 0),
  put(box(0.19, 0.035, 0.02, '#241f2b', 'shiny'), 0, 0.525, 0.095),
  put(box(0.3, 0.22, 0.02, '#f7eedf'), 0, 0.33, 0.17, -0.2),
), { shadows: true });

/** Mgła wojny nad prowincją: kłęby na wszystkich polach poza środkowym, więc widać kolor ziemi i czapkę właściciela. */
export function cloudMesh(shape: Shape, id: number): THREE.Group {
  const root = group();
  shape.spots.forEach(({ x, z }, i) => {
    if (!i) return;
    for (let k = 0; k < 2; k++) {
      const size = 0.3 + noise(id, i, k + 30) * 0.14;
      const angle = k * 3.1 + noise(id, i, 40) * 6;
      root.add(put(ball(size, k ? '#8f95b3' : '#a3a8c4', 'matte', [1.4, 0.55, 1.15], 1), x + Math.sin(angle) * 0.22, RIM + 0.36 + noise(id, i, k + 50) * 0.14, z + Math.cos(angle) * 0.2));
    }
  });
  return bake(root, { vary: 0.02, shadows: false });
}

/** Najwyżej tylu żołnierzy i tyle czołgów stoi na prowincji. Dokładną liczbę mówi znaczek nad nimi. */
const CROWD = { soldiers: 6, tanks: 2 };
const ARMY_SCALE = 1.4;
export const crowdOf = (soldiers: number, tanks: number): [number, number] => [Math.min(CROWD.soldiers, soldiers), Math.min(CROWD.tanks, tanks)];

/** Figurka żołnierza na podstawce, jak z pudełka. */
function soldierMesh(uniform: string, trim: string): THREE.Group {
  const coat = darker(uniform, 0.72);
  return group(
    put(tube(0.12, 0.13, 0.035, '#f1e7d2', 'matte', 9), 0, 0.02, 0),
    put(tube(0.055, 0.095, 0.24, coat, 'matte', 7), 0, 0.15, 0),
    put(ball(0.062, '#e8b48c'), 0, 0.31, 0.01),
    put(ball(0.085, trim, 'matte', [1, 0.72, 1.08], 1), 0, 0.35, 0),
    limb([-0.09, 0.1, 0.09], [0.07, 0.42, 0.05], 0.014, '#2b2430', 'matte', 4),
  );
}

function tankMesh(uniform: string, trim: string): THREE.Group {
  const hull = darker(uniform, 0.72);
  const root = group(
    put(box(0.5, 0.1, 0.24, hull), 0, 0.17, 0),
    put(tube(0.12, 0.15, 0.12, darker(uniform, 0.88), 'matte', 8), -0.04, 0.28, 0),
    put(ball(0.045, trim), -0.07, 0.36, 0),
    limb([0.04, 0.29, 0], [0.42, 0.33, 0], 0.024, '#2b2430', 'matte', 6),
    put(box(0.05, 0.09, 0.05, trim), 0.41, 0.33, 0),
  );
  for (const z of [-0.15, 0.15]) {
    root.add(put(box(0.54, 0.13, 0.09, '#2b2430'), 0, 0.1, z));
    for (const x of [-0.19, 0, 0.19]) root.add(put(tube(0.05, 0.05, 0.1, '#7d746a', 'matte', 7), x, 0.09, z, Math.PI / 2));
  }
  return root;
}

/** Oddział na placu: czołgi z tyłu, żołnierze z przodu. */
export function armyMesh(uniform: string, trim: string, soldiers: number, tanks: number): THREE.Group {
  const root = group();
  for (let i = 0; i < tanks; i++) root.add(put(tankMesh(uniform, trim), (i - (tanks - 1) / 2) * 0.36 * (tanks > 1 ? 1.35 : 1), 0, -0.16 - (i % 2) * 0.14, 0, -0.35, 0));
  const rows = soldiers > 3 ? [Math.ceil(soldiers / 2), Math.floor(soldiers / 2)] : [soldiers];
  rows.forEach((n, row) => {
    for (let i = 0; i < n; i++) root.add(put(soldierMesh(uniform, trim), (i - (n - 1) / 2) * 0.27, 0, 0.16 + row * 0.21, 0, (noise(i, row) - 0.5) * 0.5, 0));
  });
  root.scale.setScalar(ARMY_SCALE);
  return bake(group(root), { vary: 0.03 });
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
  return bake(root, { vary: 0.05 });
}

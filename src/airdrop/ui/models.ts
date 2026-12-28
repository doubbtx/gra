import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { ball, bake, box, group, limb, put, sign, slab, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { flatMesh } from './ground.ts';

/** Promień czaszy i jak wysoko nad ramionami wisi. */
const CANOPY = { r: 3.7, up: 6.2 };
/** Wysokość ramion generała, od których idą linki. */
const SHOULDER = 1.3;

/** Spadochron w kolorach munduru, w kliny. Punkt zaczepienia to ramiona. */
export function canopyModel(general: number, rated: boolean): THREE.Group {
  const { uniform, trim } = GENERALS[general]!;
  const parts = new THREE.Group();
  const gores = 10;
  const rows = [[0, 1], [0.42, 0.9], [0.78, 0.6], [1, 0.12]] as const;
  const at = (i: number, row: number): [number, number, number] => {
    const a = (i / gores) * Math.PI * 2;
    const [r, h] = rows[row]!;
    return [Math.cos(a) * r * CANOPY.r, h * 2.1, Math.sin(a) * r * CANOPY.r];
  };
  for (let i = 0; i < gores; i++) {
    for (let row = 0; row < 3; row++) {
      const [a, b, c, d] = [at(i, row), at(i + 1, row), at(i + 1, row + 1), at(i, row + 1)];
      const geometry = new THREE.BufferGeometry();
      // Z obu stron, bo patrzy się na niego też od spodu.
      geometry.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c], 3));
      const mesh = new THREE.Mesh(geometry);
      mesh.userData = { color: rated && row === 1 ? LOOK.gold : i % 2 ? trim : uniform, finish: 'matte' };
      parts.add(put(mesh, 0, CANOPY.up, 0));
    }
    if (i % 2) continue;
    const [x, y, z] = at(i + 0.5, 3);
    parts.add(limb([x * 0.98, y + CANOPY.up, z * 0.98], [Math.sign(x) * 0.3, 0, 0], 0.025, '#efe6d2', 'matte', 3));
  }
  parts.add(put(ball(0.35, LOOK.white), 0, CANOPY.up + 2.1, 0));
  const model = bake(parts, { vary: 0.06 });
  model.position.y = SHOULDER;
  return model;
}

/** Plecak ze spadochronem i czerwona rączka, za którą się ciągnie. */
export function packModel(rated: boolean): THREE.Group {
  const pack = bake(group(
    put(box(0.72, 0.62, 0.34, rated ? LOOK.gold : '#5a5f3c'), 0, 1.05, -0.62), put(box(0.76, 0.1, 0.38, '#3d3326'), 0, 1.2, -0.62), put(box(0.76, 0.1, 0.38, '#3d3326'), 0, 0.92, -0.62),
    put(ball(0.09, LOOK.red, 'shiny'), 0.42, 0.95, -0.6),
  ));
  return pack;
}

/** Obręcz z puszką w środku. Promień obręczy to prawdziwy zasięg. */
export function canGeometry(gold: boolean): THREE.BufferGeometry {
  const r = RULES.cans.reach - 0.5;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, gold ? 0.42 : 0.28, 4, 22));
  ring.userData = { color: gold ? LOOK.gold : LOOK.ring, finish: 'matte' };
  const metal = gold ? LOOK.gold : '#c9d0d6';
  const parts = group(
    put(ring, 0, 0, 0, Math.PI / 2),
    put(tube(1, 1, 1.9, metal, 'matte', 12), 0, 0, 0, 0.5, 0, 0.35), put(tube(1.05, 1.05, 1, gold ? LOOK.white : LOOK.red, 'matte', 12), 0, 0, 0, 0.5, 0, 0.35),
    put(tube(0.5, 1.7, 0.8, LOOK.white, 'matte', 8), 0, 3, 0), put(tube(0, 0.5, 0.25, LOOK.red, 'matte', 8), 0, 3.5, 0),
  );
  return (bake(parts, { only: 'matte', vary: 0.03 }).children[0] as THREE.Mesh).geometry;
}

/** Gęś bez skrzydeł, dziobem w głąb ekranu. Jest większa niż w życiu, bo ogląda się ją z dwudziestu metrów nad nią. */
export function gooseGeometry(): THREE.BufferGeometry {
  const [white, grey, beak] = ['#fbf7ee', '#8f8a86', '#ff8a1f'];
  const body = ball(0.62, grey);
  body.scale.set(0.8, 0.72, 1.55);
  const belly = put(ball(0.55, white), 0, -0.14, 0.05);
  belly.scale.set(0.8, 0.7, 1.45);
  const parts = group(
    body, belly, limb([0, 0.1, -0.75], [0, 0.42, -1.75], 0.17, white), put(ball(0.27, white), 0, 0.48, -1.9), put(tube(0.03, 0.15, 0.5, beak, 'matte', 6), 0, 0.42, -2.3, -Math.PI / 2),
    put(ball(0.05, '#17131c'), 0.2, 0.56, -1.98), put(ball(0.05, '#17131c'), -0.2, 0.56, -1.98), put(box(0.7, 0.07, 0.62, white), 0, 0.05, 1.15, 0.2), put(box(0.12, 0.08, 0.5, beak), 0.16, -0.35, 0.95), put(box(0.12, 0.08, 0.5, beak), -0.16, -0.35, 0.95),
  );
  return (bake(parts, { only: 'matte', vary: 0.03 }).children[0] as THREE.Mesh).geometry;
}

/** Prawe skrzydło gęsi, z zawiasem w początku układu. Lewe to jego odbicie, a skrzydło jest płaskie, więc odbicie widać z obu stron. */
export function gooseWingGeometry(): THREE.BufferGeometry {
  const parts = group(
    put(box(1.15, 0.08, 1.05, '#fbf7ee'), 0.55, 0, 0), put(box(0.9, 0.08, 0.82, '#8f8a86'), 1.5, 0, 0.12, 0, -0.16), put(box(0.7, 0.07, 0.52, '#3b3738'), 2.2, 0, 0.32, 0, -0.32),
  );
  return (bake(parts, { only: 'matte', vary: 0.03 }).children[0] as THREE.Mesh).geometry;
}

/** Koło do lądowania: pierścienie na ziemi. */
export function circleModel(): THREE.Group {
  const root = new THREE.Group();
  const { radius } = RULES.circle;
  const rings = [[radius, LOOK.white], [radius * 0.82, LOOK.red], [radius * 0.58, LOOK.white], [radius * 0.32, LOOK.red]] as const;
  rings.forEach(([r, color], i) => {
    const disc = flatMesh(new THREE.CircleGeometry(r, 36).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color }), 10 + i);
    root.add(disc);
  });
  return root;
}

/** Dziura w kształcie generała, z rozłożonymi rękami. */
export function holeModel(): THREE.Group {
  const root = new THREE.Group();
  const draw = (grow: number, color: string, order: number) => {
    const shapes: THREE.Shape[] = [];
    const oval = (x: number, y: number, w: number, h: number) => {
      const shape = new THREE.Shape();
      shape.absellipse(x, y, w + grow, h + grow, 0, Math.PI * 2);
      shapes.push(shape);
    };
    const bar = (x0: number, y0: number, x1: number, y1: number, w: number) => {
      const [dx, dy] = [x1 - x0, y1 - y0];
      const long = Math.hypot(dx, dy);
      const [nx, ny] = [(-dy / long) * (w + grow), (dx / long) * (w + grow)];
      const shape = new THREE.Shape();
      shape.moveTo(x0 + nx, y0 + ny);
      shape.lineTo(x1 + nx, y1 + ny);
      shape.lineTo(x1 - nx, y1 - ny);
      shape.lineTo(x0 - nx, y0 - ny);
      shapes.push(shape);
      oval(x1, y1, w, w);
    };
    oval(0, 0, 0.75, 0.95);
    oval(0, 1.35, 0.42, 0.45);
    bar(-0.95, 1.6, 0.95, 1.6, 0.14);
    bar(-0.5, 2.1, 0.5, 2.1, 0.3);
    bar(-0.5, 0.5, -1.7, 1.2, 0.2);
    bar(0.5, 0.5, 1.7, 1.2, 0.2);
    bar(-0.35, -0.7, -0.9, -2, 0.24);
    bar(0.35, -0.7, 0.9, -2, 0.24);
    root.add(flatMesh(new THREE.ShapeGeometry(shapes, 8).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color }), order));
  };
  draw(0.34, LOOK.dirt, 20);
  draw(0, '#2a1c14', 21);
  root.scale.setScalar(1.35);
  return root;
}

/** Dwupłatowiec do oprysków. Generałowie stoją na dolnym skrzydle, więc jest trochę za szeroki. Dziób patrzy w głąb ekranu. */
export function planeModel(wide: number): { root: THREE.Group; prop: THREE.Object3D } {
  const [body, wing, dark] = ['#e8b93c', '#efe3c4', '#3a4634'];
  const half = wide / 2;
  const strut = (x: number, z: number) => limb([x, 0.1, z], [x, 4.6, z - 0.5], 0.09, dark, 'matte', 5);
  const flat = (w: number, d: number, color: string) => slab((s) => {
    s.moveTo(-w / 2 + 1, -d / 2);
    s.lineTo(w / 2 - 1, -d / 2);
    s.lineTo(w / 2, d / 2 - 0.4);
    s.lineTo(w / 2 - 0.6, d / 2);
    s.lineTo(-w / 2 + 0.6, d / 2);
    s.lineTo(-w / 2, d / 2 - 0.4);
  }, 0.24, 0.04, color).rotateX(Math.PI / 2);
  const parts = group(
    put(tube(1.35, 1.7, 5.5, body, 'matte', 10), 0, 1.6, -2.2, Math.PI / 2), put(tube(1.7, 0.6, 8, body, 'matte', 10), 0, 1.7, 4.5, Math.PI / 2), put(tube(1.5, 1.35, 1.3, dark, 'matte', 10), 0, 1.6, -5.5, Math.PI / 2),
    put(box(2.1, 1.3, 2.4, '#9cc4d2'), 0, 3.1, -1.4), put(box(2.3, 0.2, 2.6, body), 0, 3.8, -1.4),
    put(flat(wide, 3.6, wing), 0, -0.15, 0), put(flat(wide + 3, 3.8, wing), 0, 4.7, -0.6),
    put(flat(8, 2, wing), 0, 2.2, 8), put(slab((s) => {
      s.moveTo(-1.4, 0);
      s.lineTo(1.2, 0);
      s.lineTo(1.5, 3.4);
      s.lineTo(0, 3.4);
    }, 0.2, 0.05, LOOK.red), 0, 2, 8, 0, -Math.PI / 2),
    strut(-half + 1.4, -1.2), strut(half - 1.4, -1.2), strut(-half + 1.4, 1.1), strut(half - 1.4, 1.1),
    put(tube(0.7, 0.7, 0.5, '#2b2b2b', 'matte', 10), -1.7, -1.7, -2, 0, 0, Math.PI / 2), put(tube(0.7, 0.7, 0.5, '#2b2b2b', 'matte', 10), 1.7, -1.7, -2, 0, 0, Math.PI / 2),
    limb([-1.7, -1.7, -2], [-0.8, 0.4, -2], 0.12, dark), limb([1.7, -1.7, -2], [0.8, 0.4, -2], 0.12, dark),
  );
  const root = bake(parts);
  for (const side of [-1, 1]) root.add(put(sign(6.4, 1.1, body, LOOK.red, [[TEXTS.plane, 0.62]], false), side * 1.62, 1.8, 3.4, 0, (side * Math.PI) / 2));
  const prop = bake(group(put(box(5.2, 0.34, 0.12, '#4b3524'), 0, 0, 0), put(ball(0.34, LOOK.red), 0, 0, -0.1)));
  root.add(put(prop, 0, 1.6, -6.35));
  return { root, prop };
}

/** Kłąb dymu, obłok i pył to ta sama bryła. */
export const puffGeometry = (): THREE.BufferGeometry => new THREE.IcosahedronGeometry(1, 1);

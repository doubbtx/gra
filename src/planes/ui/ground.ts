import * as THREE from 'three';
import { bake, box, group, put, sign, slab, tube } from '../../ui/kit.ts';

const LOOK = {
  fields: ['#a9b44a', '#c9b04c', '#7f9e45', '#dcc66a', '#93a83f', '#b98f4a', '#6d8f42', '#e3d07c', '#8a6f45'],
  meadow: '#93a94c',
  poligon: '#c4a869',
  track: '#a88c55',
  road: '#8d8a88',
  water: '#4b93b5',
  bank: '#b9a56a',
  tree: ['#3f7a3b', '#4e8a3f', '#356b3a', '#5f9546'],
  trunk: '#6b4a34',
  walls: ['#efe3cb', '#e6cfa8', '#dcd8cf', '#e9b99a'],
  roofs: ['#b8492f', '#8f3b2e', '#6f6a70', '#c0653a'],
  army: '#66734a',
  white: '#fbf4e6',
  red: '#d5303a',
  hole: '#4a3524',
  dirt: '#8d6b42',
} as const;

/** Pół boku całej okolicy i promień samego poligonu, na którym nic nie rośnie. */
const HALF = 1000;
const CLEAR = 92;
const dummy = new THREE.Object3D();

/** Ta sama okolica za każdym razem. */
function randomFrom(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

type Rect = { x0: number; y0: number; x1: number; y1: number };

/** Płaskie kawałki ziemi. Maluje się je po kolei, jeden na drugim, bez liczenia głębi, więc z kilometra nic nie miga. */
class Flat {
  private readonly at: number[] = [];
  private readonly color: number[] = [];
  private readonly paint = new THREE.Color();

  quad(points: readonly (readonly [number, number])[], color: string, shade = 1): void {
    this.paint.set(color).multiplyScalar(shade);
    const [a, b, c, d] = points as [[number, number], [number, number], [number, number], [number, number]];
    for (const [x, y] of [a, d, c, a, c, b]) {
      this.at.push(x, 0, y);
      this.color.push(this.paint.r, this.paint.g, this.paint.b);
    }
  }

  /** Nieregularny placek: wielokąt o tylu bokach. */
  blob(x: number, y: number, wide: number, tall: number, color: string, random: () => number, sides = 14, rough = 0.16): void {
    this.paint.set(color);
    const rim = Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      const r = 1 - rough + random() * rough * 2;
      return [x + Math.cos(a) * wide * r, y + Math.sin(a) * tall * r] as const;
    });
    rim.forEach((p, i) => {
      const q = rim[(i + 1) % sides]!;
      const shade = 0.96 + random() * 0.08;
      for (const [px, py] of [[x, y], q, p] as const) {
        this.at.push(px, 0, py);
        this.color.push(this.paint.r * shade, this.paint.g * shade, this.paint.b * shade);
      }
    });
  }

  mesh(order: number): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    geometry.computeVertexNormals();
    return flatMesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }), order);
  }
}

/** Coś leżącego na ziemi: rysuje się przed wszystkim innym, w podanej kolejności. */
export function flatMesh(geometry: THREE.BufferGeometry, material: THREE.Material, order: number): THREE.Mesh {
  material.depthTest = material.depthWrite = false;
  // Chrome i tak rysuje je pierwsze, bo mają najniższe numery.
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -100 + order;
  mesh.receiveShadow = true;
  return mesh;
}

/** Pole w paski, wzdłuż dłuższego boku. */
function field(flat: Flat, r: Rect, random: () => number): void {
  const color = random() < 0.24 ? LOOK.meadow : LOOK.fields[Math.floor(random() * LOOK.fields.length)]!;
  const wide = r.x1 - r.x0 > r.y1 - r.y0;
  const stripes = 3 + Math.floor(random() * 5);
  const strength = random() * 0.09;
  for (let i = 0; i < stripes; i++) {
    const [a, b] = [i / stripes, (i + 1) / stripes];
    const shade = 1 + (i % 2 ? strength : -strength) + (random() - 0.5) * 0.03;
    const [x0, x1, y0, y1] = wide ? [r.x0, r.x1, r.y0 + (r.y1 - r.y0) * a, r.y0 + (r.y1 - r.y0) * b] : [r.x0 + (r.x1 - r.x0) * a, r.x0 + (r.x1 - r.x0) * b, r.y0, r.y1];
    flat.quad([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], color, shade);
  }
}

function split(r: Rect, random: () => number, out: Rect[], cuts: Rect[], depth = 0): void {
  const [w, h] = [r.x1 - r.x0, r.y1 - r.y0];
  if (Math.max(w, h) < 90 || (depth > 5 && random() < 0.25)) return void out.push(r);
  const at = 0.32 + random() * 0.36;
  const across = w > h * (0.7 + random() * 0.6);
  const road = depth < 3 ? 5 : 0;
  if (across) {
    const x = r.x0 + w * at;
    if (road) cuts.push({ x0: x - road, x1: x + road, y0: r.y0, y1: r.y1 });
    split({ ...r, x1: x }, random, out, cuts, depth + 1);
    split({ ...r, x0: x }, random, out, cuts, depth + 1);
  } else {
    const y = r.y0 + h * at;
    if (road) cuts.push({ x0: r.x0, x1: r.x1, y0: y - road, y1: y + road });
    split({ ...r, y1: y }, random, out, cuts, depth + 1);
    split({ ...r, y0: y }, random, out, cuts, depth + 1);
  }
}

const gable = (w: number, h: number, d: number, color: string): THREE.Mesh => slab((s) => {
  s.moveTo(-w / 2, 0);
  s.lineTo(0, h);
  s.lineTo(w / 2, 0);
}, d, 0, color);

function house(random: () => number, long = 10 + random() * 6): THREE.Group {
  const [wall, roof] = [LOOK.walls[Math.floor(random() * 4)]!, LOOK.roofs[Math.floor(random() * 4)]!];
  return group(put(box(8, 5, long, wall), 0, 2.5, 0), put(gable(9.4, 3.8, long + 1.4, roof), 0, 5, 0), put(box(1.1, 2.6, 1.1, '#a5553c'), 2, 7.6, long * 0.2));
}

/** Czołg na poligonie, widziany głównie z góry. */
function tank(color: string): THREE.Group {
  return group(
    put(box(3.4, 1.1, 6.4, color), 0, 1.2, 0), put(box(0.8, 1.1, 6.8, '#3b3a35'), -1.8, 0.7, 0), put(box(0.8, 1.1, 6.8, '#3b3a35'), 1.8, 0.7, 0),
    put(tube(1.15, 1.4, 0.9, color, 'matte', 8), 0, 2.1, 0.3), put(tube(0.16, 0.16, 4.2, '#4d5738', 'matte', 6), 0, 2.2, -2.4, Math.PI / 2),
  );
}

/** Cała okolica poligonu: pola w paski, drogi, las, wieś, jezioro i koszary. */
export function landscape(): THREE.Group {
  const random = randomFrom(71);
  const root = new THREE.Group();
  const turned = new THREE.Group();
  // Pola nie leżą równo z ekranem, bo wtedy wyglądałyby jak kratka.
  turned.rotation.y = 0.32;
  const fields: Rect[] = [];
  const cuts: Rect[] = [];
  split({ x0: -HALF, y0: -HALF, x1: HALF, y1: HALF }, random, fields, cuts);
  const ground = new Flat();
  for (const r of fields) field(ground, r, random);
  const roads = new Flat();
  for (const r of cuts) {
    roads.quad([[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]], '#b9a877');
    const thin = r.x1 - r.x0 < r.y1 - r.y0 ? { x0: r.x0 + 1.6, x1: r.x1 - 1.6, y0: r.y0, y1: r.y1 } : { x0: r.x0, x1: r.x1, y0: r.y0 + 1.6, y1: r.y1 - 1.6 };
    roads.quad([[thin.x0, thin.y0], [thin.x1, thin.y0], [thin.x1, thin.y1], [thin.x0, thin.y1]], LOOK.road);
  }
  turned.add(ground.mesh(0), roads.mesh(1));
  root.add(turned);

  const places = new Flat();
  const lake = { x: -260, y: -170, wide: 120, tall: 74 };
  places.blob(lake.x, lake.y, lake.wide + 9, lake.tall + 9, LOOK.bank, randomFrom(5), 18, 0.08);
  places.blob(lake.x, lake.y, lake.wide, lake.tall, LOOK.water, randomFrom(5), 18, 0.08);
  places.blob(0, 0, CLEAR + 16, CLEAR + 16, '#a99a58', random, 26, 0.07);
  places.blob(0, 0, CLEAR, CLEAR, LOOK.poligon, random, 26, 0.06);
  // Ślady gąsienic i leje po ćwiczeniach.
  for (let i = 0; i < 7; i++) {
    const [a, off] = [random() * Math.PI, (random() - 0.5) * 110];
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    const long = Math.sqrt(Math.max(0, 84 * 84 - off * off));
    for (const side of [-1.6, 1.6]) {
      const at = (t: number, w: number) => [dx * t - dy * (off + side + w), dy * t + dx * (off + side + w)] as const;
      places.quad([at(-long, -0.4), at(long, -0.4), at(long, 0.4), at(-long, 0.4)], LOOK.track);
    }
  }
  for (let i = 0; i < 12; i++) {
    const [a, r, size] = [random() * Math.PI * 2, 62 + random() * 24, 1.8 + random() * 2.4];
    places.blob(Math.cos(a) * r, Math.sin(a) * r, size * 1.5, size * 1.5, LOOK.dirt, random, 9);
    places.blob(Math.cos(a) * r, Math.sin(a) * r, size, size, LOOK.hole, random, 9);
  }
  root.add(places.mesh(2));

  const stuff = new THREE.Group();
  const taken: { x: number; y: number; r: number }[] = [{ x: 0, y: 0, r: CLEAR + 12 }, { x: lake.x, y: lake.y, r: 126 }];
  // Wieś wzdłuż drogi, koszary po drugiej stronie poligonu i czołgi, które już tam zostały.
  for (let i = 0; i < 22; i++) {
    const [x, y] = [190 + (i % 11) * 26 + random() * 8, 150 + (i < 11 ? 0 : 34) + (i % 11) * 9 + random() * 6];
    stuff.add(put(house(random), x, 0, y, 0, 0.32 + random() * 0.3));
    taken.push({ x, y, r: 16 });
  }
  for (let i = 0; i < 4; i++) {
    const [x, y] = [-150 - i * 30, 150 + i * 8];
    stuff.add(put(group(put(box(13, 7, 42, '#e2d3ae'), 0, 3.5, 0), put(gable(15, 4, 44, '#7d3a30'), 0, 7, 0)), x, 0, y, 0, -0.2));
    taken.push({ x, y, r: 30 });
  }
  for (const [x, y, a] of [[-74, 40, 0.6], [-66, 52, 0.9], [70, -48, 2.2], [48, 70, -0.4]] as const) stuff.add(put(tank(LOOK.army), x, 0, y, 0, a));
  for (let i = 0; i < 26; i++) {
    const [x, y] = [120 + random() * 260, -260 + random() * 200];
    stuff.add(put(tube(1.5, 1.5, 2.2, '#dcc27a', 'matte', 9), x, 1.5, y, 0, random() * 3, Math.PI / 2));
  }
  stuff.add(put(sign(16, 5, LOOK.white, LOOK.red, [['ZAKAZ LĄDOWANIA', 0.34]]), 0, 4.5, -84), put(box(0.4, 5, 0.4, LOOK.trunk), -6, 2, -84.3), put(box(0.4, 5, 0.4, LOOK.trunk), 6, 2, -84.3));
  root.add(bake(stuff, { shadows: true }));
  root.add(...trees(random, taken));
  return root;
}

/** Las w kępach i drzewa przy miedzach. */
function trees(random: () => number, taken: readonly { x: number; y: number; r: number }[]): THREE.InstancedMesh[] {
  const woods = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 13) * Math.PI * 2 + random();
    const far = 190 + random() * 560;
    return { x: Math.cos(a) * far, y: Math.sin(a) * far, r: 45 + random() * 85 };
  });
  const cone = bake(group(put(tube(0, 2.7, 5, '#ffffff', 'matte', 6), 0, 4.4, 0), put(tube(0, 2, 4, '#ffffff', 'matte', 6), 0, 7.2, 0)), { only: 'matte' }).children[0] as THREE.Mesh;
  const crown = new THREE.IcosahedronGeometry(3.3, 1).translate(0, 5.2, 0);
  const color = new THREE.Color();
  const count = 1300;
  return [cone.geometry, crown].map((geometry, kind) => {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ flatShading: true }), count);
    let n = 0;
    for (let tries = 0; n < count && tries < count * 6; tries++) {
      const wood = woods[Math.floor(random() * woods.length)]!;
      const alone = random() < 0.16;
      const [a, r] = [random() * Math.PI * 2, Math.sqrt(random()) * wood.r];
      const [x, y] = alone ? [(random() - 0.5) * 1500, (random() - 0.5) * 1500] : [wood.x + Math.cos(a) * r, wood.y + Math.sin(a) * r * 0.75];
      if (taken.some((t) => (t.x - x) ** 2 + (t.y - y) ** 2 < t.r * t.r)) continue;
      const size = 0.8 + random() * 0.7;
      dummy.position.set(x, 0, y);
      dummy.rotation.set(0, random() * 6, 0);
      dummy.scale.set(size, size * (0.85 + random() * 0.4), size);
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
      mesh.setColorAt(n++, color.set(LOOK.tree[Math.floor(random() * (kind ? 4 : 2)) + (kind ? 0 : 2)] ?? LOOK.tree[0]).multiplyScalar(0.9 + random() * 0.2));
    }
    mesh.count = n;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    return mesh;
  });
}

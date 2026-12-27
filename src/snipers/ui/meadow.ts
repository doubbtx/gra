import * as THREE from 'three';
import { bake, ball, group, put, tube } from '../../ui/kit.ts';
import { randomFrom, Sheet } from '../../rally/ui/sheet.ts';
import { LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { groundAt } from '../sim/flight.ts';

/** Punkt łąki w świecie: bok, odległość, wysokość. Strzelcy patrzą w -z. */
export const at = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, z, -y);

/** Szerokość łąki, na której coś może stać. Dalej zaczynają się pagórki i las. */
const edge = (y: number): number => 26 + Math.max(0, y) * 0.24;
/** Wysokość ziemi do rysowania. Na łące jest dokładnie taka jak w zasadach, bo tam lecą pociski. */
export function heightAt(x: number, y: number): number {
  const base = y > 0 ? groundAt(y) : 0;
  const over = Math.max(0, Math.abs(x) - edge(y));
  return base + Math.min(26, (over * over) / (90 + y * 0.5)) * (y > 0 ? 1 : 0.4);
}

const ROWS = [-70, -50, -34, -22, -14, -8, -3, 1.5, 5, 8, 11, 15, 20, 26, 33, 41, 50, 60];
for (let y = 72; y < 1000; y += 9 + y * 0.018) ROWS.push(y);
ROWS.push(1000);
const COLUMNS = 34;

export function groundMesh(): THREE.Mesh {
  const sheet = new Sheet();
  const random = randomFrom(4241);
  const wide = (y: number) => 60 + Math.max(0, y) * 0.62;
  const grid = ROWS.map((y, j) => Array.from({ length: COLUMNS + 1 }, (_, i) => {
    const inside = i > 0 && i < COLUMNS && j > 0 && j < ROWS.length - 1;
    const x = ((i / COLUMNS) * 2 - 1) * wide(y) + (inside ? (random() - 0.5) * (wide(y) / COLUMNS) : 0);
    const near = inside && Math.abs(y) > 12 ? (random() - 0.5) * Math.min(10, 3 + y * 0.012) : 0;
    return at(x, y + near, heightAt(x, y + near));
  }));
  for (let j = 0; j + 1 < ROWS.length; j++) {
    const y = ROWS[j]!;
    const field = y < 8 ? -1 : Math.floor(y / 62);
    for (let i = 0; i < COLUMNS; i++) {
      const [a, b, c, d] = [grid[j]![i]!, grid[j]![i + 1]!, grid[j + 1]![i + 1]!, grid[j + 1]![i]!];
      // Granice pól są lekko skośne, żeby łąka nie wyglądała jak drabina.
      const slant = field < 0 ? 0 : Math.floor((y + a.x * 0.13 + 900) / 62) - 14;
      const list = field < 0 ? LOOK.bank : LOOK.fields[((slant % LOOK.fields.length) + LOOK.fields.length) % LOOK.fields.length]!;
      sheet.quad(a, b, c, d, list[Math.floor(random() * list.length)]!, 0.97 + random() * 0.06);
    }
  }
  return sheet.mesh();
}

/** Trzy pasma wzgórz za łąką, każde dalsze i bledsze. */
export function hills(): THREE.Group {
  const result = new THREE.Group();
  LOOK.hills.forEach((color, i) => {
    const random = randomFrom(77 + i * 31);
    const sheet = new Sheet();
    const far = 1010 + i * 190;
    const base = 60 + i * 34;
    const count = 26;
    const peaks = Array.from({ length: count + 1 }, (_, k) => at((k / count - 0.5) * (2000 + i * 500), far, base + 34 + random() * (52 + i * 26)));
    peaks.forEach((peak, k) => {
      const next = peaks[k + 1];
      if (!next) return;
      const [a, b] = [at(peak.x, far - 60, base - 60), at(next.x, far - 60, base - 60)];
      sheet.triangle(a, b, next, color, 0.95 + random() * 0.08);
      sheet.triangle(a, next, peak, color, 0.95 + random() * 0.1);
    });
    const mesh = sheet.mesh(false);
    mesh.material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
    result.add(mesh);
  });
  return result;
}

/** Kopuła nieba. Przy zbliżeniu przez lunetę musi zostać na swoim miejscu, więc nie może być zwykłym tłem. */
export function dome(): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(1700, 24, 24);
  const position = geometry.getAttribute('position');
  const colors: number[] = [];
  const [top, mid, haze] = [LOOK.skyTop, LOOK.skyMid, LOOK.haze].map((c) => new THREE.Color(c));
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const up = position.getY(i) / 1700;
    if (up < 0.18) color.copy(haze!).lerp(mid!, THREE.MathUtils.clamp((up - 0.05) / 0.13, 0, 1));
    else color.copy(mid!).lerp(top!, Math.min(1, (up - 0.18) / 0.5));
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
}

const dummy = new THREE.Object3D();
function scatter(source: THREE.Group, places: readonly { x: number; y: number; size: number; turn: number }[]): THREE.Group {
  const result = new THREE.Group();
  for (const child of source.children) {
    const { geometry, material } = child as THREE.Mesh;
    const mesh = new THREE.InstancedMesh(geometry as THREE.BufferGeometry, material as THREE.Material, places.length);
    places.forEach((p, i) => {
      dummy.position.copy(at(p.x, p.y, heightAt(p.x, p.y) - 0.1 * p.size));
      dummy.rotation.set(0, p.turn, 0);
      dummy.scale.setScalar(p.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.castShadow = false;
    mesh.frustumCulled = false;
    result.add(mesh);
  }
  return result;
}

export function trees(): THREE.Group {
  const random = randomFrom(911);
  const [a, b, c, d] = LOOK.leaf;
  const leafy = bake(group(put(tube(0.14, 0.2, 1.6, LOOK.trunk, 'matte', 6), 0, 0.8, 0), put(ball(1.15, a, 'matte', [1, 0.95, 1], 1), 0, 2.4, 0), put(ball(0.8, b, 'matte', [1, 0.9, 1], 1), 0.7, 2.0, 0.3), put(ball(0.75, c, 'matte', [1, 0.9, 1], 1), -0.6, 2.9, 0.2)));
  const spruce = bake(group(put(tube(0.12, 0.18, 0.9, LOOK.trunk, 'matte', 6), 0, 0.45, 0), ...[0, 1, 2].map((i) => put(tube(0, 1.15 - i * 0.28, 1.5, i % 2 ? a : d, 'matte', 8), 0, 1.4 + i * 0.85, 0))));
  const lists: { x: number; y: number; size: number; turn: number }[][] = [[], []];
  // Las po bokach i z tyłu łąki. Nigdy na niej, bo zasłaniałby cele.
  for (let i = 0; i < 620; i++) {
    const y = 20 + random() * random() * 960 + random() * 60;
    const side = random() < 0.5 ? -1 : 1;
    const x = side * (edge(y) + 5 + y * 0.012 + random() * random() * (40 + y * 0.32));
    lists[random() < 0.45 ? 0 : 1]!.push({ x, y, size: 2 + random() * 1.8 + y * 0.004, turn: random() * 6 });
  }
  for (let i = 0; i < 70; i++) lists[i % 3 ? 1 : 0]!.push({ x: (random() - 0.5) * 420, y: 960 + random() * 30, size: 5 + random() * 3, turn: random() * 6 });
  // Drzewa za plecami strzelców widać przed startem i na wynikach.
  for (let i = 0; i < 36; i++) lists[i % 2]!.push({ x: (random() - 0.5) * 110, y: -24 - random() * 40, size: 1.8 + random() * 1.4, turn: random() * 6 });
  return group(scatter(leafy, lists[0]!), scatter(spruce, lists[1]!));
}

/** Trawa, która kładzie się na wietrze. Wszystkie kępy to jedna bryła. */
export class Grass {
  readonly mesh: THREE.InstancedMesh;
  private readonly wind = { value: 0 };
  private readonly time = { value: 0 };

  /** `rows` to odległości rzędów: tuż przed celem trawa nie rośnie, bo by go zasłaniała. */
  constructor() {
    const at: number[] = [];
    const random = randomFrom(5);
    for (let i = 0; i < 9; i++) {
      const [x, z, lean] = [(random() - 0.5) * 0.9, (random() - 0.5) * 0.7, (random() - 0.5) * 0.35];
      const tall = 0.65 + random() * 0.35;
      const w = 0.05 + random() * 0.03;
      at.push(x - w, 0, z, x + w, 0, z, x + lean + w * 0.6, tall * 0.55, z, x - w, 0, z, x + lean + w * 0.6, tall * 0.55, z, x + lean * 0.6 - w * 0.6, tall * 0.55, z, x + lean * 0.6 - w * 0.6, tall * 0.55, z, x + lean + w * 0.6, tall * 0.55, z, x + lean * 1.8, tall, z);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uWind: this.wind, uTime: this.time });
      shader.vertexShader = `uniform float uWind;\nuniform float uTime;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
        float seed = instanceMatrix[3][0] * 0.35 + instanceMatrix[3][2] * 0.11;
        float bend = uWind * 0.12 + sin(uTime * (2.0 + abs(uWind) * 0.8) + seed) * (0.03 + abs(uWind) * 0.022);
        float up = position.y * position.y;
        transformed.x += bend * up;
        transformed.y -= bend * bend * up * 0.45;`);
    };
    const count = 3200;
    this.mesh = new THREE.InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  /** Sieje trawę od nowa, bo rzędy stoją w każdej partii gdzie indziej. */
  sow(rows: readonly number[]): void {
    const random = randomFrom(rows.reduce((sum, far, i) => sum + far * (i + 3), 17));
    const color = new THREE.Color();
    for (let i = 0; i < this.mesh.count; i++) {
      const near = i < 700;
      let y = near ? 9 + random() * 60 : 70 + random() * (rows.at(-1)! + 60);
      const row = rows.find((far) => y < far * (1 + RULES.deep) + 5 && y > far * (1 - RULES.deep) - 24 - far * 0.03);
      if (row) y = row * (1 + RULES.deep) + 6 + random() * 14;
      const x = (random() - 0.5) * 2 * (edge(y) - 2);
      const size = near ? 0.3 + random() * 0.4 : 0.55 + y / 520 + random() * (0.3 + y / 700);
      dummy.position.copy(at(x, y, heightAt(x, y)));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(size * (random() < 0.5 ? -1 : 1), size, size);
      // Ujemna skala odwróciłaby też wiatr, więc odbijamy tylko głębokość.
      dummy.scale.x = Math.abs(dummy.scale.x);
      dummy.scale.z = random() < 0.5 ? -size : size;
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
      this.mesh.setColorAt(i, color.set(LOOK.blade[Math.floor(random() * LOOK.blade.length)]!));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }

  blow(wind: number, time: number): void {
    this.wind.value = wind;
    this.time.value = time;
  }
}

/** Obłoki, które płyną z wiatrem. */
export function clouds(): THREE.InstancedMesh {
  const random = randomFrom(33);
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#fffdf4', fog: false }), 44);
  let n = 0;
  for (let i = 0; i < 9; i++) {
    const [x, up, far] = [(i / 8 - 0.5) * 1900 + random() * 90, 290 + random() * 210, 1380];
    for (let k = 0; k < 5 && n < 44; k++) {
      dummy.position.copy(at(x + (k - 2) * 34 + random() * 14, far, up + random() * 14 - Math.abs(k - 2) * 7));
      dummy.rotation.set(random(), random(), random());
      dummy.scale.set(34 + random() * 14, 20 + random() * 9 - Math.abs(k - 2) * 4, 20);
      dummy.updateMatrix();
      mesh.setMatrixAt(n++, dummy.matrix);
    }
  }
  mesh.count = n;
  mesh.frustumCulled = false;
  return mesh;
}

export const spread = (y: number): number => y * RULES.fan;

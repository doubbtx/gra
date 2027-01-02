import * as THREE from 'three';
import { Sheet } from '../../rally/ui/sheet.ts';
import { paintLast } from '../../ui/kit.ts';
import { LOOK, type Mood, PLACE_LONG, PLACES, type Place } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { gateModel, limitModel, PROPS, type PropKey } from './models.ts';
import { aside, BACK, hash, LANE, OUT, type Road } from './road.ts';

const CHUNK = 40;
/** Metr trasy, na którym stoi brama startowa. */
const GATE = 24;
/** Ile metrów za kamerą i przed nią stoi okolica. Za kamerą też, bo widać ją w lusterku. */
const SEEN = { behind: 75, ahead: 215 };
const PAINT = new THREE.MeshLambertMaterial({ vertexColors: true });
const Y = new THREE.Vector3(0, 1, 0);

const props = new Map<PropKey, THREE.BufferGeometry>();
const prop = (key: PropKey): THREE.BufferGeometry => {
  if (!props.has(key)) props.set(key, PROPS[key]());
  return props.get(key)!;
};

/** Skleja wiele ustawionych brył w jedną, żeby kawałek okolicy był jednym rysowaniem. */
class Heap {
  private readonly list: { geometry: THREE.BufferGeometry; matrix: THREE.Matrix4 }[] = [];
  add(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4): void {
    this.list.push({ geometry, matrix });
  }
  mesh(): THREE.Mesh {
    const size = this.list.reduce((sum, { geometry }) => sum + geometry.getAttribute('position').count, 0) * 3;
    const [at, paint, normals] = [new Float32Array(size), new Float32Array(size), new Float32Array(size)];
    const turn = new THREE.Matrix3();
    let n = 0;
    for (const { geometry, matrix } of this.list) {
      const from = geometry.getAttribute('position').array as Float32Array;
      const colors = geometry.getAttribute('color').array as Float32Array;
      const facing = geometry.getAttribute('normal').array as Float32Array;
      const m = matrix.elements;
      turn.getNormalMatrix(matrix);
      const t = turn.elements;
      const mirrored = matrix.determinant() < 0;
      for (let v = 0; v < from.length / 3; v++) {
        // Lustrzane odbicie odwraca ścianki, więc drugi i trzeci wierzchołek zamieniają się miejscami.
        const i = (mirrored ? v - (v % 3) + [0, 2, 1][v % 3]! : v) * 3;
        const [x, y, z] = [from[i]!, from[i + 1]!, from[i + 2]!];
        const [a, b, c] = [facing[i]!, facing[i + 1]!, facing[i + 2]!];
        at[n] = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
        at[n + 1] = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
        at[n + 2] = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!;
        const [nx, ny, nz] = [t[0]! * a + t[3]! * b + t[6]! * c, t[1]! * a + t[4]! * b + t[7]! * c, t[2]! * a + t[5]! * b + t[8]! * c];
        const long = Math.hypot(nx, ny, nz) || 1;
        normals[n] = nx / long;
        normals[n + 1] = ny / long;
        normals[n + 2] = nz / long;
        paint[n] = colors[i]!;
        paint[n + 1] = colors[i + 1]!;
        paint[n + 2] = colors[i + 2]!;
        n += 3;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(paint, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    const mesh = new THREE.Mesh(geometry, PAINT);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

/** Nasyp z torami i wszystko, co przy nim stoi. Powstaje kawałkami, po jednym na klatkę, więc gra nie staje. */
export class Scenery {
  readonly root = new THREE.Group();
  private readonly chunks = new Map<number, THREE.Group>();
  private readonly road: Road;
  private readonly lanes: number;
  private readonly shift: number;
  private readonly dummy = new THREE.Object3D();

  constructor(road: Road, lanes: number, round: number) {
    this.road = road;
    this.lanes = lanes;
    this.shift = round;
  }

  /** Dobudowuje to, co zaraz będzie widać. Z `all` buduje od razu wszystko w zasięgu wzroku. */
  near(s: number, all = false): void {
    const first = Math.ceil(-BACK / CHUNK);
    const last = Math.floor((this.road.length - 2) / CHUNK) - 1;
    const from = Math.max(first, Math.floor((s - SEEN.behind) / CHUNK));
    const to = Math.min(last, Math.floor((s + SEEN.ahead) / CHUNK));
    for (const [n, chunk] of this.chunks) chunk.visible = n >= from && n <= to;
    for (let n = from; n <= Math.min(last, to + 1); n++) {
      if (this.chunks.has(n)) continue;
      const chunk = this.build(n * CHUNK, (n + 1) * CHUNK);
      this.chunks.set(n, chunk);
      this.root.add(chunk);
      if (!all) return;
    }
  }
  dispose(): void {
    this.root.traverse((o) => o instanceof THREE.Mesh && o.userData.own && (o.geometry as THREE.BufferGeometry).dispose());
  }

  private placeAt(s: number): Place {
    return PLACES[(Math.floor((s + BACK) / PLACE_LONG) + this.shift) % PLACES.length]!;
  }
  private matrix(s: number, side: number, high: number, yaw = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
    this.road.place(this.dummy, s, side, high, yaw);
    this.dummy.scale.set(sx, sy, sz);
    this.dummy.updateMatrix();
    return this.dummy.matrix.clone();
  }
  private upright(at: THREE.Vector3, yaw: number, size: number, tall = size): THREE.Matrix4 {
    return new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromAxisAngle(Y, yaw), new THREE.Vector3(size, tall, size));
  }

  private build(from: number, to: number): THREE.Group {
    const group = new THREE.Group();
    const heap = new Heap();
    group.add(paintLast(this.ground(from, to)));
    this.rails(heap, from, to);
    this.nature(heap, from, to);
    const { track } = this.road;
    for (const bend of track.bends) {
      // Strzałki stoją na zewnętrznej, a tabliczka po obu stronach nasypu.
      for (let s = bend.x + 2; s < bend.x + RULES.bend.long; s += 7) if (s >= from && s < to) heap.add(prop('arrow'), this.matrix(s, -Math.sign(bend.turn) * (this.road.half + 1.6), 0.5, Math.PI - Math.sign(bend.turn) * 0.3, bend.turn > 0 ? -1.15 : 1.15, 1.15, 1.15));
      const at = bend.x - 20;
      if (at >= from && at < to) for (const side of [-1, 1]) group.add(this.road.place(limitModel(bend.sharp, bend.turn), at, side * (this.road.half + 1), 0));
    }
    if (from <= GATE && to > GATE) group.add(this.road.place(gateModel(this.road.half + 0.8, TEXTS.sign), GATE, 0, 0));
    const pile = heap.mesh();
    pile.userData.own = true;
    group.add(pile);
    return group;
  }

  private ground(from: number, to: number): THREE.Mesh {
    const { road, lanes } = this;
    const sheet = new Sheet();
    // Każdy tor ma trzy pasy: podsypkę pod szynami i jaśniejszy brzeg z obu stron.
    const edges = [-road.half];
    for (let i = 0; i < lanes; i++) {
      const at = (i - (lanes - 1) / 2) * LANE;
      edges.push(at - 1.15, at + 1.15);
    }
    edges.push(road.half);
    for (let s = from; s < to; s += 2) {
      const place = this.placeAt(s);
      const bend = road.track.bends.find((b) => s >= b.x - 16 && s < b.x);
      for (let c = 0; c + 1 < edges.length; c++) {
        const [a, b] = [edges[c]!, edges[c + 1]!];
        const under = c % 2 === 1;
        const stripe = bend && under && Math.floor((s - bend.x) / 2) % 2 === 0;
        const paint = stripe ? (bend.sharp ? LOOK.red : LOOK.gold) : under ? LOOK.gravel[1] : hash(s * 1.3 + c) < 0.18 ? place.verge : LOOK.gravel[c % 4 ? 0 : 2];
        sheet.quad(road.at(s, a, 0), road.at(s, b, 0), road.at(s + 2, b, 0), road.at(s + 2, a, 0), paint, 0.96 + hash(s * 13 + c * 7) * 0.07);
      }
      for (const side of [-1, 1] as const) {
        for (let k = 0; k + 1 < OUT.length; k++) {
          const [a, b, c, d] = [road.slope(s, side, k), road.slope(s, side, k + 1), road.slope(s + 2, side, k + 1), road.slope(s + 2, side, k)];
          const noise = hash(s * 1.7 + k * 5 + side);
          const steep = Math.abs(b.y - a.y) / (OUT[k + 1]! - OUT[k]!);
          const paint = steep > 0.9 ? LOOK.rock[noise < 0.5 ? 0 : 1] : k < 2 ? place.verge : k < 4 ? (noise < 0.14 ? place.verge : place.near) : noise < 0.2 ? place.near : place.far;
          sheet.quad(a, b, c, d, paint, 0.94 + noise * 0.1);
        }
      }
    }
    const mesh = sheet.mesh();
    mesh.castShadow = false;
    mesh.userData.own = true;
    return mesh;
  }

  /** Podkłady i szyny, a na rozjazdach także bocznice z wajchą zwrotnicy. */
  private rails(heap: Heap, from: number, to: number): void {
    const { track } = this.road;
    for (let i = 0; i < this.lanes; i++) {
      const at = (i - (this.lanes - 1) / 2) * LANE;
      for (let s = from; s < to; s += 1) {
        heap.add(prop('tie'), this.matrix(s + 0.5, at, 0, (hash(s + i * 31) - 0.5) * 0.08));
        if (s % 2 === 0) heap.add(prop('rail'), this.matrix(s + 1, at, 0, 0, 1, 1, 2.06));
      }
      for (const fork of track.forks) {
        if (fork.x + RULES.fork.long < from || fork.x - 3 >= to) continue;
        for (let s = Math.max(from, fork.x); s < Math.min(to, fork.x + RULES.fork.long); s += 1) {
          const shift = (d: number) => aside(Math.max(0, Math.min(1, d / 7, (RULES.fork.long - d) / 7)));
          const d = s - fork.x;
          const [a, b] = [shift(d), shift(d + 1)];
          if (a > 0.5) heap.add(prop('tie'), this.matrix(s + 0.5, at + (a + b) / 2, 0.01, 0));
          heap.add(prop('rail'), this.matrix(s + 0.5, at + (a + b) / 2, 0.01, -Math.atan(b - a), 1, 1, 1.05));
        }
        const post = fork.x - 2;
        if (post >= from && post < to) heap.add(prop('post'), this.matrix(post, at - 1.42, 0));
      }
    }
  }

  private nature(heap: Heap, from: number, to: number): void {
    const { road } = this;
    for (let s = from; s < to; s++) {
      const place = this.placeAt(s);
      for (const side of [-1, 1] as const) {
        const roll = (n: number) => hash(s * 2.3 + side * 77 + n * 19.1);
        if (s % 30 === (side > 0 ? 4 : 19)) heap.add(prop('pole'), this.upright(road.beside(s, side, 2.6), road.yaw(s), 1));
        if (roll(1) < place.trees * 0.5) {
          const far = (place.built === 'town' ? 22 : 5) + roll(2) * roll(3) * 52;
          const key: PropKey = far < 8 || roll(4) < 0.2 ? 'bush' : roll(4) < 0.28 ? 'stone' : place.trees < 0.5 || roll(5) < 0.25 ? 'oak' : 'pine';
          heap.add(prop(key), this.upright(road.beside(s + 0.5, side, far), roll(6) * 6, 0.8 + roll(7) * 0.7, 0.85 + roll(8) * 0.75));
        }
        if (place.built === 'town' && ((s % 11) + 11) % 11 === (side > 0 ? 2 : 7)) {
          const pick = (['house', 'house2', 'house3'] as const)[Math.floor(hash(s + side) * 3)]!;
          heap.add(prop(pick), this.upright(road.beside(s, side, 9 + hash(s) * 4), road.yaw(s), 1, 0.9 + hash(s * 3) * 0.35));
        }
        if (place.built === 'rocks' && roll(9) < 0.14) heap.add(prop('stone'), this.upright(road.beside(s, side, 6 + roll(10) * 30), s, 1.6 + roll(11) * 2.6));
        if (place.built === 'field' && roll(12) < 0.06) heap.add(prop('stack'), this.upright(road.beside(s, side, 6 + roll(13) * 28), s, 1.2 + roll(14) * 0.5));
      }
    }
  }
}

/** Góry i chmury na horyzoncie. Jadą razem z kamerą, więc nigdy się nie zbliżają. */
export function horizon(mood: Mood): THREE.Group {
  const root = new THREE.Group();
  const sheet = new Sheet();
  const [low, high, snow] = mood.peaks;
  const peak = (turn: number, far: number, wide: number, tall: number, paint: string) => {
    const [x, z] = [Math.sin(turn) * far, -Math.cos(turn) * far];
    const [sx, sz] = [Math.cos(turn) * wide, Math.sin(turn) * wide];
    const top = new THREE.Vector3(x + sx * (hash(turn * 9) - 0.5) * 0.5, tall, z + sz * (hash(turn * 9) - 0.5) * 0.5);
    const [l, r, m] = [new THREE.Vector3(x - sx, -60, z - sz), new THREE.Vector3(x + sx, -60, z + sz), new THREE.Vector3(x * 0.93, -60, z * 0.93)];
    sheet.triangle(l, m, top, paint, 1.05);
    sheet.triangle(m, r, top, paint, 0.9);
    if (tall < 60) return;
    const cap = (p: THREE.Vector3, t: number) => top.clone().lerp(p, t).multiplyScalar(0.998);
    sheet.triangle(cap(l, 0.2), cap(m, 0.27), top.clone().multiplyScalar(0.998), snow, 1);
    sheet.triangle(cap(m, 0.27), cap(r, 0.17), top.clone().multiplyScalar(0.998), snow, 0.9);
  };
  for (let i = 0; i < 20; i++) peak(i * 0.314 + hash(i) * 0.12, 430, 110 + hash(i * 3) * 50, 45 + hash(i * 5) * 60, high);
  for (let i = 0; i < 26; i++) peak(i * 0.242 + hash(i + 40) * 0.1, 380, 75 + hash(i * 7) * 40, 8 + hash(i * 11) * 34, low);
  const mesh = sheet.mesh(false);
  mesh.material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), 42);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 42; i++) {
    const cloud = Math.floor(i / 6);
    const turn = cloud * 0.93 + 0.3;
    const size = 9 + hash(i) * 9;
    dummy.position.set(Math.sin(turn) * 400 + Math.cos(turn) * ((i % 6) - 2.5) * 13, 105 + hash(cloud + 3) * 62 + hash(i * 3) * 5, -Math.cos(turn) * 400 + Math.sin(turn) * ((i % 6) - 2.5) * 13);
    dummy.scale.set(size * 1.3, size * 0.62, size);
    dummy.updateMatrix();
    puffs.setMatrixAt(i, dummy.matrix);
  }
  root.add(mesh, puffs);
  root.traverse((o) => ((o.frustumCulled = false), (o.renderOrder = 3)));
  return root;
}
export function skyOf(mood: Mood): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const fade = ctx.createLinearGradient(0, 0, 0, 256);
  fade.addColorStop(0, mood.top);
  fade.addColorStop(0.3, mood.middle);
  fade.addColorStop(0.5, mood.haze);
  fade.addColorStop(1, mood.haze);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 4, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

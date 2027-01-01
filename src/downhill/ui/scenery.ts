import * as THREE from 'three';
import { paintLast } from '../../ui/kit.ts';
import { Sheet } from '../../rally/ui/sheet.ts';
import { LOOK, MOODS, type Mood, type Place } from '../data/look.ts';
import type { Thing } from '../sim/track.ts';
import { baleGeometry, barModel, boardModel, crateModel, gateModel, PROPS, type PropKey, rampModel, rockGeometry } from './models.ts';
import { hash, OUT, type Road } from './road.ts';

const CHUNK = 50;
/** Ile metrów za kamerą i przed nią stoi okolica. */
const SEEN = { behind: 30, ahead: 270 };
const PAINT = new THREE.MeshLambertMaterial({ vertexColors: true });
const GLOW = new THREE.MeshBasicMaterial({ color: '#ffe9a8' });
const Y = new THREE.Vector3(0, 1, 0);

const props = new Map<PropKey, THREE.BufferGeometry>();
const prop = (key: PropKey): THREE.BufferGeometry => {
  if (!props.has(key)) props.set(key, PROPS[key]());
  return props.get(key)!;
};
const shared = { bale: null as THREE.BufferGeometry | null, rock: null as THREE.BufferGeometry | null, crate: null as THREE.Group | null };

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

/** Droga, zbocza i wszystko, co na nich stoi. Powstaje kawałkami, po jednym na klatkę, więc gra nie staje. */
export class Scenery {
  readonly root = new THREE.Group();
  private readonly chunks: (THREE.Group | undefined)[] = [];
  /** Siano i petardy, które znikają, gdy ktoś w nie wjedzie. */
  private readonly loose = new Map<number, THREE.Object3D>();
  private readonly road: Road;
  private readonly dummy = new THREE.Object3D();

  constructor(road: Road) {
    this.road = road;
  }

  /** Dobudowuje to, co zaraz będzie widać. Z `all` buduje od razu wszystko w zasięgu wzroku. */
  near(y: number, all = false): void {
    const last = Math.floor((this.road.track.bend.length - 2) / CHUNK);
    const from = Math.max(0, Math.floor((y - SEEN.behind) / CHUNK));
    const to = Math.min(last, Math.floor((y + SEEN.ahead) / CHUNK));
    for (let n = 0; n <= last; n++) if (this.chunks[n]) this.chunks[n]!.visible = n >= from && n <= to;
    for (let n = from; n <= Math.min(last, to + 1); n++) {
      if (this.chunks[n]) continue;
      this.root.add((this.chunks[n] = this.build(n * CHUNK, Math.min((n + 1) * CHUNK, this.road.track.bend.length - 1))));
      if (!all) return;
    }
  }
  sync(gone: readonly number[]): void {
    for (const [id, object] of this.loose) object.visible = !gone.includes(id);
  }
  dispose(): void {
    this.root.traverse((o) => o instanceof THREE.Mesh && o.userData.own && (o.geometry as THREE.BufferGeometry).dispose());
  }

  private matrix(y: number, x: number, z: number, yaw = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
    this.road.place(this.dummy, y, x, z, yaw);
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
    const ground = this.ground(from, to);
    group.add(paintLast(ground));
    this.edges(heap, from, to);
    this.nature(heap, from, to);
    const { track } = this.road;
    for (const it of track.things) if (it.y >= from && it.y < to) this.thing(group, heap, it);
    for (const it of track.things) if (it.kind === 'wall' && it.y + it.long > from && it.y < to) this.island(group, heap, it, from, to);
    for (const part of track.parts) if (part.key === 'tunnel' && part.from < to && part.to > from) this.tunnel(group, part.from + 14, part.to - 12, from, to);
    for (const [y, text, back, front] of [[20, 'NA PEŁNEJ PETARDZIE', LOOK.red, LOOK.white], [track.length, 'META', LOOK.gold, LOOK.ink]] as const) {
      if (y < from || y >= to) continue;
      const gate = gateModel(this.road.half(y) + 1.1, text, back, front);
      this.road.place(gate, y, 0, 0);
      group.add(gate);
    }
    if (track.length + 74 >= from && track.length + 74 < to) for (let i = 0; i < 24; i++) heap.add(bale(), this.matrix(track.length + 74 + (i >> 3) * 1.6, ((i % 8) - 3.5) * 2.3, (i >> 3) * 0.5, 0, 1.25));
    const pile = heap.mesh();
    pile.userData.own = true;
    group.add(pile);
    return group;
  }

  private ground(from: number, to: number): THREE.Mesh {
    const { road } = this;
    const { track } = road;
    const sheet = new Sheet();
    const holes = track.things.filter((it) => it.kind === 'gap');
    const checks = [18, track.length - 0.5];
    const columns = 12;
    for (let i = from; i < to; i++) {
      const place = road.places[i]!;
      const [near, far] = [road.half(i), road.half(i + 1)];
      const hole = holes.find((it) => i >= it.y && i < it.y + it.long);
      const spot = (y: number, x: number, z = 0) => road.at(y, x, z);
      const strip = (a: number, b: number, paint: string, shade: number) => b - a > 0.01 && sheet.quad(spot(i, a * near), spot(i, b * near), spot(i + 1, b * far), spot(i + 1, a * far), paint, shade);
      const check = checks.find((y) => i >= y && i < y + 3);
      for (let c = 0; c < columns; c++) {
        const [a, b] = [-1 + (2 * c) / columns, -1 + (2 * (c + 1)) / columns];
        const rut = c === 3 || c === 8;
        const edge = c === 0 || c === columns - 1;
        const paint = check !== undefined ? ((c + i) % 2 ? LOOK.ink : LOOK.white) : edge && hash(i * 3 + c) < 0.55 ? place.verge : place.road[rut ? 1 : 0];
        const shade = (rut ? 0.94 : 1) * (0.96 + hash(i * 13 + c * 7) * 0.07);
        if (!hole) {
          strip(a, b, paint, shade);
          continue;
        }
        const [l, r] = [(hole.x - hole.w) / near, (hole.x + hole.w) / near];
        strip(a, Math.min(b, l), paint, shade);
        strip(Math.max(a, r), b, paint, shade);
      }
      for (const side of [-1, 1] as const) {
        for (let k = 0; k + 1 < OUT.length; k++) {
          const [a, b, c, d] = [road.slope(i, side, k), road.slope(i, side, k + 1), road.slope(i + 1, side, k + 1), road.slope(i + 1, side, k)];
          const steep = Math.abs(b.y - a.y) / (OUT[k + 1]! - OUT[k]!);
          const wall = steep > 1.05 || Math.abs(c.y - b.y) > 6;
          const noise = hash(i * 1.7 + k * 5 + side);
          const paint = wall ? (noise < 0.5 ? place.rock : LOOK.rock[1]) : k < 2 ? place.verge : k < 5 ? (noise < 0.14 ? place.verge : place.near) : noise < 0.2 ? place.near : place.far;
          sheet.quad(a, b, c, d, paint, 0.94 + noise * 0.1);
        }
      }
    }
    for (const it of holes) if (it.y >= from && it.y < to) this.pit(sheet, it);
    const mesh = sheet.mesh();
    mesh.castShadow = false;
    mesh.userData.own = true;
    return mesh;
  }

  /** Ściany dziury. Pod zerwanym mostem widać dno doliny, a dziura na skrócie ma własne. */
  private pit(sheet: Sheet, it: Thing): void {
    const { road } = this;
    const whole = it.w > 4;
    const deep = whole ? -24 : -7;
    const [l, r] = [it.x - it.w, it.x + it.w];
    const face = (a: readonly [number, number], b: readonly [number, number], paint: string, shade: number) => {
      const [p, q] = [road.at(a[0], a[1], 0), road.at(b[0], b[1], 0)];
      sheet.quad(p, q, road.at(b[0], b[1], deep), road.at(a[0], a[1], deep), paint, shade);
    };
    const [y0, y1] = [it.y, it.y + it.long];
    for (let c = 0; c < 6; c++) {
      const [a, b] = [l + ((r - l) * c) / 6, l + ((r - l) * (c + 1)) / 6];
      face([y0, a], [y0, b], LOOK.soil, 0.8 + hash(c) * 0.3);
      face([y1, a], [y1, b], LOOK.soil, 1 + hash(c + 9) * 0.3);
    }
    if (whole) return;
    for (let y = y0; y < y1; y++) for (const x of [l, r]) face([y, x], [y + 1, x], LOOK.soil, 0.8 + hash(y + x) * 0.3);
    sheet.quad(road.at(y0, l, deep), road.at(y0, r, deep), road.at(y1, r, deep), road.at(y1, l, deep), LOOK.pit);
  }

  /** Płoty, kamienie nad przepaścią i strzałki na ostrych zakrętach. */
  private edges(heap: Heap, from: number, to: number): void {
    const { road } = this;
    const { track } = road;
    const near = (y: number, kind: Thing['kind'], far: number) => track.things.some((it) => it.kind === kind && y > it.y - far && y < it.y + (kind === 'gap' ? (it.w > 4 ? it.long : -99) : 0) + far);
    const inside = (y: number) => track.parts.some((p) => p.key === 'tunnel' && y > p.from + 10 && y < p.to - 10);
    const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
    for (let y = from - (from % 4); y < to; y += 4) {
      if (y < from || y > track.length + 70) continue;
      for (const side of [-1, 1] as const) {
        if (near(y, 'gap', 2) || near(y + 4, 'gap', 2)) continue;
        if (track.open[y] === side) {
          for (let i = 0; i < 4; i++) heap.add(prop((y + i) % 2 ? 'kerb' : 'kerb2'), this.matrix(y + i + 0.5, side * (road.half(y + i) - 0.15), 0));
          continue;
        }
        if (near(y + 2, 'train', 6) || inside(y)) continue;
        const gate = track.things.some((it) => it.kind === 'side' && Math.sign(it.x) === side && Math.abs(it.y - y - 2) < 3);
        road.at(y, side * (road.half(y) + 0.35), 0, a);
        road.at(y + 4, side * (road.half(y + 4) + 0.35), 0, b);
        heap.add(prop('post'), this.matrix(y, side * (road.half(y) + 0.35), 0));
        if (gate) continue;
        const long = a.distanceTo(b);
        heap.add(prop('rail'), new THREE.Matrix4().lookAt(b, a, Y).setPosition(a.clone().lerp(b, 0.5)).scale(new THREE.Vector3(1, 1, long)));
      }
    }
    for (let y = Math.ceil(from / 9) * 9; y < to; y += 9) {
      const bend = track.bend[y] ?? 0;
      if (Math.abs(bend) < 1 / 85 || inside(y)) continue;
      const side = bend > 0 ? -1 : 1;
      heap.add(prop('arrow'), this.matrix(y, side * (road.half(y) + 1.5), 0.2, Math.PI + side * 0.35, bend > 0 ? -1.1 : 1.1, 1.1, 1.1));
    }
  }

  private nature(heap: Heap, from: number, to: number): void {
    const { road } = this;
    const { track } = road;
    const clear = (y: number, far: number) => track.things.some((it) => (it.kind === 'train' && Math.abs(it.y - y) < 12) || (it.kind === 'gap' && it.w > 4 && y > it.y - 2 && y < it.y + it.long + 2) || (it.kind === 'side' && far < 14 && Math.abs(it.y - y) < 9));
    for (let y = from; y < to; y++) {
      const place = road.places[y]!;
      for (const side of [-1, 1] as const) {
        const roll = (n: number) => hash(y * 2.3 + side * 77 + n * 19.1);
        if (roll(1) < place.trees * 0.62) {
          const far = (place.built === 'town' ? 18 : 3.4) + roll(2) * roll(3) * 56;
          const { at, steep } = road.beside(y + 0.5, side, far);
          if (steep < 1.1 && !clear(y, far)) {
            const key: PropKey = far < 6 || roll(4) < 0.2 ? 'bush' : roll(4) < 0.3 ? 'stone' : place.trees < 0.5 || roll(5) < 0.25 ? 'oak' : 'pine';
            heap.add(prop(key), this.upright(at, roll(6) * 6, 0.8 + roll(7) * 0.7, 0.85 + roll(8) * 0.75));
          }
        }
        this.built(heap, place, y, side, clear);
      }
    }
  }
  private built(heap: Heap, place: Place, y: number, side: -1 | 1, clear: (y: number, far: number) => boolean): void {
    const { road } = this;
    const turn = road.yaw(y);
    if (place.built === 'town' && y % 9 === (side > 0 ? 2 : 6) && !clear(y, 5)) {
      const pick = (['house', 'house2', 'house3'] as const)[Math.floor(hash(y + side) * 3)]!;
      heap.add(prop(pick), this.upright(road.beside(y, side, 5.4 + hash(y) * 1.2).at, turn, 1, 0.9 + hash(y * 3) * 0.35));
      if (hash(y * 5) < 0.45) heap.add(prop('stall'), this.upright(road.beside(y + 4, side, 1.7).at, turn + side * Math.PI / 2, 1));
      else heap.add(prop('lamp'), this.upright(road.beside(y + 4, side, 1.1).at, turn, 1));
    }
    if (place.built === 'tents' && y % 15 === 4 && !clear(y, 9)) {
      const { at, steep } = road.beside(y, side, 8 + hash(y) * 5);
      if (steep < 0.6) heap.add(prop('tent'), this.upright(at, turn - side * (Math.PI / 2 + 0.75), 0.95));
    }
    if (place.built === 'rocks' && hash(y * 7 + side) < 0.16) {
      const { at, steep } = road.beside(y, side, 5 + hash(y * 3) * 30);
      if (steep < 2) heap.add(prop('stone'), this.upright(at, y, 1.6 + hash(y * 9) * 2.6));
    }
    if (place.trees < 0.5 && !place.built && hash(y * 11 + side * 3) < 0.05 && !clear(y, 9)) {
      const { at, steep } = road.beside(y, side, 6 + hash(y * 3) * 30);
      if (steep < 0.7) heap.add(prop('stack'), this.upright(at, y, 1.2 + hash(y) * 0.5));
    }
  }

  private thing(group: THREE.Group, heap: Heap, it: Thing): void {
    const { road } = this;
    const stand = (object: THREE.Object3D, yaw = 0, z = 0) => group.add(road.place(object, it.y, it.x, z, yaw));
    if (it.kind === 'rock') heap.add((shared.rock ??= rockGeometry()), this.matrix(it.y, it.x, 0, it.id, 1.08, 1.25, 1.08));
    if (it.kind === 'bar') heap.add(barModel(it.w * 2).geometry as THREE.BufferGeometry, this.matrix(it.y, it.x, 0));
    if (it.kind === 'ramp') heap.add(rampModel(it.w, it.up).geometry as THREE.BufferGeometry, this.matrix(it.y, it.x, 0));
    if (it.kind === 'plank') {
      // Kładka z desek w poprzek, na dwóch belkach.
      for (let y = 0; y < it.long + 1.5; y += 0.62) heap.add(prop('tie'), this.matrix(it.y - 0.6 + y, it.x, -0.08, hash(y) * 0.1 - 0.05, (it.w * 2) / 2.4, 1, 1.75));
    }
    if (it.kind === 'gap') for (let x = it.x - it.w + 0.3; x < it.x + it.w; x += 1.1) for (const y of [it.y + 0.35, it.y + it.long - 0.35]) heap.add(prop('beam'), this.matrix(y, x, hash(x + y) * 0.25, hash(x) * 0.3, 1, 1.4 + hash(x * 3) * 2, 1));
    if (it.kind === 'side') heap.add(prop('chute'), this.matrix(it.y, Math.sign(it.x) * (road.half(it.y) + 0.3), 0, Math.sign(it.x) * 0.95));
    if (it.kind === 'train') {
      for (let x = -62; x <= 62; x += 1.3) heap.add(prop('tie'), this.matrix(it.y, x, 0, Math.PI / 2));
      for (let x = -62; x <= 62; x += 2) heap.add(prop('track'), this.matrix(it.y, x, 0, Math.PI / 2, 1, 1, 2));
    }
    if (it.kind === 'bale') {
      const mesh = new THREE.Mesh(bale(), PAINT);
      mesh.castShadow = mesh.receiveShadow = true;
      stand(mesh, hash(it.id) * 0.9 - 0.45);
      this.loose.set(it.id, mesh);
    }
    if (it.kind === 'crate') {
      const crate = (shared.crate ??= crateModel()).clone();
      stand(crate);
      crate.scale.setScalar(1.15);
      this.loose.set(it.id, crate);
    }
  }

  /** Pas ziemi z workami między dwiema drogami, a przed nim tablice. */
  private island(group: THREE.Group, heap: Heap, it: Thing, from: number, to: number): void {
    const { road } = this;
    const { short } = road.track.forks.find((f) => f.from === it.y)!;
    for (let y = Math.max(from, it.y); y < Math.min(to, it.y + it.long); y += 1) {
      for (const s of [-1, 1]) for (let row = 0; row < 2; row++) heap.add(prop('sandbag'), this.matrix(y + row * 0.5, it.x + s * (it.w - 0.35), row * 0.36, Math.PI / 2 + hash(y + s) * 0.3 - 0.15, 1.1, 1.1, 1.1));
      if (Math.round(y) % 2 === 0) heap.add(prop(hash(y) < 0.6 ? 'bush' : 'stone'), this.matrix(y, it.x, 0.1, y, 0.6 + hash(y * 3) * 0.3));
    }
    if (it.y < from || it.y >= to) return;
    for (const side of [-1, 1]) {
      const quick = side === short;
      const board = boardModel(quick ? (side < 0 ? '◀ SKRÓT' : 'SKRÓT ▶') : side < 0 ? '◀ DOOKOŁA' : 'DOOKOŁA ▶', quick ? LOOK.gold : LOOK.white, LOOK.ink);
      road.place(board, it.y + 1, it.x + side * 1.45, 0.5, side * -0.15);
      board.scale.setScalar(0.86);
      group.add(board);
    }
  }

  private tunnel(group: THREE.Group, start: number, end: number, from: number, to: number): void {
    const { road } = this;
    const sheet = new Sheet();
    const lamps: THREE.Vector3[] = [];
    const arch = (y: number, wider = 0, higher = 0) => {
      const w = road.half(y) + 0.5;
      return [[-1, 0], [-1, 3.8], [-0.72, 6.1], [0, 7.3], [0.72, 6.1], [1, 3.8], [1, 0]].map(([x, z], i) => road.at(y, x! * (w + wider), i % 6 ? z! + higher : wider ? -1 : 0));
    };
    for (let y = Math.max(from, start); y < Math.min(to, end); y++) {
      const [a, b] = [arch(y), arch(y + 1)];
      const [c, d] = [arch(y, 7, 5), arch(y + 1, 7, 5)];
      for (let i = 0; i < 6; i++) {
        sheet.quad(a[i]!, a[i + 1]!, b[i + 1]!, b[i]!, y % 6 < 1 ? LOOK.wood[0] : '#8d8784', 1 + hash(y + i * 3) * 0.16);
        sheet.quad(c[i]!, c[i + 1]!, d[i + 1]!, d[i]!, road.places[y]!.far, 0.9 + hash(y * 3 + i) * 0.14);
      }
      if (y % 10 === 0) lamps.push(road.at(y, 0, 6.95));
    }
    for (const y of [start, end]) {
      if (y < from || y >= to) continue;
      const [a, b] = [arch(y), arch(y, 7, 5)];
      for (let i = 0; i < 6; i++) sheet.quad(a[i]!, a[i + 1]!, b[i + 1]!, b[i]!, LOOK.rock[i % 3]!, 0.95);
    }
    const mesh = sheet.mesh();
    mesh.castShadow = true;
    mesh.userData.own = true;
    group.add(mesh);
    for (const at of lamps) {
      const lamp = new THREE.Mesh(LAMP, GLOW);
      lamp.position.copy(at);
      group.add(lamp);
    }
  }
}
const LAMP = new THREE.SphereGeometry(0.28, 8, 6);
const bale = (): THREE.BufferGeometry => (shared.bale ??= baleGeometry());

/** Góry i chmury na horyzoncie. Jadą razem z kamerą, więc nigdy się nie zbliżają. */
export function horizon(mood: Mood): THREE.Group {
  const root = new THREE.Group();
  const sheet = new Sheet();
  const [low, high, snow] = mood.peaks;
  const peak = (turn: number, far: number, wide: number, tall: number, paint: string) => {
    const [x, z] = [Math.sin(turn) * far, -Math.cos(turn) * far];
    const [sx, sz] = [Math.cos(turn) * wide, Math.sin(turn) * wide];
    const top = new THREE.Vector3(x + sx * (hash(turn * 9) - 0.5) * 0.5, tall, z + sz * (hash(turn * 9) - 0.5) * 0.5);
    const [l, r, m] = [new THREE.Vector3(x - sx, -130, z - sz), new THREE.Vector3(x + sx, -130, z + sz), new THREE.Vector3(x * 0.93, -130, z * 0.93)];
    sheet.triangle(l, m, top, paint, 1.05);
    sheet.triangle(m, r, top, paint, 0.9);
    if (tall < 60) return;
    const cap = (p: THREE.Vector3, t: number) => top.clone().lerp(p, t).multiplyScalar(0.998);
    sheet.triangle(cap(l, 0.2), cap(m, 0.27), top.clone().multiplyScalar(0.998), snow, 1);
    sheet.triangle(cap(m, 0.27), cap(r, 0.17), top.clone().multiplyScalar(0.998), snow, 0.9);
  };
  for (let i = 0; i < 20; i++) peak(i * 0.314 + hash(i) * 0.12, 430, 110 + hash(i * 3) * 50, 55 + hash(i * 5) * 75, high);
  for (let i = 0; i < 26; i++) peak(i * 0.242 + hash(i + 40) * 0.1, 380, 75 + hash(i * 7) * 40, -12 + hash(i * 11) * 50, low);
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
export const moodOf = (race: number): Mood => MOODS[race % MOODS.length]!;

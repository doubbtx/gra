import * as THREE from 'three';
import { bake, ball, box, group, limb, paintLast, put, sign, slab, tube } from '../../ui/kit.ts';
import { CHUNK, edgeOf, fullMask, LOT, townOf, type Building, type Kind } from '../data/town.ts';
import { bitOf, chunkAt } from '../sim/town.ts';
import type { HeroesState } from '../sim/types.ts';

const { wide: W, tall: T } = CHUNK;
const INK = '#2a2430';
const dummy = new THREE.Object3D();
const color = new THREE.Color();

/** Kolory ścian, po pięć na rodzaj budynku. Płaskie i mocne, jak w kreskówce. */
const WALLS: Record<Kind, readonly string[]> = {
  block: ['#f2b9a0', '#a9d6e6', '#f6de8d', '#c3dfa8', '#e6c5e4'],
  house: ['#e58a5c', '#f0c35a', '#7fb7a5', '#d9707a', '#f3e2c0'],
  barracks: ['#e9dfb4', '#dfd7a6', '#ece3c2', '#e3d9ae', '#e9dfb4'],
  staff: ['#f7efe0', '#f4e6cf', '#f7efe0', '#efe4d2', '#f7efe0'],
  tower: ['#c9604a', '#c9604a', '#b8553f', '#d06a50', '#c9604a'],
  canteen: ['#8fc4b4', '#f0b77a', '#8fc4b4', '#d8a0b0', '#f0b77a'],
  statue: ['#cfc8c4', '#cfc8c4', '#cfc8c4', '#cfc8c4', '#cfc8c4'],
};
/** Tapety, które widać dopiero po wyrwaniu ściany. */
const ROOMS = ['#ffd98a', '#9fd8c8', '#f6a6a0', '#c7b4ee', '#b8dc8e', '#8fc6ee'];

/** Ściana w układzie: środek dołu klocka w zerze, patrzy w +z i stoi na brzegu. */
const wallPart = (depth: number, thick: number) => put(box(W, T, thick, '#ffffff'), 0, T / 2, depth);
const pane = (x: number, y: number, w: number, h: number, frame = '#fffaf0', glass = '#4a6a8f') => group(
  put(box(w + 0.44, h + 0.44, 0.16, INK), x, y, 3.02),
  put(box(w + 0.24, h + 0.24, 0.22, frame), x, y, 3.04),
  put(box(w, h, 0.26, glass), x, y, 3.06),
  put(box(w * 0.3, h * 0.9, 0.28, '#7fa6c8'), x - w * 0.22, y, 3.06),
  put(box(0.09, h, 0.3, frame), x, y, 3.06),
);
/** Ciemne brzegi klocka zamiast kreski tuszem. */
const edges = (tone = INK) => group(put(box(W + 0.1, 0.16, 0.18, tone), 0, 0.08, 3.02));

/** Dokładki do ściany: okna, drzwi i ozdoby. Osobno parter i piętra. */
function detail(kind: Kind, ground: boolean): THREE.Object3D {
  const g = group(edges());
  if (kind === 'block') {
    if (ground) g.add(put(box(2.1, 3.3, 0.24, INK), -1.4, 1.65, 3.03), put(box(1.7, 3, 0.3, '#7a4a3a'), -1.4, 1.5, 3.05), put(box(2.8, 0.22, 1.1, '#b9b2b0'), -1.4, 3.5, 3.5), pane(1.6, 2.7, 1.5, 1.6));
    else g.add(pane(-1.5, 2.7, 1.7, 1.9), pane(1.6, 2.7, 1.5, 1.9), put(box(2.6, 1.15, 0.9, '#fffaf0'), -1.5, 1, 3.5), put(box(2.75, 0.14, 1, INK), -1.5, 1.6, 3.5));
  }
  if (kind === 'house') {
    if (ground) g.add(pane(-1.45, 2, 2.3, 2.3, '#5a3a2c', '#f6d98a'), put(slab((s) => { s.moveTo(-1.6, 0); s.lineTo(1.6, 0); s.lineTo(1.4, 0.8); s.lineTo(-1.4, 0.8); }, 0.9, 0, '#d8303c'), -1.45, 3.4, 3.4), put(box(1.7, 3.2, 0.24, INK), 1.6, 1.6, 3.03), put(box(1.35, 2.95, 0.3, '#3f6b58'), 1.6, 1.47, 3.05));
    else for (const x of [-1.45, 1.45]) g.add(pane(x, 2.6, 1.2, 2.3), ...[-1, 1].map((s) => put(box(0.55, 2.5, 0.2, '#3f6b58'), x + s * 1.02, 2.6, 3.06)));
    g.add(put(box(W + 0.24, 0.34, 0.5, '#fffaf0'), 0, T - 0.2, 3.1));
  }
  if (kind === 'barracks') {
    g.add(put(box(W, ground ? 2 : 0.5, 0.14, '#6f8a56'), 0, ground ? 1 : 0.25, 3.02));
    for (const x of [-1.6, 1.6]) {
      g.add(pane(x, 3, 1.7, 1.7, '#d8d0b0', '#5a7050'));
      for (let i = -1; i <= 1; i++) g.add(put(box(0.08, 1.9, 0.1, INK), x + i * 0.5, 3, 3.26));
    }
  }
  if (kind === 'staff') {
    g.add(pane(0, 2.6, 2.2, 2.7, '#e0b84a', '#39567f'));
    for (const x of [-2.5, 2.5]) g.add(put(tube(0.36, 0.42, T, '#fffaf0', 'matte', 8), x, T / 2, 3.2), put(box(1, 0.3, 0.9, '#e0b84a'), x, T - 0.2, 3.2));
  }
  if (kind === 'tower') {
    g.add(pane(0, 2.7, 0.9, 1.3, '#f0dcc0'));
    for (let i = 0; i < 5; i++) g.add(put(box(1 + (i % 2) * 0.4, 0.16, 0.1, '#9a4431'), -2 + ((i * 1.7) % 4.2), 0.8 + i * 0.85, 3.03));
  }
  if (kind === 'canteen') g.add(pane(0, 1.9, 4.6, 2.3, '#fffaf0', '#f6d98a'), ...Array.from({ length: 6 }, (_, i) => put(box(1, 0.14, 1.5, i % 2 ? '#fffaf0' : '#d8303c'), -2.5 + i, 3.5, 3.7, 0.35)));
  return g;
}

/** Podłoga i meble. Widać je, gdy zniknie ściana albo piętro wyżej. */
const ROOM_STUFF = [
  () => group(put(box(2, 0.6, 3.2, '#7a4a3a'), -1.3, 0.55, -0.6), put(box(1.9, 0.35, 3, '#fdf6ea'), -1.3, 1, -0.6), put(box(1.9, 0.38, 1.8, '#d8303c'), -1.3, 1.03, 0.1)),
  () => group(put(tube(1.1, 1.1, 0.16, '#b5763c', 'matte', 10), 0.6, 1.4, 0.2), put(tube(0.14, 0.4, 1.3, '#7a4a2c', 'matte', 6), 0.6, 0.7, 0.2), put(box(0.8, 0.8, 0.8, '#3f7fd0'), -1.2, 0.6, 0.4), put(ball(0.3, '#fdf6ea', 'matte', [1, 0.6, 1]), 0.6, 1.6, 0.2)),
  () => group(put(tube(0.7, 0.5, 0.9, '#fbfbff', 'matte', 9), 0.2, 0.65, 0), put(box(1.2, 1.3, 0.5, '#fbfbff'), 0.2, 1.4, -0.8), put(limbless(), 1.4, 0.4, 0.3)),
  () => group(put(box(2, 3, 1, '#8a5a34'), -1, 1.6, -1.6), put(box(0.12, 2.6, 0.1, INK), -1, 1.6, -1.05), put(box(1.6, 1.1, 0.7, '#3a3540'), 1.6, 1, 0.8), put(box(1.2, 0.8, 0.1, '#9fd8f0'), 1.6, 1.1, 1.18)),
];
function limbless(): THREE.Object3D {
  return tube(0.22, 0.22, 0.4, '#fdf6ea', 'matte', 8);
}

/** Dach klocka z najwyższego piętra. Kamienica ma ćwiartkę dachu, resztę robi obrót. */
function roof(kind: Kind): THREE.Object3D {
  if (kind === 'house') {
    // Cztery takie rogi składają się w namiot nad domem dwa na dwa.
    const shape = new THREE.BufferGeometry();
    const [o, a, b, top] = [[3.4, 0, 3.4], [-3, 0, 3.4], [3.4, 0, -3], [-3, 5, -3]] as const;
    shape.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...o, ...top, ...o, ...b, ...top], 3));
    const mesh = new THREE.Mesh(shape);
    mesh.userData = { color: '#b8402f', finish: 'matte' };
    return group(mesh, put(box(6.6, 0.3, 0.3, INK), 0.1, 0, 3.4), put(box(0.3, 0.3, 6.6, INK), 3.4, 0, 0.1), put(box(1, 2.6, 1, '#c9604a'), 1, 2.3, 1), put(box(1.2, 0.3, 1.2, INK), 1, 3.6, 1));
  }
  const flat = group(put(box(W, 0.3, W, kind === 'staff' ? '#e0b84a' : '#6b6470'), 0, 0.15, 0));
  if (kind === 'block') flat.add(put(box(1.5, 1.2, 1.5, '#b9b2b0'), 0.8, 0.8, -0.6), limb([-1.6, 0.2, 1], [-1.6, 3, 1], 0.06, INK), limb([-2.3, 2.5, 1], [-0.9, 2.5, 1], 0.05, INK), limb([-2.1, 2, 1], [-1.1, 2, 1], 0.05, INK));
  if (kind === 'tower') flat.add(put(tube(4.6, 4.2, 4.4, '#e8dcc8', 'matte', 12), 0, 2.4, 0), put(tube(4.75, 4.75, 0.4, INK, 'matte', 12), 0, 0.5, 0), put(tube(0.2, 5, 2.4, '#3f6b8a', 'matte', 12), 0, 5.7, 0));
  return flat;
}

/** Murek na brzegu płaskiego dachu. */
const parapet = () => group(put(box(W + 0.2, 0.8, 0.4, '#fffaf0'), 0, 0.4, 2.95), put(box(W + 0.24, 0.14, 0.44, INK), 0, 0.84, 2.95));

type Bunch = { mesh: THREE.InstancedMesh; count: number };
const DEBRIS = 260;
/** Najwięcej sztuk jednej części domów i gruzu. Duże miasto ma dwa razy tyle działek. */
const MOST = 1600;
const RUBBLE = 840;
type Bit = { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Vector3; spin: THREE.Vector3; size: number; color: string; life: number };

/** Miasteczko: ściany, wnętrza i dachy z klocków, które jeszcze stoją, oraz gruz z tych, które już nie. */
export class TownView {
  readonly root = new THREE.Group();
  private readonly bunches = new Map<string, Bunch>();
  private readonly rubble: THREE.InstancedMesh;
  private readonly debris: THREE.InstancedMesh;
  private readonly bits: Bit[] = [];
  private readonly statue: THREE.Object3D;
  /** Ulice i wszystko, co jest za miastem, osobno dla zwykłego i dla dużego miasta. */
  private readonly grounds = new Map<number, THREE.Group>();
  private yards = new THREE.Group();
  private pots: { root: THREE.Object3D; soup: THREE.Object3D }[] = [];
  private masks: number[] = [];
  private seed = -1;
  /** Korony drzew w mieście: środek na ziemi i wielkość. */
  private crowns: { x: number; z: number; size: number }[] = [];
  /** Wołane dla każdego zburzonego klocka: miejsce i kolor. */
  onFall: (spot: THREE.Vector3, paint: string) => void = () => {};

  constructor() {
    this.root.add(this.yards);
    this.rubble = this.instanced(new THREE.DodecahedronGeometry(1, 0), RUBBLE);
    this.debris = this.instanced(new THREE.BoxGeometry(1, 0.7, 0.45), DEBRIS);
    this.statue = monument();
    this.root.add(this.statue);
  }

  private instanced(geometry: THREE.BufferGeometry, count: number, material: THREE.Material = new THREE.MeshLambertMaterial({ flatShading: true })): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.setColorAt(0, color.set('#ffffff'));
    mesh.count = 0;
    this.root.add(mesh);
    return mesh;
  }

  /** Jedna sztuka klocka danego rodzaju w tym miejscu. Bryłę robi się raz, przy pierwszym użyciu. */
  private place(name: string, make: () => THREE.Object3D, x: number, y: number, z: number, turn: number, paint = '#ffffff'): void {
    let bunch = this.bunches.get(name);
    if (!bunch) {
      const baked = bake(make(), { vary: 0.015, only: 'matte' }).children[0] as THREE.Mesh;
      bunch = { mesh: this.instanced(baked.geometry, MOST, new THREE.MeshLambertMaterial({ vertexColors: true, side: name === 'roof-house' ? THREE.DoubleSide : THREE.FrontSide })), count: 0 };
      this.bunches.set(name, bunch);
    }
    if (bunch.count >= MOST) return;
    dummy.position.set(x, z, -y);
    dummy.rotation.set(0, turn, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bunch.mesh.setMatrixAt(bunch.count, dummy.matrix);
    bunch.mesh.setColorAt(bunch.count++, color.set(paint));
  }

  /** Dopasowuje bryły do stanu. Trzeba wołać w każdej klatce, a robi coś tylko po zmianie. */
  update(state: HeroesState, dt: number, time: number): void {
    const town = townOf(state.town);
    const other = this.seed !== state.town;
    if (other) {
      this.seed = state.town;
      this.bits.length = 0;
      this.furnish(town);
      const { lots } = edgeOf(state.town);
      if (!this.grounds.has(lots)) {
        this.grounds.set(lots, ground(state.town));
        this.root.add(this.grounds.get(lots)!);
      }
      this.grounds.forEach((one, size) => (one.visible = size === lots));
    }
    if (other || state.masks.some((mask, i) => mask !== this.masks[i])) {
      if (!other) state.masks.forEach((mask, i) => this.burst(town.buildings[i]!, i, this.masks[i]! & ~mask));
      this.masks = [...state.masks];
      this.build(town.buildings);
    }
    this.pots.forEach(({ soup }, i) => {
      soup.visible = state.tick >= state.soup[i]!;
      soup.position.y = Math.sin(time / 300 + i) * 0.12;
    });
    this.fly(dt);
  }

  private burst(b: Building, i: number, gone: number): void {
    void i;
    const paint = WALLS[b.kind][b.paint]!;
    for (let bit = 0; gone >> bit; bit++) {
      if (!(gone & (1 << bit))) continue;
      const at = chunkAt(b, bit);
      const spot = new THREE.Vector3(at.x, at.z, -at.y);
      this.onFall(spot, paint);
      for (let k = 0; k < 9; k++) {
        if (this.bits.length >= DEBRIS) this.bits.shift();
        const from = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
        this.bits.push({
          p: from.clone().multiply(new THREE.Vector3(W, T, W)).add(spot), v: from.clone().multiplyScalar(24).add(new THREE.Vector3(0, 6 + Math.random() * 9, 0)),
          r: new THREE.Vector3(Math.random() * 6, Math.random() * 6, 0), spin: new THREE.Vector3(Math.random() * 10 - 5, Math.random() * 10 - 5, 0),
          size: 0.5 + Math.random() * 1.5, color: k % 3 === 0 ? '#c9604a' : k % 3 === 1 ? paint : ROOMS[(bit + k) % ROOMS.length]!, life: 3.5 + Math.random() * 2,
        });
      }
    }
  }

  private fly(dt: number): void {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!;
      b.life -= dt;
      if (b.life <= 0) {
        this.bits.splice(i, 1);
        continue;
      }
      b.v.y -= 32 * dt;
      b.p.addScaledVector(b.v, dt);
      b.r.addScaledVector(b.spin, dt);
      if (b.p.y > b.size * 0.3) continue;
      b.p.y = b.size * 0.3;
      if (b.v.y < 0) b.v.y *= -0.3;
      b.v.x *= 0.7;
      b.v.z *= 0.7;
      b.spin.multiplyScalar(0.6);
    }
    this.bits.forEach((b, i) => {
      dummy.position.copy(b.p);
      dummy.rotation.set(b.r.x, b.r.y, b.r.z);
      dummy.scale.setScalar(b.size * Math.min(1, b.life * 1.4));
      dummy.updateMatrix();
      this.debris.setMatrixAt(i, dummy.matrix);
      this.debris.setColorAt(i, color.set(b.color));
    });
    finish(this.debris, this.bits.length);
  }

  private build(buildings: readonly Building[]): void {
    for (const bunch of this.bunches.values()) bunch.count = 0;
    let piles = 0;
    buildings.forEach((b, i) => {
      const mask = this.masks[i]!;
      const has = (ix: number, iy: number, iz: number) => ix >= 0 && iy >= 0 && ix < b.w && iy < b.d && iz < b.h && Boolean(mask & (1 << bitOf(b, ix, iy, iz)));
      if (b.kind === 'statue') {
        this.statue.children.forEach((part, k) => (part.visible = Boolean(mask & (1 << k))));
      } else {
        const paint = WALLS[b.kind][b.paint]!;
        const whole = mask === fullMask(b);
        for (let iz = 0; iz < b.h; iz++) for (let iy = 0; iy < b.d; iy++) for (let ix = 0; ix < b.w; ix++) {
          if (!has(ix, iy, iz)) continue;
          const { x, y } = chunkAt(b, bitOf(b, ix, iy, iz));
          const z = iz * T;
          const room = ROOMS[(i * 3 + ix + iy * 2 + iz * 5) % ROOMS.length]!;
          // Ściana w stronę świata: +z sceny to południe, czyli mniejsze y.
          for (const [dx, dy, turn] of [[0, -1, 0], [1, 0, Math.PI / 2], [0, 1, Math.PI], [-1, 0, -Math.PI / 2]] as const) {
            const outer = ix + dx < 0 || iy + dy < 0 || ix + dx >= b.w || iy + dy >= b.d;
            if (!outer) continue;
            this.place('wall', () => wallPart(2.86, 0.28), x, y, z, turn, paint);
            this.place(`${b.kind}-${iz ? 'up' : 'low'}`, () => detail(b.kind, !iz), x, y, z, turn);
            if (!whole) this.place('lining', () => wallPart(2.6, 0.24), x, y, z, turn, room);
            if (iz === b.h - 1 && b.kind !== 'house' && b.kind !== 'tower') this.place('parapet', parapet, x, y, z + T, turn);
          }
          if (!whole) {
            this.place('floor', () => group(put(box(W, 0.36, W, '#ffffff'), 0, 0.18, 0)), x, y, z, 0, '#d9b183');
            const kind = (i + ix * 2 + iy * 3 + iz) % ROOM_STUFF.length;
            this.place(`room-${kind}`, ROOM_STUFF[kind]!, x, y, z + 0.1, ((ix + iy + iz) % 4) * (Math.PI / 2));
          }
          if (iz === b.h - 1) this.place(`roof-${b.kind}`, () => roof(b.kind), x, y, z + T, b.kind !== 'house' ? 0 : ix ? (iy ? Math.PI / 2 : 0) : iy ? Math.PI : -Math.PI / 2);
          // Sufit, którego nic już nie przykrywa, jest po prostu dziurą, więc nic tu nie ma.
        }
      }
      // Gruz tam, gdzie zawaliły się kolumny klocków.
      for (let iy = 0; iy < b.d; iy++) for (let ix = 0; ix < b.w; ix++) {
        let lost = 0;
        for (let iz = 0; iz < b.h; iz++) if (!has(ix, iy, iz)) lost++;
        const { x, y } = chunkAt(b, bitOf(b, ix, iy, 0));
        if (!lost || has(ix, iy, 0)) lost = Math.min(lost, 1);
        for (let k = 0; k < lost * 3 && piles < RUBBLE; k++) {
          const a = k * 2.4 + i;
          const far = has(ix, iy, 0) ? 4.4 : 0.6 + (k % 4) * 0.8;
          dummy.position.set(x + Math.sin(a) * far, 0.2, -y + Math.cos(a) * far);
          dummy.rotation.set(a, a * 2, a);
          dummy.scale.setScalar(0.6 + ((k * 7 + i) % 5) * 0.22);
          dummy.updateMatrix();
          this.rubble.setMatrixAt(piles, dummy.matrix);
          this.rubble.setColorAt(piles++, color.set(k % 3 ? WALLS[b.kind][b.paint]! : '#a8a0a0'));
        }
      }
    });
    finish(this.rubble, piles);
    for (const { mesh, count } of this.bunches.values()) finish(mesh, count);
  }

  /** To, co stoi na wolnych działkach, i kotły z zupą. */
  private furnish(town: ReturnType<typeof townOf>): void {
    this.root.remove(this.yards);
    this.yards = new THREE.Group();
    this.pots = town.pots.map(({ x, y }) => {
      const { root, soup } = pot();
      root.position.set(x, 0, -y);
      this.yards.add(root);
      return { root, soup };
    });
    this.crowns = town.yards.flatMap(({ x, y, look }) => (TREES[look % YARDS.length] ?? []).map(([left, deep, size]) => ({ x: x + left, z: deep - y, size })));
    town.yards.forEach(({ x, y, look }) => {
      const yard = YARDS[look % YARDS.length]!();
      yard.position.set(x, 0, -y);
      this.yards.add(yard);
    });
    this.root.add(this.yards);
  }

  /** Podnosi kamerę nad drzewo, w którego koronie by stanęła. */
  clear(eye: THREE.Vector3): THREE.Vector3 {
    for (const { x, z, size } of this.crowns) if (Math.hypot(eye.x - x, eye.z - z) < 3.4 * size) eye.y = Math.max(eye.y, 6.4 * size);
    return eye;
  }
}

function finish(mesh: THREE.InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

function pot(): { root: THREE.Group; soup: THREE.Object3D } {
  const kettle = bake(group(
    put(tube(1.7, 1.3, 1.9, '#4a4650', 'matte', 12), 0, 1.5, 0), put(tube(1.85, 1.85, 0.25, '#2a2430', 'matte', 12), 0, 2.4, 0),
    ...[0, 1, 2].map((i) => limb([Math.sin(i * 2.1) * 1.5, 0, Math.cos(i * 2.1) * 1.5], [Math.sin(i * 2.1), 1, Math.cos(i * 2.1)], 0.13, '#2a2430')),
    put(ball(0.7, '#ff9a2e', 'glow', [1.3, 0.5, 1.3], 1), 0, 0.35, 0),
  ));
  const soup = bake(group(
    put(tube(1.6, 1.6, 0.2, '#e8c04a', 'glow', 12), 0, 2.5, 0), put(ball(0.35, '#f6a0a0', 'glow', [1.4, 0.6, 1]), 0.5, 2.7, 0.2), put(ball(0.35, '#f6a0a0', 'glow', [1, 0.6, 1.4]), -0.6, 2.7, -0.3),
    put(ball(0.5, '#fffaf0', 'glow'), 0.2, 4, 0), put(ball(0.36, '#fffaf0', 'glow'), -0.4, 4.8, 0.2), put(ball(0.24, '#fffaf0', 'glow'), 0.1, 5.5, 0),
  ), { shadows: false });
  return { root: group(kettle, soup), soup };
}

const tree = (x: number, z: number, s = 1) => put(group(put(tube(0.22 * s, 0.3 * s, 1.6 * s, '#7a4f34', 'matte', 6), 0, 0.8 * s, 0), put(ball(1.5 * s, '#5aa356', 'matte', [1, 1.15, 1], 1), 0, 2.9 * s, 0), put(ball(1 * s, '#79be62', 'matte', [1, 1, 1], 1), 0.5 * s, 3.8 * s, 0.4 * s)), x, 0, z);
/** To, czym się rzuca: kawał piętra z oknem albo auto. Środek ciężkości jest w zerze. */
export function thingModel(isCar: boolean, paint: number): THREE.Group {
  if (isCar) return group(put(bake(group(car(0, 0, 0, WALLS.house[paint % 5]!))), 0, -1.1, 0));
  const wall = WALLS.block[paint % 5]!;
  return bake(group(
    put(box(3.4, 2.7, 0.7, wall), 0, 0, 0, 0, 0, 0.06), put(box(1.5, 1.4, 0.8, '#fffaf0'), -0.3, 0.1, 0), put(box(1.2, 1.1, 0.9, '#4a6a8f'), -0.3, 0.1, 0),
    put(box(1.1, 0.8, 1.1, '#c9604a'), 1.7, -1, 0.1, 0.3, 0.4), put(box(0.9, 0.7, 1, '#c9604a'), -1.6, 1.1, 0, 0.2, 0.7), put(box(3.2, 0.35, 1.9, '#efe6da'), 0.1, -1.4, 0.4, 0, 0, 0.05),
    limb([1.2, 1.2, 0], [1.6, 2.3, 0.2], 0.06, INK), limb([-0.8, 1.3, 0], [-0.7, 2.1, -0.2], 0.06, INK),
  ), { vary: 0.03 });
}

const car = (x: number, z: number, turn: number, paint: string) => put(group(
  put(box(1.9, 0.75, 3.9, paint), 0, 0.75, 0), put(box(1.6, 0.7, 1.9, '#4a6a8f'), 0, 1.4, -0.2), put(box(1.66, 0.12, 2, paint), 0, 1.78, -0.2), put(box(1.94, 0.12, 3.94, INK), 0, 0.4, 0),
  ...[-1, 1].flatMap((s) => [-1.2, 1.2].map((at) => put(tube(0.42, 0.42, 0.3, '#2a2430', 'matte', 9), s * 0.9, 0.42, at, 0, 0, Math.PI / 2))),
), x, 0, z, 0, turn);

/** Drzewa na działkach, w kolejności z `YARDS`: w prawo, w głąb i wielkość. */
const TREES: readonly (readonly (readonly [number, number, number])[])[] = [[[-7, -7, 1], [7, -6, 1.2], [-6, 7, 1.4], [8, 7, 1], [0, -9, 1.2]], [], [], [[-9, 6, 1], [9, -7, 1.3]]];

const YARDS: readonly (() => THREE.Object3D)[] = [
  () => bake(group(...TREES[0]!.map((at) => tree(...at)), put(box(3, 0.2, 0.9, '#b5763c'), 5, 0.7, 0), put(box(2.6, 0.7, 0.2, INK), 5, 0.35, 0)), { grounded: true }),
  () => bake(group(car(-6, -5, 0.1, '#e8c51d'), car(-2, -5, -0.05, '#d8303c'), car(6, -5, 0, '#3f7fd0'), car(4, 7, 1.5, '#79be62')), { grounded: true }),
  () => bake(group(...[-1, 1].flatMap((s) => [limb([s * 9, 0, -2.4], [s * 9, 2.6, -2.4], 0.12, '#fffaf0'), limb([s * 9, 0, 2.4], [s * 9, 2.6, 2.4], 0.12, '#fffaf0'), limb([s * 9, 2.6, -2.4], [s * 9, 2.6, 2.4], 0.12, '#fffaf0')]), put(ball(0.5, '#fffaf0'), 4, 0.5, 3)), { grounded: true }),
  () => bake(group(put(box(4.4, 1.3, 7, '#6f8a56'), 0, 1.3, 0), put(box(3, 1.1, 3, '#7f9a62'), 0, 2.4, 0.2), limb([0, 2.5, 1], [0, 2.9, 6.4], 0.24, '#5a7048'), ...[-1, 1].map((s) => put(box(1, 1.3, 7.4, '#3a3540'), s * 2.2, 0.7, 0)), ...TREES[3]!.map((at) => tree(...at))), { grounded: true }),
];

/** Pomnik na rynku: cokół i generał bez konia. Dwa klocki, więc dwie części. */
function monument(): THREE.Group {
  const stone = '#cfc8c4';
  const base = group(bake(group(put(box(6, 1, 6, '#a8a0a0'), 0, 0.5, 0), put(box(4.4, 4, 4.4, stone), 0, 3, 0), put(box(4.8, 0.4, 4.8, '#a8a0a0'), 0, 4.9, 0))), put(sign(3.4, 1.5, '#6b5030', '#f6dc9a', [['ZASŁUŻONY', 0.3], ['1974, cały rok', 0.17]]), 0, 3, 2.24));
  const bronze = '#7fa08a';
  const figure = bake(group(
    put(tube(0.9, 1.2, 2.2, bronze, 'matte', 9), 0, 6.2, 0), put(ball(0.8, bronze, 'matte', [1, 1.05, 1]), 0, 8, 0), put(tube(1.05, 0.8, 0.45, bronze, 'matte', 10), 0, 8.7, 0), put(box(1.6, 0.14, 1, bronze), 0, 8.5, 0.6),
    limb([0.9, 6.9, 0], [2.1, 8.2, 0.5], 0.28, bronze), limb([-0.9, 6.9, 0], [-1.3, 5.7, 0.4], 0.28, bronze),
  ));
  return group(base, figure);
}

/** Ulice, chodniki, trawa i wszystko, co jest za miastem. */
function ground(town: number): THREE.Group {
  const { lots, hard } = edgeOf(town);
  const flat = group(put(tube(420, 420, 0.4, '#8cc46a', 'matte', 40), 0, -0.6, 0));
  const half = LOT * (lots + 0.5) + 3;
  flat.add(put(box(half * 2, 0.4, half * 2, '#6b6878'), 0, -0.35, 0));
  for (let row = -lots; row <= lots; row++) for (let column = -lots; column <= lots; column++) {
    const [x, z] = [column * LOT, row * LOT];
    const middle = !row && !column;
    flat.add(put(box(20.4, 0.42, 20.4, '#d8cfc4'), x, -0.27, z), put(box(18.8, 0.42, 18.8, middle ? '#e8d9b8' : '#a5cf7c'), x, -0.2, z));
  }
  const dashes = Math.floor(half / 5);
  for (let i = -lots; i < lots; i++) for (let k = -dashes; k <= dashes; k++) for (const across of [true, false]) {
    const [at, along] = [(i + 0.5) * LOT, k * 5];
    flat.add(put(box(across ? 0.4 : 2.2, 0.1, across ? 2.2 : 0.4, '#fff6dc'), across ? at : along, -0.11, across ? along : at));
  }
  const floor = bake(flat, { vary: 0.012 });
  paintLast(floor);
  const far = group();
  let s = 11;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const trees = Math.round(hard * 0.94);
  for (let i = 0; i < trees; i++) {
    const a = (i / trees) * Math.PI * 2;
    const r = hard + 12 + random() * 46;
    far.add(tree(Math.sin(a) * r, Math.cos(a) * r, 1.6 + random() * 1.8));
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    far.add(put(ball(60 + random() * 40, i % 2 ? '#6fae74' : '#7fbd7c', 'matte', [1.3, 0.42, 1.3], 2), Math.sin(a) * (hard + 174), -8, Math.cos(a) * (hard + 174)));
  }
  // Płot, za którym nic już nie ma w budżecie.
  const planks = Math.round(hard * 0.76);
  for (let i = 0; i < planks; i++) {
    const a = (i / planks) * Math.PI * 2;
    far.add(put(box(7.9, 2.4, 0.4, i % 2 ? '#e8dcc8' : '#d9ccb6'), Math.sin(a) * (hard + 4), 1.2, Math.cos(a) * (hard + 4), 0, a));
  }
  const rim = bake(far, { vary: 0.03 });
  rim.traverse((o) => (o.castShadow = false));
  return group(floor, rim);
}

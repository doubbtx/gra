import * as THREE from 'three';
import type { Pose, Recruit } from '../sim/types.ts';
import { ARM, HIP, recruitParts, SHOULDER } from './models.ts';

/** Ułożenie ciała jako liczby, które da się płynnie mieszać. */
type Shape = {
  /** Obrót tułowia i głowy w bok. */
  turn: number;
  /** Pochylenie w bok. To po nim widać z daleka, czy ktoś jest w lewo, czy w prawo. */
  lean: number;
  crouch: number;
  /** Lewa i prawa ręka, licząc od lewej strony ekranu: kąt w bok od pionu i długość. */
  a: number;
  aLong: number;
  b: number;
  bLong: number;
  /** Jak wysoko hełm jest w ręce zamiast na głowie. */
  lift: number;
  /** Jak mocno ręce machają w marszu. */
  swing: number;
};

// W przechyle obie ręce są nisko. Wyciągnięta przed siebie ręka na defiladzie kojarzy się z hitlerowskim pozdrowieniem.
const SHAPES: Record<Pose, Shape> = {
  0: { turn: 0, lean: 0, crouch: 0, a: -0.12, aLong: 1, b: 0.12, bLong: 1, lift: 0, swing: 1 },
  1: { turn: -0.7, lean: 0.62, crouch: 0, a: -0.1, aLong: 0.95, b: 1.15, bLong: 1, lift: 0, swing: 0 },
  2: { turn: 0.7, lean: -0.62, crouch: 0, a: -1.15, aLong: 1, b: 0.1, bLong: 0.95, lift: 0, swing: 0 },
  3: { turn: 0, lean: 0, crouch: 0, a: -0.12, aLong: 1, b: 2.95, bLong: 1.75, lift: 1, swing: 0.4 },
  4: { turn: 0, lean: 0, crouch: 1, a: -0.95, aLong: 0.95, b: 0.95, bLong: 0.95, lift: 0, swing: 0 },
};
/** Tyle ticków trwa zmiana postawy. */
const CHANGE = 11;
/** Na tyle ticków przypada jeden krok. Cała kolumna idzie w jednym rytmie. */
export const BEAT = 30;

const mix = (from: Shape, to: Shape, t: number): Shape => {
  const out = { ...to };
  for (const key of Object.keys(out) as (keyof Shape)[]) out[key] = from[key] + (to[key] - from[key]) * t;
  return out;
};

/** Najwyższy punkt czkawki w metrach nad jezdnią. Zero, gdy rekrut czkawki nie ma. */
export function hop(r: Recruit, now: number): number {
  if (now >= r.hiccupUntil) return 0;
  const t = ((r.hiccupUntil - now) % 50) / 50;
  return t > 0.55 ? Math.sin(((t - 0.55) / 0.45) * Math.PI) * 0.42 : 0;
}

/**
 * Cała kolumna rekrutów, po jednej bryle na część ciała. Dostaje tylko to, co jest w `Recruit`,
 * więc ukryty gracz nie może wyglądać inaczej niż prawdziwy rekrut.
 */
export class Crowd {
  readonly root = new THREE.Group();
  private readonly legs: THREE.InstancedMesh;
  private readonly torsos: THREE.InstancedMesh;
  private readonly heads: THREE.InstancedMesh;
  private readonly helmets: THREE.InstancedMesh;
  private readonly arms: THREE.InstancedMesh;
  private readonly bone = new THREE.Object3D();
  private readonly body = new THREE.Matrix4();
  private readonly result = new THREE.Matrix4();

  constructor(most: number) {
    const parts = recruitParts();
    const many = (mesh: THREE.Mesh, count: number) => {
      const copies = new THREE.InstancedMesh(mesh.geometry, mesh.material, count);
      copies.castShadow = copies.receiveShadow = true;
      copies.frustumCulled = false;
      this.root.add(copies);
      return copies;
    };
    this.legs = many(parts.leg, most * 2);
    this.torsos = many(parts.torso, most);
    this.heads = many(parts.head, most);
    this.helmets = many(parts.helmet, most);
    this.arms = many(parts.arm, most * 2);
  }

  set count(recruits: number) {
    this.legs.count = this.arms.count = recruits * 2;
    this.torsos.count = this.heads.count = this.helmets.count = recruits;
  }

  private place(mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): void {
    this.bone.position.set(x, y, z);
    this.bone.rotation.set(rx, ry, rz);
    this.bone.scale.set(sx, sy, sz);
    this.bone.updateMatrix();
    mesh.setMatrixAt(index, this.result.multiplyMatrices(this.body, this.bone.matrix));
  }

  /** `size` równe 0 chowa rekruta, gdy na jego miejscu stoi zdemaskowany generał. */
  pose(index: number, r: Recruit, x: number, z: number, now: number, size: number, calm: boolean): void {
    const since = Math.min(1, Math.max(0, (now - r.since) / CHANGE));
    // Lekko przestrzela i wraca, żeby zmianę postawy było widać kątem oka.
    const t = calm ? 1 : 1 + 2.2 * (since - 1) ** 3 + 1.2 * (since - 1) ** 2;
    const s = mix(SHAPES[r.before], SHAPES[r.pose], t);
    const beat = ((now / BEAT) * Math.PI) % (Math.PI * 2);
    const step = calm ? 0 : Math.sin(beat);
    const jump = hop(r, now);
    const bob = calm ? 0 : Math.abs(Math.cos(beat)) * 0.045;
    this.body.makeScale(size, size, size).setPosition(x, jump, z);

    const low = s.crouch * 0.34;
    const walk = step * (0.55 - s.crouch * 0.3);
    for (const side of [-1, 1]) this.place(this.legs, index * 2 + (side > 0 ? 1 : 0), side * (0.15 + s.crouch * 0.1), HIP - low + bob, 0, side * walk - jump * 0.6, 0, side * s.crouch * 0.62, 1, 1 - s.crouch * 0.36);
    const waist = HIP - 0.04 - low + bob;
    const roll = s.lean + step * 0.03;
    const sin = Math.sin(roll);
    const cos = Math.cos(roll);
    // Tułów kładzie się wokół pasa, więc wszystko powyżej jedzie po łuku.
    const above = (x: number, y: number) => ({ x: x * cos - y * sin, y: waist + x * sin + y * cos });
    this.bone.rotation.order = 'ZYX';
    this.place(this.torsos, index, 0, waist, 0, s.crouch * 0.12, s.turn * 0.6, roll);
    const neck = above(0, 0.76 - s.crouch * 0.03);
    this.place(this.heads, index, neck.x, neck.y, s.crouch * 0.09, jump * -0.5, s.turn, s.lean * 0.6);
    const left = above(-0.34, SHOULDER - HIP);
    const right = above(0.34, SHOULDER - HIP);
    const hand = { x: right.x + Math.sin(s.b) * ARM * s.bLong, y: right.y - Math.cos(s.b) * ARM * s.bLong + 0.2 };
    const top = { x: neck.x - Math.sin(s.lean * 0.6) * 0.52, y: neck.y + Math.cos(s.lean * 0.6) * 0.52 + jump * 0.5 };
    const lift = Math.min(1, Math.max(0, s.lift));
    this.place(this.helmets, index, top.x + (hand.x - top.x) * lift, top.y + (hand.y - top.y) * lift, s.crouch * 0.09 * (1 - lift), 0, s.turn, s.lean * 0.6 - lift * 0.28);
    this.place(this.arms, index * 2, left.x, left.y, 0, -step * 0.6 * s.swing, 0, s.a, 1, s.aLong);
    this.place(this.arms, index * 2 + 1, right.x, right.y, 0, step * 0.6 * s.swing, 0, s.b, 1, s.bLong);
  }

  done(): void {
    for (const mesh of [this.legs, this.torsos, this.heads, this.helmets, this.arms]) mesh.instanceMatrix.needsUpdate = true;
  }
}

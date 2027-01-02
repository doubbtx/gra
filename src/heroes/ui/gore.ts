import * as THREE from 'three';
import { bake, ball, box, group, limb, put } from '../../ui/kit.ts';
import { touch } from '../sim/town.ts';
import { bodyRadius } from '../../ui/model.ts';
import type { General } from '../../data/generals.ts';
import type { HeroesState } from '../sim/types.ts';

const RED = '#c8141f';
const DARK = '#8d0d16';
const BONE = '#fbf3df';
const STAINS = 240;
const LOOSE = 54;

type Loose = { root: THREE.Object3D; v: THREE.Vector3; spin: THREE.Vector3; life: number; drip: number; rests: boolean };
type Stain = { b: number; bit: number };

const dummy = new THREE.Object3D();
const OUT = new THREE.Vector3(0, 0, 1);
const side = new THREE.Vector3();
const rand = (size: number) => (Math.random() - 0.5) * size;

/** Wszystko, co z kogoś wyleciało: plamy na ulicy i ścianach oraz części, które leżą potem na jezdni. */
export class Gore {
  readonly root = new THREE.Group();
  /** Kropla krwi z lecącej części. */
  onDrip: (spot: THREE.Vector3) => void = () => {};
  private readonly stains: THREE.InstancedMesh;
  private readonly where: Stain[] = [];
  private next = 0;
  private masks: number[] = [];
  private readonly loose: Loose[] = [];

  constructor() {
    // Plama jest poszarpana, bo okrągła wygląda jak guzik.
    const shape = new THREE.Shape();
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = i % 2 ? 0.62 + ((i * 7) % 5) * 0.03 : 0.86 + ((i * 5) % 7) * 0.07;
      if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    this.stains = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: '#a3121c', transparent: true, opacity: 0.93, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), STAINS);
    this.stains.frustumCulled = false;
    this.stains.count = 0;
    this.root.add(this.stains);
  }

  clear(): void {
    this.next = this.stains.count = 0;
    this.where.length = 0;
    for (const { root } of this.loose) this.root.remove(root);
    this.loose.length = 0;
  }

  /** Plama na ziemi albo na ścianie, gdy podany jest klocek i kierunek od ściany. */
  stain(spot: THREE.Vector3, size: number, wall?: { b: number; bit: number; normal: THREE.Vector3 }): void {
    const n = this.next++ % STAINS;
    dummy.position.copy(spot);
    if (wall) {
      dummy.position.addScaledVector(wall.normal, 0.36);
      dummy.quaternion.setFromUnitVectors(OUT, wall.normal);
    } else {
      dummy.position.y = 0.05 + (n % 9) * 0.004;
      dummy.rotation.set(-Math.PI / 2, 0, spot.x * 3);
    }
    // Na ścianie krew spływa, więc plama jest wyższa niż szersza.
    dummy.scale.set(size, size * (wall ? 1.5 : 0.7 + (n % 4) * 0.2), 1);
    dummy.updateMatrix();
    this.stains.setMatrixAt(n, dummy.matrix);
    this.where[n] = wall ? { b: wall.b, bit: wall.bit } : { b: -1, bit: 0 };
    this.stains.count = Math.min(STAINS, this.next);
    this.stains.instanceMatrix.needsUpdate = true;
  }

  /** Kropla dotyka domu: zostawia plamę na ścianie i znika. */
  hitsWall(state: HeroesState, spot: THREE.Vector3, size: number): boolean {
    const hit = touch(state, spot.x, -spot.z, spot.y, 0.12);
    if (!hit) return false;
    this.stain(spot, size, { b: hit.b, bit: hit.bit, normal: side.set(hit.nx, hit.nz, -hit.ny).normalize() });
    return true;
  }

  /** Części pokonanego. `all` rozrywa go na kawałki, bez tego odpada tylko to i owo. */
  burst(spot: THREE.Vector3, way: THREE.Vector3, sleeve: string, cuff: string, all: boolean): void {
    const parts = all ? [arm(sleeve, cuff), arm(sleeve, cuff), boot(), boot(), jaw(), sausages(), sausages(), bone(), bone(), eye()] : [Math.random() < 0.5 ? arm(sleeve, cuff) : boot(), jaw(), Math.random() < 0.5 ? sausages() : bone()];
    for (const part of parts) this.throw(part, spot, way.clone().multiplyScalar(all ? 7 : 12), all ? 15 : 9, 9);
  }

  teeth(spot: THREE.Vector3, count: number): void {
    for (let i = 0; i < count; i++) this.throw(tooth(), spot, new THREE.Vector3(), 9, 3);
  }

  /** Jedna wybrana część. */
  fling(part: Spare, spot: THREE.Vector3, way: THREE.Vector3, speed: number): void {
    this.throw(spare(part), spot, way.clone(), speed, 9);
  }

  /** Dziura w ścianie w kształcie generała. `out` to kierunek od ściany. */
  print(spot: THREE.Vector3, out: THREE.Vector3): void {
    if (this.loose.length >= LOOSE) this.root.remove(this.loose.shift()!.root);
    const root = shape();
    root.position.copy(spot).addScaledVector(out, 0.6);
    root.quaternion.setFromUnitVectors(OUT, out);
    root.scale.set(2.5, 2.5, 0.3);
    this.root.add(root);
    this.loose.push({ root, v: new THREE.Vector3(), spin: new THREE.Vector3(), life: 7, drip: 0, rests: true });
  }

  private throw(root: THREE.Object3D, spot: THREE.Vector3, way: THREE.Vector3, speed: number, life: number): void {
    if (this.loose.length >= LOOSE) this.root.remove(this.loose.shift()!.root);
    root.position.copy(spot);
    root.scale.setScalar(1.75);
    this.root.add(root);
    this.loose.push({ root, v: way.add(new THREE.Vector3(rand(speed * 2), speed * (0.5 + Math.random() * 0.8), rand(speed * 2))), spin: new THREE.Vector3(rand(16), rand(16), rand(16)), life, drip: 0, rests: false });
  }

  update(state: HeroesState, dt: number): void {
    // Razem ze ścianą znika to, co po niej spływało.
    if (state.masks.some((mask, i) => mask !== this.masks[i])) {
      this.masks = [...state.masks];
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      this.where.forEach(({ b, bit }, n) => b >= 0 && !(this.masks[b]! & (1 << bit)) && this.stains.setMatrixAt(n, dummy.matrix));
      this.stains.instanceMatrix.needsUpdate = true;
    }
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const part = this.loose[i]!;
      part.life -= dt;
      if (part.life <= 0) {
        this.root.remove(part.root);
        this.loose.splice(i, 1);
        continue;
      }
      if (part.life < 0.4) part.root.scale.setScalar(1.75 * (part.life / 0.4));
      if (part.rests) continue;
      const { position } = part.root;
      part.v.y -= 30 * dt;
      position.addScaledVector(part.v, dt);
      part.root.rotation.x += part.spin.x * dt;
      part.root.rotation.y += part.spin.y * dt;
      part.root.rotation.z += part.spin.z * dt;
      part.drip += dt;
      if (part.drip > 0.05 && part.life > 3) {
        part.drip = 0;
        this.onDrip(position);
      }
      if (position.y > 0.3) continue;
      position.y = 0.3;
      if (part.v.y < -7) {
        this.stain(position, 0.8 + Math.random() * 0.6);
        part.v.set(part.v.x * 0.45, -part.v.y * 0.32, part.v.z * 0.45);
        part.spin.multiplyScalar(0.5);
      } else part.rests = true;
    }
  }
}

type Spare = 'boot' | 'jaw' | 'sausages' | 'bone' | 'eye';
export const spare = (part: Spare): THREE.Object3D => ({ boot, jaw, sausages, bone, eye })[part]();

/** Bryłę robi się raz, a potem tylko się ją powiela. */
const ready = new Map<string, THREE.Object3D>();
const copy = (key: string, make: () => THREE.Object3D): THREE.Object3D => {
  if (!ready.has(key)) ready.set(key, make());
  return ready.get(key)!.clone();
};

const arm = (sleeve: string, cuff: string) => copy(sleeve + cuff, () => bake(group(
  limb([0, -0.35, 0], [0.05, 0, 0.08], 0.13, sleeve), limb([0.05, 0, 0.08], [0, 0.3, 0], 0.12, sleeve), limb([0, 0.28, 0], [0, 0.36, 0], 0.16, cuff), put(ball(0.19, '#f7f1e4'), 0, 0.5, 0),
  put(ball(0.14, RED), 0, -0.38, 0), limb([0, -0.36, 0], [0, -0.5, 0], 0.05, BONE),
)));
const boot = () => copy('boot', () => bake(group(put(ball(0.18, '#2b2430', 'matte', [0.95, 0.7, 1.6], 1), 0, 0, 0.1), limb([0, 0.05, 0], [0, 0.32, 0], 0.13, '#2b2430'), put(ball(0.12, RED), 0, 0.36, 0), limb([0, 0.36, 0], [0, 0.48, 0], 0.045, BONE))));
/** Sztuczna szczęka. */
const jaw = () => copy('jaw', () => bake(group(...[-1, 1].flatMap((s) => [
  put(box(0.34, 0.07, 0.2, '#e8788a'), 0, s * 0.09, 0, s * 0.3), ...[-0.12, -0.04, 0.04, 0.12].map((x) => put(box(0.07, 0.09, 0.05, '#fffdf6'), x, s * 0.035, 0.09, s * 0.3)),
]))));
/** Flaki, czyli kiełbasa zwyczajna. */
const sausages = () => copy('sausages', () => bake(group(...[0, 1, 2, 3].flatMap((i) => {
  const [x, y] = [-0.45 + i * 0.3, Math.sin(i * 1.9) * 0.14];
  return [limb([x, y, 0], [x + 0.2, y + 0.07, 0.03], 0.095, '#d9707a'), put(ball(0.035, DARK), x + 0.27, y + 0.05, 0.02)];
}))));
const bone = () => copy('bone', () => bake(group(limb([-0.24, 0, 0], [0.24, 0, 0], 0.05, BONE), ...[-1, 1].flatMap((s) => [-1, 1].map((t) => put(ball(0.075, BONE), s * 0.27, t * 0.055, 0))))));
const eye = () => copy('eye', () => bake(group(put(ball(0.14, '#fffdf6'), 0, 0, 0), put(ball(0.075, '#3f7fd0'), 0, 0, 0.09), put(ball(0.04, '#17131c'), 0, 0, 0.145), limb([0, 0, -0.12], [0.05, 0.02, -0.34], 0.025, RED))));
/** Sylwetka z rozłożonymi rękami, płaska i ciemna, a dookoła jasny tynk. */
const shape = () => copy('shape', () => {
  const body = (r: number, paint: string, z: number) => group(
    put(ball(0.34 + r, paint, 'matte', [1, 1, 0.12], 2), 0, 0.72, z), put(box(0.62 + r * 2, 0.2 + r * 2, 0.06, paint), 0, 1.06, z), put(ball(0.56 + r, paint, 'matte', [1, 1.1, 0.1], 2), 0, 0, z),
    ...[-1, 1].flatMap((s) => [[s * 0.4, 0.25, s * 1.02, 0.72], [s * 0.25, -0.45, s * 0.52, -1.05]].map(([x, y, to, up]) => {
      const one = limb([x!, y!, 0], [to!, up!, 0], 0.15 + r, paint);
      return put(group(one), 0, 0, z, 0, 0, 0);
    })),
  );
  return bake(group(body(0.08, '#efe4d2', 0), body(0, '#1b1620', 0.3)), { shadows: false });
});
const tooth = () => copy('tooth', () => bake(group(put(box(0.08, 0.11, 0.06, '#fffdf6'), 0, 0, 0), put(ball(0.035, RED), 0, 0.07, 0))));

/** Rany na samym generale: im mniej sił, tym więcej ich widać. Trzy stopnie. */
export function woundModels(g: General): THREE.Object3D[] {
  const drop = (x: number, y: number, z: number, s: number, tall = 1.6) => put(ball(s, RED, 'matte', [1, tall, 0.35], 1), x, y, z, 0, Math.atan2(x, z));
  const chest = (a: number, y: number, s: number, tall = 1.3) => {
    // Płasko po mundurze, z cienką strużką poniżej.
    const spot = (x: number, up: number, size: number, long: number) => {
      const r = (bodyRadius(g, up) + 0.012) * g.girth;
      return put(ball(size, RED, 'matte', [1, long, 0.16], 2), Math.sin(a + x) * r, up, Math.cos(a + x) * r, 0, a + x);
    };
    return group(spot(0, y, s * 0.8, tall), spot(0.16, y + s * 0.5, s * 0.4, 1), spot(-0.12, y - s * 1.25, s * 0.24, 3.2), spot(0.1, y - s * 1.1, s * 0.18, 2.6));
  };
  return [
    group(drop(0.05, 1.63, 0.4, 0.045, 2.2), drop(-0.27, 1.7, 0.27, 0.05), chest(0.5, 1.02, 0.12)),
    group(put(ball(0.11, '#6a3f8c', 'matte', [1.2, 0.8, 0.5], 1), -0.14, 1.7, 0.31, 0, -0.35), drop(0.22, 1.9, 0.29, 0.06, 2.6), chest(-0.6, 1.12, 0.16), chest(0.1, 0.86, 0.13), chest(2.7, 1, 0.17)),
    group(drop(-0.08, 1.6, 0.4, 0.08, 2.4), chest(0.9, 0.95, 0.2), chest(-0.2, 1.08, 0.19, 1.7), chest(-1.4, 0.9, 0.18), chest(-2.6, 1.05, 0.2), chest(1.9, 1.05, 0.17)),
  ].map((one) => bake(one, { shadows: false }));
}

/** Dziura na wylot: ciemny środek i czerwony brzeg z obu stron brzucha. */
export function holeModel(fat: number): THREE.Object3D {
  return bake(group(...[1, -1].map((s) => group(
    put(ball(0.3, RED, 'matte', [1, 1, 0.24], 2), 0, 0.98, s * 0.57 * fat), put(ball(0.23, '#2a0a10', 'matte', [1, 1, 0.26], 2), 0, 0.98, s * 0.6 * fat),
    ...[0, 1, 2, 3, 4].map((i) => put(ball(0.07, i % 2 ? BONE : RED), Math.sin(i * 1.3) * 0.25, 0.98 + Math.cos(i * 1.3) * 0.25, s * 0.61 * fat)),
  ))), { shadows: false });
}

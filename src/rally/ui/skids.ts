import * as THREE from 'three';
import type { Relief } from './relief.ts';

const MOST = 900;
/** Co tyle metrów kładzie się nowy kawałek śladu. Dłuższa przerwa to już nowy ślad. */
const PIECE = 0.55;
const GAP = 4;

/** Czarne ślady opon na drodze. Najstarsze znikają, gdy brakuje miejsca na nowe. */
export class SkidMarks {
  readonly mesh: THREE.InstancedMesh;
  relief: Relief;
  private readonly last = new Map<number, THREE.Vector3>();
  private readonly dummy = new THREE.Object3D();
  private next = 0;
  private fresh = false;

  constructor(relief: Relief) {
    this.relief = relief;
    const strip = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(strip, new THREE.MeshBasicMaterial({ color: '#2b2025', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MOST);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  clear(): void {
    this.last.clear();
    this.next = this.mesh.count = 0;
  }

  /** Koło o tym numerze ślizga się w tym miejscu. */
  touch(wheel: number, at: THREE.Vector3, wide: number): void {
    const from = this.last.get(wheel);
    if (!from) {
      this.last.set(wheel, at.clone());
      return;
    }
    const long = Math.hypot(at.x - from.x, at.z - from.z);
    if (long < PIECE) return;
    if (long < GAP) {
      const { dummy } = this;
      this.relief.lay(dummy, (at.x + from.x) / 2, (at.z + from.z) / 2, this.relief.flat ? 0.022 : 0.035, Math.atan2(at.x - from.x, at.z - from.z));
      dummy.scale.set(wide, 1, long * 1.04);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(this.next, dummy.matrix);
      this.next = (this.next + 1) % MOST;
      this.mesh.count = Math.max(this.mesh.count, this.next || MOST);
      this.fresh = true;
    }
    from.copy(at);
  }

  lift(wheel: number): void {
    this.last.delete(wheel);
  }

  update(): void {
    if (this.fresh) this.mesh.instanceMatrix.needsUpdate = true;
    this.fresh = false;
  }
}

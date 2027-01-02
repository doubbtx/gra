import * as THREE from 'three';
import { gooseParts } from './models.ts';

/** Cztery wspólne siatki na cały klucz. Lotki uginają się za ramieniem przy zmianie kierunku. */
export class Flock {
  readonly root = new THREE.Group();
  private readonly body: THREE.InstancedMesh;
  private readonly neck: THREE.InstancedMesh;
  private readonly wing: THREE.InstancedMesh;
  private readonly tip: THREE.InstancedMesh;
  private readonly joint = new THREE.Object3D();
  private readonly base = new THREE.Matrix4();
  private readonly endPoint = new THREE.Matrix4();
  private count = 0;

  constructor(limit: number) {
    const parts = gooseParts();
    const feathers = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.12, side: THREE.DoubleSide });
    const batch = (geo: THREE.BufferGeometry, n: number) => {
      const mesh = new THREE.InstancedMesh(geo, feathers, n);
      mesh.frustumCulled = false;
      this.root.add(mesh);
      return mesh;
    };
    this.body = batch(parts.body, limit);
    this.neck = batch(parts.neck, limit);
    this.wing = batch(parts.wing, limit * 2);
    this.tip = batch(parts.tip, limit * 2);
  }

  begin() {
    this.count = 0;
  }

  add(at: THREE.Matrix4, phase: number, calm: boolean, peck?: number) {
    if (this.count >= this.body.instanceMatrix.count) return;
    const i = this.count++;
    const perched = peck !== undefined;
    const beat = calm ? 0 : Math.sin(phase);
    const reach = calm ? 0 : Math.cos(phase);
    const flap = (perched ? 0.35 : 0.08) + 0.73 * beat;
    this.body.setMatrixAt(i, at);
    const { joint, base, endPoint } = this;
    joint.position.set(0, 0.1, -0.75);
    joint.scale.setScalar(1);
    joint.rotation.set(0.07 * reach - (calm ? 0 : (peck ?? 0) * 0.65), 0.055 * beat, 0);
    joint.updateMatrix();
    this.neck.setMatrixAt(i, base.multiplyMatrices(at, joint.matrix));
    for (let k = 0; k < 2; k++) {
      const side = k ? -1 : 1;
      joint.position.set(side * 0.36, 0.16, -0.1);
      joint.rotation.set(0, 0, side * flap);
      joint.scale.x = side;
      joint.updateMatrix();
      base.multiplyMatrices(at, joint.matrix);
      this.wing.setMatrixAt(i * 2 + k, base);
      joint.position.set(1.1, 0, 0);
      joint.scale.x = 1;
      joint.rotation.set(0, -0.15 * Math.max(0, reach), -0.45 * reach);
      joint.updateMatrix();
      this.tip.setMatrixAt(i * 2 + k, endPoint.multiplyMatrices(base, joint.matrix));
    }
  }

  end() {
    this.body.count = this.neck.count = this.count;
    this.wing.count = this.tip.count = this.count * 2;
    for (const mesh of [this.body, this.neck, this.wing, this.tip]) mesh.instanceMatrix.needsUpdate = true;
  }
}

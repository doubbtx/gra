import * as THREE from 'three';
import { group } from './kit.ts';

/** Cztery groty skierowane do środka: znacznik wybranej osoby, którego nie da się pomylić z obręczą czasu. */
export function corners(color: string): THREE.Group {
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.3, 0.5), new THREE.Vector2(-0.3, 0.5)]);
  const paint = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, depthWrite: false });
  return group(...Array.from({ length: 4 }, (_, i) => {
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).translate(0, 0.98, 0).rotateX(-Math.PI / 2).rotateY((i + 0.5) * (Math.PI / 2)), paint);
    mesh.renderOrder = 4;
    return mesh;
  }));
}

import * as THREE from 'three';

/** Tyle metrów ma jeden pas długiej trasy. */
const LONG = 90;
/** Dalej niż tyle metrów od kamery mgła zasłania wszystko. */
const MIST = 335;

/**
 * Tnie długą okolicę na pasy, żeby karta liczyła tylko te, które widać. Bez tego każde drzewo z całej góry
 * rysowałoby się w każdej klatce, a potem drugi raz w cieniach. Oddaje to, co chowa drobiazgi ukryte we mgle.
 */
export function intoBands(root: THREE.Object3D): (eye: THREE.Vector3) => void {
  const small: THREE.InstancedMesh[] = [];
  const whole: THREE.Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    if (object instanceof THREE.InstancedMesh ? object.count > 8 : object instanceof THREE.Mesh && object.userData.sheet) whole.push(object as THREE.Mesh);
  });
  for (const mesh of whole) {
    const parts = mesh instanceof THREE.InstancedMesh ? scattered(mesh) : solid(mesh);
    for (const part of parts) {
      part.castShadow = mesh.castShadow;
      part.receiveShadow = mesh.receiveShadow;
      part.renderOrder = mesh.renderOrder;
      mesh.parent!.add(part);
      if (part instanceof THREE.InstancedMesh) small.push(part);
    }
    mesh.removeFromParent();
    if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
    else mesh.geometry.dispose();
  }
  return (eye) => {
    for (const mesh of small) mesh.visible = mesh.boundingSphere!.center.distanceTo(eye) - mesh.boundingSphere!.radius < MIST;
  };
}

/** Rozsypane drobiazgi: każdy pas ma własną listę, a bryła i farba są wspólne. */
function scattered(mesh: THREE.InstancedMesh): THREE.InstancedMesh[] {
  const bands = new Map<number, number[]>();
  for (let i = 0; i < mesh.count; i++) {
    const band = Math.floor(mesh.instanceMatrix.array[i * 16 + 14]! / LONG);
    bands.set(band, [...(bands.get(band) ?? []), i]);
  }
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  return [...bands.values()].map((list) => {
    const part = new THREE.InstancedMesh(mesh.geometry, mesh.material, list.length);
    list.forEach((from, to) => {
      mesh.getMatrixAt(from, matrix);
      part.setMatrixAt(to, matrix);
      if (!mesh.instanceColor) return;
      mesh.getColorAt(from, color);
      part.setColorAt(to, color);
    });
    part.computeBoundingSphere();
    return part;
  });
}

/** Jedna duża bryła z osobnych trójkątów: teren albo droga. */
function solid(mesh: THREE.Mesh): THREE.Mesh[] {
  const from = mesh.geometry as THREE.BufferGeometry;
  const spots = from.getAttribute('position').array;
  const bands = new Map<number, number[]>();
  for (let i = 0; i < spots.length; i += 9) {
    const band = Math.floor(spots[i + 2]! / LONG);
    const list = bands.get(band);
    if (list) list.push(i);
    else bands.set(band, [i]);
  }
  return [...bands.values()].map((list) => {
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'color', 'normal']) {
      const all = from.getAttribute(name).array;
      const own = new Float32Array(list.length * 9);
      list.forEach((start, k) => own.set(all.subarray(start, start + 9), k * 9));
      geometry.setAttribute(name, new THREE.BufferAttribute(own, 3));
    }
    return new THREE.Mesh(geometry, mesh.material);
  });
}

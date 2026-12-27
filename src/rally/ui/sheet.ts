import * as THREE from 'three';

/** Zawsze te same liczby z tego samego ziarna, żeby otoczenie nie zmieniało się między wyścigami. */
export function randomFrom(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Zbiera trójkąty jednej dużej bryły. */
export class Sheet {
  private readonly at: number[] = [];
  private readonly colors: number[] = [];
  private readonly color = new THREE.Color();

  triangle(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, paint: string, shade = 1): void {
    this.color.set(paint).multiplyScalar(shade);
    for (const p of [a, b, c]) {
      this.at.push(p.x, p.y, p.z);
      this.colors.push(this.color.r, this.color.g, this.color.b);
    }
  }

  /** Czworokąt widziany z góry albo z drogi. Wierzchołki przeciwnie do ruchu wskazówek zegara. */
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, paint: string, shade = 1): void {
    this.triangle(a, b, c, paint, shade);
    this.triangle(a, c, d, paint, shade * 0.985);
  }

  mesh(shadows = true): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    mesh.receiveShadow = shadows;
    mesh.userData.sheet = true;
    return mesh;
  }
}

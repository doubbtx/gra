import * as THREE from 'three';
import type { Track } from '../sim/types.ts';

/** Oczko siatki, w której zapamiętuje się wysokość. */
const CELL = 2;

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * Wysokość całej okolicy. Na drodze jest dokładnie taka jak w zasadach, a dalej łagodnie przechodzi w zbocze między sąsiednimi kawałkami trasy.
 * Wszystko obok trasy buduje się na płasko i dopiero to pole podnosi każdy punkt na swoje miejsce.
 */
export class Relief {
  readonly flat: boolean;
  private readonly track: Track;
  private readonly known = new Map<number, number>();
  /** Stanowiska dział stoją na płaskim kawałku zbocza. */
  private readonly decks: { x: number; z: number; high: number }[] = [];

  constructor(track: Track) {
    this.track = track;
    this.flat = track.marks.every((m) => m.high === 0);
    if (!this.flat) this.decks = track.posts.map((p) => ({ x: p.x, z: p.y, high: this.slopes(p.x, p.y) }));
  }

  /** Dokładna wysokość w tym miejscu. */
  at(x: number, z: number): number {
    if (this.flat) return 0;
    let high = this.slopes(x, z);
    for (const d of this.decks) {
      const near = 1 - smooth(5.5, 11, Math.hypot(d.x - x, d.z - z));
      high += (d.high - high) * near;
    }
    return high;
  }

  /** Szybsza i trochę mniej dokładna, dla setek drobinek naraz. */
  near(x: number, z: number): number {
    if (this.flat) return 0;
    const [i, j] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    const [u, v] = [x / CELL - i, z / CELL - j];
    const knot = (a: number, b: number) => {
      const key = (a + 4096) * 8192 + b + 4096;
      let high = this.known.get(key);
      if (high === undefined) this.known.set(key, (high = this.at(a * CELL, b * CELL)));
      return high;
    };
    const [a, b, c, d] = [knot(i, j), knot(i + 1, j), knot(i, j + 1), knot(i + 1, j + 1)];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }

  /** O ile zbocze idzie w górę na metr w stronę (dx, dz). */
  rise(x: number, z: number, dx: number, dz: number): number {
    return this.flat ? 0 : (this.at(x + dx * 1.2, z + dz * 1.2) - this.at(x - dx * 1.2, z - dz * 1.2)) / 2.4;
  }

  /** Jak bardzo stromo jest w tym miejscu. */
  steep(x: number, z: number, wide = 3): number {
    if (this.flat) return 0;
    const [dx, dz] = [this.near(x + wide, z) - this.near(x - wide, z), this.near(x, z + wide) - this.near(x, z - wide)];
    return Math.hypot(dx, dz) / (2 * wide);
  }

  /** Kładzie płaski krąg albo kałużę na zboczu. */
  lay(object: THREE.Object3D, x: number, z: number, up: number, turn = 0): void {
    object.position.set(x, this.at(x, z) + up, z);
    object.rotation.set(0, turn, 0);
    if (this.flat) return;
    normal.set(-this.rise(x, z, 1, 0), 1, -this.rise(x, z, 0, 1)).normalize();
    object.quaternion.premultiply(tilt.setFromUnitVectors(UP, normal));
  }

  private slopes(x: number, z: number): number {
    const { marks, step, half, verge, end } = this.track;
    let [least, best, sum, weight] = [Infinity, 0, 0, 0];
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i]!;
      const d = (m.x - x) * (m.x - x) + (m.y - z) * (m.y - z);
      if (d < least) [least, best] = [d, i];
      const w = 1 / ((d + 9) * (d + 9));
      sum += m.high * w;
      weight += w;
    }
    const m = marks[best]!;
    const along = Math.max(-1, Math.min(1, ((x - m.x) * m.tx + (z - m.y) * m.ty) / step));
    const next = (best + Math.sign(along) + marks.length) % marks.length;
    // Na trasie bez okrążeń pierwszy i ostatni kawałek drogi nie są sąsiadami.
    const last = Math.round(end / step);
    const seam = end > 0 && (best === last ? next === last - 1 : best === last - 1 && next === last);
    const road = seam ? m.high : m.high + (marks[next]!.high - m.high) * Math.abs(along);
    const off = Math.abs(-(x - m.x) * m.ty + (z - m.y) * m.tx);
    const away = smooth(half + verge + 1.2, half + verge + 13, Math.max(off, Math.sqrt(least) - step));
    return road + (sum / weight - road) * away;
  }

  /** Podnosi wszystko, co zbudowano na płasko: każdy wierzchołek dużych brył, a rozsypane drobiazgi w całości. */
  raise(root: THREE.Object3D): void {
    if (this.flat) return;
    root.updateMatrixWorld(true);
    const seen = new Map<string, number>();
    const high = (x: number, z: number) => {
      const key = `${x.toFixed(2)} ${z.toFixed(2)}`;
      let h = seen.get(key);
      if (h === undefined) seen.set(key, (h = this.at(x, z)));
      return h;
    };
    const p = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      if (object instanceof THREE.InstancedMesh) {
        for (let i = 0; i < object.count; i++) {
          object.getMatrixAt(i, matrix);
          p.setFromMatrixPosition(matrix);
          matrix.setPosition(p.x, p.y + high(p.x, p.z), p.z);
          object.setMatrixAt(i, matrix);
        }
        object.computeBoundingSphere();
        return;
      }
      const spots = (object.geometry as THREE.BufferGeometry).getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < spots.count; i++) {
        p.fromBufferAttribute(spots, i).applyMatrix4(object.matrixWorld);
        spots.setY(i, spots.getY(i) + high(p.x, p.z));
      }
      if (!object.geometry.index && object.userData.sheet) object.geometry.computeVertexNormals();
      object.geometry.computeBoundingSphere();
    });
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const normal = new THREE.Vector3();
const tilt = new THREE.Quaternion();

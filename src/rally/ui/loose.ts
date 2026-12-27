import * as THREE from 'three';
import { isOpen, nearest } from '../sim/track.ts';
import type { Track } from '../sim/types.ts';
import type { Relief } from './relief.ts';

/** Koło, które odpadło, albo gąsienica, która rozwija się na drodze. */
type Loose = {
  mesh: THREE.Mesh;
  v: THREE.Vector3;
  /** Promień koła. Zero ma gąsienica. */
  r: number;
  roll: number;
  /** Przewraca się na bok: od 0 do 1. */
  tilt: number;
  side: number;
  at: number;
};

const MOST = 14;
const GRAVITY = 17;
/** Koło toczące się wolniej niż tyle metrów na sekundę przewraca się na bok. */
const TIP = 2.2;

/** To, co odpadło pojazdom. Leży przy trasie do końca wyścigu, chyba że zrobi się tego za dużo. */
export class LooseParts {
  readonly root = new THREE.Group();
  track: Track;
  relief: Relief;
  private list: Loose[] = [];

  constructor(track: Track, relief: Relief) {
    this.track = track;
    this.relief = relief;
  }

  clear(): void {
    this.list = [];
    this.root.clear();
  }

  private add(part: Loose): void {
    part.mesh.castShadow = true;
    this.root.add(part.mesh);
    this.list.push(part);
    if (this.list.length > MOST) this.root.remove(this.list.shift()!.mesh);
  }

  /** Koło wyskakuje z rogu pojazdu i toczy się dalej samo. `near` to najbliższy punkt trasy. */
  wheel(mesh: THREE.Mesh, r: number, from: THREE.Vector3, v: THREE.Vector3, near: number): void {
    mesh.position.copy(from);
    // Najpierw kierunek, potem przechył, a dopiero w nim obrót.
    mesh.rotation.order = 'YZX';
    this.add({ mesh, v, r, roll: 0, tilt: 0, side: Math.random() > 0.5 ? 1 : -1, at: near });
  }

  /** Gąsienica zostaje tam, gdzie pękła, i rozwija się w stronę jazdy. */
  belt(mesh: THREE.Mesh, from: THREE.Vector3, turn: number): void {
    this.relief.lay(mesh, from.x, from.z, 0.05, turn);
    mesh.scale.z = 0.05;
    this.add({ mesh, v: new THREE.Vector3(), r: 0, roll: 0, tilt: 0, side: 1, at: 0 });
  }

  move(dt: number): void {
    for (const p of this.list) {
      if (!p.r) {
        p.mesh.scale.z = Math.min(1, p.mesh.scale.z + dt * 2.4);
        continue;
      }
      if (p.tilt >= 1) continue;
      const { mesh, v } = p;
      const pace = Math.hypot(v.x, v.z);
      v.y -= GRAVITY * dt;
      if (!this.relief.flat) {
        // Z górki toczy się samo.
        const [x, z] = [mesh.position.x, mesh.position.z];
        v.x -= this.relief.rise(x, z, 1, 0) * GRAVITY * 0.5 * dt;
        v.z -= this.relief.rise(x, z, 0, 1) * GRAVITY * 0.5 * dt;
      }
      mesh.position.addScaledVector(v, dt);
      // Przewrócone koło leży na boku, więc jest niżej.
      const floor = p.r * (1 - p.tilt * 0.62) + this.relief.near(mesh.position.x, mesh.position.z);
      if (mesh.position.y < floor) {
        mesh.position.y = floor;
        v.y = v.y < -1.5 ? -v.y * 0.5 : 0;
      }
      const slow = Math.exp(-dt * (mesh.position.y > floor + 0.05 ? 0.1 : 0.55 + p.tilt * 4));
      v.x *= slow;
      v.z *= slow;
      this.bank(p);
      if (pace > 0.05) mesh.rotation.y = Math.atan2(v.x, v.z);
      p.roll += (pace / p.r) * dt;
      if (pace < TIP) p.tilt = Math.min(1, p.tilt + dt * 1.7);
      const lean = p.tilt * p.tilt;
      mesh.rotation.z = p.side * lean * (Math.PI / 2 - 0.05);
      mesh.rotation.x = p.roll;
    }
  }

  /** Od wału odbija się już słabo i zostaje na poboczu. */
  private bank(p: Loose): void {
    const { track } = this;
    const { mesh, v } = p;
    p.at = nearest(track, { x: mesh.position.x, y: mesh.position.z }, p.at);
    const m = track.marks[p.at]!;
    const side = -(mesh.position.x - m.x) * m.ty + (mesh.position.z - m.y) * m.tx;
    const over = Math.abs(side) - (track.half + track.verge - p.r);
    // Nad urwiskiem nic go nie zatrzyma.
    if (over <= 0 || isOpen(track, p.at, side)) return;
    const [nx, nz] = [-m.ty * Math.sign(side), m.tx * Math.sign(side)];
    mesh.position.x -= nx * over;
    mesh.position.z -= nz * over;
    const out = v.x * nx + v.z * nz;
    if (out <= 0) return;
    v.x = (v.x - nx * out * 1.3) * 0.7;
    v.z = (v.z - nz * out * 1.3) * 0.7;
  }
}

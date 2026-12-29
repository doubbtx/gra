import * as T from 'three';
import type { Golf, Event } from '../sim/golf.ts';

type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; at: number; size: number; colour: string };
const count = 220;
export class Debris {
  readonly mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshLambertMaterial(), count);
  private bits: Bit[] = [];
  private dummy = new T.Object3D();
  constructor() {
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }
  clear() {
    this.bits = [];
  }
  add(events: readonly Event[], s: Golf) {
    for (const e of events) {
      const p = s.players[e.player];
      if (!p) continue;
      const fire = e.type === 'fire',
        cup = e.type === 'cup';
      if (!fire && e.x === undefined) continue;
      const colour = cup
        ? ['#ffee66', '#ff4945', '#31c5a5', '#f8f3ed']
        : fire
          ? ['#ffb526', '#ffefd2', '#ffffff']
          : e.type === 'blast' || e.type === 'mine'
            ? ['#ff652d', '#ffcd38', '#2d2731']
            : s.plan[s.hole] === 2
              ? ['#c0f6ff', '#f4faff']
              : ['#8e552b', '#f4c278', '#f6e5bb'];
      const n = cup ? 35 : 18;
      for (let j = 0; j < n; j++) {
        const angle = j * 2.4,
          speed = 2 + (j % 6);
        this.bits.push({
          x: e.x ?? p.fromX + p.dx * 2,
          y: e.y ?? p.fromY + p.dy * 2,
          z: (e.z ?? p.z) + 0.5,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          vz: (cup ? 9 : 3) + (j % 6),
          at: s.tick,
          size: cup ? 0.12 : fire ? 0.32 : 0.18,
          colour: colour[j % colour.length]!,
        });
      }
    }
    if (this.bits.length > count) this.bits.splice(0, this.bits.length - count);
  }
  draw(tick: number) {
    this.bits = this.bits.filter((b) => tick - b.at < 52);
    const d = this.dummy;
    this.mesh.count = this.bits.length;
    this.bits.forEach((b, i) => {
      const t = Math.max(0, (tick - b.at) / 60);
      d.position.set(b.x + t * b.vx, b.z + t * b.vz - 10 * t * t, -b.y - t * b.vy);
      d.scale.setScalar(b.size * (1 - t));
      d.rotation.set(t * 9, i, t * 7);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
      this.mesh.setColorAt(i, new T.Color(b.colour));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

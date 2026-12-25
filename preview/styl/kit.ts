import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type Look = {
  name: string;
  /** Mnożnik gęstości siatki. Mały daje widoczne ścianki. */
  detail: number;
  faceted: boolean;
  material(color: string, kind: Kind): THREE.Material;
  sky: [top: string, bottom: string];
  fog: [color: string, near: number, far: number];
  sun: { color: string; power: number; at: [number, number, number] };
  fill: { sky: string; ground: string; power: number };
  exposure: number;
  lamps: boolean;
};
export type Kind = 'cloth' | 'skin' | 'metal' | 'gloss' | 'stone' | 'leaf';

/** Zestaw klocków: te same kształty, różny styl. */
export class Kit {
  readonly look: Look;
  private readonly cache = new Map<string, THREE.Material>();
  constructor(look: Look) {
    this.look = look;
  }

  private n(count: number): number {
    return Math.max(4, Math.round(count * this.look.detail));
  }

  mat(color: string, kind: Kind = 'cloth'): THREE.Material {
    const key = color + kind;
    let m = this.cache.get(key);
    if (!m) this.cache.set(key, (m = this.look.material(color, kind)));
    return m;
  }

  mesh(geometry: THREE.BufferGeometry, color: string | THREE.Material, kind?: Kind): THREE.Mesh {
    const m = new THREE.Mesh(geometry, typeof color === 'string' ? this.mat(color, kind) : color);
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  ball(r: number, color: string, kind?: Kind, scale: [number, number, number] = [1, 1, 1]): THREE.Mesh {
    const m = this.mesh(new THREE.SphereGeometry(r, this.n(28), this.n(20)), color, kind);
    m.scale.set(...scale);
    return m;
  }

  tube(top: number, bottom: number, h: number, color: string, kind?: Kind, sides = 28): THREE.Mesh {
    return this.mesh(new THREE.CylinderGeometry(top, bottom, h, this.n(sides)), color, kind);
  }

  box(w: number, h: number, d: number, color: string | THREE.Material, kind?: Kind, round = 0.04): THREE.Mesh {
    const r = Math.min(round, w / 2.1, h / 2.1, d / 2.1);
    const g = this.look.faceted ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 3, r);
    return this.mesh(g, color, kind);
  }

  lathe(profile: [number, number][], color: string, kind?: Kind, sides = 36): THREE.Mesh {
    const points = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const line = this.look.faceted ? points : new THREE.SplineCurve(points).getPoints(profile.length * 6);
    for (const p of line) p.x = Math.max(0, p.x);
    return this.mesh(new THREE.LatheGeometry(line, this.n(sides)), color, kind);
  }

  ring(r: number, thick: number, color: string, kind?: Kind): THREE.Mesh {
    const m = this.mesh(new THREE.TorusGeometry(r, thick, this.n(12), this.n(36)), color, kind);
    m.rotation.x = Math.PI / 2;
    return m;
  }

  /** Kończyna albo pręt między dwoma punktami. */
  limb(from: THREE.Vector3Like, to: THREE.Vector3Like, r: number, color: string, kind?: Kind): THREE.Mesh {
    const a = new THREE.Vector3().copy(from);
    const b = new THREE.Vector3().copy(to);
    const m = this.mesh(new THREE.CapsuleGeometry(r, a.distanceTo(b), this.n(8), this.n(18)), color, kind);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    return m;
  }

  path(points: [number, number, number][], r: number, color: string, kind?: Kind): THREE.Mesh {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return this.mesh(new THREE.TubeGeometry(curve, points.length * 5, r, this.n(9)), color, kind);
  }

  /** Płaski kształt nadmuchany w bryłę. */
  slab(draw: (s: THREE.Shape) => void, depth: number, puff: number, color: string, kind?: Kind): THREE.Mesh {
    const s = new THREE.Shape();
    draw(s);
    const g = new THREE.ExtrudeGeometry(s, {
      depth, bevelEnabled: true, bevelSize: puff, bevelThickness: puff,
      bevelSegments: this.look.faceted ? 1 : 5, curveSegments: this.look.faceted ? 4 : 16,
    });
    g.translate(0, 0, -depth / 2);
    return this.mesh(g, color, kind);
  }
}

export function put<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  if (rx || ry || rz) o.rotation.set(rx, ry, rz);
  return o;
}

export function group(...parts: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  if (parts.length) g.add(...parts);
  return g;
}

/** Tekstura rysowana na płótnie, np. tynk, asfalt albo napis. */
export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

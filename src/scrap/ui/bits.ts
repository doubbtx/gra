import * as THREE from 'three';

type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; born: number; life: number; from: number; to: number; fall: number; drag: number; color: THREE.Color };
const MOST = 620;

/** Iskry, ogień, dym, woda i złom w powietrzu. Jedna bryła na wszystko, więc dużo ich nic nie kosztuje. */
export class Bits {
  readonly mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), MOST);
  private bits: Bit[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly colors = new Map<string, THREE.Color>();
  private time = 0;
  /** Jaka część iskier naprawdę leci. Cudza bójka na drugim końcu placu nie musi zasłaniać własnej. */
  share = 1;
  /** Podłoga, od której drobiny się odbijają. W górach jej nie ma i lecą dalej. */
  floor = 0.06;

  constructor() {
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  clear(): void {
    this.bits = [];
  }

  /** Jedna drobina. `from` i `to` to promień na początku i na końcu, `fall` ciążenie, a `drag` hamowanie. */
  add(at: THREE.Vector3, way: readonly [number, number, number], color: string, { life = 0.5, from = 0.12, to = 0, fall = 9, drag = 0 }: { life?: number; from?: number; to?: number; fall?: number; drag?: number } = {}): void {
    if (!this.colors.has(color)) this.colors.set(color, new THREE.Color(color));
    if (this.bits.length >= MOST) this.bits.splice(0, 20);
    this.bits.push({ x: at.x, y: at.y, z: at.z, vx: way[0], vy: way[1], vz: way[2], born: this.time, life, from, to, fall, drag, color: this.colors.get(color)! });
  }

  /** Rozprysk we wszystkie strony. */
  burst(at: THREE.Vector3, count: number, speed: number, colors: readonly string[], more: Parameters<Bits['add']>[3] & { up?: number } = {}): void {
    const { up = 0.6, life = 0.6, ...rest } = more;
    for (let i = 0; i < count * this.share; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65);
      this.add(at, [Math.sin(a) * s, s * up * (0.3 + Math.random()), Math.cos(a) * s], colors[i % colors.length]!, { ...rest, life: life * (0.6 + Math.random() * 0.6) });
    }
  }

  /** Drobina tuż przed okiem maleje, bo inaczej jedna iskra zasłoniłaby całą szybę. */
  draw(dt: number, eye: THREE.Vector3): void {
    this.time += dt;
    const { dummy } = this;
    this.bits = this.bits.filter((b) => this.time - b.born < b.life);
    this.mesh.count = this.bits.length;
    this.bits.forEach((b, i) => {
      const k = 1 - Math.min(1, b.drag * dt);
      b.vx *= k;
      b.vz *= k;
      b.vy = b.vy * k - b.fall * dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.y += b.vy * dt;
      if (b.y < this.floor) {
        b.y = this.floor;
        b.vy = Math.abs(b.vy) * 0.3;
        b.vx *= 0.7;
        b.vz *= 0.7;
      }
      const t = (this.time - b.born) / b.life;
      dummy.position.set(b.x, b.y, b.z);
      dummy.scale.setScalar(Math.max(0.001, b.from + (b.to - b.from) * t) * (t > 0.85 ? (1 - t) / 0.15 : 1) * Math.max(0.1, Math.min(1, (Math.hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z) - 0.9) / 4)));
      dummy.rotation.set(t * 5 + i, i * 2.1, t * 4);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
      this.mesh.setColorAt(i, b.color);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Proste kreski między dwoma punktami: smugi, liny i prąd. */
export class Beams {
  readonly root = new THREE.Group();
  private readonly pool: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>[] = [];
  private used = 0;
  private readonly shape = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).rotateX(Math.PI / 2);

  private readonly eye = new THREE.Vector3();

  start(eye: THREE.Vector3): void {
    this.used = 0;
    this.eye.copy(eye);
  }

  line(from: THREE.Vector3, to: THREE.Vector3, r: number, color: string): void {
    let mesh = this.pool[this.used];
    if (!mesh) {
      mesh = new THREE.Mesh(this.shape, new THREE.MeshBasicMaterial());
      this.pool.push(mesh);
      this.root.add(mesh);
    }
    this.used++;
    mesh.visible = true;
    mesh.material.color.set(color);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.lookAt(to);
    // Kreska tuż przy oku byłaby gruba jak belka, więc z bliska cienieje.
    const long = from.distanceToSquared(to) || 1;
    const t = THREE.MathUtils.clamp(this.eye.clone().sub(from).dot(to.clone().sub(from)) / long, 0, 1);
    const near = this.eye.distanceTo(from.clone().lerp(to, t));
    const thin = r * THREE.MathUtils.clamp(near / 4, 0.12, 1);
    mesh.scale.set(thin, thin, Math.max(0.01, Math.sqrt(long)));
  }

  /** Zygzak, czyli prąd. */
  arc(from: THREE.Vector3, to: THREE.Vector3, r: number, color: string, wild = 0.35): void {
    let last = from.clone();
    for (let i = 1; i <= 5; i++) {
      const next = from.clone().lerp(to, i / 5);
      if (i < 5) next.add(new THREE.Vector3((Math.random() - 0.5) * wild, (Math.random() - 0.5) * wild, (Math.random() - 0.5) * wild));
      this.line(last, next, r, color);
      last = next;
    }
  }

  end(): void {
    for (let i = this.used; i < this.pool.length; i++) this.pool[i]!.visible = false;
  }
}

import * as THREE from 'three';

export type Gap = { x: number; z: number; r: number; /** Jak bardzo otwarta, od 0 do 1. */ open: number };
export type Glow = { x: number; z: number; r: number; power: number; color: THREE.Color };

const STEP = 1.5;
/** Ile metrów mgły wychodzi poza poligon. Dalej leżą większe, nieruchome kłęby. */
const EDGE = 4;
const dummy = new THREE.Object3D();
const color = new THREE.Color();
const noise = (x: number, z: number) => {
  const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Kłąb: góra jasna, a dół wpada w fiolet, więc między kłębami robią się miękkie cienie. */
function puff(): THREE.BufferGeometry {
  const shape = new THREE.SphereGeometry(1, 12, 8);
  const at = shape.getAttribute('position');
  const colors = new Float32Array(at.count * 3);
  const [low, high] = [new THREE.Color('#a9abcf'), new THREE.Color('#ffffff')];
  for (let i = 0; i < at.count; i++) color.lerpColors(low, high, Math.max(0, Math.min(1, at.getY(i) * 0.95 + 0.42))).toArray(colors, i * 3);
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return shape;
}

/** Mgła z kłębów. Każdy kłąb maleje, gdy jest w dziurze, i świeci, gdy obok błysnęło. */
export class Bank {
  readonly root = new THREE.Group();
  private readonly material = new THREE.MeshLambertMaterial({ vertexColors: true });
  private readonly shape = puff();
  private puffs: { x: number; y: number; z: number; size: number; turn: number; phase: number; shade: THREE.Color; grown: number }[] = [];
  private mesh: THREE.InstancedMesh | null = null;
  private sea: THREE.InstancedMesh | null = null;
  /** Ile mgły zostało: 1 to cała, 0 nic. */
  level = 1;

  build(w: number, h: number, shades: readonly string[]): void {
    for (const mesh of [this.mesh, this.sea]) {
      if (!mesh) continue;
      this.root.remove(mesh);
      mesh.dispose();
    }
    const colors = shades.map((shade) => new THREE.Color(shade));
    this.puffs = [];
    for (let z = -h / 2 - EDGE; z <= h / 2 + EDGE; z += STEP * 0.92) {
      const row = Math.round(z / STEP) % 2 ? 0 : STEP / 2;
      for (let x = -w / 2 - EDGE; x <= w / 2 + EDGE; x += STEP) {
        const [a, b, c] = [noise(x, z), noise(z + 7, x), noise(x + 3, z + 9)];
        this.puffs.push({ x: x + row + (a - 0.5) * 0.7, y: 0.7 + b * b * 1.2, z: z + (c - 0.5) * 0.7, size: 1.2 + a * a * 0.95, turn: b * 6, phase: c * 6.3, shade: colors[Math.floor(c * colors.length)]!, grown: 1 });
      }
    }
    this.mesh = new THREE.InstancedMesh(this.shape, this.material, this.puffs.length);
    this.mesh.frustumCulled = false;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.puffs.length * 3), 3);

    const far: [number, number, number, number][] = [];
    for (let z = -h / 2 - 34; z <= h / 2 + 16; z += 3.1) {
      for (let x = -w / 2 - 30; x <= w / 2 + 30; x += 3.3) {
        if (Math.abs(x) < w / 2 + EDGE - 0.5 && Math.abs(z) < h / 2 + EDGE - 0.5) continue;
        far.push([x + (noise(x, z) - 0.5) * 1.6, 0.4 + noise(z, x) * 1.1, z + (noise(x + 1, z) - 0.5) * 1.6, 2.6 + noise(x, z + 2) * 1.1]);
      }
    }
    this.sea = new THREE.InstancedMesh(this.shape, this.material, far.length);
    this.sea.frustumCulled = false;
    far.forEach(([x, y, z, size], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, noise(x, z) * 6, 0);
      dummy.scale.set(size, size * 0.7, size);
      dummy.updateMatrix();
      this.sea!.setMatrixAt(i, dummy.matrix);
      this.sea!.setColorAt(i, colors[i % colors.length]!);
    });
    this.root.add(this.mesh, this.sea);
  }

  draw(time: number, dt: number, gaps: readonly Gap[], glows: readonly Glow[], calm: boolean): void {
    const { mesh } = this;
    if (!mesh) return;
    const t = calm ? 0 : time / 1000;
    const grow = 1 - Math.exp(-dt * 9);
    this.puffs.forEach((p, i) => {
      let want = this.level;
      for (const gap of gaps) {
        // Kamera patrzy z ukosa, więc dziura sięga trochę dalej w stronę patrzącego.
        const [dx, dz] = [p.x - gap.x, p.z - gap.z - 0.6];
        const d = Math.sqrt(dx * dx + dz * dz);
        const k = Math.max(0, Math.min(1, (d - gap.r + 0.5) / 1.5));
        want = Math.min(want, 1 - gap.open * (1 - k));
      }
      p.grown += (want - p.grown) * grow;
      const size = p.grown < 0.03 ? 0 : p.size * p.grown * (1 + Math.sin(t * 0.8 + p.phase) * 0.06);
      dummy.position.set(p.x + Math.sin(t * 0.23 + p.phase) * 0.35, p.y * (0.4 + p.grown * 0.6) + Math.sin(t * 0.6 + p.phase * 2) * 0.1 - (1 - this.level) * 1.5, p.z + Math.cos(t * 0.19 + p.phase) * 0.3);
      dummy.rotation.set(0, p.turn + t * 0.05, 0);
      dummy.scale.set(size, size * 0.82, size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.copy(p.shade);
      for (const glow of glows) {
        const [dx, dz] = [p.x - glow.x, p.z - glow.z];
        const k = 1 - Math.sqrt(dx * dx + dz * dz) / glow.r;
        if (k > 0) color.lerp(glow.color, Math.min(1, k * 1.3) * glow.power);
      }
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  }
}

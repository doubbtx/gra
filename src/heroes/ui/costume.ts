import * as THREE from 'three';
import { GENERALS, type General } from '../../data/generals.ts';
import type { Figure } from '../../ui/figure.ts';
import { bake, ball, box, group, lathe, limb, put } from '../../ui/kit.ts';
import { bodyRadius } from '../../ui/model.ts';

/** Majtki na spodniach: tło, wzór i kolor gumki. */
const PANTS = [
  { base: '#fdf6ea', spots: '#d8303c', band: '#d8303c' },
  { base: '#d8303c', spots: '#fdf6ea', band: '#fdf6ea' },
  { base: '#ffd23a', spots: '#2b2430', band: '#2b2430' },
  { base: '#8fd0f0', spots: '#fdf6ea', band: '#2f5fa8' },
  { base: '#f6a8bf', spots: '#c02f5e', band: '#fdf6ea' },
  { base: '#9ed36a', spots: '#fdf6ea', band: '#2f6b3a' },
  { base: '#e8833a', spots: '#4a2a1c', band: '#4a2a1c' },
  { base: '#c9b8f0', spots: '#5b3f9c', band: '#5b3f9c' },
] as const;

/** Ubiera generała: majtki na spodnie, maska i karnisz, na którym wisi peleryna z zasłony. Zwraca trzy dodatki, po jednym na gatunek. */
export function dress(figure: Figure, general: number, seat: number): THREE.Object3D[] {
  const g = GENERALS[general]!;
  const fat = g.girth;
  const { base, spots, band } = PANTS[seat % PANTS.length]!;
  const upper = figure.root.getObjectByName('hat')!.parent!;
  const pants = group(
    lathe([[0.3, 0.4], [0.56, 0.45], [0.64, 0.56], [0.635, 0.68]], base, 'matte', 16),
    lathe([[0.63, 0.67], [0.655, 0.7], [0.63, 0.74]], band, 'matte', 16),
  );
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    pants.add(put(ball(0.05, spots, 'matte', [1, 1, 0.3], 1), Math.sin(a) * 0.63, 0.53 + (i % 2) * 0.09, Math.cos(a) * 0.63, 0, a));
  }
  pants.scale.set(fat, 1, fat);
  const mask = group();
  for (const s of [-1, 1]) {
    mask.add(
      put(ball(0.155, '#241f2b', 'matte', [1.1, 0.72, 0.5], 2), s * 0.122, 1.783, 0.262, 0, s * 0.3),
      put(ball(0.078, '#fffdf6', 'glow', [1.15, 0.72, 0.5], 2), s * 0.122, 1.783, 0.322, 0, s * 0.3, s * -0.2),
      limb([s * 0.2, 1.785, 0.24], [s * 0.345, 1.78, -0.02], 0.045, '#241f2b'),
    );
  }
  const rod = group(limb([-0.62 * fat, 1.43, -0.22], [0.62 * fat, 1.43, -0.22], 0.032, '#d9a441', 'shiny'));
  for (const s of [-1, 1]) rod.add(put(ball(0.075, '#d9a441', 'shiny'), s * 0.66 * fat, 1.43, -0.22));
  for (let i = -3; i <= 3; i++) rod.add(put(box(0.03, 0.1, 0.09, '#f2cf6a', 'shiny'), i * 0.16 * fat, 1.43, -0.22));
  const all = bake(group(pants, mask, rod), { vary: 0.02 });
  const kits = kitModels(g);
  upper.add(all, ...kits);
  return kits;
}

/** Osiłek ma pas mistrza i pokrywki na barkach, Śmigacz gogle i błyskawicę, a Kombinator kołnierz hrabiego i znak zapytania. */
function kitModels(g: General): THREE.Object3D[] {
  const { girth: fat, uniform, trim } = g;
  const gold = '#f2cf6a';
  const front = 0.62 * fat;
  const strong = group(
    put(box(0.46, 0.3, 0.09, gold, 'shiny'), 0, 0.72, front), put(ball(0.1, '#d8303c', 'shiny', [1, 1, 0.5], 1), 0, 0.72, front + 0.05), ...[-1, 1].map((s) => put(box(0.2, 0.22, 0.08, gold, 'shiny'), s * 0.34, 0.72, front - 0.07, 0, s * 0.5)),
    ...[-1, 1].flatMap((s) => [put(ball(0.3, '#c9ced6', 'shiny', [1, 0.36, 1], 2), s * 0.47 * fat, 1.42, 0, 0, 0, s * -0.45), put(ball(0.07, '#2b2430'), s * 0.53 * fat, 1.55, 0)]),
  );
  const bolt = [[0.12, 1.3], [-0.06, 1.08], [0.07, 1.06], [-0.1, 0.84]] as const;
  const chest = (y: number) => (bodyRadius(g, y) + 0.02) * fat;
  const quick = group(
    ...[-1, 1].flatMap((s) => [put(ball(0.17, '#2b2430', 'matte', [1, 0.9, 0.6], 2), s * 0.14, 1.79, 0.3, 0, s * 0.3), put(ball(0.125, '#ffd23a', 'glow', [1, 0.9, 0.6], 2), s * 0.145, 1.79, 0.355, 0, s * 0.3)]),
    ...bolt.slice(1).map(([x, y], i) => limb([bolt[i]![0], bolt[i]![1], chest(bolt[i]![1])], [x, y, chest(y)], 0.055, '#ffd23a', 'glow')),
    ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => limb([s * 0.31, 1.74 + i * 0.05, -0.04], [s * (0.43 + i * 0.03), 1.84 + i * 0.13, -0.34 - i * 0.05], 0.05, i % 2 ? '#ffd23a' : '#fffaf0'))),
  );
  const hook = [[-0.12, 1.24], [-0.05, 1.33], [0.08, 1.31], [0.11, 1.2], [0.01, 1.11], [0, 1.03]] as const;
  const sly = group(
    ...[-2, -1, 0, 1, 2].map((i) => put(box(0.27, 0.56, 0.05, i % 2 ? uniform : trim), Math.sin(i * 0.62) * 0.47 * fat, 1.63, -Math.cos(i * 0.62) * 0.4, 0.22, i * -0.62, 0)),
    ...hook.slice(1).map(([x, y], i) => limb([hook[i]![0], hook[i]![1], chest(hook[i]![1])], [x, y, chest(y)], 0.045, '#8fe07a', 'glow')), put(ball(0.06, '#8fe07a', 'glow'), 0, 0.92, chest(0.92)),
  );
  return [strong, quick, sly].map((one) => bake(one, { vary: 0.02 }));
}

const ROWS = 9;
const COLUMNS = 7;
const v = new THREE.Vector3();
const way = new THREE.Vector3();

/** Peleryna z zasłony: łańcuch punktów, który ciągnie się za generałem, i rozpięty na nim materiał. */
export class Cape {
  readonly mesh: THREE.Mesh;
  private readonly spine: THREE.Vector3[] = [];
  private readonly old: THREE.Vector3[] = [];
  private readonly at: THREE.BufferAttribute;
  /** Ile razy dłuższa od zwykłej. */
  long = 1;

  constructor(color: string, trim: string, seat: number) {
    const geometry = new THREE.PlaneGeometry(1, 1, COLUMNS - 1, ROWS - 1).toNonIndexed();
    this.at = geometry.getAttribute('position') as THREE.BufferAttribute;
    this.at.setUsage(THREE.DynamicDrawUsage);
    // Wzór zasłony: pasy, kratka albo obszycie, zależnie od miejsca przy stole.
    const paint = new Float32Array(this.at.count * 3);
    const [base, extra] = [new THREE.Color(color), new THREE.Color(trim)];
    for (let i = 0; i < this.at.count; i += 6) {
      const cell = i / 6;
      const [x, y] = [cell % (COLUMNS - 1), Math.floor(cell / (COLUMNS - 1))];
      const spot = y === ROWS - 2 || (seat % 3 === 0 ? x % 2 === 1 : seat % 3 === 1 ? (x + y) % 3 === 0 : y % 3 === 1);
      for (let k = i; k < i + 6; k++) (spot ? extra : base).toArray(paint, k * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(paint, 3));
    this.mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }));
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    for (let i = 0; i < ROWS; i++) {
      this.spine.push(new THREE.Vector3());
      this.old.push(new THREE.Vector3());
    }
  }

  /** Ustawia pelerynę od nowa, na przykład po skoku w inne miejsce. */
  reset(from: THREE.Vector3): void {
    this.spine.forEach((p, i) => this.old[i]!.copy(p.set(from.x, from.y - i * 0.3, from.z)));
  }

  /** `left` i `right` to końce karnisza, `back` to tył generała. */
  update(left: THREE.Vector3, right: THREE.Vector3, back: THREE.Vector3, time: number, dt: number, scale: number): void {
    const { spine, old } = this;
    const long = (2.05 * scale * this.long) / (ROWS - 1);
    const top = v.copy(left).add(right).multiplyScalar(0.5);
    if (top.distanceTo(spine[0]!) > 9) this.reset(top);
    spine[0]!.copy(top);
    const still = Math.min(1, dt * 60);
    for (let i = 1; i < ROWS; i++) {
      const p = spine[i]!;
      way.copy(p).sub(old[i]!).multiplyScalar(0.9);
      old[i]!.copy(p);
      p.add(way.multiplyScalar(still));
      p.y -= 0.018 * scale * still;
      // Odpychanie od pleców i trzepotanie.
      p.addScaledVector(back, (0.022 + 0.018 * Math.sin(time / 90 + i * 0.9)) * scale * still);
    }
    for (let pass = 0; pass < 3; pass++) for (let i = 1; i < ROWS; i++) {
      way.copy(spine[i]!).sub(spine[i - 1]!);
      const d = way.length() || 1;
      if (i === 1 || d > long) spine[i]!.copy(spine[i - 1]!).addScaledVector(way, long / d);
      // Peleryna leży na plecach, a nie w nich.
      const out = way.copy(spine[i]!).sub(top).dot(back);
      const least = Math.min(0.44, 0.16 + i * 0.09) * scale;
      if (out < least) spine[i]!.addScaledVector(back, least - out);
    }
    const across = way.copy(right).sub(left);
    const wide = across.length() || 1;
    across.divideScalar(wide);
    let k = 0;
    const point = (x: number, y: number) => {
      const s = x / (COLUMNS - 1) - 0.5;
      const spread = wide * (1 + (y / (ROWS - 1)) * 0.75);
      const fold = Math.sin(s * 15 + y * 0.5 + time / 160) * 0.07 * scale * (0.3 + y / ROWS);
      const p = spine[y]!;
      this.at.setXYZ(k++, p.x + across.x * s * spread + back.x * fold, p.y + across.y * s * spread + back.y * fold, p.z + across.z * s * spread + back.z * fold);
    };
    for (let y = 0; y < ROWS - 1; y++) for (let x = 0; x < COLUMNS - 1; x++) {
      point(x, y);
      point(x, y + 1);
      point(x + 1, y);
      point(x, y + 1);
      point(x + 1, y + 1);
      point(x + 1, y);
    }
    this.at.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

const INK = new THREE.MeshBasicMaterial({ color: '#17131c', side: THREE.BackSide, fog: true });
const inked = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

/** Czarny obrys jak w kreskówce: ta sama bryła, trochę większa i wywrócona na lewą stronę. */
export function outline(root: THREE.Object3D, width: number): void {
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => o instanceof THREE.Mesh && o.material !== INK && meshes.push(o));
  for (const mesh of meshes) {
    const source = mesh.geometry as THREE.BufferGeometry;
    let shell = inked.get(source);
    if (!shell) {
      const at = source.getAttribute('position');
      const normal = source.getAttribute('normal');
      const sums = new Map<string, THREE.Vector3>();
      const keyOf = (i: number) => `${Math.round(at.getX(i) * 400)},${Math.round(at.getY(i) * 400)},${Math.round(at.getZ(i) * 400)}`;
      for (let i = 0; i < at.count; i++) {
        const key = keyOf(i);
        const sum = sums.get(key) ?? new THREE.Vector3();
        sums.set(key, sum.add(v.set(normal.getX(i), normal.getY(i), normal.getZ(i))));
      }
      for (const sum of sums.values()) sum.normalize();
      const out = new Float32Array(at.count * 3);
      for (let i = 0; i < at.count; i++) {
        const n = sums.get(keyOf(i))!;
        out.set([at.getX(i) + n.x * width, at.getY(i) + n.y * width, at.getZ(i) + n.z * width], i * 3);
      }
      shell = new THREE.BufferGeometry();
      shell.setAttribute('position', new THREE.BufferAttribute(out, 3));
      if (source.index) shell.setIndex(source.index);
      for (const name of ['skinIndex', 'skinWeight']) if (source.hasAttribute(name)) shell.setAttribute(name, source.getAttribute(name));
      inked.set(source, shell);
    }
    // Obrys zgina się w tych samych stawach co generał.
    const line = mesh instanceof THREE.SkinnedMesh ? new THREE.SkinnedMesh(shell, INK) : new THREE.Mesh(shell, INK);
    if (line instanceof THREE.SkinnedMesh) line.bind((mesh as THREE.SkinnedMesh).skeleton, (mesh as THREE.SkinnedMesh).bindMatrix);
    line.name = 'ink';
    mesh.add(line);
  }
}

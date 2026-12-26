import * as THREE from 'three';
import type { Art } from '../../ui/figure.ts';
import { bake, ball, box, group, limb, part, put, tube } from '../../ui/kit.ts';
import { UNITS } from '../../ui/yard.ts';
import { LOOK } from '../data/look.ts';
import { RULES, TRAP_KINDS, TRAP_SIZE } from '../data/rules.ts';
import { kettleAt } from '../sim/track.ts';
import type { RunState, Track, Trap, TrapKind } from '../sim/types.ts';
import { coil, striped } from './shapes.ts';

const m = (units: number) => units / UNITS;
/** Trzy przerwy po osiem pułapek i zapas. */
const CAPACITY = 32;

/** Bryła pułapki ze środkiem w (0, 0, 0). `hat` to miejsce na czapkę właściciela, żeby było widać, czyja to robota. */
export type TrapModel = { root: THREE.Group; hat: readonly [x: number, y: number, z: number] };

/** Kula z rogami wkopana do połowy. Czerwony krąg pokazuje, gdzie wybucha. */
function mine(): TrapModel {
  const r = m(RULES.mineTrigger);
  const root = group(
    put(tube(r, r, 0.05, LOOK.red, 'matte', 16), 0, 0.025, 0),
    put(tube(r * 0.8, r * 0.8, 0.06, LOOK.white, 'matte', 16), 0, 0.03, 0),
    put(tube(r * 0.62, r * 0.62, 0.07, LOOK.red, 'matte', 16), 0, 0.035, 0),
    put(ball(0.52, LOOK.dark, 'matte', [1, 0.84, 1], 2), 0, 0.06, 0),
    put(tube(0.53, 0.53, 0.07, '#4a4d58', 'matte', 12), 0, 0.12, 0),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const [x, z] = [Math.cos(a), Math.sin(a)];
    root.add(limb([x * 0.4, 0.3, z * 0.4], [x * 0.58, 0.42, z * 0.58], 0.05, '#4a4d58', 'matte', 5), put(ball(0.085, LOOK.gold), x * 0.62, 0.45, z * 0.62));
  }
  return { root, hat: [0, 0.48, 0] };
}

/** Kozły z krzyżaków i dwa zwoje drutu. */
function wire(long: number, wide: number): TrapModel {
  const high = m(RULES.wireHeight);
  const deep = Math.min(long / 2 - 0.1, m(RULES.wireDepth) / 2 + 0.12);
  const root = group();
  for (let i = 0; i < 4; i++) {
    const z = -wide / 2 + 0.2 + (i / 3) * (wide - 0.4);
    for (const s of [-1, 1]) {
      root.add(limb([-s * deep, 0.05, z], [s * deep, high - 0.06, z], 0.065, LOOK.wood[i % 2]!, 'matte', 5));
      // Końce kołków są pomalowane na czerwono, żeby zasieki było widać z daleka.
      root.add(put(ball(0.095, LOOK.red), s * deep, high - 0.06, z));
    }
  }
  root.add(put(limb([0, 0, -wide / 2 + 0.1], [0, 0, wide / 2 - 0.1], 0.05, LOOK.wood[2]!, 'matte', 5), 0, high * 0.58, 0));
  for (const s of [-1, 1]) root.add(put(coil(wide - 0.2, high * 0.46, 11, 0.026), s * deep * 0.42, high * 0.5, 0, 0, 0, s));
  // Czapka wisi na skrajnym koźle, a nie tam, gdzie się skacze.
  return { root, hat: [0, high * 0.9, -wide / 2 + 0.32] };
}

/** Niebieska tafla ze ściętymi rogami. Leży płasko, więc nic na niej nie udaje przeszkody. */
function ice(long: number, wide: number): TrapModel {
  const plate = (grow: number, y: number, color: string, finish: 'matte' | 'shiny') => {
    const [w, d, c] = [long / 2 - grow, wide / 2 - grow, 0.55];
    const shape = new THREE.Shape([[-w + c, -d], [w - c * 0.6, -d], [w, -d + c * 0.8], [w, d - c], [w - c, d], [-w + c * 0.5, d], [-w, d - c * 0.6], [-w, -d + c]].map(([x, z]) => new THREE.Vector2(x, z)));
    return put(part(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), color, finish), 0, y, 0);
  };
  const root = group(plate(0.06, 0.012, LOOK.iceEdge, 'matte'), plate(0.24, 0.022, LOOK.ice, 'shiny'));
  const crack = (x: number, z: number, length: number, turn: number) => root.add(put(box(length, 0.008, 0.055, LOOK.white), x, 0.03, z, 0, turn));
  // Pęknięcia rozchodzą się od jednego miejsca, w które już ktoś przydzwonił.
  for (const [a, length] of [[0.3, 1.9], [1.35, 1.2], [2.2, 1.5], [3.5, 1.3], [4.4, 1.7], [5.4, 1.1]] as const) {
    crack(-0.35 + Math.cos(a) * length * 0.5, 0.3 - Math.sin(a) * length * 0.5, length, a);
    crack(-0.35 + Math.cos(a) * length + Math.cos(a + 0.6) * 0.28, 0.3 - Math.sin(a) * length - Math.sin(a + 0.6) * 0.28, 0.56, a + 0.6);
  }
  // Zamarznięta ryba
  root.add(
    put(part(new THREE.CircleGeometry(0.34, 8).rotateX(-Math.PI / 2), '#1f5a86'), 1.1, 0.031, 1.15, 0, 0.5),
    put(part(new THREE.CircleGeometry(0.24, 3).rotateX(-Math.PI / 2), '#1f5a86'), 1.5, 0.031, 0.93, 0, 0.5),
    put(part(new THREE.CircleGeometry(0.05, 5).rotateX(-Math.PI / 2), LOOK.white), 0.95, 0.034, 1.16),
  );
  root.children.slice(-3, -1).forEach((o, i) => o.scale.set(1, 1, i ? 1 : 0.55));
  return { root, hat: [long / 2 - 0.75, 0.05, -wide / 2 + 0.75] };
}

/** Kocioł z grochówką na szynach. Pasy na zderzakach pokazują, w którą stronę jeździ. */
function kettle(): TrapModel {
  const r = m(RULES.kettleRadius);
  const root = group(
    put(tube(r * 0.94, r * 0.8, 0.86, LOOK.army[0], 'matte', 12), 0, 0.92, 0),
    put(tube(r, r, 0.12, LOOK.gold, 'matte', 12), 0, 1.38, 0),
    put(tube(r * 0.42, r * 0.95, 0.24, '#8f97a5', 'matte', 12), 0, 1.55, 0),
    put(box(1.3, 0.16, 1.7, LOOK.dark), 0, 0.44, 0),
    // Palenisko od strony biegnących
    put(box(0.1, 0.42, 0.66, LOOK.dark), -r * 0.88, 0.8, 0, 0, 0, -0.06), put(box(0.1, 0.26, 0.46, LOOK.fire[0], 'glow'), -r * 0.92, 0.8, 0, 0, 0, -0.06),
    // Komin i chochla
    put(tube(0.13, 0.13, 1.35, LOOK.dark, 'matte', 7), 0.46, 1.9, 0.5), put(tube(0.24, 0.16, 0.14, LOOK.dark, 'matte', 7), 0.46, 2.6, 0.5),
    limb([-0.2, 1.5, -0.5], [-0.5, 2.15, -0.95], 0.045, '#8f97a5', 'matte', 5),
  );
  for (const s of [-1, 1]) {
    for (const x of [-0.5, 0.5]) root.add(put(tube(0.27, 0.27, 0.14, LOOK.ink, 'matte', 10), x, 0.27, s * 0.5, 0, 0, Math.PI / 2), put(tube(0.1, 0.1, 0.17, LOOK.red, 'matte', 6), x, 0.27, s * 0.5, 0, 0, Math.PI / 2));
    root.add(put(striped(1.1, 0.2, 5), 0.55, 0.5, s * (r - 0.1), 0, 0, Math.PI / 2));
  }
  return { root, hat: [0, 1.66, 0] };
}

export function trapModel(kind: TrapKind): TrapModel {
  const long = m(TRAP_SIZE[kind].cols * 100);
  const wide = m(TRAP_SIZE[kind].rows * 100);
  const model = { mine, wire: () => wire(long, wide), ice: () => ice(long, wide), kettle }[kind]();
  const root = bake(model.root, kind === 'ice' ? { only: 'shiny' } : {});
  if (kind === 'ice') root.traverse((o) => (o.castShadow = false));
  return { root, hat: model.hat };
}

/** Szyny pod kuchnią. Leżą płasko i pokazują, dokąd dojeżdża. */
export function railsModel(): THREE.Group {
  const wide = m(TRAP_SIZE.kettle.rows * 100);
  const root = group(...[-1, 1].map((s) => put(box(0.1, 0.06, wide, LOOK.steel), s * 0.5, 0.03, 0)));
  for (let z = -wide / 2 + 0.4; z < wide / 2; z += 0.8) root.add(put(box(1.5, 0.03, 0.24, LOOK.planks[0]), 0, 0.015, z));
  const baked = bake(root);
  baked.traverse((o) => (o.castShadow = false));
  return baked;
}

/** Ramka pola, które zajmuje pułapka. */
export function outlineShape(kind: TrapKind, cell: number): THREE.BufferGeometry {
  const w = m(TRAP_SIZE[kind].cols * cell);
  const d = m(TRAP_SIZE[kind].rows * cell);
  const t = 0.14;
  const shape = new THREE.Shape().moveTo(-w / 2, -d / 2).lineTo(w / 2, -d / 2).lineTo(w / 2, d / 2).lineTo(-w / 2, d / 2).closePath();
  shape.holes.push(new THREE.Path().moveTo(-w / 2 + t, -d / 2 + t).lineTo(-w / 2 + t, d / 2 - t).lineTo(w / 2 - t, d / 2 - t).lineTo(w / 2 - t, -d / 2 + t).closePath() as THREE.Path);
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, 0.03, 0);
}

/** Powiela jedną bryłę w wielu miejscach jednym wywołaniem rysowania. */
class Stamp {
  readonly meshes: THREE.InstancedMesh[] = [];
  private count = 0;

  constructor(source: THREE.Object3D) {
    source.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mesh = new THREE.InstancedMesh(o.geometry as THREE.BufferGeometry, o.material as THREE.Material, CAPACITY);
      mesh.castShadow = o.castShadow;
      mesh.receiveShadow = o.receiveShadow;
      mesh.frustumCulled = false;
      this.meshes.push(mesh);
    });
  }

  begin(): void {
    this.count = 0;
  }

  add(matrix: THREE.Matrix4, color?: THREE.Color): void {
    if (this.count >= CAPACITY) return;
    for (const mesh of this.meshes) {
      mesh.setMatrixAt(this.count, matrix);
      if (color) mesh.setColorAt(this.count, color);
    }
    this.count++;
  }

  end(): void {
    for (const mesh of this.meshes) {
      mesh.count = this.count;
      mesh.visible = this.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}

const OWN = new THREE.Color(LOOK.gold);
const OTHER = new THREE.Color('#241f2b');

/** Wszystkie pułapki na torze. Liczba wywołań rysowania nie zależy od tego, ile ich stoi. */
export class TrapField {
  readonly root = new THREE.Group();
  readonly models: Record<TrapKind, TrapModel>;
  /** Kuchnie, które teraz jeżdżą: miejsce wylotu komina w metrach. */
  readonly chimneys: THREE.Vector3[] = [];
  private readonly track: Track;
  private readonly bodies: Record<TrapKind, Stamp>;
  private readonly frames: Record<TrapKind, Stamp>;
  private hats: Stamp[] = [];
  private readonly rails = new Stamp(railsModel());
  private readonly scorch: Stamp;

  constructor(art: Art, track: Track) {
    this.track = track;
    const each = <T>(make: (kind: TrapKind) => T) => Object.fromEntries(TRAP_KINDS.map((kind) => [kind, make(kind)])) as Record<TrapKind, T>;
    this.models = each(trapModel);
    this.bodies = each((kind) => new Stamp(this.models[kind].root));
    this.frames = each((kind) => new Stamp(new THREE.Mesh(outlineShape(kind, track.cell), new THREE.MeshBasicMaterial())));
    this.scorch = new Stamp(new THREE.Mesh(new THREE.CircleGeometry(1.05, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4c4a52' })));
    for (const stamp of this.all()) this.root.add(...stamp.meshes);
    this.wear(art);
  }

  /** Czapki właścicieli. Od nowa, gdy któryś generał się przebierze. */
  wear(art: Art): void {
    for (const stamp of this.hats) this.root.remove(...stamp.meshes);
    this.hats = art.hats.map((hat) => new Stamp(hat));
    for (const stamp of this.hats) {
      // Cień czapki i tak ginie w cieniu pułapki, a kosztowałby osiem wywołań rysowania.
      for (const mesh of stamp.meshes) mesh.castShadow = false;
      this.root.add(...stamp.meshes);
    }
  }

  private all(): Stamp[] {
    return [...Object.values(this.bodies), ...Object.values(this.frames), ...this.hats, this.rails, this.scorch];
  }

  middle(trap: Trap): { x: number; y: number } {
    const { cols, rows } = TRAP_SIZE[trap.kind];
    return { x: (trap.col + cols / 2) * this.track.cell, y: (trap.row + rows / 2) * this.track.cell };
  }

  update(state: RunState, cast: readonly number[], human: number, alpha: number): void {
    const stamps = this.all();
    for (const stamp of stamps) stamp.begin();
    this.chimneys.length = 0;
    const at = new THREE.Matrix4();
    const hatAt = new THREE.Matrix4();
    const turned = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);
    for (const trap of state.traps) {
      const middle = this.middle(trap);
      const x = m(middle.x);
      let z = m(middle.y);
      at.makeTranslation(x, 0, z);
      this.frames[trap.kind].add(at, trap.owner === human ? OWN : OTHER);
      if (trap.kind === 'kettle') this.rails.add(at);
      if (trap.spent) this.scorch.add(at.setPosition(x, 0.02, z));
      // Dopóki inni biegną, świeża pułapka to tylko ramka na śniegu, bo jeszcze nie działa.
      if (trap.spent || (trap.round > state.round && state.phase !== 'build')) continue;
      if (trap.kind === 'kettle') {
        const now = kettleAt(this.track, trap, state.tick).y;
        const before = kettleAt(this.track, trap, state.tick + RULES.kettlePeriod - 1).y;
        z = m(before + (now - before) * alpha);
        this.chimneys.push(new THREE.Vector3(x + 0.46, 2.75, z + 0.5));
      }
      this.bodies[trap.kind].add(at.makeTranslation(x, 0, z));
      const [hx, hy, hz] = this.models[trap.kind].hat;
      // Na torze widać czapkę od tyłu biegnącego, więc orzeł ma patrzeć na start.
      hatAt.compose(new THREE.Vector3(x + hx, hy, z + hz), turned, new THREE.Vector3(1.25, 1.25, 1.25));
      this.hats[cast[trap.owner]!]!.add(hatAt);
    }
    for (const stamp of stamps) stamp.end();
  }
}

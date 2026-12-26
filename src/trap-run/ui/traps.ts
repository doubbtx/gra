import * as THREE from 'three';
import type { Art } from '../../ui/figure.ts';
import { bake, ball, box, group, limb, part, put, tube } from '../../ui/kit.ts';
import { UNITS } from '../../ui/yard.ts';
import { LOOK } from '../data/look.ts';
import { RULES, TRAP_KINDS, TRAP_SIZE } from '../data/rules.ts';
import { kettleAt, middleOf, phaseOf } from '../sim/track.ts';
import type { RunState, Track, TrapKind } from '../sim/types.ts';
import { coil, striped } from './shapes.ts';

const m = (units: number) => units / UNITS;
/** Tyle jest pułapek na torze i zapas. */
const CAPACITY = 32;

/** Gdzie na polu minowym leżą miny, w polach toru od środka. */
const MINES = [[-0.85, -1.4], [0.8, -1], [-0.1, -0.2], [-0.95, 0.75], [0.9, 0.6], [0.15, 1.45]] as const;

/** Kula z rogami wkopana do połowy. */
function mine(): THREE.Group {
  const r = 1.05;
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
  return root;
}

/** Kozły z krzyżaków i dwa zwoje drutu. */
function wire(long: number, wide: number): THREE.Group {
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
  return root;
}

/** Niebieska tafla ze ściętymi rogami. Leży płasko, więc nic na niej nie udaje przeszkody. */
function ice(long: number, wide: number): THREE.Group {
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
  return root;
}

/** Kocioł z grochówką na szynach. Pasy na zderzakach pokazują, w którą stronę jeździ. */
function kettle(): THREE.Group {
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
  return root;
}

/** Rozdeptana kałuża: tak wygląda lód, zanim ktoś odpali mróz. */
function puddle(long: number, wide: number): THREE.Group {
  const root = group();
  for (const [x, z, r] of [[-0.5, -2.6, 1.15], [0.7, -0.9, 1.3], [-0.6, 1, 1.35], [0.5, 2.9, 1.2]] as const) {
    root.add(put(part(new THREE.CircleGeometry(r, 9).rotateX(-Math.PI / 2), '#8fa9c2'), (x * long) / 4.6, 0.014, (z * wide) / 9.1, 0, x + z));
    root.add(put(part(new THREE.CircleGeometry(r * 0.72, 9).rotateX(-Math.PI / 2), '#7b9ab8'), (x * long) / 4.6, 0.02, (z * wide) / 9.1, 0, x));
  }
  return root;
}

/** Klapa zapadni: jedno skrzydło z desek. Zawias jest w (0, 0, 0), skrzydło sięga w stronę +x. */
function flap(long: number, wide: number): THREE.Group {
  const root = group();
  const planks = Math.round(wide / 0.46);
  for (let i = 0; i < planks; i++) root.add(put(box(long - 0.02, 0.07, wide / planks - 0.04, LOOK.planks[(i * 7) % 4]!), long / 2, 0, ((i + 0.5) / planks - 0.5) * wide));
  for (const s of [-1, 1]) root.add(put(box(long, 0.04, 0.16, LOOK.steel), long / 2, 0.045, s * wide * 0.3));
  // Pasy przy szczelinie, żeby z daleka było widać, gdzie się otworzy.
  for (let i = 0; i < 14; i++) root.add(put(box(0.17, 0.02, wide / 14, i % 2 ? LOOK.white : LOOK.red), long - 0.1, 0.045, ((i + 0.5) / 14 - 0.5) * wide));
  return root;
}

/** Bryła pułapki ze środkiem pola w (0, 0, 0). Z zapadni jest to jedno skrzydło klapy. */
export function trapModel(kind: TrapKind): THREE.Group {
  const long = m(TRAP_SIZE[kind].cols * 100);
  const wide = m(TRAP_SIZE[kind].rows * 100);
  const model = {
    mine: () => group(...MINES.map(([x, z], i) => put(mine(), x * m(100), 0, z * m(100), 0, i))),
    wire: () => wire(long, wide),
    ice: () => ice(long, wide),
    kettle,
    trapdoor: () => flap(long / 2, wide),
  }[kind]();
  const root = bake(model, kind === 'ice' ? { only: 'shiny' } : {});
  if (kind === 'ice') root.traverse((o) => (o.castShadow = false));
  return root;
}

/** Szyny pod kuchnią. Leżą płasko i pokazują, dokąd dojeżdża. */
export function railsModel(): THREE.Group {
  // Wystają pod zaspę, za którą kuchnia czeka.
  const wide = m(TRAP_SIZE.kettle.rows * 100);
  const root = group(...[-1, 1].map((s) => put(box(0.1, 0.06, wide, LOOK.steel), s * 0.5, 0.03, 0)));
  for (let z = -wide / 2 + 0.4; z < wide / 2; z += 0.8) root.add(put(box(1.5, 0.03, 0.24, LOOK.planks[0]), 0, 0.015, z));
  const baked = bake(root);
  baked.traverse((o) => (o.castShadow = false));
  return baked;
}

/** Płat na całe pole pułapki. */
function plateShape(kind: TrapKind, cell: number): THREE.BufferGeometry {
  return new THREE.PlaneGeometry(m(TRAP_SIZE[kind].cols * cell), m(TRAP_SIZE[kind].rows * cell)).rotateX(-Math.PI / 2).translate(0, 0.045, 0);
}

/** Ramka pola, które zajmuje pułapka. */
export function outlineShape(kind: TrapKind, cell: number): THREE.BufferGeometry {
  const w = m(TRAP_SIZE[kind].cols * cell);
  const d = m(TRAP_SIZE[kind].rows * cell);
  const t = 0.17;
  const shape = new THREE.Shape().moveTo(-w / 2, -d / 2).lineTo(w / 2, -d / 2).lineTo(w / 2, d / 2).lineTo(-w / 2, d / 2).closePath();
  shape.holes.push(new THREE.Path().moveTo(-w / 2 + t, -d / 2 + t).lineTo(-w / 2 + t, d / 2 - t).lineTo(w / 2 - t, d / 2 - t).lineTo(w / 2 - t, -d / 2 + t).closePath() as THREE.Path);
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, 0.05, 0);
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

/** Ramka pod kursorem, gotowa, odpalona i stygnąca. */
const POINTED = new THREE.Color(LOOK.gold);
const READY = new THREE.Color('#c32633');
const HOT = new THREE.Color('#ff3b30');
const COLD = new THREE.Color('#8e98a8');
const FLASH = [new THREE.Color('#ff3b30'), new THREE.Color('#ffb347')] as const;
/** Tyle ticków trwa wyskoczenie zasieków, zamarznięcie i otwarcie klapy. */
const POP = 6;

const up = new THREE.Vector3(0, 1, 0);
const along = new THREE.Vector3(0, 0, 1);

/** Wszystkie pułapki na torze. Liczba wywołań rysowania nie zależy od tego, ile ich stoi. */
export class TrapField {
  readonly root = new THREE.Group();
  /** Kuchnie, które teraz jeżdżą: miejsce wylotu komina w metrach. */
  readonly chimneys: THREE.Vector3[] = [];
  private readonly track: Track;
  private readonly bodies: Record<TrapKind, Stamp>;
  private readonly frames: Record<TrapKind, Stamp>;
  private readonly plates: Record<TrapKind, Stamp>;
  private hats: Stamp[] = [];
  private readonly rails = new Stamp(railsModel());
  private readonly puddles: Stamp;
  private readonly scorch: Stamp;

  constructor(art: Art, track: Track) {
    this.track = track;
    const each = <T>(make: (kind: TrapKind) => T) => Object.fromEntries(TRAP_KINDS.map((kind) => [kind, make(kind)])) as Record<TrapKind, T>;
    this.bodies = each((kind) => new Stamp(trapModel(kind)));
    this.frames = each((kind) => new Stamp(new THREE.Mesh(outlineShape(kind, track.cell), new THREE.MeshBasicMaterial())));
    this.plates = each((kind) => new Stamp(new THREE.Mesh(plateShape(kind, track.cell), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.62, depthWrite: false }))));
    const wet = bake(puddle(m(TRAP_SIZE.ice.cols * 100), m(TRAP_SIZE.ice.rows * 100)));
    wet.traverse((o) => (o.castShadow = false));
    this.puddles = new Stamp(wet);
    this.scorch = new Stamp(new THREE.Mesh(new THREE.CircleGeometry(1.05, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4c4a52' })));
    for (const stamp of this.all()) this.root.add(...stamp.meshes);
    this.wear(art);
  }

  /** Czapki tych, którzy odpalili. Od nowa, gdy któryś generał się przebierze. */
  wear(art: Art): void {
    for (const stamp of this.hats) this.root.remove(...stamp.meshes);
    this.hats = art.hats.map((hat) => new Stamp(hat));
    for (const stamp of this.hats) {
      // Cień czapki kosztowałby osiem wywołań rysowania.
      for (const mesh of stamp.meshes) mesh.castShadow = false;
      this.root.add(...stamp.meshes);
    }
  }

  private all(): Stamp[] {
    return [...Object.values(this.bodies), ...Object.values(this.frames), ...Object.values(this.plates), ...this.hats, this.rails, this.puddles, this.scorch];
  }

  /** `pointed` to pułapka pod kursorem, którą da się teraz odpalić, albo -1. */
  update(state: RunState, cast: readonly number[], pointed: number, alpha: number, calm: boolean): void {
    const stamps = this.all();
    for (const stamp of stamps) stamp.begin();
    this.chimneys.length = 0;
    const at = new THREE.Matrix4();
    const place = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const size = new THREE.Vector3();
    const now = state.tick + alpha;
    for (const trap of state.traps) {
      const { kind } = trap;
      const middle = middleOf(this.track, trap);
      const x = m(middle.x);
      const z = m(middle.y);
      const phase = phaseOf(trap, state.tick);
      const since = trap.firedAt < 0 ? 0 : now - trap.firedAt - RULES.warnTicks;
      const stamp = (into: Stamp, high = 0, grow = 1, tall = grow) => into.add(at.compose(place.set(x, high, z), turn.identity(), size.set(grow, tall, grow)));

      at.makeTranslation(x, 0, z);
      const hot = phase === 'warning' || phase === 'active';
      this.frames[kind].add(at, trap.id === pointed ? POINTED : hot ? HOT : phase === 'resting' ? COLD : READY);
      if (phase === 'warning') {
        // Płat rośnie od środka. Gdy dojdzie do ramki, pułapka działa.
        const t = Math.min(1, 1 + since / RULES.warnTicks);
        this.plates[kind].add(at.compose(place.set(x, 0, z), turn.identity(), size.set(t, 1, t)), FLASH[calm ? 0 : Math.floor(state.tick / 5) % 2]);
      }
      // Czapka nad pułapką mówi, czyja to robota.
      if (hot && trap.by >= 0) {
        const bob = calm ? 0 : Math.sin(now / 9) * 0.1;
        this.hats[cast[trap.by]!]!.add(at.compose(place.set(x, 2.3 + bob, z), turn.setFromAxisAngle(up, -Math.PI / 2), size.setScalar(1.7)));
      }

      const live = phase === 'active' ? Math.min(1, since / POP) : 0;
      const shake = phase === 'warning' && !calm ? Math.abs(Math.sin(now * 0.9)) * 0.07 : 0;
      if (kind === 'mine') {
        // Po wybuchu zostają leje, a pod koniec stygnięcia wyrastają nowe miny.
        const spent = phase === 'active' || phase === 'resting';
        const left = RULES.activeTicks.mine + RULES.restTicks - since;
        if (spent) for (const [dx, dz] of MINES) this.scorch.add(at.makeTranslation(x + dx * m(100), 0.025, z + dz * m(100)));
        if (!spent || left < 20) stamp(this.bodies.mine, shake, spent ? Math.max(0.05, 1 - left / 20) : 1);
      } else if (kind === 'wire') {
        // Złożone zasieki leżą w śniegu.
        const sink = phase === 'resting' ? Math.max(0, 1 - (since - RULES.activeTicks.wire) / 14) : 0;
        stamp(this.bodies.wire, shake, 1, 0.16 + 0.84 * Math.max(live, sink));
      } else if (kind === 'ice') {
        stamp(this.puddles);
        if (live) stamp(this.bodies.ice, 0.01, 0.4 + 0.6 * live, 1);
      } else if (kind === 'kettle') {
        this.rails.add(at.makeTranslation(x, 0, z));
        const before = kettleAt(this.track, trap, state.tick - 1).y;
        const spot = m(before + (kettleAt(this.track, trap, state.tick).y - before) * alpha);
        if (hot) this.chimneys.push(new THREE.Vector3(x + 0.46, 2.75, spot + 0.5));
        this.bodies.kettle.add(at.makeTranslation(x, shake * 2, spot));
      } else {
        const closing = phase === 'resting' ? Math.max(0, 1 - (since - RULES.activeTicks.trapdoor) / 12) : 0;
        const open = Math.max(live, closing) * 1.5;
        const half = m(this.track.cell) / 2;
        for (const s of [-1, 1]) {
          turn.setFromAxisAngle(up, s < 0 ? 0 : Math.PI).multiply(new THREE.Quaternion().setFromAxisAngle(along, -open));
          this.bodies.trapdoor.add(at.compose(place.set(x + s * half, shake, z), turn, size.setScalar(1)));
        }
      }
    }
    for (const stamp of stamps) stamp.end();
  }
}

import * as THREE from 'three';
import type { Art } from '../../ui/figure.ts';
import { bake, ball, box, group, limb, part, put, tube } from '../../ui/kit.ts';
import { UNITS } from '../../ui/yard.ts';
import { LOOK } from '../data/look.ts';
import { RULES, TRAP_KINDS, TRAP_SIZE } from '../data/rules.ts';
import { ballAt, gapAt, logAt, middleOf, phaseOf, springsAt } from '../sim/track.ts';
import type { RunState, Track, Trap, TrapKind } from '../sim/types.ts';
import { striped } from './shapes.ts';

const m = (units: number) => units / UNITS;
/** Wymiary palety w polach, takie jak w `sim/build.ts`. */
const PALLET = { cols: 1, rows: 2 };
/** Tyle jednakowych brył zmieści się na torze naraz. */
const CAPACITY = 32;
/** Bok jednej kratki pola minowego, w metrach. */
const BLOCK = m(200);
/** Belka dźwigu wisi nad kamerą, więc nigdy nie zasłania biegnącego. */
const BEAM = 9.7;
/** Na tej wysokości wiszą bale, zanim ktoś je zrzuci. */
const RACK = 11;
/** Tyle ticków bal spada z dźwigu. */
const DROP = 24;
/** Promień bala w metrach. */
const LOG = 0.44;

/** Kula z rogami wkopana do połowy. Czerwone wybuchają pierwsze, żółte po nich. */
function mine(color: string): THREE.Group {
  const r = 1.05;
  const root = group(
    put(tube(r, r, 0.05, color, 'matte', 16), 0, 0.025, 0),
    put(tube(r * 0.8, r * 0.8, 0.06, LOOK.white, 'matte', 16), 0, 0.03, 0),
    put(tube(r * 0.62, r * 0.62, 0.07, color, 'matte', 16), 0, 0.035, 0),
    put(ball(0.52, LOOK.dark, 'matte', [1, 0.84, 1], 2), 0, 0.06, 0),
    put(tube(0.53, 0.53, 0.07, '#4a4d58', 'matte', 12), 0, 0.12, 0),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const [x, z] = [Math.cos(a), Math.sin(a)];
    root.add(limb([x * 0.4, 0.3, z * 0.4], [x * 0.58, 0.42, z * 0.58], 0.05, '#4a4d58', 'matte', 5), put(ball(0.085, color), x * 0.62, 0.45, z * 0.62));
  }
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

/** Kocioł z grochówką na łańcuchu. Środek kotła w (0, 0, 0). */
function kettle(): THREE.Group {
  const r = m(RULES.ballRadius);
  const root = group(
    put(ball(r, '#3f4038', 'matte', [1, 0.86, 1], 2), 0, -0.1, 0),
    put(tube(r * 1.02, r * 1.02, 0.2, LOOK.gold, 'matte', 14), 0, 0.42, 0),
    put(tube(r * 0.9, r * 0.98, 0.16, '#8f97a5', 'matte', 14), 0, 0.58, 0),
    put(tube(r * 0.3, r * 0.86, 0.36, '#a5adba', 'matte', 14), 0, 0.82, 0), put(ball(0.2, LOOK.red), 0, 1.08, 0),
    // Para bucha spod pokrywki, a grochówka już wykipiała.
    put(box(0.5, 0.7, 0.08, '#b7a84a'), 0.3, 0.12, r * 0.97, 0.1), put(box(0.3, 0.46, 0.08, '#b7a84a'), -0.42, 0.22, -r * 0.97, -0.1),
  );
  for (const s of [-1, 1]) root.add(limb([0, 0.42, s * r], [0, 1.9, 0], 0.07, LOOK.steel, 'matte', 5));
  return root;
}

/** Łańcuch od kotła do wózka na belce, o długości 1. */
function chain(): THREE.Group {
  return group(put(box(0.12, 1, 0.12, LOOK.steel), 0, 0.5, 0));
}

/** Suwnica nad torem: słupy za zaspami i belka w pasy. */
function gantry(width: number, high: number): THREE.Group {
  const out = 3.9;
  const root = group();
  for (const z of [-out, width + out]) {
    for (const s of [-1, 1]) root.add(limb([s * 1.1, -0.4, z], [0, high, z], 0.15, LOOK.steel, 'matte', 6));
    root.add(put(box(1.5, 0.12, 0.12, LOOK.steel), 0, high * 0.4, z), put(box(0.9, 0.12, 0.12, LOOK.steel), 0, high * 0.62, z));
  }
  return root.add(put(striped(width + 2 * out, 0.24, 17), 0, high, -out, Math.PI / 2));
}

/** Bal na pół toru. Leży wzdłuż osi z, środek w (0, 0, 0). */
function log(long: number): THREE.Group {
  const root = group(put(tube(LOG, LOG, long, LOOK.wood[1]!, 'matte', 10), 0, 0, 0, Math.PI / 2));
  for (const s of [-1, 0, 1]) root.add(put(tube(LOG + 0.03, LOG + 0.03, 0.4, LOOK.red, 'matte', 10), 0, 0, s * (long / 2 - 0.7), Math.PI / 2));
  for (const s of [-1, 1]) root.add(put(tube(LOG * 0.72, LOG * 0.72, 0.03, '#d9b98a', 'matte', 8), 0, 0, s * (long / 2 + 0.01), Math.PI / 2));
  // Sęki, po których widać, że się toczy
  for (let i = 0; i < 9; i++) root.add(put(box(0.16, 0.16, 0.2, LOOK.wood[2]!), Math.cos(i * 2.2) * LOG, Math.sin(i * 2.2) * LOG, ((i + 0.5) / 9 - 0.5) * long * 0.8, 0, 0, i * 2.2));
  return root;
}

/** Most z desek na trzech belkach. Wierzch na wysokości toru. */
function bridge(long: number, wide: number): THREE.Group {
  const root = group();
  const planks = Math.round(long / 0.52);
  for (let i = 0; i < planks; i++) root.add(put(box(long / planks - 0.05, 0.12, wide - (i % 3) * 0.14, LOOK.wood[(i * 5) % 4]!), ((i + 0.5) / planks - 0.5) * long, -0.05, 0));
  for (const z of [-0.36, 0, 0.36]) root.add(put(box(long, 0.24, 0.22, LOOK.planks[0]!), 0, -0.24, z * wide));
  for (const s of [-1, 1]) root.add(put(box(long, 0.05, 0.16, LOOK.red), 0, 0.035, s * (wide / 2 - 0.12)));
  return root;
}

/** Paleta nad przepaścią: szeroka, ale trzyma się na słowo honoru. */
function pallet(long: number, wide: number): THREE.Group {
  const root = group();
  const planks = Math.round(wide / 0.5);
  for (let i = 0; i < planks; i++) root.add(put(box(long, 0.1, wide / planks - 0.05, LOOK.wood[(i * 5) % 4]!), 0, -0.05, ((i + 0.5) / planks - 0.5) * wide));
  for (const x of [-0.4, 0.4]) root.add(put(box(0.2, 0.26, wide - 0.1, LOOK.planks[0]!), x * long, -0.23, 0));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 10; i++) root.add(put(box(0.2, 0.03, wide / 10, i % 2 ? LOOK.white : LOOK.red), s * (long / 2 - 0.1), 0.012, ((i + 0.5) / 10 - 0.5) * wide));
    // Liny, na których wisi
    for (const z of [-1, 1]) root.add(put(box(0.1, 0.1, 0.1, LOOK.steel), s * (long / 2 - 0.12), 0.05, z * (wide / 2 - 0.12)));
  }
  return root;
}

/** Bryła pułapki ze środkiem pola w (0, 0, 0). Z zapadni jest to jedno skrzydło klapy, z lodu połowa tafli. */
function trapModel(kind: Exclude<TrapKind, 'mine'>, cell: number): THREE.Group {
  // Paleta jest mniejsza niż pole pułapki, bo wisi ich nad przepaścią kilka.
  const { cols, rows } = kind === 'stones' ? PALLET : TRAP_SIZE[kind];
  const long = m(cols * cell);
  const wide = m(rows * cell);
  const root = bake({ ice: () => ice(long, wide / 2), trapdoor: () => flap(long / 2, wide), ball: kettle, logs: () => log(m(RULES.logRows * cell) - 0.1), bridge: () => bridge(long, wide), stones: () => pallet(long, wide) }[kind](), kind === 'ice' ? { only: 'shiny' } : {});
  if (kind === 'ice') root.traverse((o) => (o.castShadow = false));
  return root;
}

const flat = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, 0.045, 0);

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

/** Ramka pod kursorem, gotowa, odpalona i zużyta. */
const POINTED = new THREE.Color(LOOK.gold);
const READY = new THREE.Color('#c32633');
const HOT = new THREE.Color('#ff3b30');
const SPENT = new THREE.Color('#8e98a8');
const FLASH = [new THREE.Color('#ff3b30'), new THREE.Color('#ffb347')] as const;
/** Tyle ticków trwa zamarznięcie i otwarcie klapy. */
const POP = 6;

const up = new THREE.Vector3(0, 1, 0);
const along = new THREE.Vector3(0, 0, 1);

/** Środki kratek pola minowego w metrach, razem z falą, w której wybuchają. */
export function mineBlocks(track: Track, trap: Trap): { x: number; z: number; wave: number }[] {
  const list = [];
  for (let i = 0; i < TRAP_SIZE.mine.cols / 2; i++) for (let k = 0; k < TRAP_SIZE.mine.rows / 2; k++) {
    list.push({ x: m(trap.col * track.cell) + (i + 0.5) * BLOCK, z: m(trap.row * track.cell) + (k + 0.5) * BLOCK, wave: (i + k) % 2 });
  }
  return list;
}

/** Palety, które ta pułapka zrzuca. */
export const loose = (track: Track, trap: Trap) => (gapAt(track, trap.col * track.cell)?.stones ?? []).filter((s) => s.loose);

/** Wszystkie pułapki na torze. Liczba wywołań rysowania nie zależy od tego, ile ich stoi. */
export class TrapField {
  readonly root = new THREE.Group();
  /** Kotły, które teraz jeżdżą: miejsce nad pokrywką w metrach. */
  readonly chimneys: THREE.Vector3[] = [];
  private track!: Track;
  private cranes: THREE.Group | null = null;
  private readonly bodies: Record<Exclude<TrapKind, 'mine'>, Stamp>;
  private readonly frames: Record<TrapKind, Stamp>;
  private readonly plates: Record<TrapKind, Stamp>;
  private hats: Stamp[] = [];
  private readonly mines = [new Stamp(bake(mine(LOOK.red))), new Stamp(bake(mine(LOOK.gold)))] as const;
  private readonly chains = new Stamp(bake(chain()));
  private readonly puddles: Stamp;
  private readonly scorch: Stamp;

  constructor(art: Art, track: Track) {
    const { cell } = track;
    const each = <K extends TrapKind, T>(kinds: readonly K[], make: (kind: K) => T) => Object.fromEntries(kinds.map((kind) => [kind, make(kind)])) as Record<K, T>;
    this.bodies = each(TRAP_KINDS.filter((kind) => kind !== 'mine'), (kind) => new Stamp(trapModel(kind, cell)));
    this.frames = each(TRAP_KINDS, (kind) => new Stamp(new THREE.Mesh(outlineShape(kind, cell), new THREE.MeshBasicMaterial())));
    this.plates = each(TRAP_KINDS, (kind) => {
      const shape = kind === 'mine' ? flat(BLOCK - 0.1, BLOCK - 0.1) : kind === 'stones' ? flat(m(PALLET.cols * cell), m(PALLET.rows * cell)) : flat(m(TRAP_SIZE[kind].cols * cell), m(TRAP_SIZE[kind].rows * cell));
      return new Stamp(new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.62, depthWrite: false })));
    });
    const wet = bake(puddle(m(TRAP_SIZE.ice.cols * cell), m(TRAP_SIZE.ice.rows * cell)));
    wet.traverse((o) => (o.castShadow = false));
    this.puddles = new Stamp(wet);
    this.scorch = new Stamp(new THREE.Mesh(new THREE.CircleGeometry(1.5, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4c4a52' })));
    for (const stamp of this.all()) this.root.add(...stamp.meshes);
    this.lay(track);
    this.wear(art);
  }

  /** Stawia pułapki na innym torze. */
  lay(track: Track): void {
    this.track = track;
    const { cell } = track;
    if (this.cranes) {
      this.root.remove(this.cranes);
      this.cranes.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    }
    // Suwnice stoją zawsze, tylko to, co na nich wisi, się rusza.
    const width = m(track.rows * cell);
    const cranes = group();
    for (const site of track.traps) {
      if (site.kind === 'ball') cranes.add(put(gantry(width, BEAM), m((site.col + 0.5) * cell), 0, 0));
      if (site.kind === 'logs') cranes.add(put(gantry(width, RACK + 1.1), m((site.col + TRAP_SIZE.logs.cols) * cell), 0, 0));
    }
    this.cranes = bake(cranes);
    this.root.add(this.cranes);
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
    return [...Object.values(this.bodies), ...Object.values(this.frames), ...Object.values(this.plates), ...this.hats, ...this.mines, this.chains, this.puddles, this.scorch];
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
    const flash = FLASH[calm ? 0 : Math.floor(state.tick / 5) % 2]!;
    const plate = (kind: TrapKind, x: number, z: number, t: number) => this.plates[kind].add(at.compose(place.set(x, 0, z), turn.identity(), size.set(t, 1, t)), flash);
    for (const trap of state.traps) {
      const { kind } = trap;
      const middle = middleOf(this.track, trap);
      const x = m(middle.x);
      const z = m(middle.y);
      const phase = phaseOf(trap, state.tick);
      const since = trap.firedAt < 0 ? 0 : now - springsAt(trap);
      const hot = phase === 'warning' || phase === 'active';
      // Zawalony most zostaje w dole do końca biegu, więc nikogo już nie straszy na czerwono.
      const done = phase === 'spent' || ((kind === 'bridge' || kind === 'stones') && phase === 'active');
      this.frames[kind].add(at.makeTranslation(x, 0, z), trap.id === pointed ? POINTED : done ? SPENT : hot ? HOT : READY);
      // Płat rośnie od środka. Gdy dojdzie do ramki, pułapka działa. Bale widać w powietrzu, więc płata nie potrzebują.
      if (phase === 'warning' && kind !== 'mine' && kind !== 'logs' && kind !== 'stones') plate(kind, x, z, Math.min(1, 1 + since / RULES.warnTicks[kind]));
      // Czapka nad pułapką mówi, czyja to robota.
      if (hot && !done && trap.by >= 0) {
        const bob = calm ? 0 : Math.sin(now / 9) * 0.1;
        this.hats[cast[trap.by]!]!.add(at.compose(place.set(x, 2.6 + bob, z), turn.setFromAxisAngle(up, -Math.PI / 2), size.setScalar(1.7)));
      }

      const live = phase === 'active' ? Math.min(1, since / POP) : 0;
      const shake = phase === 'warning' && !calm ? Math.abs(Math.sin(now * 0.9)) * 0.07 : 0;
      if (kind === 'mine') {
        for (const block of mineBlocks(this.track, trap)) {
          const left = trap.firedAt < 0 ? Infinity : block.wave * RULES.mineGapTicks - since;
          // Druga fala mruga dopiero po pierwszej, więc zawsze wiadomo, skąd uciekać teraz.
          const warn = block.wave ? RULES.mineGapTicks : RULES.warnTicks.mine;
          if (left > 0 && left <= warn) plate('mine', block.x, block.z, 1 - left / warn);
          if (left > 0) this.mines[block.wave as 0 | 1].add(at.makeTranslation(block.x, left <= warn ? shake : 0, block.z));
          else this.scorch.add(at.makeTranslation(block.x, 0.025, block.z));
        }
      } else if (kind === 'ice') {
        this.puddles.add(at.makeTranslation(x, 0, z));
        const half = m(TRAP_SIZE.ice.rows * this.track.cell) / 4;
        const grow = 0.4 + 0.6 * live;
        if (live) for (const s of [-1, 1]) this.bodies.ice.add(at.compose(place.set(x, 0.01, z + s * half), turn.identity(), size.set(grow, 1, grow)));
      } else if (kind === 'ball') {
        const before = ballAt(this.track, trap, state.tick - 1).y;
        const spot = m(before + (ballAt(this.track, trap, state.tick).y - before) * alpha);
        // Nad zaspą, na której czeka, kocioł wisi wyżej.
        const out = Math.max(0, -spot, spot - m(this.track.rows * this.track.cell));
        const high = m(RULES.ballRadius) * 0.86 + 0.22 + Math.min(1, out / 1.6) * 1.5;
        if (hot) this.chimneys.push(new THREE.Vector3(x, high + 1.3, spot));
        this.bodies.ball.add(at.makeTranslation(x, high + shake, spot));
        this.chains.add(at.compose(place.set(x, high + 1.85, spot), turn.identity(), size.set(1, BEAM - high - 1.85, 1)));
      } else if (kind === 'logs') {
        this.placeLogs(trap, now, at, place, turn, size);
      } else if (kind === 'bridge') {
        // Najpierw się trzęsie, a potem leci na dno i tam zostaje.
        const fallen = Math.min(1.62, 0.5 * 0.006 * Math.max(0, phase === 'active' ? since : 0) ** 2);
        turn.setFromAxisAngle(along, fallen * 0.09).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), fallen * -0.05));
        this.bodies.bridge.add(at.compose(place.set(x, shake - fallen, z), turn, size.setScalar(1)));
      } else if (kind === 'stones') {
        const fallen = Math.min(1.5, 0.003 * Math.max(0, phase === 'active' ? since : 0) ** 2);
        for (const [i, s] of loose(this.track, trap).entries()) {
          const [px, pz] = [m((s.col + s.cols / 2) * this.track.cell), m((s.row + s.rows / 2) * this.track.cell)];
          turn.setFromAxisAngle(along, fallen * 0.12 * (i % 2 ? 1 : -1));
          this.bodies.stones.add(at.compose(place.set(px, shake - fallen, pz), turn, size.setScalar(1)));
          if (phase === 'warning') plate('stones', px, pz, Math.min(1, 1 + since / RULES.warnTicks.stones));
        }
      } else {
        const closing = phase === 'spent' ? Math.max(0, 1 - (since - RULES.activeTicks.trapdoor) / 12) : 0;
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

  /** Bale wiszą na suwnicy, spadają jeden po drugim i toczą się w stronę startu. */
  private placeLogs(trap: Trap, now: number, at: THREE.Matrix4, place: THREE.Vector3, turn: THREE.Quaternion, size: THREE.Vector3): void {
    const { cell, rows } = this.track;
    const wide = RULES.logRows * cell;
    const top = m((trap.col + TRAP_SIZE.logs.cols) * cell);
    for (let i = 0; i < RULES.logCount; i++) {
      const falls = trap.firedAt < 0 ? -Infinity : now - springsAt(trap) - i * RULES.logGapTicks + DROP;
      const z = m((i % 2 ? rows * cell - wide : 0) + wide / 2);
      const rolling = falls >= DROP ? logAt(this.track, trap, i, now) : null;
      if (falls >= DROP && !rolling) continue;
      const x = rolling ? m(rolling.x) : top + (i === 2 ? 0.9 : 0);
      const t = Math.min(1, Math.max(0, falls / DROP));
      // Pod koniec drogi bal zapada się w śnieg.
      const left = rolling ? Math.min(1, (x - m(trap.col * cell)) / 1.2) : 1;
      turn.setFromAxisAngle(along, rolling ? (top - x) / LOG : 0);
      this.bodies.logs.add(at.compose(place.set(x, LOG * left + (RACK - LOG) * (1 - t * t), z), turn, size.set(left, left, 1)));
    }
  }
}

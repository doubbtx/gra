import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import type { Figure } from '../../ui/figure.ts';
import { bake, ball, group, limb, put } from '../../ui/kit.ts';
import { holeModel, type Gore } from './gore.ts';

// Lalka z części i chwyty wspólne dla wszystkich wykończeń. Same wykończenia są w ends.ts, a dziewięć z mocy w endsByPower.ts.

export const RED = '#c8141f';
export const BONE = '#fbf3df';
/** Wysokości cięcia i zaczepienia, w miarach figurki: pas, szyja i czubek głowy. */
export const WAIST = 0.78;
export const NECK = 1.42;
export const CROWN = 1.92;
/** Dodatkowe cięcia, gdy kogoś kroi się w plastry: w piersi i nad oczami. */
const CHEST = 1.1;
const BROW = 1.72;
export const SCALE = 1.6;
export const UP = new THREE.Vector3(0, 1, 0);
export const X = new THREE.Vector3(1, 0, 0);
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** Płynnie od 0 do 1 między `a` i `b`. */
export const ease = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const rand = (size: number) => (Math.random() - 0.5) * size;

export type Hand = { reach: number; up?: number; in?: number; wide?: number };

/** To, czego wykończenie potrzebuje od widoku. */
export type Stage = {
  bleed: (spot: THREE.Vector3, count: number, speed: number, from?: THREE.Vector3) => void;
  puff: (spot: THREE.Vector3, paint: string, size: number, speed: number, life: number) => void;
  star: (spot: THREE.Vector3, size: number) => void;
  ring: (spot: THREE.Vector3, size: number, paint: string) => void;
  /** Jak daleko w tę stronę jest ściana, albo `null`. */
  wall: (spot: THREE.Vector3, way: THREE.Vector3, reach: number) => number | null;
  gore: Gore;
};

/** Ten, kogo wykańczają: lalka pocięta na części, które mogą odlecieć każda osobno. */
export class Doll {
  readonly root = new THREE.Group();
  /** Tors z głową i ręką, zaczepiony w pasie. */
  readonly top = new THREE.Group();
  readonly torso = new THREE.Group();
  readonly head = new THREE.Group();
  readonly skull = new THREE.Group();
  readonly hat = new THREE.Group();
  readonly arm = new THREE.Group();
  readonly hips = new THREE.Group();
  readonly legs: THREE.Group[] = [new THREE.Group(), new THREE.Group()];
  readonly hole: THREE.Object3D;
  readonly salute: THREE.Object3D;
  private readonly neck = [stub(0.2, 0.16), stub(0.2, -0.12)];
  private readonly waist: THREE.Object3D[];
  private readonly made: THREE.BufferGeometry[] = [];
  /** To, co bijący trzyma w ręku: serce albo wąsy. */
  prop: THREE.Object3D | null = null;
  readonly general: number;
  /** Rzeczy dorobione na potrzeby jednego wykończenia, pod nazwami. */
  readonly extras = new Map<string, THREE.Object3D>();
  /** Plastry od dołu do góry, gdy już jest pokrojony. `high` to wysokość cięcia pod plastrem. */
  slabs: { parts: { part: THREE.Object3D; home: THREE.Vector3 }[]; high: number }[] = [];

  constructor(figure: Figure, general: number) {
    this.general = general;
    const g = GENERALS[general]!;
    this.top.position.y = WAIST;
    this.head.position.y = NECK - WAIST;
    this.hat.position.y = CROWN - NECK;
    this.hole = put(holeModel(g.girth), 0, -WAIST, 0);
    this.waist = [stub(0.46 * g.girth, 0.14), stub(0.46 * g.girth, -0.14)];
    this.salute = put(bake(group(
      limb([-0.42 * g.girth, 0.45, 0], [-0.78 * g.girth, 0.72, 0.2], 0.12, g.uniform), limb([-0.78 * g.girth, 0.72, 0.2], [-0.36, 1, 0.34], 0.11, g.uniform),
      limb([-0.4, 0.97, 0.33], [-0.34, 1.01, 0.34], 0.14, g.trim), put(ball(0.17, '#f7f1e4', 'matte', [1.2, 0.5, 0.9]), -0.22, 1.04, 0.36),
    )), 0, 0, 0);
    this.hole.visible = this.salute.visible = false;
    this.head.add(this.skull, this.hat);
    this.top.add(this.torso, this.arm, this.head, this.hole, this.salute, this.waist[1]!, put(this.neck[0]!, 0, NECK - WAIST, 0));
    this.head.add(this.neck[1]!);
    this.hips.add(...this.legs, put(this.waist[0]!, 0, WAIST, 0));
    this.root.add(this.hips, this.top);
    for (const cap of [...this.neck, ...this.waist]) cap.visible = false;
    this.carve(figure);
  }

  /** Dzieli bryły figurki, ścianka po ściance, między części lalki. */
  private carve(figure: Figure): void {
    const { root } = figure;
    root.updateWorldMatrix(true, false);
    root.updateMatrixWorld(true);
    const back = root.matrixWorld.clone().invert();
    const named = [root.getObjectByName('hat'), root.getObjectByName('arm')];
    const [hips, torso, skull, hat, arm] = [this.hips, this.torso, this.skull, this.hat, this.arm];
    const origin = new Map<THREE.Group, number>([[hips, 0], [torso, WAIST], [skull, NECK], [hat, CROWN], [arm, WAIST], [this.legs[0]!, 0], [this.legs[1]!, 0]]);
    const v = new THREE.Vector3();
    const walk = (object: THREE.Object3D, home: THREE.Group | null) => {
      if (!object.visible) return;
      const own = object === named[0] ? hat : object === named[1] ? arm : object.parent === root ? [this.legs[0]!, this.legs[1]!, null][root.children.indexOf(object)] ?? null : home;
      if (object instanceof THREE.Mesh) {
        const source = object.geometry as THREE.BufferGeometry;
        const at = source.getAttribute('position');
        const normal = source.getAttribute('normal');
        const paint = source.getAttribute('color');
        const matrix = back.clone().multiply(object.matrixWorld);
        const spin = new THREE.Matrix3().getNormalMatrix(matrix);
        const lists = new Map<THREE.Group, { at: number[]; normal: number[]; paint: number[] }>();
        const count = source.index ? source.index.count : at.count;
        for (let i = 0; i < count; i += 3) {
          const corners = [0, 1, 2].map((k) => (source.index ? source.index.getX(i + k) : i + k));
          const spots = corners.map((k) => object.getVertexPosition(k, v).applyMatrix4(matrix).clone());
          const [x, y, z] = (['x', 'y', 'z'] as const).map((axis) => (spots[0]![axis] + spots[1]![axis] + spots[2]![axis]) / 3) as [number, number, number];
          // Naramienniki i karnisz od peleryny zostają przy torsie, choć sięgają ponad szyję.
          const shoulder = (Math.abs(x) > 0.4 && y < 1.62) || (z < -0.15 && y < 1.5);
          const part = own ?? (y < WAIST ? hips : y < NECK || shoulder ? torso : skull);
          let list = lists.get(part);
          if (!list) lists.set(part, (list = { at: [], normal: [], paint: [] }));
          corners.forEach((k, n) => {
            list.at.push(spots[n]!.x, spots[n]!.y - origin.get(part)!, spots[n]!.z);
            if (normal) list.normal.push(...v.fromBufferAttribute(normal, k).applyMatrix3(spin).normalize().toArray());
            if (paint) list.paint.push(paint.getX(k), paint.getY(k), paint.getZ(k));
          });
        }
        for (const [part, list] of lists) {
          const geometry = new THREE.BufferGeometry();
          geometry.setAttribute('position', new THREE.Float32BufferAttribute(list.at, 3));
          if (list.normal.length) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(list.normal, 3));
          if (list.paint.length) geometry.setAttribute('color', new THREE.Float32BufferAttribute(list.paint, 3));
          const mesh = new THREE.Mesh(geometry, object.material as THREE.Material);
          mesh.castShadow = object.castShadow;
          part.add(mesh);
          this.made.push(geometry);
        }
      }
      for (const child of object.children) walk(child, own);
    };
    walk(root, null);
  }

  /** Od tej chwili widać, że szyja albo pas są przecięte. */
  sever(where: 'neck' | 'waist'): void {
    for (const cap of this[where]) cap.visible = true;
  }

  /** Kroi na pięć plastrów. Nic jeszcze nie spada, widać tylko czerwone kreski. */
  slice(): void {
    if (this.slabs.length) return;
    const fat = GENERALS[this.general]!.girth;
    const chest = this.split(this.torso, CHEST - WAIST);
    const brow = this.split(this.skull, BROW - NECK);
    const cut = (r: number, y: number, parent: THREE.Object3D) => parent.add(put(bake(group(ball(r, RED, 'matte', [1, 0.07, 1], 2), put(ball(0.1, BONE, 'matte', [1, 0.5, 1]), 0, 0.01, 0)), { shadows: false }), 0, y, 0));
    for (const [r, y, low, high, from, to] of [[0.47 * fat, WAIST, this.hips, this.torso, 0, WAIST], [0.5 * fat, CHEST, this.torso, chest, WAIST, WAIST], [0.3, NECK, chest, this.skull, WAIST, NECK], [0.4, BROW, this.skull, brow, NECK, NECK]] as const) {
      cut(r, y - from, low);
      cut(r, y - to, high);
    }
    const slab = (high: number, ...parts: THREE.Object3D[]) => ({ high, parts: parts.map((part) => ({ part, home: part.position.clone() })) });
    this.slabs = [slab(0, this.hips), slab(WAIST, this.torso), slab(CHEST, chest, this.arm), slab(NECK, this.skull), slab(BROW, brow, this.hat)];
  }

  /** Przenosi do nowej części wszystko powyżej wysokości `y`. */
  private split(part: THREE.Group, y: number): THREE.Group {
    const top = new THREE.Group();
    part.parent!.add(top);
    for (const mesh of [...part.children]) {
      if (!(mesh instanceof THREE.Mesh)) continue;
      const source = mesh.geometry as THREE.BufferGeometry;
      const at = source.getAttribute('position');
      const picks: [number[], number[]] = [[], []];
      for (let i = 0; i < at.count; i += 3) picks[(at.getY(i) + at.getY(i + 1) + at.getY(i + 2)) / 3 > y ? 1 : 0].push(i, i + 1, i + 2);
      picks.forEach((corners, k) => {
        if (!corners.length) return;
        const geometry = new THREE.BufferGeometry();
        for (const [name, list] of Object.entries(source.attributes)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(corners.flatMap((i) => [list.getX(i), list.getY(i), list.getZ(i)]), 3));
        const piece = new THREE.Mesh(geometry, mesh.material as THREE.Material);
        piece.castShadow = mesh.castShadow;
        (k ? top : part).add(piece);
        this.made.push(geometry);
      });
      part.remove(mesh);
    }
    return top;
  }

  /** Macha nogami, każdą w swoją stronę. */
  kick(time: number, size: number): void {
    this.legs.forEach((leg, i) => {
      const a = Math.sin(time / 55 + i * 2.6) * size;
      // Nogi wiszą na biodrach, a nie na podłodze.
      leg.rotation.x = a;
      leg.position.set(0, 0.62 * (1 - Math.cos(a)), -0.62 * Math.sin(a));
    });
  }

  dispose(): void {
    for (const geometry of this.made) geometry.dispose();
    this.root.removeFromParent();
    this.prop?.removeFromParent();
    for (const one of this.extras.values()) one.removeFromParent();
  }
}

/** Zakończenie uciętej szyi albo pasa: czerwone, z kością w środku. */
export const stub = (r: number, tall: number) => bake(group(put(ball(r, RED, 'matte', [1, 0.3, 1], 2), 0, 0, 0), limb([0, 0, 0], [0, tall, 0], 0.06, BONE), put(ball(0.075, BONE), 0.04, tall, 0), put(ball(0.075, BONE), -0.04, tall, 0)), { shadows: false });

/** Jak bijący i ofiara wyglądają w danej chwili. Długości są w metrach. */
export type Scene = {
  stage: Stage;
  doll: Doll;
  holder: THREE.Group;
  killer: THREE.Group;
  killerFists: readonly THREE.Group[];
  /** Bryła bijącego bez peleryny, jego promienie z oczu i numer generała. */
  body: THREE.Object3D;
  beams: readonly THREE.Mesh[];
  general: number;
  /** Bijącego nie widać wcale, razem z peleryną. */
  vanish: () => void;
  /** Kierunek bijącego w poziomie i to, co ma po prawej. */
  f: THREE.Vector3;
  r: THREE.Vector3;
  /** Obrót twarzą do bijącego. */
  faced: THREE.Quaternion;
  time: number;
  dt: number;
  /** Pozycja obu rąk bijącego i pochylenie jego tułowia. */
  hands: (right: Hand | null, left: Hand | null, lean?: number, twist?: number) => void;
};

export const spin = new THREE.Quaternion();
export const basis = new THREE.Matrix4();
export const tip = (s: Scene, angle: number) => s.holder.quaternion.copy(s.faced).multiply(spin.setFromAxisAngle(X, angle));
/** Kładzie ofiarę w poprzek, głową w prawo od bijącego, brzuchem w stronę `face`. */
export const across = (s: Scene, face: THREE.Vector3) => s.holder.quaternion.setFromRotationMatrix(basis.makeBasis(new THREE.Vector3().crossVectors(s.r, face), s.r, face));
export const spray = (s: Scene, lift: number, count = 2, speed = 9) => s.stage.bleed(s.holder.position.clone().add(new THREE.Vector3(0, lift, 0)), count, speed);

/** Chwile po punktach. `v` to prędkość ofiary, `from` miejsce, w którym zginęła, a `lying.at` sekunda, w której dotknęła ziemi. */
export type After = Scene & { v: THREE.Vector3; lying: { at: number }; from: THREE.Vector3; far?: number };

/** Po `wait` sekundach spada na nogi i zostaje w pionie. */
export function land(s: After, now: number, wait: number): void {
  if (s.lying.at || now < wait) return;
  const { position } = s.holder;
  s.v.y -= 42 * s.dt;
  position.addScaledVector(s.v, s.dt);
  if (position.y > 1.6) return;
  position.y = 1.6;
  s.lying.at = now;
  puddle(s, 4);
}

/** Przewraca się, spada i leży. Wcześniej przez `wait` sekund stoi. `face` równe -1 to na plecy, a 1 na twarz. */
export function topple(s: After, now: number, wait: number, face: 1 | -1 = -1): void {
  if (now < wait) return;
  const t = now - wait;
  const { position } = s.holder;
  if (!s.lying.at) {
    s.v.y -= 42 * s.dt;
    position.addScaledVector(s.v, s.dt).addScaledVector(s.f, s.dt * 3);
  }
  const low = position.y < 4;
  // Nad ziemią kładzie się na plecy, a wysoko w powietrzu koziołkuje.
  tip(s, face * (s.lying.at ? Math.PI / 2 : low ? Math.min(Math.PI / 2, t * 5) : t * 4));
  if (position.y > 0.95 || s.lying.at) return;
  position.y = 0.95;
  s.lying.at = now;
  tip(s, (face * Math.PI) / 2);
  s.doll.kick(0, 0);
  s.stage.bleed(position, 16, 9);
  puddle(s, 4);
}

/** Rozrywa w pasie: obie połowy obracają się wokół niego i oddalają o `far`. */
export function snap(doll: Doll, bend: number, far: number): void {
  doll.top.rotation.x = -bend;
  doll.top.position.y = WAIST + far;
  // Dół obraca się wokół pasa, a nie wokół stóp.
  doll.hips.rotation.x = bend;
  doll.hips.position.set(0, WAIST - Math.cos(bend) * WAIST - far, -Math.sin(bend) * WAIST);
}

export function squash(doll: Doll, k: number, wide: number): void {
  doll.root.scale.set(SCALE * (1 + k * wide), SCALE * (1 - k), SCALE * (1 + k * wide));
  doll.root.position.y = -1.6 * (1 - k);
}

export function puddle(s: Scene, count: number): void {
  for (let i = 0; i < count; i++) s.stage.gore.stain(s.holder.position.clone().add(new THREE.Vector3(rand(4), 0, rand(4))).setY(0), 1.1 + Math.random() * 1.4);
}

import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, put, tube } from '../../ui/kit.ts';
import { rifleParts } from './models.ts';
import { FACES, HEADS, LOOK, PROPS, styleOf, type Face, type Head, type Prop } from '../data/look.ts';

const HIP = 0.74;
const SHOULDER = 1.33;
const NECK = 1.42;
const ARM = 0.56;
const WHITE = '#ffffff';

const one = (root: THREE.Object3D): THREE.BufferGeometry => (bake(root, { only: 'matte' }).children[0] as THREE.Mesh).geometry;

/** Pistolet w wyciągniętej ręce, trochę za duży, żeby z drugiego końca ulicy było widać, że ktoś go wyjął. */
const pistol = (): THREE.Group => group(put(box(0.09, 0.12, 0.5, '#2b2b33'), 0, 0.06, 0.2), put(box(0.08, 0.24, 0.13, '#54402f'), 0, -0.07, 0.02, 0.2), put(box(0.05, 0.05, 0.05, '#c4cad2'), 0, 0.14, 0.42));

// Białe części barwi dopiero kolor konkretnej osoby, a ciemne zostają ciemne.
const parts = () => ({
  leg: one(group(
    put(tube(0.115, 0.095, 0.62, WHITE, 'matte', 6), 0, -0.32, 0),
    put(ball(0.11, '#4a4550', 'matte', [0.95, 0.7, 1.7], 1), 0, -HIP + 0.075, 0.06),
  )),
  torso: one(group(
    lathe([[0.17, 0], [0.27, 0.02], [0.285, 0.12], [0.26, 0.28], [0.275, 0.44], [0.24, 0.58], [0.12, 0.68]], WHITE, 'matte', 9),
    put(box(0.035, 0.5, 0.03, '#b9b4b0'), 0, 0.3, 0.262),
    put(tube(0.13, 0.17, 0.08, '#d9d4cf', 'matte', 8), 0, 0.67, 0),
  )),
  face: one(group(
    put(tube(0.075, 0.085, 0.12, LOOK.skin, 'matte', 6), 0, 0.02, 0),
    put(ball(0.21, LOOK.skin, 'matte', [0.93, 1.08, 0.95], 2), 0, 0.25, 0),
    ...[-1, 1].flatMap((s) => [
      put(ball(0.055, LOOK.skin, 'matte', [0.5, 1.1, 0.9], 1), s * 0.2, 0.24, 0),
      put(ball(0.05, WHITE, 'matte', [1, 1.15, 0.5], 1), s * 0.075, 0.285, 0.172),
      put(ball(0.025, LOOK.dark, 'matte', [1, 1, 0.6], 1), s * 0.07, 0.28, 0.198),
    ]),
    put(ball(0.045, LOOK.blush, 'matte', [1, 1, 1], 1), 0, 0.225, 0.205),
    put(box(0.1, 0.022, 0.02, '#8a4236'), 0, 0.135, 0.178),
  )),
  arm: one(group(limb([0, -0.02, 0], [0, -ARM + 0.08, 0], 0.075, WHITE))),
  hand: one(group(put(ball(0.082, LOOK.skin, 'matte', [1, 1, 1], 1), 0, -ARM, 0))),
  pistol: one(pistol()),
  rifle: one(rifleParts()),
});

type Hat = Exclude<Head, 'bare'>;
// Każde nakrycie głowy ma inny zarys, żeby dało się je poznać z daleka, nawet pod słońce.
const TOPS: Record<Hat, () => THREE.Object3D> = {
  beret: () => group(put(ball(0.33, WHITE, 'matte', [1, 0.42, 1], 1), 0.04, 0.47, -0.02), put(ball(0.045, WHITE), 0.04, 0.62, -0.02)),
  cap: () => group(put(ball(0.24, WHITE, 'matte', [1, 0.6, 1.05], 1), 0, 0.41, 0), put(box(0.32, 0.035, 0.24, WHITE), 0, 0.38, 0.26, 0.16)),
  bobble: () => group(put(ball(0.24, WHITE, 'matte', [1, 1.05, 1], 1), 0, 0.38, -0.02), put(tube(0.245, 0.245, 0.09, '#f4f0ea', 'matte', 9), 0, 0.34, -0.01), put(ball(0.115, '#f4f0ea', 'matte', [1, 1, 1], 1), 0, 0.7, -0.02)),
  bowler: () => group(put(tube(0.37, 0.37, 0.035, WHITE, 'matte', 12), 0, 0.38, 0), put(ball(0.235, WHITE, 'matte', [1, 1.05, 1], 2), 0, 0.45, 0), put(tube(0.24, 0.24, 0.05, '#c9c4ba', 'matte', 12), 0, 0.42, 0)),
  straw: () => group(put(tube(0.5, 0.52, 0.035, WHITE, 'matte', 14), 0, 0.385, 0), put(tube(0.2, 0.24, 0.17, WHITE, 'matte', 12), 0, 0.47, 0), put(tube(0.243, 0.246, 0.055, '#cf2f3b', 'matte', 12), 0, 0.42, 0)),
};
const MASKS: Record<Exclude<Face, 'plain'>, () => THREE.Object3D> = {
  moustache: () => group(...[-1, 1].map((s) => put(ball(0.07, WHITE, 'matte', [1.5, 0.62, 0.6], 1), s * 0.075, 0.175, 0.205, 0, 0, s * -0.3)), ...[-1, 1].map((s) => put(ball(0.035, WHITE, 'matte', [1, 1.2, 0.8], 1), s * 0.18, 0.2, 0.17))),
  shades: () => group(...[-1, 1].map((s) => put(ball(0.078, LOOK.dark, 'matte', [1.1, 0.85, 0.45], 1), s * 0.09, 0.285, 0.19)), put(box(0.4, 0.03, 0.03, LOOK.dark), 0, 0.31, 0.17)),
  beard: () => group(put(ball(0.19, WHITE, 'matte', [0.95, 1.05, 0.75], 1), 0, 0.09, 0.09), put(ball(0.1, WHITE, 'matte', [1, 1.3, 0.8], 1), 0, -0.05, 0.13)),
};
const HAIR = () => group(put(ball(0.215, WHITE, 'matte', [1, 0.8, 1], 1), 0, 0.33, -0.035));
// Rzecz w dłoni, liczona od dłoni w górę.
const THINGS: Record<Exclude<Prop, 'none'>, () => THREE.Object3D> = {
  flag: () => group(limb([0, -0.05, 0], [0, 0.5, 0], 0.012, LOOK.wood, 'matte', 5), put(box(0.3, 0.1, 0.012, LOOK.white), 0.15, 0.44, 0), put(box(0.3, 0.1, 0.012, LOOK.red), 0.15, 0.34, 0)),
  flowers: () => group(put(tube(0.09, 0.03, 0.2, '#f2e9d8', 'matte', 7), 0, 0.07, 0), ...[0, 1, 2, 3, 4].map((i) => put(ball(0.05, i % 2 ? '#e2455a' : '#f3c33c', 'matte', [1, 1, 1], 1), Math.sin(i * 1.3) * 0.07, 0.2 + (i % 2) * 0.03, Math.cos(i * 1.3) * 0.07))),
  bag: () => group(put(box(0.24, 0.26, 0.1, '#e9edf0'), 0, -0.24, 0), put(box(0.12, 0.08, 0.104, '#4c8a63'), 0, -0.22, 0), limb([-0.07, -0.12, 0], [0, 0, 0], 0.009, '#e9edf0', 'matte', 4), limb([0.07, -0.12, 0], [0, 0, 0], 0.009, '#e9edf0', 'matte', 4)),
};

export type Shape = {
  x: number;
  z: number;
  /** Obrót w radianach, zero to twarzą do rosnącego z. */
  turn: number;
  look: number;
  /** Faza kroku i jego rozmach od 0 do 1, a przy biegu więcej. */
  walk: number;
  gait: number;
  /** Jak bardzo leży, od 0 do 1. */
  lie: number;
  /** Wysokość podłogi, na której stoi. */
  y?: number;
  /** Jak bardzo wyciąga przed siebie pistolet, od 0 do 1. */
  gun: number;
  /** Mierzy z karabinu przez okno. */
  rifle?: boolean;
  /** Macha ręką albo chorągiewką, od 0 do 1. */
  wave: number;
  /** Szuka po kieszeniach dowodu, od 0 do 1. */
  fuss: number;
  /** Kuli się, bo ktoś strzela, od 0 do 1. */
  duck?: number;
  time: number;
};

/** Cały tłum razem z ukrytymi zamachowcami. Rysuje jedną bryłą na część ciała, więc nikt nie wyróżnia się niczym poza tym, co robi. */
export class People {
  readonly root = new THREE.Group();
  private readonly limbs: Record<'leg' | 'torso' | 'face' | 'hair' | 'arm' | 'hand' | 'pistol' | 'rifle', THREE.InstancedMesh>;
  private readonly tops: Record<Hat, THREE.InstancedMesh>;
  private readonly masks: Record<Exclude<Face, 'plain'>, THREE.InstancedMesh>;
  private readonly things: Record<Exclude<Prop, 'none'>, THREE.InstancedMesh>;
  private readonly all: THREE.InstancedMesh[] = [];
  private readonly bone = new THREE.Object3D();
  private readonly frame = new THREE.Object3D();
  private readonly result = new THREE.Matrix4();
  private readonly tint = new THREE.Color();

  constructor(most: number) {
    // Osobny materiał, bo ten z klocków nie ma koloru osoby.
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    const many = (geometry: THREE.BufferGeometry, count: number, tinted: boolean): THREE.InstancedMesh => {
      const mesh: THREE.InstancedMesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      if (tinted) mesh.setColorAt(0, this.tint);
      this.all.push(mesh);
      this.root.add(mesh);
      return mesh;
    };
    const p = parts();
    this.limbs = { leg: many(p.leg, most * 2, true), torso: many(p.torso, most, true), face: many(p.face, most, false), hair: many(one(HAIR()), most, true), arm: many(p.arm, most * 2, true), hand: many(p.hand, most * 2, false), pistol: many(p.pistol, 20, false), rifle: many(p.rifle, 20, false) };
    this.tops = Object.fromEntries(HEADS.filter((x) => x !== 'bare').map((head) => [head, many(one(TOPS[head]()), most, true)])) as typeof this.tops;
    this.masks = Object.fromEntries(FACES.filter((x) => x !== 'plain').map((face) => [face, many(one(MASKS[face]()), most, true)])) as typeof this.masks;
    this.things = Object.fromEntries(PROPS.filter((x) => x !== 'none').map((prop) => [prop, many(one(THINGS[prop]()), most, false)])) as typeof this.things;
    this.frame.rotation.order = 'YXZ';
  }

  begin(): void {
    for (const mesh of this.all) mesh.count = 0;
  }

  private place(mesh: THREE.InstancedMesh, color: string | null, x: number, y: number, z: number, rx = 0, rz = 0): void {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    this.bone.position.set(x, y, z);
    this.bone.rotation.set(rx, 0, rz);
    this.bone.updateMatrix();
    this.result.multiplyMatrices(this.frame.matrix, this.bone.matrix);
    mesh.setMatrixAt(mesh.count, this.result);
    if (color) mesh.setColorAt(mesh.count, this.tint.set(color));
    mesh.count++;
  }

  add(s: Shape): void {
    const style = styleOf(s.look);
    const { frame, limbs } = this;
    const step = Math.sin(s.walk) * s.gait;
    const bob = Math.abs(Math.cos(s.walk)) * 0.045 * Math.min(1, s.gait);
    frame.position.set(s.x, (s.y ?? 0) + s.lie * 0.16, s.z);
    const tug = Math.sin(s.time / 90 + s.look) * s.fuss;
    frame.rotation.set(-s.lie * 1.5, s.turn + tug * 0.12, tug * 0.05);
    frame.scale.set(style.wide, style.tall * (1 - 0.36 * (s.duck ?? 0)), style.wide);
    frame.updateMatrix();
    const kick = s.lie > 0.5 ? Math.sin(s.time / 90 + s.look) * 0.35 : 0;
    // Kto celuje z okna, temu nogi zostają za parapetem.
    if (!s.rifle) {
      this.place(limbs.leg, style.trousers, -0.115, HIP + bob, 0, step * 0.62 + kick);
      this.place(limbs.leg, style.trousers, 0.115, HIP + bob, 0, -step * 0.62 - kick);
    }
    const lean = Math.min(0.2, s.gait * 0.05 + Math.max(0, s.gait - 1) * 0.18);
    this.place(limbs.torso, style.coat, 0, HIP - 0.04 + bob, 0, lean);
    const [ny, nz] = [NECK + bob, lean * 0.66];
    this.place(limbs.face, null, 0, ny, nz, lean * 0.4);
    this.place(limbs.hair, style.hair, 0, ny, nz, lean * 0.4);
    if (style.head !== 'bare') this.place(this.tops[style.head], style.top, 0, ny, nz, lean * 0.4);
    if (style.face !== 'plain') this.place(this.masks[style.face], style.face === 'shades' ? WHITE : style.hair, 0, ny, nz, lean * 0.4);
    const [sy, sz] = [SHOULDER + bob, lean * 0.56];
    // Lewa ręka tylko macha w marszu. Prawa trzyma to, co ktoś przyniósł, albo broń.
    const aim = s.rifle ? 1 : 0;
    const left = (-step * 0.55 + (s.lie > 0.5 ? kick * 2 - 2 : 0) - s.fuss * (1.15 + 0.3 * Math.sin(s.time / 70 + s.look))) * (1 - aim) - 1.5 * aim;
    this.place(limbs.arm, style.coat, -0.29, sy, sz, left, aim ? 0.34 : -0.14 + s.fuss * 0.5);
    this.place(limbs.hand, null, -0.29, sy, sz, left, aim ? 0.34 : -0.14 + s.fuss * 0.5);
    const flutter = Math.sin(s.time / 130 + s.look) * 0.32 * s.wave;
    const raise = Math.max(s.gun * 1.52, s.wave * 2.5, aim * 1.35);
    const right = step * 0.55 * (1 - Math.max(s.gun, aim)) - raise + (s.lie > 0.5 ? -2 : 0) - s.fuss * (1.15 - 0.3 * Math.sin(s.time / 70 + s.look));
    const out = (0.14 + flutter) * (1 - s.gun) - s.fuss * 0.5 - aim * 0.25;
    this.place(limbs.arm, style.coat, 0.29, sy, sz, right, out);
    this.place(limbs.hand, null, 0.29, sy, sz, right, out);
    if (s.rifle) this.place(limbs.rifle, null, 0.12, sy + 0.1, sz + 0.42);
    else if (s.gun > 0.05) {
      // Pistolet patrzy przed siebie, choć ręka się jeszcze podnosi.
      const long = ARM + 0.06;
      this.place(limbs.pistol, null, 0.29, sy - Math.cos(right) * long, sz - Math.sin(right) * long, (1 - s.gun) * 1.2);
    } else if (style.prop !== 'none' && s.lie < 0.5) {
      const long = ARM;
      const hang = style.prop === 'bag' || s.wave < 0.4 ? 0 : 0.15;
      this.place(this.things[style.prop], null, 0.29 + Math.sin(out) * long, sy - Math.cos(right) * long * Math.cos(out), sz - Math.sin(right) * long, hang, style.prop === 'bag' ? 0 : flutter);
    }
  }

  end(): void {
    for (const mesh of this.all) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}

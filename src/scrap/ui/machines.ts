import * as THREE from 'three';
import { bake, ball, box, group, limb, put, tube } from '../../ui/kit.ts';
import { BEAM, GRILL, HOIST, LIFT, MACHINES, PRESS, type Machine } from '../data/yards.ts';
import { phaseOf, works } from '../sim/machines.ts';
import { gap, isIn } from '../sim/scrap.ts';
import type { ScrapState } from '../sim/types.ts';
import type { Beams, Bits } from './bits.ts';

const DARK = '#2f2b36';
const STEEL = '#8d939c';
const YELLOW = '#f2b632';
const RED = '#e2453a';
const WHITE = '#f4eee2';
const TYRE = '#26232b';
const FIRE = ['#ffe07a', '#ff9a2e', '#ff5a1f', '#c9331a'] as const;
const SMOKE = ['#4a434d', '#6d6876', '#8a8492'] as const;
const around = (size: number) => (Math.random() - 0.5) * 2 * size;
const LAMPS = { on: new THREE.MeshBasicMaterial({ color: '#ff5a48' }), off: new THREE.MeshLambertMaterial({ color: '#6e2a2a' }), ready: new THREE.MeshBasicMaterial({ color: '#8df07a' }) };

/** Obrazek maszyny na tabliczkę przy przycisku. */
const boards = new Map<number, THREE.Material>();
function board(kind: number): THREE.Material {
  if (boards.has(kind)) return boards.get(kind)!;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [256, 192];
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = ctx.fillStyle = DARK;
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 244, 180);
  ctx.lineJoin = ctx.lineCap = 'round';
  const shape = (points: readonly number[]) => {
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i]!, points[i + 1]!);
    ctx.closePath();
    ctx.fill();
  };
  if (kind === PRESS) {
    ctx.fillRect(44, 28, 168, 26);
    shape([104, 54, 152, 54, 152, 76, 176, 76, 128, 108, 80, 76, 104, 76]);
    shape([56, 160, 56, 138, 90, 134, 104, 120, 156, 120, 172, 134, 202, 138, 202, 160]);
  } else if (kind === GRILL) {
    ctx.beginPath();
    ctx.moveTo(128, 22);
    ctx.bezierCurveTo(140, 66, 186, 84, 176, 128);
    ctx.bezierCurveTo(172, 152, 152, 164, 128, 164);
    ctx.bezierCurveTo(98, 164, 78, 146, 80, 116);
    ctx.bezierCurveTo(82, 96, 98, 92, 100, 66);
    ctx.bezierCurveTo(116, 76, 124, 50, 128, 22);
    ctx.fill();
  } else if (kind === BEAM) {
    ctx.save();
    ctx.translate(128, 96);
    ctx.rotate(-0.5);
    ctx.fillRect(-84, -13, 168, 26);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(128, 96, 24, 0, 7);
    ctx.fill();
    ctx.lineWidth = 11;
    for (const a of [0.15, Math.PI + 0.15]) {
      ctx.beginPath();
      ctx.arc(128, 96, 66, a, a + 1.5);
      ctx.stroke();
      const [x, y] = [128 + Math.cos(a + 1.62) * 66, 96 + Math.sin(a + 1.62) * 66];
      const t = a + 1.62 + Math.PI / 2;
      shape([x + Math.cos(t) * 22, y + Math.sin(t) * 22, x + Math.cos(t + 2.1) * 20, y + Math.sin(t + 2.1) * 20, x + Math.cos(t - 2.1) * 20, y + Math.sin(t - 2.1) * 20]);
    }
  } else {
    ctx.lineWidth = 36;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(86, 130);
    ctx.lineTo(86, 84);
    ctx.arc(128, 84, 42, Math.PI, 0);
    ctx.lineTo(170, 130);
    ctx.stroke();
    ctx.fillStyle = WHITE;
    ctx.fillRect(68, 126, 36, 28);
    ctx.fillRect(152, 126, 36, 28);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  boards.set(kind, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, emissive: '#6b5a2a', emissiveMap: map }));
  return boards.get(kind)!;
}

/** Przycisk z wielkim grzybkiem i tabliczką na sprężynie, która kładzie się, gdy ktoś w nią wjedzie. */
class Button {
  readonly root = new THREE.Group();
  private readonly cap: THREE.Group;
  private readonly lamp: THREE.Mesh;
  private readonly post: THREE.Group;
  private sunk = 0;
  private bent = 0;
  readonly x: number;
  readonly y: number;

  constructor(x: number, y: number, machine: Machine) {
    this.x = x;
    this.y = y;
    this.root.position.set(x, 0, -y);
    this.cap = put(bake(group(put(tube(0.98, 1.08, 0.3, RED, 'matte', 20), 0, 0.15, 0), put(ball(0.96, RED, 'matte', [1, 0.26, 1]), 0, 0.3, 0), put(ball(0.4, '#ff8d80', 'matte', [1, 0.2, 0.6]), -0.25, 0.52, -0.2))), 0, 0.14, 0);
    const base = bake(group(put(tube(1.34, 1.5, 0.2, DARK, 'matte', 20), 0, 0.1, 0), put(tube(1.16, 1.16, 0.06, STEEL, 'matte', 20), 0, 0.22, 0)));
    const d = Math.hypot(machine.x - x, machine.y - y) || 1;
    const [dx, dy] = [(machine.x - x) / d, (machine.y - y) / d];
    this.lamp = put(new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), LAMPS.ready), 0, 3.3, 0);
    const face = put(new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.27), board(machine.kind)), 0, 2.4, 0);
    face.castShadow = true;
    this.post = group(bake(group(put(tube(0.07, 0.07, 1.5, WHITE, 'matte', 8), 0, 1.1, 0), ...[0, 1, 2].map((i) => put(tube(0.075, 0.075, 0.22, RED, 'matte', 8), 0, 0.7 + i * 0.42, 0)), ...[0, 1, 2, 3].map((i) => put(tube(0.17, 0.17, 0.05, DARK, 'matte', 10), 0, 0.06 + i * 0.09, 0)), put(tube(0.07, 0.07, 0.2, DARK, 'matte', 8), 0, 3.1, 0))), face, this.lamp);
    // Stoi za przyciskiem i jest widoczna z obu stron.
    this.post.position.set(-dx * 2, 0, dy * 2);
    this.post.rotation.order = 'YXZ';
    this.post.rotation.y = Math.atan2(dx, -dy);
    this.root.add(base, this.cap, this.post);
  }

  update(state: ScrapState, k: number, time: number, dt: number): void {
    const { tick } = state;
    const { at, next } = state.machines[k] ?? { at: -1, next: 0 };
    const on = state.players.some((p) => isIn(p) && tick >= p.airUntil && gap(p, this) < 2.4);
    this.root.visible = works(state, this);
    this.sunk += (Number(on || (at >= 0 && tick - at < 30)) - this.sunk) * (1 - Math.exp(-dt * 18));
    this.cap.position.y = 0.14 - this.sunk * 0.24;
    const ready = tick >= next;
    this.cap.scale.setScalar(ready ? 1 + Math.sin(time / 190) * 0.025 : 0.96);
    this.lamp.material = ready ? LAMPS.ready : Math.sin(time / 70) > 0 && tick - at < 120 ? LAMPS.on : LAMPS.off;
    const spot = { x: this.x + this.post.position.x, y: this.y - this.post.position.z };
    const near = state.players.some((p) => isIn(p) && tick >= p.airUntil && gap(p, spot) < 2.3);
    this.bent += (Number(near) - this.bent) * (1 - Math.exp(-dt * (near ? 20 : 5)));
    this.post.rotation.x = -this.bent * 1.35 + Math.sin(time / 60) * 0.12 * this.bent * (1 - this.bent) * 4;
  }
}

const beacon = (x: number, y: number, z: number) => put(new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), LAMPS.off), x, y, z);

/** Jedna maszyna z przyciskami. W układzie bryły oś `z` idzie wzdłuż maszyny. */
export class MachineView {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly buttons: Button[];
  private readonly lamps: THREE.Mesh[] = [];
  private readonly moving: THREE.Object3D[] = [];
  private readonly machine: Machine;
  private readonly glow: THREE.Mesh | null = null;

  constructor(machine: Machine) {
    this.machine = machine;
    const { kind, x, y, hx, hy } = machine;
    const { long, wide } = MACHINES[kind]!;
    this.body.position.set(x, 0, -y);
    this.body.rotation.y = Math.atan2(hx, -hy);
    this.buttons = machine.buttons.map(([bx, by]) => new Button(bx, by, machine));
    this.root.add(this.body, ...this.buttons.map((b) => b.root));
    if (kind === PRESS) {
      const side = wide + 0.5;
      const frame = group();
      for (const px of [-side, side]) for (const pz of [-long, long]) {
        frame.add(put(box(0.62, 6, 0.62, STEEL), px, 3, pz), put(box(1, 0.3, 1, DARK), px, 0.15, pz));
        for (let i = 0; i < 3; i++) frame.add(put(box(0.66, 0.3, 0.66, i % 2 ? DARK : YELLOW), px, 0.7 + i * 0.3, pz));
      }
      for (const px of [-side, side]) frame.add(put(box(0.6, 0.7, long * 2 + 0.7, YELLOW), px, 6.1, 0), limb([px, 5.7, -long], [px, 4.4, -long + 1.2], 0.12, DARK), limb([px, 5.7, long], [px, 4.4, long - 1.2], 0.12, DARK));
      frame.add(put(box(side * 2, 0.8, 1.5, YELLOW), 0, 6.1, 0), put(box(side * 2, 0.5, 0.5, STEEL), 0, 6.1, long), put(box(side * 2, 0.5, 0.5, STEEL), 0, 6.1, -long), put(tube(0.85, 0.85, 1.3, DARK, 'matte', 14), 0, 7, 0), put(tube(0.3, 0.3, 0.5, RED, 'matte', 10), 0, 7.8, 0));
      const plate = group(put(box(wide * 2 + 0.2, 0.8, long * 2 - 0.5, '#6d6876'), 0, 0.5, 0), put(box(wide * 2 + 0.36, 0.3, long * 2 - 0.34, DARK), 0, 0.95, 0));
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) plate.add(put(tube(0.26, 0.02, 0.3, STEEL, 'matte', 4), i * 0.8, 0, j * 0.95));
      const rod = put(bake(put(tube(0.36, 0.36, 1, STEEL, 'shiny', 12), 0, 0.5, 0)), 0, 0, 0);
      const top = bake(plate);
      this.moving.push(top, rod);
      this.lamps.push(beacon(-side, 6.7, long), beacon(side, 6.7, long), beacon(-side, 6.7, -long), beacon(side, 6.7, -long));
      this.body.add(bake(frame), top, rod, ...this.lamps);
    }
    if (kind === GRILL) {
      const grate = group();
      for (let z = -long + 0.2; z < long; z += 0.42) grate.add(put(box(wide * 2, 0.1, 0.12, '#5b5663'), 0, 0.08, z));
      for (const px of [-wide, -wide / 3, wide / 3, wide]) grate.add(put(box(0.16, 0.14, long * 2, DARK), px, 0.08, 0));
      for (const pz of [-long - 0.5, long + 0.5]) grate.add(put(box(0.5, 1.5, 0.5, STEEL), 0, 0.75, pz), put(box(0.56, 0.3, 0.56, YELLOW), 0, 1.1, pz));
      this.lamps.push(beacon(0, 1.7, -long - 0.5), beacon(0, 1.7, long + 0.5));
      this.glow = put(new THREE.Mesh(new THREE.PlaneGeometry(wide * 2, long * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff8a2a' })), 0, 0.035, 0);
      this.body.add(bake(grate), this.glow, ...this.lamps);
    }
    if (kind === BEAM) {
      this.body.rotation.y = 0;
      const hub = bake(group(put(tube(0.9, 1.15, 0.7, DARK, 'matte', 14), 0, 0.35, 0), put(tube(0.6, 0.7, 1.2, YELLOW, 'matte', 12), 0, 1.2, 0), put(tube(0.3, 0.3, 0.9, STEEL, 'matte', 10), 0, 2.1, 0)));
      const turning = new THREE.Group();
      turning.add(put(bake(group(put(box(1.4, 0.7, 1.4, '#3f6f8f'), 0, 0, 0), put(tube(0.4, 0.4, 0.2, DARK, 'matte', 10), 0, 0.44, 0))), 0, 1.35, 0));
      for (const way of [1, -1]) {
        const arm = group();
        for (const [px, py] of [[-0.3, -0.26], [0.3, -0.26], [0, 0.28]] as const) arm.add(limb([px, py, 0.6], [px * 0.7, py * 0.7, long - 0.9], 0.085, RED));
        for (let i = 0; i < 7; i++) {
          const [a, b] = [0.7 + i, 1.2 + i];
          arm.add(limb([-0.29, -0.25, a], [0, 0.27, b], 0.045, WHITE), limb([0, 0.27, b], [0.29, -0.25, a + 1], 0.045, WHITE));
        }
        for (const z of [long - 1.5, long - 0.95, long - 0.4]) arm.add(put(tube(0.72, 0.72, 0.46, z === long - 0.95 ? '#3a3641' : TYRE, 'matte', 14), 0, -0.1, z, Math.PI / 2), put(tube(0.34, 0.34, 0.5, YELLOW, 'matte', 10), 0, -0.1, z, Math.PI / 2));
        const baked = bake(arm);
        const pivot = group(baked);
        pivot.position.y = 1.35;
        pivot.rotation.order = 'YXZ';
        pivot.rotation.y = way > 0 ? 0 : Math.PI;
        this.moving.push(pivot);
        turning.add(pivot);
      }
      this.moving.push(turning);
      this.lamps.push(beacon(0, 2.75, 0));
      this.body.add(hub, turning, ...this.lamps);
    }
    if (kind === LIFT) {
      const disc = bake(group(put(tube(1.9, 2, 0.6, YELLOW, 'matte', 20), 0, 0, 0), put(tube(1.72, 1.72, 0.2, DARK, 'matte', 20), 0, -0.36, 0), put(tube(0.6, 1, 0.6, DARK, 'matte', 12), 0, 0.56, 0), put(tube(0.5, 0.5, 0.24, RED, 'matte', 12), 0, 0.94, 0), ...[0, 1, 2].map((i) => limb([Math.sin(i * 2.1) * 1.4, 0.3, Math.cos(i * 2.1) * 1.4], [0, 2.1, 0], 0.06, DARK)), limb([0, 2, 0], [0, 46, 0], 0.1, DARK)));
      this.moving.push(disc);
      this.lamps.push(beacon(1.55, 0.5, 0), beacon(-1.55, 0.5, 0));
      for (const lamp of this.lamps) disc.add(lamp);
      this.body.add(disc);
    }
  }

  update(state: ScrapState, k: number, time: number, dt: number, bits: Bits, beams: Beams): void {
    for (const button of this.buttons) button.update(state, k, time, dt);
    const { kind, x, y, hx, hy } = this.machine;
    const spec = MACHINES[kind]!;
    this.body.visible = works(state, this.machine);
    if (!this.body.visible) return;
    const { phase, age } = state.machines[k] && state.phase !== 'build' ? phaseOf(state, k) : { phase: 'idle' as const, age: 0 };
    const blink = phase === 'warn' ? Math.sin(time / 42) > 0 : phase === 'on';
    for (const lamp of this.lamps) lamp.material = blink ? LAMPS.on : LAMPS.off;
    const live = dt > 0;
    if (kind === PRESS) {
      const gone = age - spec.warn;
      let high = 4.1;
      if (phase === 'warn') high = gone > -7 ? 0.75 + ((-gone / 7) ** 0.5) * 3.4 : 4.1 + Math.sin(time / 16) * 0.05 + Math.max(0, age / spec.warn) * 0.35;
      if (phase === 'on') high = gone < 26 ? 0.75 : 0.75 + Math.min(1, (gone - 26) / (spec.on - 30)) * 3.35;
      this.moving[0]!.position.y = high;
      this.moving[1]!.position.y = high + 1;
      this.moving[1]!.scale.y = Math.max(0.1, 6.3 - high - 1);
      if (phase === 'warn' && live && Math.random() < 0.5) bits.add(new THREE.Vector3(x + around(1), 6.4, -y + around(1)), [around(1.5), 1.5, around(1.5)], SMOKE[2]!, { life: 0.7, from: 0.2, to: 0.6, fall: -1 });
    }
    if (kind === GRILL) {
      this.glow!.visible = phase !== 'idle' && (phase === 'on' || blink);
      const spot = () => new THREE.Vector3(x + hx * around(spec.long) + hy * around(spec.wide), 0.15, -(y + hy * around(spec.long) - hx * around(spec.wide)));
      if (live && phase === 'warn') for (let i = 0; i < 2; i++) bits.add(spot(), [around(0.3), 2.2, around(0.3)], SMOKE[i]!, { life: 0.9, from: 0.16, to: 0.6, fall: -1 });
      if (live && phase === 'on') for (let i = 0; i < 11; i++) bits.add(spot(), [around(0.7), 6 + Math.random() * 5, around(0.7)], FIRE[Math.floor(Math.random() * 4)]!, { life: 0.42, from: 0.62, to: 0.12, fall: 1 });
    }
    if (kind === BEAM) {
      const engine = state.machines[k];
      const turning = this.moving[2]!;
      if (engine) turning.rotation.y = Math.atan2(engine.hx, -engine.hy);
      // Złożone ramiona sterczą w górę, a przed startem opadają.
      const open = phase === 'warn' ? Math.min(1, (age / spec.warn) * 1.15) : phase === 'on' ? Math.min(1, (spec.warn + spec.on - age) / 30) : 0;
      const k2 = open * open * (3 - 2 * open);
      for (const arm of [this.moving[0]!, this.moving[1]!]) arm.rotation.x = -1.22 * (1 - k2);
      if (live && phase === 'on' && engine && Math.random() < 0.8) for (const way of [1, -1]) bits.add(new THREE.Vector3(x + engine.hx * way * spec.long, 0.3, -(y + engine.hy * way * spec.long)), [around(2), 1.5, around(2)], '#c3a079', { life: 0.6, from: 0.2, to: 0.7, fall: 0 });
    }
    if (kind === LIFT) {
      const disc = this.moving[0]!;
      const gone = age - spec.warn;
      const swing = Math.sin(time / 900 + k) * 0.12;
      const low = 3.25;
      const high = phase === 'idle' ? 11.5 : phase === 'warn' ? 11.5 - (11.5 - low) * Math.min(1, age / (spec.warn * 0.85)) ** 2 : low + liftOf(gone, spec.on, true);
      disc.position.set(phase === 'on' ? 0 : swing, high, 0);
      if (live && phase !== 'idle' && gone < spec.on - HOIST.fall) for (let i = 0; i < 2; i++) {
        const a = Math.random() * 6.3;
        const far = phase === 'warn' ? spec.long * (0.3 + Math.random() * 0.7) : 1.2;
        beams.arc(new THREE.Vector3(x + Math.cos(a) * 1.3, high - 0.5, -y + Math.sin(a) * 1.3), new THREE.Vector3(x + Math.cos(a) * far, phase === 'warn' ? 0.3 : high - low + 1, -y + Math.sin(a) * far), 0.035, i ? '#8fb8ff' : '#dff0ff', 0.9);
      }
    }
  }
}

/** Jak wysoko jest to, co wisi na magnesie, po tylu tickach. Sam magnes zostaje u góry. */
export function liftOf(gone: number, on: number, magnet = false): number {
  const up = Math.min(1, Math.max(0, gone) / HOIST.up);
  const high = HOIST.high * up * up * (3 - 2 * up);
  const left = on - gone;
  return magnet || left > HOIST.fall ? high : high * (1 - (1 - Math.max(0, left) / HOIST.fall) ** 2);
}

/** Beczka, w którą lepiej strzelić z daleka. */
export const barrelModel = () => bake(group(
  put(tube(0.55, 0.55, 1.3, '#c8362c', 'matte', 14), 0, 0.65, 0), ...[0.12, 0.65, 1.18].map((y) => put(tube(0.59, 0.59, 0.1, '#8e2620', 'matte', 14), 0, y, 0)),
  put(tube(0.565, 0.565, 0.3, YELLOW, 'matte', 14), 0, 0.9, 0), put(tube(0.48, 0.48, 0.04, '#5b2a26', 'matte', 14), 0, 1.31, 0), put(tube(0.1, 0.1, 0.1, DARK, 'matte', 8), 0.24, 1.35, 0),
  ...[0, 1, 2].map((i) => put(box(0.02, 0.24, 0.24, DARK), Math.sin(i * 2.094) * 0.57, 0.9, Math.cos(i * 2.094) * 0.57, 0, i * 2.094 + Math.PI / 2, Math.PI / 4)),
));

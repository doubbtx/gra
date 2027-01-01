import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { bake, ball, box, group, lathe, limb, path, put, sign, tube } from '../../ui/kit.ts';
import { HIP } from '../../ui/model.ts';
import { LOOK } from '../data/look.ts';
import { TEXTS } from '../data/texts.ts';

/** Garnitur, okulary i słuchawka obstawy. Epolety i tak wystają. */
export function agentKit(general: number): THREE.Group {
  const fat = GENERALS[general]!.girth;
  const suit = group(
    lathe([[0.5, 0.42], [0.605, 0.5], [0.61, 0.72], [0.605, 0.88], [0.545, 1.09], [0.445, 1.29], [0.3, 1.43]], LOOK.suit, 'matte', 16),
    put(box(0.2, 0.5, 0.05, LOOK.white), 0, 1.13, 0.5, -0.3),
    put(box(0.085, 0.46, 0.04, LOOK.tie), 0, 1.1, 0.54, -0.3),
    ...[-1, 1].map((s) => put(box(0.09, 0.52, 0.05, '#363b50'), s * 0.12, 1.1, 0.535, -0.3, 0, s * 0.18)),
  );
  suit.scale.set(fat, 1, fat);
  const shades = group(
    ...[-1, 1].flatMap((s) => [put(ball(0.125, '#15131c', 'shiny', [1.15, 0.85, 0.35], 1), s * 0.135, 1.79, 0.36), limb([s * 0.25, 1.81, 0.32], [s * 0.36, 1.82, 0.02], 0.02, '#15131c')]),
    limb([-0.05, 1.8, 0.4], [0.05, 1.8, 0.4], 0.022, '#15131c'),
    path([[0.37, 1.74, 0.02], [0.42, 1.64, -0.02], [0.36, 1.55, -0.02], [0.4, 1.46, -0.05], [0.34, 1.38, -0.08]], 0.02, '#f0ead8'),
  );
  return bake(group(suit, shades));
}

/** Karabin z lunetą. Lufa patrzy w rosnące z, a uchwyt jest w zerze. */
export const rifleParts = (): THREE.Group => group(
  limb([0, 0, -0.1], [0, 0.02, 0.95], 0.028, '#4a4f5c'),
  put(box(0.07, 0.1, 0.5, LOOK.wood), 0, -0.03, 0.12),
  put(box(0.065, 0.16, 0.34, LOOK.wood), 0, -0.07, -0.26, 0.16),
  put(tube(0.045, 0.045, 0.34, '#2a2733', 'matte', 8), 0, 0.1, 0.12, Math.PI / 2),
  put(tube(0.06, 0.045, 0.08, '#2a2733', 'matte', 8), 0, 0.1, 0.32, Math.PI / 2),
);
/** Karabin w rękach snajpera na dachu, liczony od ziemi. */
export const guardRifle = (general: number): THREE.Group => bake(put(rifleParts(), 0.3, 1.16, 0.55 * GENERALS[general]!.girth, 0, -0.06));

/** Karton z tortem i różową kokardą. Zwykły i z bombą wyglądają tak samo. */
export const boxModel = (): THREE.Group => bake(group(
  put(box(0.72, 0.42, 0.72, LOOK.white), 0, 0.21, 0),
  put(box(0.78, 0.12, 0.78, '#f6b7c6'), 0, 0.42, 0),
  put(box(0.12, 0.5, 0.8, '#d6407f'), 0, 0.24, 0),
  put(box(0.8, 0.5, 0.12, '#d6407f'), 0, 0.24, 0),
  ...[-1, 1].map((s) => put(ball(0.15, '#d6407f', 'matte', [1.25, 0.7, 0.55], 1), s * 0.15, 0.56, 0, 0, s * 0.5, s * 0.5)),
  put(ball(0.07, '#d6407f'), 0, 0.53, 0),
));
/** Lont z iskrą, który widać dopiero po odpaleniu. */
export const sparkModel = (): THREE.Group => bake(group(put(ball(0.16, '#ff5a2c', 'glow', [1, 1, 1], 1), 0, 0.72, 0), put(ball(0.09, '#fff3c4', 'glow', [1, 1, 1], 1), 0, 0.8, 0)));

/** Studzienka, z której wychodzi sobowtór, i klapa obok. */
export const holeModel = (): THREE.Group => bake(group(
  put(tube(0.82, 0.82, 0.03, '#6c6a74', 'matte', 24), 0, 0.03, 0),
  put(tube(0.7, 0.7, 0.03, '#17151c', 'matte', 24), 0, 0.045, 0),
  put(tube(0.72, 0.72, 0.07, '#7d7b86', 'matte', 24), 1.25, 0.06, 0.4),
  ...[-0.3, 0, 0.3].map((x) => put(box(0.1, 0.02, 0.9, '#5d5b66'), 1.25 + x, 0.1, 0.4)),
));

/** Puszka energetyka przy pasie. */
export const canModel = (general: number): THREE.Group => {
  const fat = GENERALS[general]!.girth;
  return bake(put(group(tube(0.07, 0.07, 0.24, '#46d06a', 'shiny', 10), put(tube(0.055, 0.07, 0.03, LOOK.steel, 'shiny', 10), 0, 0.13, 0), put(box(0.06, 0.1, 0.02, '#1f1c28'), 0, 0, 0.066)), -0.5 * fat, 0.75, 0.42 * fat));
};

/** Wielkie nożyczki do wstęgi. */
const scissors = (): THREE.Group => group(...[-1, 1].map((s) => {
  const half = group(put(box(0.07, 0.62, 0.03, LOOK.steel, 'shiny'), 0, 0.36, 0), path([[0, 0.06, 0], [s * 0.13, -0.04, 0], [s * 0.13, -0.2, 0], [s * 0.02, -0.24, 0], [-s * 0.03, -0.12, 0], [0, 0.06, 0]], 0.032, LOOK.red));
  half.rotation.z = s * 0.24;
  return half;
}));

/** Minister: brzuch, zaczeska i szarfa. Nikt konkretny. */
export class Minister {
  readonly root = new THREE.Group();
  private readonly legs: THREE.Object3D[];
  private readonly upper = new THREE.Group();
  private readonly arms: THREE.Object3D[];
  private readonly faces: THREE.Object3D[];
  private readonly tool: THREE.Object3D;
  private gait = 0;
  private walk = 0;

  constructor() {
    const leg = () => bake(group(put(tube(0.17, 0.13, 0.52, LOOK.ministerSuit, 'matte', 8), 0, -0.28, 0), put(ball(0.15, LOOK.dark, 'shiny', [0.95, 0.66, 1.7], 1), 0, -HIP + 0.09, 0.09)));
    this.legs = [-1, 1].map((s) => put(leg(), s * 0.2, HIP, 0));
    const sash: [number, number, number][] = [];
    const red: [number, number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const y = 0.62 + t * 0.72;
      const a = 1.15 - t * 2.1;
      const r = 0.69 - Math.abs(t - 0.3) * 0.32;
      sash.push([Math.sin(a) * r, y + 0.05, Math.cos(a) * r]);
      red.push([Math.sin(a) * r, y - 0.05, Math.cos(a) * r]);
    }
    const body = bake(group(
      lathe([[0.3, 0.44], [0.6, 0.52], [0.68, 0.72], [0.66, 0.92], [0.54, 1.14], [0.43, 1.32], [0.24, 1.46]], LOOK.ministerSuit, 'matte', 18),
      put(box(0.24, 0.44, 0.05, LOOK.white), 0, 1.16, 0.51, -0.42),
      put(box(0.1, 0.42, 0.05, LOOK.gold), 0, 1.14, 0.55, -0.42),
      path(sash, 0.062, LOOK.white, 'matte', 14),
      path(red, 0.062, LOOK.red, 'matte', 14),
      put(ball(0.07, LOOK.gold, 'shiny', [1, 1, 0.5], 1), -0.33, 1.2, 0.42),
    ));
    const head = bake(put(group(
      put(tube(0.17, 0.2, 0.14, LOOK.white, 'matte', 10), 0, -0.24, 0),
      ball(0.34, LOOK.skin, 'matte', [0.98, 1.06, 0.95], 2),
      put(ball(0.22, LOOK.skin, 'matte', [1.35, 0.6, 0.9], 1), 0, -0.2, 0.06),
      // Zaczeska z jednej strony na drugą.
      ...[0, 1, 2, 3].map((i) => path([[-0.31, 0.12 + i * 0.012, -0.12 + i * 0.075], [-0.17, 0.315, -0.09 + i * 0.075], [0.06, 0.365, -0.07 + i * 0.07], [0.27, 0.2, -0.06 + i * 0.06]], 0.017, '#5b4632')),
      ...[-1, 1].flatMap((s) => [
        put(ball(0.09, LOOK.skin, 'matte', [0.5, 1.15, 0.9], 1), s * 0.335, 0, 0),
        put(ball(0.1, '#6a523c', 'matte', [0.55, 1.1, 1.1], 1), s * 0.3, 0.05, -0.12),
        put(ball(0.075, '#ffffff', 'matte', [1, 1.1, 0.5], 1), s * 0.125, 0.07, 0.285),
        put(ball(0.036, LOOK.dark, 'matte', [1, 1, 0.6], 1), s * 0.115, 0.065, 0.32),
        put(box(0.15, 0.03, 0.03, '#6a523c'), s * 0.13, 0.185, 0.29, 0, 0, s * -0.16),
        put(ball(0.075, LOOK.blush, 'matte', [1.2, 0.8, 0.5], 1), s * 0.2, -0.05, 0.255),
        put(ball(0.075, '#6a523c', 'matte', [1.5, 0.6, 0.6], 1), s * 0.08, -0.115, 0.315, 0, 0, s * -0.25),
      ]),
      put(ball(0.09, '#e0705c', 'matte', [1, 1, 1], 1), 0, -0.02, 0.35),
      put(box(0.16, 0.03, 0.03, '#7c3a30'), 0, -0.185, 0.3),
    ), 0, 1.76, 0.02));
    // Im dalszy sobowtór, tym gorszy: doklejone wąsy i okulary, papierowa torba z gębą, a na końcu pachołek i miska.
    const shades = [-1, 1].map((s) => put(ball(0.11, LOOK.dark, 'matte', [1.15, 0.85, 0.4], 1), s * 0.135, 1.84, 0.32));
    const bag = (color: string) => group(put(box(0.78, 0.92, 0.74, color), 0, 1.84, 0.03), ...[-1, 1].map((s) => put(ball(0.07, LOOK.dark, 'matte', [1, 1.2, 0.35], 1), s * 0.16, 1.93, 0.41)), put(box(0.3, 0.05, 0.02, LOOK.red), 0, 1.68, 0.41), put(box(0.09, 0.05, 0.02, LOOK.red), 0.17, 1.71, 0.41, 0, 0, 0.6));
    this.faces = [
      group(),
      bake(group(...shades, limb([-0.05, 1.86, 0.37], [0.05, 1.86, 0.37], 0.02, LOOK.dark), ...[-1, 1].map((s) => put(ball(0.11, LOOK.dark, 'matte', [1.9, 0.75, 0.6], 1), s * 0.14, 1.62, 0.36, 0, 0, s * 0.35)))),
      bake(bag('#c99f6b')),
      bake(group(...shades, put(tube(0.06, 0.34, 0.8, '#e8622c', 'matte', 12), 0, 2.45, 0), put(tube(0.17, 0.25, 0.2, LOOK.white, 'matte', 12), 0, 2.45, 0), put(box(0.8, 0.07, 0.8, '#e8622c'), 0, 2.07, 0))),
      bake(group(bag('#e9e4da'), put(ball(0.5, LOOK.steel, 'shiny', [1, 0.5, 1], 2), 0, 2.3, 0))),
      bake(group(...[0, 1, 2, 3, 4].map((i) => put(box(0.8, 0.14, 0.72, i % 2 ? '#e9e4da' : '#f6f1e7'), 0, 1.52 + i * 0.14, 0.02, 0, i * 0.3, 0)), ...[-1, 1].map((s) => put(ball(0.08, LOOK.dark, 'matte', [1, 1.2, 0.4], 1), s * 0.16, 1.9, 0.42)))),
    ];
    const arm = (s: number) => {
      const a = bake(group(limb([0, 0, 0], [s * 0.1, -0.52, 0], 0.115, LOOK.ministerSuit), put(tube(0.115, 0.12, 0.05, LOOK.white, 'matte', 8), s * 0.105, -0.55, 0), put(ball(0.12, LOOK.skin, 'matte', [1, 1, 1], 1), s * 0.11, -0.65, 0)));
      return put(group(a), s * 0.52, 1.27 - HIP, 0);
    };
    this.arms = [arm(-1), arm(1)];
    this.tool = put(bake(scissors()), 0.11, -0.65, 0.1, 1.5);
    this.arms[1]!.add(this.tool);
    this.upper.position.y = HIP;
    this.upper.add(put(body, 0, -HIP, 0), put(head, 0, -HIP, 0), ...this.faces.map((f) => put(f, 0, -HIP, 0)), ...this.arms);
    this.root.add(...this.legs, this.upper);
    this.root.scale.setScalar(1.08);
  }

  /** `act` mówi, co robi rękami: macha, ściska dłoń, tnie wstęgę albo leży jak długi. `copy` to który to już sobowtór. */
  pose({ moving, act, copy, time, dt }: { moving: boolean; act: 'wave' | 'shake' | 'cut' | 'lie'; copy: number; time: number; dt: number }): void {
    this.gait += ((moving ? 0.55 : 0) - this.gait) * (1 - Math.exp(-dt * 10));
    this.walk += dt * 7.4;
    const step = Math.sin(this.walk) * this.gait;
    this.legs[0]!.rotation.x = step;
    this.legs[1]!.rotation.x = -step;
    this.upper.position.y = HIP + Math.abs(Math.cos(this.walk)) * 0.05 * this.gait;
    this.upper.rotation.set(0, 0, Math.sin(this.walk) * 0.09 * this.gait);
    const [left, right] = this.arms as [THREE.Object3D, THREE.Object3D];
    const wag = Math.sin(time / 170);
    left.rotation.set(act === 'lie' ? -2.7 : -step * 0.6, 0, act === 'lie' ? -0.5 : -0.1);
    if (act === 'lie') right.rotation.set(-2.7, 0, 0.5);
    else if (act === 'shake') right.rotation.set(-1.25 + Math.sin(time / 75) * 0.22, 0, -0.1);
    else if (act === 'cut') right.rotation.set(-1.15 + Math.abs(wag) * 0.2, 0, -0.35);
    else right.rotation.set(-2.6, 0, 0.25 + wag * 0.32);
    this.tool.visible = act === 'cut';
    this.faces.forEach((f, i) => (f.visible = i === Math.min(copy, this.faces.length - 1)));
  }
}

/** Czarna limuzyna z proporczykami. Stoi wzdłuż osi x. */
export function limoModel(): THREE.Group {
  const root = group(
    put(box(5.8, 0.62, 1.9, '#23212b', 'shiny'), 0, 0.72, 0),
    put(box(3.7, 0.62, 1.66, '#23212b', 'shiny'), -0.35, 1.3, 0),
    put(box(3.5, 0.4, 1.7, '#7fa3b8', 'shiny'), -0.35, 1.32, 0),
    ...[-1.35, -0.2, 0.9].map((x) => put(box(0.12, 0.42, 1.72, '#23212b'), x, 1.32, 0)),
    put(box(0.12, 0.2, 1.5, LOOK.steel, 'shiny'), 2.92, 0.66, 0),
    ...[-1, 1].flatMap((s) => [
      put(ball(0.15, '#fff3c4', 'glow', [0.5, 1, 1], 1), 2.9, 0.8, s * 0.74),
      put(ball(0.11, '#d8303c', 'glow', [0.5, 1, 1.4], 1), -2.9, 0.8, s * 0.74),
      limb([2.5, 1, s * 0.82], [2.5, 1.65, s * 0.82], 0.02, LOOK.steel),
      put(box(0.34, 0.11, 0.02, LOOK.white), 2.33, 1.59, s * 0.82),
      put(box(0.34, 0.11, 0.02, LOOK.red), 2.33, 1.48, s * 0.82),
    ]),
    ...[-1.85, 1.85].flatMap((x) => [-1, 1].map((s) => group(put(tube(0.38, 0.38, 0.24, '#1b1921', 'matte', 14), x, 0.38, s * 0.88, Math.PI / 2), put(tube(0.2, 0.2, 0.25, LOOK.steel, 'shiny', 10), x, 0.38, s * 0.88, Math.PI / 2)))),
  );
  return bake(root);
}

/** Wstęga między słupkami: dwie połówki, które opadają po przecięciu. Stoi wzdłuż osi z. */
export class Ribbon {
  readonly root = new THREE.Group();
  private readonly halves: THREE.Object3D[];
  private cutAt = -1;

  constructor() {
    const posts = group();
    for (const s of [-1, 1]) posts.add(put(tube(0.09, 0.11, 1.5, LOOK.gold, 'shiny', 10), 0, 0.75, s * 2.6), put(ball(0.16, LOOK.gold, 'shiny'), 0, 1.58, s * 2.6), put(tube(0.4, 0.45, 0.1, LOOK.dark, 'matte', 12), 0, 0.05, s * 2.6));
    this.halves = [-1, 1].map((s) => put(group(bake(group(put(box(0.03, 0.16, 2.6, LOOK.white), 0, 0.08, -s * 1.3), put(box(0.03, 0.16, 2.6, LOOK.red), 0, -0.08, -s * 1.3)))), 0, 1.15, s * 2.6));
    const bow = bake(group(...[-1, 1].map((s) => put(ball(0.24, LOOK.red, 'matte', [0.35, 0.8, 1.2], 1), 0, 0, s * 0.24)), ball(0.11, LOOK.white, 'matte', [0.6, 1, 1], 1), ...[-1, 1].map((s) => limb([0, 0, 0], [0, -0.5, s * 0.22], 0.045, LOOK.red))));
    this.halves[0]!.add(put(bow, 0, 0, 2.55));
    this.root.add(bake(posts), ...this.halves);
    const carpet = bake(put(box(5.5, 0.03, 2.4, '#b3202f'), -2.2, 0.02, 0));
    this.root.add(carpet);
  }

  reset(): void {
    this.cutAt = -1;
    this.halves.forEach((h) => h.rotation.set(0, 0, 0));
  }

  cut(time: number): void {
    this.cutAt = time;
  }

  move(time: number): void {
    if (this.cutAt < 0) return;
    const t = Math.min(1, (time - this.cutAt) / 520);
    const swing = Math.min(1, t * t * 1.05) * 1.42;
    this.halves.forEach((h, i) => (h.rotation.x = (i ? -1 : 1) * swing));
  }
}

/** Napis na budce. */
export const boardOf = (w: number, h: number, back: string, front: string, ...lines: string[]): THREE.Mesh => sign(w, h, back, front, lines.map((line) => [line, lines.length > 1 ? 0.3 : 0.5] as const));
export const SIGNS = TEXTS.signs;

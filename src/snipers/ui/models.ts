import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, put, sign, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';
import { RULES, type Kind } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';

const HALF = Math.PI / 2;
const [oak, plank, pale] = LOOK.wood;

/** Koła tarczy, od największego. Patrzą na strzelca, czyli w +z. */
const rings = (r: number, colors: readonly string[], z: number): THREE.Object3D[] =>
  colors.map((color, i) => put(tube((r * (colors.length - i)) / colors.length, (r * (colors.length - i)) / colors.length, 0.03, color, 'matte', 24), 0, 0, z + i * 0.02, HALF));

/** Krasnal o wysokości około 1,15 m. Złoty jest cały z jednego metalu. */
function gnome(gold: boolean): THREE.Object3D[] {
  const c = (color: string) => (gold ? LOOK.gold : color);
  const f = gold ? 'shiny' : 'matte';
  return [
    put(ball(0.27, c('#3f78b8'), f, [1, 1.05, 0.85]), 0, 0.34, 0),
    put(tube(0.275, 0.275, 0.07, c(LOOK.dark), f, 14), 0, 0.3, 0, 0, 0, 0),
    put(box(0.1, 0.09, 0.05, LOOK.gold, 'shiny'), 0, 0.3, 0.25),
    put(ball(0.13, c(LOOK.dark), f, [0.9, 0.6, 1.3], 1), -0.13, 0.07, 0.07),
    put(ball(0.13, c(LOOK.dark), f, [0.9, 0.6, 1.3], 1), 0.13, 0.07, 0.07),
    put(ball(0.18, c(LOOK.skin), f), 0, 0.66, 0.02),
    put(lathe([[0, -0.32], [0.09, -0.2], [0.17, -0.02], [0.15, 0.06], [0, 0.08]], c('#fbf6ea'), f, 10), 0, 0.64, 0.09),
    put(ball(0.055, c('#e8876a'), f), 0, 0.69, 0.21),
    put(ball(0.028, LOOK.dark, 'shiny'), -0.07, 0.74, 0.17),
    put(ball(0.028, LOOK.dark, 'shiny'), 0.07, 0.74, 0.17),
    put(lathe([[0.215, 0], [0.2, 0.05], [0.12, 0.24], [0.04, 0.42], [0, 0.44]], c(LOOK.red), f, 12), 0, 0.76, 0, -0.08, 0, 0.1),
    limb([-0.24, 0.48, 0.02], [-0.33, 0.28, 0.12], 0.07, c('#3f78b8'), f),
    limb([0.24, 0.48, 0.02], [0.33, 0.28, 0.12], 0.07, c('#3f78b8'), f),
  ];
}

/** Cel na ziemi, przodem do strzelców. Środek trafienia jest na wysokości `up` z zasad. */
const BUILD: Record<Kind, () => THREE.Object3D> = {
  pot: () => {
    const { up } = RULES.size.pot;
    return bake(group(
      put(tube(0.055, 0.07, up - 0.2, oak, 'matte', 6), 0, (up - 0.2) / 2, 0),
      put(lathe([[0, 0], [0.2, 0], [0.24, 0.05], [0.24, 0.34], [0.27, 0.36], [0.27, 0.39], [0.2, 0.42], [0, 0.45]], LOOK.enamel[1], 'shiny', 18), 0, up - 0.21, 0),
      put(ball(0.045, LOOK.dark, 'shiny'), 0, up + 0.25, 0),
      put(tube(0.243, 0.243, 0.07, LOOK.white, 'shiny', 18), 0, up - 0.02, 0),
      limb([-0.24, up + 0.06, 0], [-0.33, up + 0.02, 0], 0.03, LOOK.dark),
      limb([0.24, up + 0.06, 0], [0.33, up + 0.02, 0], 0.03, LOOK.dark),
    ));
  },
  gnome: () => bake(group(...gnome(false))),
  gold: () => {
    const g = group(...gnome(true));
    g.scale.setScalar(2.6);
    return bake(group(g));
  },
  plate: () => {
    const { up, w } = RULES.size.plate;
    return bake(group(
      limb([-0.85, 0, 0], [-0.75, up + 0.95, 0], 0.05, oak),
      limb([0.85, 0, 0], [0.75, up + 0.95, 0], 0.05, oak),
      limb([-0.95, up + 0.86, 0], [0.95, up + 0.86, 0], 0.05, plank),
      limb([-0.3, up + 0.86, 0], [-0.3, up + 0.5, 0], 0.02, LOOK.steel),
      limb([0.3, up + 0.86, 0], [0.3, up + 0.5, 0], 0.02, LOOK.steel),
      put(group(...rings(w, [LOOK.steel, LOOK.white, LOOK.red], 0)), 0, up, 0),
    ));
  },
  dummy: () => {
    const { up } = RULES.size.dummy;
    return bake(group(
      put(tube(0.07, 0.08, 1.1, oak, 'matte', 6), 0, 0.5, 0),
      limb([-0.85, up + 0.32, 0], [0.85, up + 0.32, 0], 0.07, plank),
      put(ball(0.5, LOOK.sack, 'matte', [1, 1.35, 0.7], 2), 0, up - 0.2, 0),
      put(ball(0.3, LOOK.straw[0], 'matte', [1, 1.05, 0.95], 2), 0, up + 0.72, 0),
      put(tube(0.52, 0.52, 0.1, LOOK.dark, 'matte', 12), 0, up - 0.3, 0),
      ...[0.2, -0.02].map((y) => put(ball(0.05, LOOK.gold, 'shiny'), 0, up + y, 0.36)),
      limb([-0.16, up + 0.84, 0.24], [-0.06, up + 0.74, 0.28], 0.022, LOOK.dark),
      limb([-0.06, up + 0.84, 0.28], [-0.16, up + 0.74, 0.24], 0.022, LOOK.dark),
      limb([0.16, up + 0.84, 0.24], [0.06, up + 0.74, 0.28], 0.022, LOOK.dark),
      limb([0.06, up + 0.84, 0.28], [0.16, up + 0.74, 0.24], 0.022, LOOK.dark),
      limb([-0.14, up + 0.58, 0.26], [0.14, up + 0.58, 0.26], 0.02, LOOK.dark),
      ...[-0.9, 0.9].map((x) => put(ball(0.14, LOOK.straw[2], 'matte', [1, 1, 1], 0), x, up + 0.32, 0)),
    ));
  },
  board: () => {
    const { up, w } = RULES.size.board;
    return bake(group(
      limb([-0.9, 0, 0.1], [-0.5, up + 0.9, -0.05], 0.09, oak),
      limb([0.9, 0, 0.1], [0.5, up + 0.9, -0.05], 0.09, oak),
      limb([0, 0, -1.1], [0, up + 0.5, -0.15], 0.08, plank),
      put(tube(w * 1.03, w * 1.03, 0.22, LOOK.straw[1], 'matte', 24), 0, up, -0.02, HALF),
      put(group(...rings(w, [LOOK.white, '#3f78b8', LOOK.red, LOOK.gold], 0.12)), 0, up, 0),
    ));
  },
  barrel: () => {
    const { up } = RULES.size.barrel;
    return bake(group(
      put(tube(0.46, 0.46, 1.3, LOOK.dark, 'matte', 16), 0, up, 0),
      ...[-0.45, 0, 0.45].map((y) => put(tube(0.485, 0.485, 0.09, LOOK.gold, 'shiny', 16), 0, up + y, 0)),
      put(tube(0.12, 0.12, 0.08, LOOK.red, 'shiny', 10), 0.15, up + 0.68, 0),
      put(sign(0.95, 0.5, LOOK.gold, LOOK.dark, [[TEXTS.barrel, 0.8]]), 0, up + 1.15, 0.1),
      limb([0, up + 0.6, 0], [0, up + 1.1, 0], 0.04, oak),
    ));
  },
  bell: () => {
    const { up } = RULES.size.bell;
    return bake(group(
      limb([-0.8, 0, 0], [-0.65, up + 0.8, 0], 0.08, oak),
      limb([0.8, 0, 0], [0.65, up + 0.8, 0], 0.08, oak),
      limb([-0.8, up + 0.72, 0], [0.8, up + 0.72, 0], 0.09, plank),
      put(lathe([[0, 0.5], [0.12, 0.5], [0.22, 0.36], [0.28, 0], [0.42, -0.36], [0.5, -0.46], [0.42, -0.46], [0, -0.3]], LOOK.gold, 'shiny', 18), 0, up, 0),
      put(ball(0.12, LOOK.dark, 'shiny'), 0, up - 0.5, 0),
      put(sign(1.3, 0.45, LOOK.white, LOOK.dark, [[TEXTS.bell, 0.72]]), 0, up + 1.05, 0.05),
    ));
  },
};

const made = new Map<Kind, THREE.Object3D>();
/** Nowa kopia celu. Bryły są wspólne. */
export function targetModel(kind: Kind): THREE.Object3D {
  if (!made.has(kind)) made.set(kind, BUILD[kind]());
  return made.get(kind)!.clone();
}

/** Krowa idzie w +x. Nogi ruszają się osobno. */
export function cowModel(): { root: THREE.Group; legs: THREE.Object3D[]; head: THREE.Object3D } {
  const [white, black] = LOOK.cow;
  const spot = (x: number, y: number, z: number, r: number) => put(ball(r, black, 'matte', [1, 0.85, 0.35], 1), x, y, z);
  const body = bake(group(
    put(ball(0.62, white, 'matte', [1.75, 0.95, 0.78], 2), 0, 1.16, 0),
    put(ball(0.42, white, 'matte', [1, 1, 0.8], 2), 0.72, 1.3, 0),
    ...[1, -1].flatMap((z) => [spot(-0.45, 1.36, z * 0.36, 0.34), spot(0.25, 1.06, z * 0.42, 0.36), spot(0.8, 1.42, z * 0.26, 0.2), spot(-0.15, 1.6, z * 0.18, 0.22)]),
    put(ball(0.2, LOOK.nose, 'matte', [1.1, 0.8, 1], 1), -0.35, 0.62, 0),
    limb([-1.02, 1.4, 0], [-1.16, 0.75, 0], 0.035, white),
    put(ball(0.08, black, 'matte', [1, 1.6, 1], 1), -1.17, 0.7, 0),
    put(tube(0.2, 0.2, 0.09, LOOK.red, 'matte', 12), 1.02, 1.42, 0, 0, 0, HALF - 0.5),
    put(lathe([[0, 0.1], [0.05, 0.1], [0.1, -0.08], [0, -0.08]], LOOK.gold, 'shiny', 8), 1.06, 1.16, 0),
  ));
  const head = put(bake(group(
    put(ball(0.25, white, 'matte', [1.15, 1, 0.85], 2), 0, 0, 0),
    put(ball(0.19, LOOK.nose, 'matte', [0.9, 0.8, 1.05], 1), 0.26, -0.1, 0),
    ...[1, -1].flatMap((z) => [
      put(ball(0.045, LOOK.dark, 'shiny'), 0.13, 0.08, z * 0.19),
      put(ball(0.11, black, 'matte', [0.7, 0.5, 1.5], 1), -0.08, 0.1, z * 0.3),
      limb([-0.03, 0.2, z * 0.12], [0.03, 0.38, z * 0.2], 0.035, '#e8dcc0'),
      put(ball(0.03, LOOK.dark), 0.4, -0.08, z * 0.07),
    ]),
  )), 1.32, 1.62, 0);
  const leg = bake(group(put(tube(0.12, 0.085, 0.66, white, 'matte', 7), 0, -0.33, 0), put(tube(0.1, 0.11, 0.14, LOOK.dark, 'matte', 7), 0, -0.69, 0)));
  const legs = ([[0.72, 0.26], [-0.72, 0.26], [0.72, -0.26], [-0.72, -0.26]] as const).map(([x, z], i) => put(i ? leg.clone() : leg, x, 0.76, z));
  return { root: group(body, head, ...legs), legs, head };
}

const SOCK = 5;
/** Rękaw na wietrze: ile pasków stoi poziomo, tyle metrów na sekundę wieje. */
export class Sock {
  readonly root = new THREE.Group();
  private readonly links: THREE.Object3D[] = [];
  private readonly length: number;

  /** `tall` to wysokość masztu. */
  constructor(tall: number) {
    this.length = tall * 0.17;
    const wide = tall * 0.075;
    this.root.add(bake(group(put(tube(tall * 0.012, tall * 0.018, tall, LOOK.white, 'matte', 6), 0, tall / 2, 0), put(ball(tall * 0.025, LOOK.gold, 'shiny'), 0, tall, 0))));
    let parent: THREE.Object3D = put(new THREE.Group(), 0, tall * 0.94, 0);
    this.root.add(parent);
    for (let i = 0; i < SOCK; i++) {
      const link = new THREE.Group();
      const size = (k: number) => wide * (1 - (k / SOCK) * 0.55);
      link.add(bake(group(put(tube(size(i + 1), size(i), this.length, i % 2 ? LOOK.white : LOOK.red, 'matte', 10), this.length / 2, 0, 0, 0, 0, -HALF))));
      if (i) link.position.x = this.length;
      parent.add(link);
      this.links.push(link);
      parent = link;
    }
  }

  /** `wind` w metrach na sekundę, w prawo dodatni. */
  blow(wind: number, time: number, seed: number): void {
    const force = Math.abs(wind);
    this.root.scale.x = wind < 0 ? -1 : 1;
    let before = 0;
    this.links.forEach((link, i) => {
      const lift = THREE.MathUtils.clamp((force * 1.12 - i) / 1.1, 0, 1);
      const flutter = Math.sin(time * (3 + force) + seed + i * 1.3) * 0.05 * (0.3 + force / 6);
      const angle = -(1 - lift) * 1.45 + flutter;
      link.rotation.z = angle - before;
      before = angle;
    });
  }
}

/** Karabin z lunetą, dwójnóg z przodu. Lufa patrzy w -z, a luneta jest nad zerem. */
export function rifleModel(uniform: string): THREE.Group {
  return bake(group(
    put(tube(0.028, 0.034, 1.15, LOOK.dark, 'shiny', 10), 0, 0, -0.85, HALF),
    put(tube(0.045, 0.045, 0.14, LOOK.dark, 'shiny', 10), 0, 0, -1.43, HALF),
    put(box(0.09, 0.1, 0.62, plank), 0, -0.035, -0.12),
    put(box(0.085, 0.17, 0.42, oak), 0, -0.1, 0.36, 0.14),
    put(box(0.09, 0.19, 0.05, uniform), 0, -0.13, 0.58, 0.14),
    put(tube(0.05, 0.05, 0.42, LOOK.dark, 'shiny', 12), 0, 0.135, -0.12, HALF),
    put(tube(0.075, 0.055, 0.13, LOOK.dark, 'shiny', 12), 0, 0.135, -0.36, -HALF),
    put(tube(0.065, 0.055, 0.1, LOOK.dark, 'shiny', 12), 0, 0.135, 0.12, HALF),
    limb([0, 0.05, -0.22], [0, 0.12, -0.22], 0.025, LOOK.steel),
    limb([0, 0.05, 0.02], [0, 0.12, 0.02], 0.025, LOOK.steel),
    limb([0.04, 0.03, 0.12], [0.16, 0, 0.14], 0.018, LOOK.steel, 'shiny'),
    put(ball(0.03, LOOK.steel, 'shiny'), 0.17, 0, 0.14),
    limb([0, -0.04, -0.75], [-0.2, -0.36, -0.82], 0.018, LOOK.steel),
    limb([0, -0.04, -0.75], [0.2, -0.36, -0.82], 0.018, LOOK.steel),
  ));
}

/** Tablica z odległością. */
export const distanceSign = (far: number, size: number): THREE.Group => {
  const board = bake(group(
    limb([-0.55 * size, 0, 0], [-0.55 * size, 1.5 * size, 0], 0.045 * size, pale),
    limb([0.55 * size, 0, 0], [0.55 * size, 1.5 * size, 0], 0.045 * size, pale),
    put(sign(1.9 * size, 0.78 * size, LOOK.white, LOOK.dark, [[TEXTS.meters(far), 0.8]]), 0, 1.45 * size, 0.06 * size),
  ));
  return board;
};

export const puffGeometry = (): THREE.BufferGeometry => new THREE.IcosahedronGeometry(1, 1);


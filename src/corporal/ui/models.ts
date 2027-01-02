import * as THREE from 'three';
import { ball, bake, box, group, lathe, limb, paintLast, path, put, sign, slab, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';
import { COVERS, RULES, type CoverKind } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import type { Cover, Guard, Puddle } from '../sim/types.ts';

// Wszystko w metrach. Środek placu jest w punkcie 0, `x` rośnie do sklepu, a `z` w stronę kamery.
export const X = (x: number): number => x - RULES.yard.w / 2;
export const Z = (y: number, h: number): number => y - h / 2;

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const CRATE = { w: 0.62, h: 0.36, d: 0.44 };

/** Skrzynka z butelkami, stojąca na ziemi. */
export function crateModel(): THREE.Group {
  const { w, h, d } = CRATE;
  return bake(group(
    put(box(w, 0.06, d, LOOK.crateDark), 0, 0.03, 0),
    ...[-1, 1].flatMap((s) => [put(box(w, h * 0.7, 0.05, LOOK.crate), 0, h * 0.38, (s * (d - 0.05)) / 2), put(box(0.05, h * 0.7, d, LOOK.crate), (s * (w - 0.05)) / 2, h * 0.38, 0)]),
    ...[-0.2, 0, 0.2].flatMap((x) => [-0.1, 0.1].flatMap((z) => [put(tube(0.07, 0.075, 0.26, LOOK.bottle, 'shiny', 7), x, 0.2, z), put(tube(0.028, 0.05, 0.13, LOOK.bottle, 'shiny', 6), x, 0.38, z), put(tube(0.036, 0.036, 0.035, LOOK.cap, 'matte', 6), x, 0.455, z)])),
  ));
}

export function bucketModel(): THREE.Group {
  return bake(group(
    put(lathe([[0, 0], [0.21, 0], [0.3, 0.42], [0.325, 0.44], [0.3, 0.45], [0.27, 0.42], [0.18, 0.05], [0, 0.05]], LOOK.steel, 'shiny', 14), 0, 0, 0),
    put(tube(0.262, 0.255, 0.04, LOOK.steelDark, 'matte', 14), 0, 0.2, 0),
    path([[-0.31, 0.42, 0], [-0.25, 0.55, 0.16], [0, 0.6, 0.25], [0.25, 0.55, 0.16], [0.31, 0.42, 0]], 0.02, LOOK.steelDark, 'matte', 10),
  ));
}

/** Kałuża: ciemna woda, jaśniejszy brzeg i odbity księżyc. */
export function puddleModel({ x, y, r }: Puddle, wide: number): THREE.Group {
  const random = seeded(Math.round(x * 97 + y * 31) + 5);
  const bumps = Array.from({ length: 5 }, () => 0.9 + random() * 0.16);
  const blob = (size: number, color: string, up: number) => {
    const shape = new THREE.Shape(Array.from({ length: 30 }, (_, i) => {
      const a = (i / 30) * Math.PI * 2;
      const k = (i / 30) * bumps.length;
      const mix = k - Math.floor(k);
      const far = r * size * (bumps[Math.floor(k) % bumps.length]! * (1 - mix) + bumps[(Math.floor(k) + 1) % bumps.length]! * mix);
      return new THREE.Vector2(Math.cos(a) * far, Math.sin(a) * far);
    }));
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = up;
    return mesh;
  };
  const shine = new THREE.Mesh(new THREE.CircleGeometry(r * 0.16, 14), new THREE.MeshBasicMaterial({ color: '#dfe9ff', transparent: true, opacity: 0.75, depthWrite: false }));
  shine.rotation.x = -Math.PI / 2;
  shine.scale.x = 2;
  shine.position.set(-r * 0.3, 0.05, -r * 0.34);
  return put(group(blob(1.07, '#9db9ec', 0.03), blob(1, '#1b3163', 0.042), shine), X(x), 0, Z(y, wide));
}

/** Co tyle metrów powtarza się deszcz. */
export const RAIN = 6;
/** Deszcz nad placem. Jedna porcja kropli jest dwa razy, jedna nad drugą, więc spada bez końca. */
export function rainLines(): THREE.LineSegments {
  const random = seeded(41);
  const at: number[] = [];
  for (let i = 0; i < 170; i++) {
    const [x, y, z] = [(random() - 0.5) * 32, random() * RAIN, (random() - 0.5) * 18];
    for (const up of [0, RAIN]) at.push(x, y + up, z, x + 0.05, y + up + 0.55, z);
  }
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), new THREE.LineBasicMaterial({ color: '#b9cdf5', transparent: true, opacity: 0.34, depthWrite: false }));
  lines.frustumCulled = false;
  lines.visible = false;
  return lines;
}

const DRAW: Record<CoverKind, (w: number, h: number, seed: number) => THREE.Object3D> = {
  // Pranie na sznurze: prześcieradło i kalesony, każde w swoją stronę.
  sheet: (_w, h, seed) => {
    const john = (z: number, color: string) => put(group(put(box(0.05, 0.3, 0.62, color), 0, 1.62, 0), ...[-0.17, 0.17].map((s) => put(box(0.05, 0.95, 0.25, color), 0, 1.05, s * 1.05, 0, 0, 0.02)), ...[-0.17, 0.17].map((s) => put(box(0.06, 0.08, 0.27, LOOK.red), 0, 0.58, s * 1.05))), 0.02, 0, z);
    const long = (h - 0.9) / 1.6;
    return group(
      ...[-1, 1].map((s) => limb([0, 0, (s * h) / 2], [0, 2.05, (s * h) / 2], 0.07, LOOK.pole)), limb([0, 1.86, -h / 2], [0, 1.86, h / 2], 0.02, LOOK.white),
      put(box(0.05, 1.5, long * 1.2, seed % 2 ? LOOK.linen : LOOK.linenBlue), 0, 1.08, -h / 2 + long * 0.75, 0, 0, 0.03), put(box(0.055, 0.26, 0.3, LOOK.red), 0.01, 0.8, -h / 2 + long * 0.6, 0.2),
      john(h / 2 - 0.55, LOOK.linen),
      ...[-0.8, -0.35, 0.35, 0.85].map((z) => put(box(0.07, 0.12, 0.04, LOOK.gold), 0.01, 1.86, z)),
    );
  },
  bags: (w, h, seed) => {
    const random = seeded(seed + 3);
    const bags = group();
    [3, 3, 3, 2].forEach((count, row) => {
      for (let i = 0; i < count; i++) for (const side of row < 3 ? [-1, 1] : [0]) {
        const long = h / 3;
        bags.add(put(ball(0.5, random() < 0.5 ? LOOK.bag : LOOK.bagDark, 'matte', [w * 0.66, 0.36, long * 1.3], 2), side * w * 0.2, 0.15 + row * 0.26, (i - (count - 1) / 2) * long + (row % 2) * 0.1, 0, (random() - 0.5) * 0.25));
      }
    });
    return bags;
  },
  barrels: (w) => {
    const r = w * 0.27;
    const barrel = (x: number, z: number, y = 0) => put(group(put(tube(r, r, 0.95, LOOK.barrel, 'matte', 14), 0, 0.48, 0), ...[0.05, 0.36, 0.62, 0.92].map((up) => put(tube(r * 1.06, r * 1.06, 0.06, LOOK.steelDark, 'matte', 14), 0, up, 0))), x, y, z);
    return group(barrel(-r * 0.92, -r * 0.92), barrel(r * 0.92, -r * 0.92), barrel(-r * 0.92, r * 0.92), barrel(r * 0.92, r * 0.92), barrel(0, 0, 0.95));
  },
  boxes: (w, h) => {
    const crate = (wide: number, tall: number, deep: number) => group(put(box(wide, tall, deep, LOOK.box), 0, tall / 2, 0), ...[-0.32, 0.32].map((s) => put(box(wide + 0.03, tall + 0.02, 0.09, LOOK.boxDark), 0, tall / 2, s * deep)), put(box(0.05, 0.08, 0.3, LOOK.steel), wide / 2 + 0.02, tall * 0.6, 0));
    return group(put(crate(w, 0.75, h * 0.98), 0, 0, 0), put(crate(w * 0.78, 0.6, h * 0.62), -0.04, 0.75, -0.12, 0, 0.12), put(crate(0.5, 0.36, 0.7), 0.02, 1.35, 0.02, 0, -0.5));
  },
};

export function coverModel({ kind, x, y }: Cover, wide: number): THREE.Group {
  const { w, h } = COVERS[kind];
  const model = bake(DRAW[kind](w, h, Math.floor(x * 31 + y * 17) + 1), { vary: 0.07 });
  model.position.set(X(x), 0, Z(y, wide));
  return model;
}

/** Plac szeroki na `h`, koszary po lewej, sklep po prawej i mur z tyłu. */
export function yardModel(h: number): THREE.Group {
  const { w } = RULES.yard;
  const Z = (y: number): number => y - h / 2;
  // Szerszy plac ma więcej płyt, desek i okien, a nie większe.
  const [slabs, boards, lines, panes] = [2.2, 11 / 9, 11 / 18, 2.7].map((one) => Math.round(h / one)) as [number, number, number, number];
  const random = seeded(77);
  const ground = group(put(box(w + 16, 0.3, h + 12, LOOK.grass), 0, -0.19, 2.6), put(box(w + 0.5, 0.3, h + 0.5, LOOK.ground), 0, -0.16, 0), put(box(w + 0.7, 0.16, 0.3, LOOK.seam), 0, 0.02, h / 2 + 0.35));
  for (let i = 0; i < 60; i++) ground.add(put(tube(0, 0.09, 0.3 + random() * 0.25, i % 3 ? LOOK.grassLight : LOOK.grass, 'matte', 4), -17 + random() * 34, 0.05, h / 2 + 1 + random() * 4, 0, random() * 3, (random() - 0.5) * 0.5));
  for (let x = 0; x < w; x += 2.6) for (let z = 0; z < slabs; z++) if (random() < 0.75) ground.add(put(box(2.5, 0.02, h / slabs - 0.1, random() < 0.5 ? LOOK.slab : LOOK.ground), X(x + 1.3), 0, Z(((z + 0.5) * h) / slabs)));
  for (let x = 0; x <= w; x += 2.6) ground.add(put(box(0.06, 0.03, h, LOOK.seam), X(x), 0, 0));
  // Próg koszar: na deskach nikt już nikogo nie łapie.
  for (let i = 0; i < boards; i++) ground.add(put(box(RULES.home + 0.5, 0.07, h / boards - 0.05, i % 2 ? LOOK.boards : LOOK.boardsDark), X(RULES.home / 2 - 0.25), 0.01, Z(((i + 0.5) * h) / boards)));
  for (let i = 0; i < lines; i++) ground.add(put(box(0.16, 0.075, h / lines, i % 2 ? LOOK.gold : LOOK.ink), X(RULES.home), 0.015, Z(((i + 0.5) * h) / lines)));
  // Mata przed sklepem pokazuje, gdzie bierze się skrzynki.
  ground.add(put(box(w - RULES.shop, 0.03, h, LOOK.kioskDark), X((w + RULES.shop) / 2), 0.005, 0));
  for (let i = 0; i < lines; i++) if (i % 2) ground.add(put(box(0.14, 0.035, h / lines, LOOK.awning), X(RULES.shop), 0.01, Z(((i + 0.5) * h) / lines)));

  const props = group();
  const back = Z(0) - 0.5;
  props.add(put(box(w + 9, 2.5, 0.4, LOOK.wall), 0, 1.25, back), put(box(w + 9, 0.16, 0.6, LOOK.wallTop), 0, 2.55, back));
  for (let i = 0; i < 26; i++) props.add(put(box(0.5, 0.18, 0.05, LOOK.wallTop), -16 + random() * 32, 0.3 + random() * 2, back + 0.2));
  for (let i = 0; i < 15; i++) props.add(limb([-17 + i * 2.4, 2.6, back], [-17 + i * 2.4, 3.1, back + 0.2], 0.03, LOOK.steelDark));
  for (const up of [2.8, 3.05]) props.add(limb([-17, up, back + 0.12], [17, up, back + 0.12], 0.018, LOOK.steel));
  // Koszary: niski front, żeby nie zasłaniał tych, co robią pompki.
  const left = X(0) - 0.4;
  props.add(put(box(0.5, 1.7, h + 1, LOOK.barracks), left, 0.85, 0), put(box(2.6, 0.2, h + 1.4, LOOK.barracksDark), left - 1.1, 1.78, 0), put(box(3, 1.6, h + 1, LOOK.barracksDark), left - 1.7, 0.8, 0));
  for (let i = 0; i < panes; i++) props.add(put(box(0.08, 0.85, 1.15, i === 2 ? '#39465f' : LOOK.lit, i === 2 ? 'shiny' : 'glow'), left + 0.26, 0.95, Z(1.7 + i * 2.55)), put(box(0.1, 0.85, 0.07, LOOK.white), left + 0.28, 0.95, Z(1.7 + i * 2.55)), put(box(0.16, 0.09, 1.35, LOOK.white), left + 0.28, 0.5, Z(1.7 + i * 2.55)));
  // Sklep: buda z okienkiem i dwa stosy skrzynek po bokach.
  const right = X(w) + 1.1;
  props.add(put(box(1.9, 2.3, 4.6, LOOK.kiosk), right, 1.15, 0), put(box(0.1, 1.05, 2.8, LOOK.lit, 'glow'), right - 0.94, 1.35, 0), put(box(0.5, 0.12, 3.2, LOOK.boards), right - 1.1, 0.8, 0), put(box(2.3, 0.16, 5, LOOK.kioskDark), right, 2.36, 0));
  for (let i = 0; i < 9; i++) props.add(put(box(1, 0.07, 0.5, i % 2 ? LOOK.red : LOOK.awning), right - 1.3, 2.12, (i - 4) * 0.5, 0, 0, 0.35));
  for (let i = 0; i < 7; i++) props.add(put(tube(0.09, 0.1, 0.34, [LOOK.bottle, LOOK.gold, LOOK.neon][i % 3]!, 'shiny', 8), right - 0.98, 1.03, (i - 3) * 0.36));

  const root = group(paintLast(bake(ground, { vary: 0.05 })), bake(props, { vary: 0.06 }));
  const pile = crateModel();
  for (const side of [-1, 1]) for (let i = 0; i < 11; i++) {
    const one = pile.clone();
    const row = i < 6 ? 0 : i < 10 ? 1 : 2;
    const at = row === 0 ? i : row === 1 ? i - 5.5 : 2.5;
    root.add(put(one, right - 0.75 + (i % 2) * 0.12, row * CRATE.h, side * (2.75 + (at % 6) * 0.5), 0, Math.PI / 2 + (random() - 0.5) * 0.2));
  }
  root.add(put(sign(4.4, 0.95, LOOK.ink, LOOK.neon, [[TEXTS.shop, 0.62]]), X(w) - 1.6, 3.1, back + 0.35), put(sign(2.7, 0.75, LOOK.ink, LOOK.lit, [[TEXTS.barracks, 0.62]]), X(1.4), 3, back + 0.35), put(sign(2.2, 1.1, LOOK.white, LOOK.red, [[TEXTS.quiet, 0.34], ['22:00 – 6:00', 0.26]]), X(9), 1.5, back + 0.25));
  return root;
}

/** Kapral. Stoi twarzą w stronę +z. `paper` to gazeta, a `torch` latarka z ręką. */
export function guardModel() {
  const root = new THREE.Group();
  root.add(bake(group(
    ...[-0.2, 0.2].flatMap((x) => [put(box(0.28, 0.2, 0.46, LOOK.leather, 'shiny'), x, 0.1, 0.05), limb([x, 0.15, 0], [x * 0.95, 0.85, 0], 0.16, LOOK.khakiDark)]),
    put(lathe([[0, 0], [0.46, 0.02], [0.52, 0.3], [0.44, 0.62], [0.26, 0.76], [0, 0.78]], LOOK.khaki, 'matte', 16), 0, 0.74, 0), put(tube(0.5, 0.51, 0.13, LOOK.leather, 'shiny', 16), 0, 0.98, 0), put(box(0.17, 0.15, 0.05, LOOK.gold, 'shiny'), 0, 0.98, 0.5),
    ...[1.16, 1.3].map((y) => put(ball(0.035, LOOK.gold, 'shiny'), 0, y, 0.47 - (y - 1.1) * 0.3)),
    ...[-1, 1].flatMap((s) => [put(box(0.3, 0.05, 0.2, LOOK.khakiDark), s * 0.36, 1.46, 0, 0, 0, -s * 0.35), put(box(0.05, 0.06, 0.2, LOOK.red), s * 0.34, 1.49, 0, 0, 0, -s * 0.35), put(box(0.05, 0.06, 0.2, LOOK.red), s * 0.42, 1.46, 0, 0, 0, -s * 0.35)]),
  )));
  const head = group(bake(group(
    put(ball(0.36, LOOK.skin, 'matte', [1, 1.05, 0.95]), 0, 1.78, 0.02), put(ball(0.2, LOOK.skin, 'matte', [1.5, 0.8, 1]), 0, 1.6, 0.12), put(ball(0.11, LOOK.nose), 0, 1.76, 0.39),
    ...[-1, 1].flatMap((s) => [put(ball(0.075, LOOK.white), s * 0.14, 1.88, 0.3), put(ball(0.035, LOOK.ink), s * 0.135, 1.88, 0.365), put(ball(0.085, LOOK.skin), s * 0.36, 1.77, 0), limb([s * 0.02, 1.67, 0.38], [s * 0.26, 1.62, 0.3], 0.055, LOOK.hair)]),
    put(tube(0.39, 0.38, 0.13, LOOK.khakiDark, 'matte', 16), 0, 2.05, 0), put(slab((s) => { s.moveTo(-0.46, -0.44); s.lineTo(0.46, -0.44); s.lineTo(0.5, 0.42); s.lineTo(-0.5, 0.42); }, 0.11, 0.04, LOOK.khaki), 0, 2.2, 0.0, -Math.PI / 2 - 0.12), put(box(0.56, 0.03, 0.24, LOOK.leather, 'shiny'), 0, 2, 0.4, 0.25), put(ball(0.055, LOOK.gold, 'shiny'), 0, 2.08, 0.4),
  )));
  const brow = bake(group(limb([-0.25, 1.97, 0.34], [-0.05, 1.93, 0.37], 0.03, LOOK.hair), limb([0.25, 1.97, 0.34], [0.05, 1.93, 0.37], 0.03, LOOK.hair)));
  const arm = (side: number) => [limb([side * 0.44, 1.36, 0], [side * 0.5, 1.12, 0.3], 0.12, LOOK.khaki), limb([side * 0.5, 1.12, 0.3], [side * 0.28, 1.2, 0.62], 0.1, LOOK.khaki), put(ball(0.12, LOOK.skin), side * 0.26, 1.21, 0.68)];
  const paper = bake(group(...arm(-1), ...arm(1), put(box(0.42, 0.56, 0.02, LOOK.paper), -0.2, 1.32, 0.76, -0.2, 0.18), put(box(0.42, 0.56, 0.02, LOOK.paper), 0.2, 1.32, 0.76, -0.2, -0.18), ...[0, 1, 2, 3].map((i) => put(box(0.3, 0.03, 0.025, LOOK.steelDark), i % 2 ? 0.2 : -0.2, 1.46 - Math.floor(i / 2) * 0.14, 0.75, -0.2, i % 2 ? -0.18 : 0.18))));
  const torch = bake(group(
    limb([-0.44, 1.36, 0], [-0.4, 1.25, 0.42], 0.12, LOOK.khaki), limb([-0.4, 1.25, 0.42], [-0.3, 1.32, 0.78], 0.1, LOOK.khaki), put(ball(0.12, LOOK.skin), -0.29, 1.33, 0.84),
    put(tube(0.07, 0.07, 0.4, LOOK.leather, 'shiny', 10), -0.28, 1.36, 0.98, Math.PI / 2), put(tube(0.14, 0.08, 0.14, LOOK.steel, 'shiny', 12), -0.28, 1.36, 1.22, Math.PI / 2), put(tube(0.12, 0.12, 0.03, LOOK.lit, 'glow', 12), -0.28, 1.36, 1.3, Math.PI / 2),
    limb([0.44, 1.36, 0], [0.7, 1.08, 0.05], 0.12, LOOK.khaki), limb([0.7, 1.08, 0.05], [0.48, 0.92, 0.3], 0.1, LOOK.khaki), put(ball(0.12, LOOK.skin), 0.45, 0.92, 0.34),
  ));
  // Ruch wokół szyi i barków, bez przesuwania butów i bez odrywania światła od latarki.
  head.add(brow);
  head.position.y = -1.5;
  const neck = put(group(head), 0, 1.5, 0);
  torch.position.y = paper.position.y = -1.36;
  const arms = put(group(paper, torch), 0, 1.36, 0);
  root.add(neck, arms);
  root.scale.setScalar(1.28);
  return { root, paper, torch, brow, neck, arms };
}


/** Obie wersje obrotu zaczynają się tym samym ruchem. Dopiero w połowie kapral może zawrócić. */
export function guardTurn(mode: Guard['mode'], since: number, feint: boolean) {
  const { watch } = RULES;
  const half = watch.feint / 2;
  const t = Math.max(0, since);
  if (mode === 'look') return 1;
  if (mode === 'back') return Math.max(0, 1 - t / watch.back);
  if (mode !== 'turn') return 0;
  if (t <= half || feint) return 0.45 * Math.sin(Math.min(1, t / watch.feint) * Math.PI);
  return 0.45 + 0.55 * Math.min(1, (t - half) / (watch.warn - half)) ** 2;
}

export function poseGuard(man: ReturnType<typeof guardModel>, mode: Guard['mode'], since: number, part: number, yaw: number, time: number, calm: boolean) {
  const { root, paper, torch, brow, neck, arms } = man;
  const awake = mode !== 'away' && !(mode === 'back' && since > 8);
  const pivot = calm ? 0 : Math.sin(part * Math.PI);
  const scan = mode === 'look' && !calm ? Math.sin(time / 260) : 0;
  const lift = awake && !calm ? Math.max(0, 1 - part * 3) : 0;
  root.rotation.y = yaw;
  neck.rotation.set(awake ? -0.12 * pivot : calm ? 0 : 0.16, -0.45 * pivot + 0.36 * scan, 0);
  arms.rotation.set(awake ? 0.6 * lift + 0.09 * scan * scan : calm ? 0 : 0.05 * Math.sin(time / 550), 0.23 * pivot + 0.28 * scan, 0);
  paper.visible = !awake;
  torch.visible = awake;
  brow.position.y = awake ? -0.02 : 0.05;
  return awake && (mode === 'look' || part > 0.3);
}

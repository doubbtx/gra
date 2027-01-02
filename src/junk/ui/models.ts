import * as THREE from 'three';
import { photos } from '../../ui/figure.ts';
import { bake, ball, box, group, lathe, limb, paintLast, part, path, put, sign, tube } from '../../ui/kit.ts';
import { dice } from '../../ui/yard.ts';
import { LOOK, THEMES } from '../data/look.ts';
import { HALLS, RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { DARK, KINDS, LOOT, type Box } from '../data/things.ts';

const { PI } = Math;
export const ROOF = 4.6;
export const RACK_H = 2.5;
const ring = (r: number, thick: number, color: string) => part(new THREE.TorusGeometry(r, thick, 7, 16).rotateX(PI / 2), color);

/** Bryły gratów w kolejności z `KINDS`. Każda stoi na ziemi, środkiem w zerze, i mieści się w swoim promieniu. */
const SHAPES: readonly (() => THREE.Group)[] = [
  // Beczka
  () => group(
    lathe([[0, 0], [0.31, 0], [0.34, 0.06], [0.355, 0.5], [0.34, 0.96], [0.31, 1.02], [0.29, 1.02], [0.28, 0.98], [0, 0.98]], LOOK.barrel, 'matte', 16),
    ...[0.1, 0.36, 0.66, 0.92].map((y) => put(ring(0.345, 0.02, LOOK.barrelDark), 0, y, 0)),
    put(tube(0.05, 0.05, 0.04, LOOK.hoop, 'shiny', 8), 0.14, 1, 0.08), put(box(0.34, 0.2, 0.02, LOOK.hoop), 0, 0.51, 0.35), put(box(0.24, 0.05, 0.02, LOOK.red), 0, 0.51, 0.362),
  ),
  // Skrzynia
  () => group(
    put(box(0.64, 0.66, 0.64, LOOK.wood), 0, 0.37, 0),
    ...[-1, 1].flatMap((s) => [0.09, 0.37, 0.65].flatMap((y) => [put(box(0.7, 0.13, 0.05, LOOK.plank[1]), 0, y, s * 0.325), put(box(0.05, 0.13, 0.7, LOOK.plank[0]), s * 0.325, y, 0)])),
    ...[-1, 1].flatMap((s) => [-1, 1].map((k) => put(box(0.09, 0.74, 0.09, LOOK.woodDark), s * 0.32, 0.37, k * 0.32))),
    ...[-0.22, 0, 0.22].map((x) => put(box(0.2, 0.05, 0.7, LOOK.plank[2]), x, 0.715, 0)),
  ),
  // Worek kartofli
  () => group(
    put(ball(0.37, LOOK.sack, 'matte', [1, 0.86, 0.94]), 0, 0.3, 0), put(ball(0.3, LOOK.sack, 'matte', [1, 0.7, 1]), 0, 0.46, 0),
    put(lathe([[0.2, 0], [0.24, 0.05], [0.21, 0.11], [0.17, 0.09]], LOOK.sackDark, 'matte', 10), 0, 0.55, 0),
    ...[[0.07, 0.62, 0.05], [-0.08, 0.61, 0.03], [0, 0.63, -0.09], [0.02, 0.67, 0]].map(([x, y, z], i) => put(ball(0.075, LOOK.potato, 'matte', [1.15, 0.8, 0.95]), x!, y!, z!, 0, i, 0)),
    put(box(0.22, 0.15, 0.02, LOOK.paper), 0.02, 0.32, 0.345, -0.06, 0, 0.08), put(ball(0.06, LOOK.potato), 0.02, 0.32, 0.36),
  ),
  // Opony
  () => group(...[0, 1, 2, 3].map((i) => put(ring(0.295, 0.115, i % 2 ? LOOK.rubber : '#2f2c37'), (i % 2 ? 0.015 : -0.012), 0.11 + i * 0.2, i === 2 ? 0.015 : 0, 0, i * 0.7, 0)),
    ...[0, 1, 2, 3].flatMap((i) => Array.from({ length: 9 }, (_, k) => put(box(0.05, 0.13, 0.03, '#26232d'), Math.cos((k / 9) * PI * 2 + i) * 0.405, 0.11 + i * 0.2, Math.sin((k / 9) * PI * 2 + i) * 0.405, 0, -((k / 9) * PI * 2 + i) + PI / 2)))),
  // Kanka na mleko
  () => group(
    lathe([[0, 0], [0.27, 0], [0.28, 0.05], [0.28, 0.5], [0.24, 0.6], [0.16, 0.67], [0.16, 0.76], [0, 0.76]], LOOK.churn, 'shiny', 14),
    put(lathe([[0, 0], [0.2, 0], [0.2, 0.05], [0.1, 0.09], [0, 0.1]], LOOK.churnDark, 'shiny', 14), 0, 0.76, 0), put(ring(0.283, 0.016, LOOK.churnDark), 0, 0.12, 0), put(ring(0.283, 0.016, LOOK.churnDark), 0, 0.48, 0),
    ...[-1, 1].map((s) => path([[s * 0.17, 0.72, 0], [s * 0.27, 0.72, 0], [s * 0.28, 0.6, 0], [s * 0.25, 0.55, 0]], 0.02, LOOK.churnDark)),
  ),
  // Krzesło
  () => group(
    put(box(0.44, 0.06, 0.42, LOOK.chair), 0, 0.47, 0.02), ...[-1, 1].map((s) => put(box(0.05, 0.46, 0.05, LOOK.chairDark), s * 0.18, 0.23, 0.19)), ...[-1, 1].map((s) => put(box(0.05, 0.98, 0.05, LOOK.chairDark), s * 0.18, 0.49, -0.19, 0.04)),
    put(box(0.4, 0.13, 0.04, LOOK.chair), 0, 0.88, -0.205), put(box(0.4, 0.1, 0.04, LOOK.chair), 0, 0.68, -0.2), put(box(0.36, 0.04, 0.04, LOOK.chairDark), 0, 0.2, 0.19), put(box(0.04, 0.04, 0.36, LOOK.chairDark), -0.18, 0.24, 0), put(box(0.04, 0.04, 0.36, LOOK.chairDark), 0.18, 0.24, 0),
  ),
  // Kocioł
  () => group(
    lathe([[0, 0.05], [0.26, 0.05], [0.35, 0.16], [0.375, 0.34], [0.36, 0.52], [0.385, 0.55], [0.385, 0.59], [0.33, 0.59], [0.32, 0.5], [0, 0.5]], LOOK.pot, 'shiny', 16),
    put(tube(0.325, 0.325, 0.02, LOOK.soup, 'matte', 16), 0, 0.53, 0), ...[0, 2.1, 4.2].map((a) => put(ball(0.05, LOOK.potDark), Math.cos(a) * 0.24, 0.04, Math.sin(a) * 0.24)),
    limb([-0.02, 0.53, 0.08], [0.2, 0.68, -0.2], 0.022, LOOK.woodDark), ...[-1, 1].map((s) => put(part(new THREE.TorusGeometry(0.065, 0.02, 6, 10), LOOK.potDark), s * 0.38, 0.42, 0, 0, 0.2)), put(ball(0.05, LOOK.potato), -0.14, 0.545, 0.1), put(ball(0.045, LOOK.red), 0.02, 0.545, 0.2),
  ),
  // Kibel
  () => group(
    put(lathe([[0, 0], [0.17, 0], [0.13, 0.12], [0.17, 0.26], [0.23, 0.36], [0.23, 0.4], [0, 0.4]], LOOK.toilet, 'shiny', 14), 0, 0, 0.08), put(ring(0.18, 0.045, LOOK.lid), 0, 0.42, 0.08), put(tube(0.15, 0.15, 0.02, '#9fd0e0', 'shiny', 12), 0, 0.41, 0.08),
    put(tube(0.2, 0.2, 0.035, LOOK.lid, 'matte', 14), 0, 0.62, -0.1, PI / 2 - 0.14), put(box(0.42, 0.34, 0.17, LOOK.toilet, 'shiny'), 0, 0.68, -0.21), put(box(0.46, 0.05, 0.21, LOOK.toiletDark, 'shiny'), 0, 0.87, -0.21), put(tube(0.03, 0.03, 0.05, LOOK.brass, 'shiny', 8), 0.1, 0.91, -0.21), put(box(0.2, 0.36, 0.16, LOOK.toilet), 0, 0.3, -0.2),
  ),
  // Popiersie
  () => group(
    put(box(0.44, 0.08, 0.44, LOOK.plinth), 0, 0.04, 0), put(box(0.34, 0.56, 0.34, LOOK.bustDark), 0, 0.36, 0), put(box(0.42, 0.06, 0.42, LOOK.plinth), 0, 0.66, 0), put(box(0.24, 0.08, 0.02, LOOK.brass, 'shiny'), 0, 0.44, 0.175),
    put(lathe([[0, 0], [0.1, 0], [0.12, 0.06], [0.25, 0.16], [0.2, 0.26], [0.08, 0.3], [0, 0.3]], LOOK.bust, 'matte', 10), 0, 0.69, 0, 0, 0, 0), put(ball(0.155, LOOK.bust, 'matte', [0.9, 1.05, 0.95]), 0, 1.09, 0.01),
    put(ball(0.05, LOOK.bust), 0, 1.07, 0.16), ...[-1, 1].map((s) => put(ball(0.07, LOOK.bustDark, 'matte', [1.3, 0.5, 0.6]), s * 0.065, 1.015, 0.145, 0, 0, s * -0.35)), put(tube(0.2, 0.15, 0.07, LOOK.bustDark, 'matte', 12), 0, 1.23, 0), put(tube(0.21, 0.21, 0.025, LOOK.bust, 'matte', 12), 0, 1.27, 0), put(box(0.2, 0.02, 0.1, LOOK.bustDark), 0, 1.19, 0.16),
  ),
  // Paprotka
  () => group(
    lathe([[0, 0], [0.2, 0], [0.27, 0.34], [0.3, 0.34], [0.3, 0.42], [0.25, 0.42], [0.24, 0.36], [0, 0.36]], LOOK.clay, 'matte', 14), put(ring(0.25, 0.018, LOOK.clayDark), 0, 0.2, 0),
    ...Array.from({ length: 15 }, (_, i) => {
      const a = i * 2.4;
      const [long, up] = [0.2 + (i % 3) * 0.06, 0.62 + (i % 5) * 0.11];
      const [x, z] = [Math.cos(a), Math.sin(a)];
      const color = LOOK.leaf[i % 3]!;
      return group(limb([x * 0.05, 0.38, z * 0.05], [x * long * 0.72, up, z * long * 0.72], 0.014, LOOK.leaf[1]), limb([x * long * 0.72, up, z * long * 0.72], [x * long * 1.28, up - 0.1, z * long * 1.28], 0.012, LOOK.leaf[1]),
        ...[0.35, 0.6, 0.85, 1.1].map((k) => put(ball(0.075, color, 'matte', [1.25, 0.3, 0.6]), x * long * k, up - Math.abs(k - 0.72) * 0.34, z * long * k, 0, -a + (k > 0.7 ? 0.5 : -0.5))));
    }),
  ),
  // Kosz na papiery
  () => group(
    ...Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * PI * 2;
      return limb([Math.cos(a) * 0.19, 0.02, Math.sin(a) * 0.19], [Math.cos(a) * 0.265, 0.5, Math.sin(a) * 0.265], 0.011, LOOK.wire);
    }),
    put(lathe([[0, 0.02], [0.17, 0.02], [0.235, 0.46], [0, 0.46]], LOOK.wireDark, 'matte', 14), 0, 0, 0), put(ring(0.265, 0.02, LOOK.wireDark), 0, 0.5, 0), put(ring(0.19, 0.018, LOOK.wireDark), 0, 0.02, 0),
    ...[[0, 0.52, 0, 0.13], [0.12, 0.5, 0.06, 0.1], [-0.11, 0.5, 0.08, 0.11], [0.02, 0.5, -0.13, 0.11], [0.03, 0.6, 0.03, 0.075]].map(([x, y, z, size], i) => put(part(new THREE.DodecahedronGeometry(size!, 0), LOOK.waste[i % 3]!), x!, y!, z!, i, i * 2, 0)),
  ),
  // Globus
  () => group(
    ...[0, 1, 2].map((i) => limb([0, 0.46, 0], [Math.cos(i * 2.09) * 0.3, 0.02, Math.sin(i * 2.09) * 0.3], 0.028, LOOK.woodDark)), put(ball(0.045, LOOK.brass, 'shiny'), 0, 0.44, 0), limb([0, 0.44, 0], [0, 0.56, 0], 0.03, LOOK.woodDark),
    put(part(new THREE.TorusGeometry(0.315, 0.018, 7, 24), LOOK.brass, 'shiny'), 0, 0.84, 0, 0, 0.3), put(ball(0.285, LOOK.sea, 'shiny'), 0, 0.84, 0),
    ...[[0.5, 0.35, 0.13], [0.9, 0.2, 0.1], [2.1, 0.25, 0.15], [2.6, -0.1, 0.1], [3.9, 0.4, 0.12], [4.4, -0.35, 0.13], [5.4, 0.05, 0.14], [1.4, -0.4, 0.1]].map(([a, up, size]) => {
      const flat = Math.cos(up!);
      return put(ball(size!, LOOK.land, 'matte', [1, 1, 0.9]), Math.cos(a!) * flat * 0.225, 0.84 + Math.sin(up!) * 0.225, Math.sin(a!) * flat * 0.225);
    }),
  ),
  // Sejf
  () => group(
    put(box(0.68, 0.78, 0.62, LOOK.safe), 0, 0.44, -0.01), put(box(0.6, 0.68, 0.04, LOOK.safeDark), 0, 0.44, 0.3), put(box(0.54, 0.62, 0.03, LOOK.safe), 0, 0.44, 0.325), ...[-1, 1].flatMap((s) => [-1, 1].map((k) => put(box(0.1, 0.06, 0.1, LOOK.dark), s * 0.27, 0.03, k * 0.24))),
    put(tube(0.085, 0.085, 0.05, LOOK.steel, 'shiny', 16), 0.1, 0.52, 0.355, PI / 2), put(box(0.016, 0.07, 0.02, LOOK.red), 0.1, 0.55, 0.385), put(part(new THREE.TorusGeometry(0.08, 0.016, 6, 14), LOOK.brass, 'shiny'), -0.12, 0.46, 0.37), ...[0, 1, 2].map((i) => put(box(0.15, 0.016, 0.016, LOOK.brass, 'shiny'), -0.12, 0.46, 0.37, 0, 0, i * 1.05)),
    put(box(0.3, 0.07, 0.015, LOOK.brass, 'shiny'), 0, 0.74, 0.345), ...[0.26, 0.62].map((y) => put(tube(0.022, 0.022, 0.12, LOOK.steel, 'shiny', 8), 0.3, y, 0.33)),
  ),
  // Kosz z chlebem
  () => group(
    lathe([[0, 0], [0.27, 0], [0.34, 0.36], [0.37, 0.38], [0.36, 0.43], [0.31, 0.42], [0.29, 0.34], [0, 0.34]], LOOK.wicker, 'matte', 16), ...[0.08, 0.17, 0.26].map((y, i) => put(ring(0.285 + i * 0.024, 0.02, LOOK.wickerDark), 0, y, 0)),
    put(tube(0.3, 0.3, 0.03, LOOK.cloth, 'matte', 16), 0, 0.39, 0), put(box(0.26, 0.03, 0.2, LOOK.cloth), 0.1, 0.4, 0.28, 0.5),
    ...[[0, 0.48, 0.02, 0.4], [-0.14, 0.46, -0.1, 1.3], [0.15, 0.46, -0.08, -0.7], [0.02, 0.57, -0.04, 1.9]].map(([x, y, z, a]) => group(put(group(ball(0.1, LOOK.bread, 'matte', [1.75, 0.85, 1]), ...[-0.07, 0, 0.07].map((k) => put(box(0.022, 0.02, 0.1, LOOK.crust), k, 0.083, 0, 0, 0.5))), x!, y!, z!, 0, a!))),
  ),
  // Lodówka
  () => group(
    put(box(0.68, 1.42, 0.62, LOOK.fridge, 'shiny'), 0, 0.77, -0.02), put(box(0.64, 0.92, 0.05, LOOK.fridge, 'shiny'), 0, 0.55, 0.31), put(box(0.64, 0.36, 0.05, LOOK.fridge, 'shiny'), 0, 1.24, 0.31), put(box(0.66, 0.025, 0.05, LOOK.fridgeDark), 0, 1.035, 0.3), ...[-1, 1].map((s) => put(box(0.09, 0.07, 0.4, LOOK.dark), s * 0.26, 0.035, 0)),
    put(box(0.035, 0.24, 0.05, LOOK.steel, 'shiny'), -0.25, 0.8, 0.36), put(box(0.035, 0.15, 0.05, LOOK.steel, 'shiny'), -0.25, 1.17, 0.36), put(box(0.16, 0.045, 0.015, LOOK.red), 0.16, 1.34, 0.34),
    put(box(0.13, 0.17, 0.01, LOOK.paper), 0.09, 0.78, 0.34, 0, 0, 0.1), put(ball(0.024, LOOK.red), 0.09, 0.85, 0.35), put(ball(0.024, LOOK.gold), 0.2, 0.62, 0.35), put(ball(0.024, LOOK.green), -0.02, 0.58, 0.35), put(tube(0.1, 0.1, 0.05, LOOK.pot, 'shiny', 10), 0.1, 1.49, 0),
  ),
];
export const thingModel = (kind: number): THREE.Group => bake(SHAPES[kind]!(), { vary: 0.05, grounded: true });

let icons: string[] | null = null;
/** Zdjęcia gratów do spisu z natury. */
export function thingIcons(): string[] {
  icons ??= photos((shoot) => KINDS.map((k, i) => {
    const model = thingModel(i);
    model.rotation.y = 0.55;
    return shoot(model, 120, 120, new THREE.Vector3(0, k.h / 2 + 1.4, 4.4), new THREE.Vector3(0, k.h / 2, 0));
  }));
  return icons;
}

/** Łup w kolejności z `LOOT`. Jest trochę większy niż naprawdę, żeby było go widać między gratami. */
const PRIZES: readonly (() => THREE.Group)[] = [
  // Spirytus
  () => group(
    lathe([[0, 0], [0.085, 0], [0.09, 0.02], [0.09, 0.21], [0.03, 0.29], [0.03, 0.36], [0, 0.36]], LOOK.glass, 'shiny', 12), put(tube(0.036, 0.036, 0.045, LOOK.red, 'matte', 8), 0, 0.375, 0),
    put(tube(0.093, 0.093, 0.1, LOOK.label, 'matte', 12), 0, 0.12, 0), put(tube(0.095, 0.095, 0.03, LOOK.red, 'matte', 12), 0, 0.12, 0),
  ),
  // Konserwa
  () => group(
    put(tube(0.115, 0.115, 0.17, LOOK.tin, 'shiny', 16), 0, 0.085, 0), put(tube(0.118, 0.118, 0.1, LOOK.meat, 'matte', 16), 0, 0.085, 0), put(tube(0.12, 0.12, 0.03, LOOK.gold, 'matte', 16), 0, 0.085, 0),
    ...[0.005, 0.168].map((y) => put(ring(0.113, 0.009, LOOK.steel), 0, y, 0)), put(part(new THREE.TorusGeometry(0.035, 0.009, 6, 12).rotateX(PI / 2), LOOK.brass, 'shiny'), 0.02, 0.18, 0),
  ),
  // Pęto kiełbasy
  () => group(
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * PI * 2;
      return put(ball(0.062, i % 2 ? LOOK.meat : LOOK.meatDark, 'shiny', [1.55, 1, 1]), Math.cos(a) * 0.17, 0.07, Math.sin(a) * 0.17, 0, -a + PI / 2);
    }),
    ...Array.from({ length: 4 }, (_, i) => put(ball(0.058, i % 2 ? LOOK.meatDark : LOOK.meat, 'shiny', [1.5, 1, 1]), Math.cos(i * 1.57 + 0.4) * 0.1, 0.16, Math.sin(i * 1.57 + 0.4) * 0.1, 0, -i * 1.57 + 1.2)),
    put(ball(0.03, LOOK.rope), 0.05, 0.22, 0.02), put(box(0.12, 0.08, 0.006, LOOK.gold), 0.1, 0.2, 0.1, -0.5, 0.6),
  ),
];
export const prizeModel = (kind: number): THREE.Group => bake(PRIZES[kind]!(), { vary: 0.04 });

let prizes: string[] | null = null;
export function prizeIcons(): string[] {
  prizes ??= photos((shoot) => LOOT.map((_, i) => {
    const model = prizeModel(i);
    model.rotation.y = 0.5;
    return shoot(model, 120, 120, new THREE.Vector3(0, 0.66, 1.35), new THREE.Vector3(0, [0.18, 0.09, 0.1][i]!, 0));
  }));
  return prizes;
}

/** Otwarte okno, przez które wynosi się łup. Patrzy w stronę dodatniego z, a środek ma przy podłodze. */
function wayOut(out: string, night: boolean): THREE.Group {
  const root = group(
    put(box(1.7, 1.45, 0.06, out, night ? 'matte' : 'glow'), 0, 1.3, -0.02), put(box(1.94, 0.13, 0.34, LOOK.white), 0, 0.52, 0.08), put(box(1.94, 0.13, 0.2, LOOK.white), 0, 2.08, 0.02), ...[-1, 1].map((s) => put(box(0.13, 1.5, 0.2, LOOK.white), s * 0.9, 1.3, 0.02)),
    // Skrzydła otwarte do środka.
    ...[-1, 1].map((s) => put(group(put(box(0.8, 1.36, 0.05, LOOK.white), 0, 0, 0), ...[-0.33, 0.33].map((y) => put(box(0.64, 0.56, 0.07, night ? '#3a4a78' : '#d8eefa', 'shiny'), 0, y, 0))), s * 1.2, 1.3, 0.3, 0, s * -0.62)),
    // Sznur, po którym schodzi się na dół, i skrzynka, żeby dało się wejść.
    path([[0.3, 0.66, 0.24], [0.33, 0.6, 0.3], [0.3, 0.3, 0.32], [0.36, 0.05, 0.36], [0.5, 0.03, 0.5]], 0.026, LOOK.rope), put(ball(0.05, LOOK.rope), 0.3, 0.62, 0.27), put(box(0.62, 0.24, 0.34, LOOK.wood), -0.2, 0.12, 0.28), put(box(0.66, 0.04, 0.38, LOOK.plank[2]), -0.2, 0.25, 0.28),
  );
  if (!night) root.add(put(ball(0.16, '#ffffff', 'glow', [1.9, 0.7, 0.3]), -0.35, 1.55, 0), put(ball(0.12, '#ffffff', 'glow', [1.9, 0.7, 0.3]), 0.4, 1.72, 0), put(box(1.68, 0.34, 0.05, '#7fb35f', 'glow'), 0, 0.75, 0));
  else root.add(put(ball(0.15, '#f4efcf', 'glow', [1, 1, 0.3]), 0.42, 1.68, 0.02), ...[[-0.5, 1.75], [-0.1, 1.5], [-0.62, 1.3], [0.1, 1.82]].map(([x, y]) => put(ball(0.022, '#ffffff', 'glow'), x!, y!, 0.02)));
  return root;
}

/** Buty wystające spod grata, gdy schowany się rusza. */
export function bootModel(): THREE.Group {
  return bake(group(put(box(0.13, 0.12, 0.26, LOOK.boot), 0, 0.07, 0.03), put(ball(0.075, LOOK.boot, 'shiny'), 0, 0.08, 0.15), put(box(0.14, 0.03, 0.3, LOOK.sole), 0, 0.015, 0.04), put(tube(0.07, 0.07, 0.1, LOOK.boot, 'matte', 8), 0, 0.17, -0.03)));
}

/** Śrutówka z oczu kwatermistrza. Lufy patrzą w głąb ekranu, w stronę ujemnego z. */
export function shotgunModel(): THREE.Group {
  const gun = group(
    ...[-1, 1].map((s) => put(tube(0.026, 0.026, 0.62, LOOK.iron, 'shiny', 9), s * 0.028, 0.03, -0.42, PI / 2)), ...[-1, 1].map((s) => put(tube(0.018, 0.018, 0.01, LOOK.sole, 'matte', 9), s * 0.028, 0.03, -0.731, PI / 2)),
    put(box(0.09, 0.09, 0.2, LOOK.iron, 'shiny'), 0, 0.01, -0.04), put(box(0.085, 0.055, 0.3, LOOK.woodDark), 0, -0.02, -0.3), limb([0, -0.01, 0.06], [0, -0.09, 0.22], 0.036, LOOK.wood), put(box(0.07, 0.13, 0.26, LOOK.wood), 0, -0.13, 0.36, 0.32),
    put(ball(0.011, LOOK.brass, 'shiny'), 0, 0.064, -0.72), ...[-1, 1].map((s) => put(box(0.012, 0.045, 0.03, LOOK.steel, 'shiny'), s * 0.03, 0.07, 0.05, -0.5)),
  );
  const hands = group(put(ball(0.062, '#f3eee2'), -0.01, -0.075, -0.3), put(ball(0.066, '#f3eee2'), 0.005, -0.085, 0.13), limb([-0.03, -0.12, -0.27], [-0.2, -0.36, 0.05], 0.056, LOOK.dado), limb([0.02, -0.13, 0.16], [0.12, -0.36, 0.42], 0.06, LOOK.dado));
  return bake(group(gun, hands), { vary: 0.03, shadows: false });
}

/** Regał z półkami zastawionymi kartonami i segregatorami. */
export function rackModel({ x, y, w, h }: Box, seed: number, shelves: 'boxes' | 'pots' | 'books' = 'boxes'): THREE.Group {
  const random = dice(seed);
  const root = group();
  const [W, D] = [w * 2, h * 2];
  const long = Math.max(W, D);
  const deep = Math.min(W, D);
  const [post, wall, board, top] = shelves === 'books' ? [LOOK.woodDark, '#5a3823', LOOK.woodDark, LOOK.wood] : shelves === 'pots' ? [LOOK.white, '#dfe7df', LOOK.steel, LOOK.white] : [LOOK.iron, LOOK.dado, LOOK.beam, LOOK.steel];
  for (const a of [-1, 1]) for (const b of [-1, 1]) root.add(put(box(0.08, RACK_H, 0.08, post), a * (long / 2 - 0.05), RACK_H / 2, b * (deep / 2 - 0.05)));
  // Środkowa ścianka, żeby przez regał nie było widać na drugą stronę.
  root.add(put(box(long - 0.06, RACK_H - 0.04, 0.05, wall), 0, RACK_H / 2, 0));
  if (deep > 1.4) root.add(put(box(0.05, RACK_H - 0.04, deep - 0.06, wall), 0, RACK_H / 2, 0));
  for (const up of [0.1, 0.86, 1.62, RACK_H]) root.add(put(box(long, 0.06, deep, up === RACK_H ? top : board), 0, up, 0));
  for (const up of [0.13, 0.89, 1.65]) for (const side of [-1, 1]) for (let at = -long / 2 + 0.14; at < long / 2 - 0.2; ) {
    const size = 0.24 + random() * 0.34;
    const tall = 0.24 + random() * 0.34;
    if (at + size > long / 2 - 0.1) break;
    const z = side * (deep / 4 + 0.01);
    if (shelves === 'books') {
      // Książki stoją ciasno, a co któraś się przewróciła.
      for (let k = 0; k < 4; k++) if (random() < 0.9) root.add(put(box(size / 4 - 0.012, 0.3 + random() * 0.24, deep / 2 - 0.14, [...LOOK.file, LOOK.chairDark, LOOK.bustDark][Math.floor(random() * 6)]!), at + (k + 0.5) * (size / 4), up + 0.2, z, 0, 0, random() < 0.12 ? 0.2 : 0));
    } else if (shelves === 'pots') {
      const r = Math.min(size / 2 - 0.03, deep / 4 - 0.05);
      const roll = random();
      if (roll < 0.4) root.add(put(tube(r, r * 0.9, 0.22, random() < 0.5 ? LOOK.pot : LOOK.red, 'shiny', 12), at + size / 2, up + 0.13, z), put(tube(r * 0.95, r, 0.03, LOOK.potDark, 'shiny', 12), at + size / 2, up + 0.255, z), put(ball(0.03, LOOK.dark), at + size / 2, up + 0.29, z));
      else if (roll < 0.75) root.add(put(tube(r * 0.8, r * 0.8, 0.28, ['#b9d8c8', '#e2b45a', '#c65f45'][Math.floor(random() * 3)]!, 'shiny', 10), at + size / 2, up + 0.16, z), put(tube(r * 0.82, r * 0.82, 0.05, LOOK.brass, 'shiny', 10), at + size / 2, up + 0.32, z));
      else if (roll < 0.92) for (let k = 0; k < 5; k++) root.add(put(tube(r, r * 0.7, 0.03, k % 2 ? LOOK.white : '#dfe9f2', 'shiny', 14), at + size / 2, up + 0.03 + k * 0.04, z));
    } else if (random() < 0.62) root.add(put(box(size - 0.04, tall, deep / 2 - 0.1, LOOK.box[Math.floor(random() * 3)]!), at + size / 2, up + tall / 2, z), put(box(size - 0.03, 0.05, deep / 2 - 0.09, '#e0c79b'), at + size / 2, up + tall * 0.7, z));
    else if (random() < 0.7) for (let k = 0; k < 3; k++) root.add(put(box(size / 3 - 0.02, 0.42, deep / 2 - 0.16, LOOK.file[Math.floor(random() * 4)]!), at + (k + 0.5) * (size / 3), up + 0.21, z));
    at += size;
  }
  if (shelves === 'boxes' && random() < 0.8) root.add(put(box(long * 0.4, 0.3, deep * 0.6, LOOK.box[0]!), long * 0.12, RACK_H + 0.18, 0));
  if (shelves === 'books') root.add(put(ball(0.16, LOOK.bust, 'matte', [0.9, 1.1, 1]), long * 0.2, RACK_H + 0.19, 0), put(box(long * 0.3, 0.1, deep * 0.7, LOOK.file[1]), -long * 0.18, RACK_H + 0.08, 0));
  const result = bake(root, { vary: 0.05, grounded: true });
  if (D > W) result.rotation.y = PI / 2;
  result.position.set(x, 0, y);
  return result;
}

export type Hall = { root: THREE.Group; /** Dach i ściana od strony kamery: znikają, gdy patrzy się z góry. */ lid: THREE.Group };
/** Sala: `place` to numer z `PLACES`, a `big` z `HALLS`. Miejsca mają te same okna, tylko wyglądają inaczej. */
export function hallModel(place: number, big: number): Hall {
  const { w, h, exits } = HALLS[big]!;
  // Duża sala jest rozciągnięta, więc okna, belki i lampy też stoją dalej od siebie.
  const k = w / 12;
  const look = THEMES[place]!;
  const random = dice(91);
  const root = new THREE.Group();
  const lid = new THREE.Group();
  const floor = group();
  const [wide, deep] = look.tile;
  const checker = look.shelves === 'pots';
  for (let x = -w, i = 0; x < w; x += wide, i++) for (let z = -h, k = 0; z < h; z += deep, k++) {
    // Deski są przesunięte co drugi rząd, a płytki ułożone w szachownicę.
    const slide = look.shelves === 'books' && k % 2 ? wide / 2 : 0;
    const from = Math.max(-w, x - slide);
    const to = Math.min(w, x - slide + wide);
    const color = look.floor[checker ? (i + k) % 2 : Math.floor(random() * look.floor.length)]!;
    floor.add(put(box(to - from - 0.03, 0.1, deep - 0.03, color), (from + to) / 2, -0.05, z + deep / 2));
  }
  floor.add(put(box(2 * w + 0.4, 0.04, 2 * h + 0.4, look.seam), 0, -0.08, 0));
  root.add(paintLast(bake(floor, { vary: 0.02 })));
  const paint = group();
  // Pole przy drzwiach, na którym nic nie stoi.
  const { x: lx, y: ly } = RULES.lobby;
  for (const s of [-1, 1]) paint.add(put(box(lx, 0.012, 0.09, LOOK.line), -w + lx / 2, 0.006, s * ly));
  paint.add(put(box(0.09, 0.012, ly * 2, LOOK.line), -w + lx, 0.006, 0));
  if (look.shelves === 'books') paint.add(put(box(13, 0.014, 5, '#9c2f38'), 1, 0.003, 0), put(box(13.3, 0.01, 5.3, LOOK.gold), 1, 0.002, 0));
  if (look.shelves === 'boxes') for (let i = 0; i < 9; i++) paint.add(put(tube(0.15 + random() * 0.35, 0.15 + random() * 0.35, 0.008, LOOK.oil, 'matte', 9), (random() * 2 - 1) * (w - 1), 0.004, (random() * 2 - 1) * (h - 1)));
  root.add(bake(paint, { vary: 0.03 }));

  const wall = (to: THREE.Group, x: number, z: number, long: number, turn: number, low: number, high: number, color: string, thick = 0.2) => to.add(put(box(long, high - low, thick, color), x, (low + high) / 2, z, 0, turn));
  const sides = group();
  const near = group();
  const window = (to: THREE.Group, x: number, z: number, turn: number) => {
    const one = group(put(box(2.1, 0.86, 0.1, look.window, 'glow'), 0, 0, 0), ...[-0.7, 0, 0.7].map((k) => put(box(0.06, 0.94, 0.16, LOOK.white), k, 0, 0)), put(box(2.24, 0.08, 0.2, LOOK.white), 0, 0.45, 0), put(box(2.24, 0.08, 0.2, LOOK.white), 0, -0.45, 0));
    to.add(put(one, x, 3.45, z, 0, turn));
  };
  for (const s of [-1, 1]) {
    const to = s > 0 ? near : sides;
    const z = s * (h + 0.1);
    wall(to, 0, z, 2 * w + 0.4, 0, 0, ROOF, look.wall);
    wall(to, 0, z, 2 * w + 0.4, 0, 0, 1.1, look.dado, 0.24);
    wall(to, 0, z, 2 * w + 0.4, 0, 1.1, 1.17, look.trim, 0.26);
    for (const x of [-8, -2.7, 2.7, 8]) window(to, x * k, z - s * 0.08, 0);
    for (const x of [-5.4, 0, 5.4]) to.add(put(box(0.3, ROOF, 0.18, look.beam), x * k, ROOF / 2, z - s * 0.13));
  }
  const x = w + 0.1;
  for (const [low, high, color, thick] of [[0, ROOF, look.wall, 0.2], [0, 1.1, look.dado, 0.24], [1.1, 1.17, look.trim, 0.26]] as const) {
    wall(sides, x, 0, 2 * h + 0.4, PI / 2, low, high, color, thick);
    // Po lewej są drzwi.
    for (const s of [-1, 1]) wall(sides, -x, s * (h / 2 + 0.55), h - 0.9, PI / 2, low, high, color, thick);
  }
  wall(sides, -x, 0, 2.2, PI / 2, 2.5, ROOF, look.wall);
  sides.add(put(box(0.12, 2.5, 2, LOOK.woodDark), -x - 0.08, 1.25, 0), ...[-0.5, 0.5].map((z) => put(box(0.05, 2.2, 0.86, LOOK.wood), -x + 0.02, 1.22, z)), put(ball(0.05, LOOK.brass, 'shiny'), -x + 0.09, 1.15, -0.12), put(ball(0.05, LOOK.brass, 'shiny'), -x + 0.09, 1.15, 0.12), ...[-1, 1].map((s) => put(box(0.24, 2.6, 0.14, LOOK.white), -x + 0.02, 1.3, s * 1.07)), put(box(0.24, 0.14, 2.28, LOOK.white), -x + 0.02, 2.6, 0));
  for (const z of [-4.6, 4.6]) window(sides, x - 0.08, z * k, PI / 2);
  for (const e of exits) {
    const side = Math.abs(e.x) >= w;
    const one = wayOut(look.out, place === DARK);
    sides.add(put(one, side ? e.x - Math.sign(e.x) * 0.02 : e.x, 0, side ? e.y : e.y - Math.sign(e.y) * 0.02, 0, side ? (e.x > 0 ? -PI / 2 : PI / 2) : e.y > 0 ? PI : 0));
  }
  decorate(place, sides, w, h);
  root.add(paintLast(bake(sides, { vary: 0.025, shadows: false })));
  lid.add(paintLast(bake(near, { vary: 0.025, shadows: false })));

  const words = TEXTS.signs[place]!;
  root.add(
    put(sign(3.2, 0.62, look.dado, LOOK.paper, [[words.door, 0.5]]), -w + 0.03, 3.05, 0, 0, PI / 2),
    put(sign(2.5, 0.56, LOOK.red, LOOK.paper, [[words.front, 0.4]]), w - 0.16, 2.2, 0, 0, -PI / 2),
    put(sign(2, 0.5, LOOK.paper, LOOK.red, [[words.left, 0.36]]), -9.6 * k, 1.95, -h + 0.16),
    put(sign(2.1, 0.5, LOOK.paper, LOOK.ink, [[words.right, 0.34]]), 4, 1.95, -h + 0.16),
  );
  lid.add(put(sign(1.6, 0.5, LOOK.paper, LOOK.red, [[words.near, 0.4]]), -4 * k, 1.95, h - 0.16, 0, PI));

  const roof = group(put(box(2 * w + 0.6, 0.12, 2 * h + 0.6, look.roof), 0, ROOF + 0.4, 0));
  for (const at of [-9, -4.5, 0, 4.5, 9].map((x) => x * k)) roof.add(put(box(0.16, 0.2, 2 * h, look.beam), at, ROOF - 0.1, 0), ...[-6, -3, 0, 3, 6].map((z) => z * k).map((z) => limb([at, ROOF - 0.1, z - 1.4], [at, ROOF + 0.35, z], 0.04, look.beam)));
  for (const at of [-6.8 * k, 0, 6.8 * k]) for (const z of [-3.6 * k, 3.6 * k]) roof.add(limb([at, ROOF + 0.3, z], [at, 3.86, z], 0.015, LOOK.dark), put(lathe([[0, 0.2], [0.08, 0.2], [0.34, 0], [0.3, 0]], LOOK.dado, 'matte', 12), at, 3.7, z), put(ball(0.1, look.lamp, place === DARK ? 'matte' : 'glow'), at, 3.72, z));
  lid.add(bake(roof, { vary: 0.03, shadows: false }));
  root.add(lid);
  return { root, lid };
}

/** Rzeczy na ścianach, których nie da się ruszyć. Wszystko wisi, więc nie przeszkadza w chodzeniu. */
function decorate(place: number, to: THREE.Group, w: number, h: number): void {
  const k = w / 12;
  const { shelves } = THEMES[place]!;
  if (shelves === 'pots') {
    // Drążki z garnkami i okap.
    for (const x of [-9.4 * k, 5.4 * k, 9.2 * k]) {
      to.add(put(box(2.2, 0.05, 0.05, LOOK.iron), x, 2.62, -h + 0.22));
      for (let i = 0; i < 5; i++) {
        const at = x - 0.88 + i * 0.44;
        const r = 0.12 + ((i * 7) % 3) * 0.035;
        to.add(limb([at, 2.6, -h + 0.22], [at, 2.42, -h + 0.2], 0.016, LOOK.dark), put(tube(r, r, 0.08, i % 2 ? LOOK.rust : LOOK.pot, 'shiny', 14), at, 2.3 - r * 0.6, -h + 0.17, PI / 2));
      }
    }
    for (const z of [-6.4 * k, 6.4 * k]) to.add(put(lathe([[0, 0.5], [0.3, 0.5], [0.95, 0], [0.9, 0]], LOOK.steel, 'shiny', 4), -w + 0.75, 2.5, z, 0, PI / 4), put(box(0.4, 1.7, 0.4, LOOK.steel, 'shiny'), -w + 0.75, 3.8, z));
    return;
  }
  if (shelves === 'books') {
    // Portrety zasłużonych. Wszyscy wyglądają na tak samo niezadowolonych.
    const portrait = (x: number, y: number, z: number, turn: number, i: number) => to.add(put(group(
      put(box(1.06, 1.36, 0.07, LOOK.brass, 'shiny'), 0, 0, 0), put(box(0.88, 1.18, 0.09, ['#3f5d57', '#5a3b4c', '#4a5270'][i % 3]!), 0, 0, 0), put(ball(0.3, [LOOK.chairDark, LOOK.dado, LOOK.file[0]][i % 3]!, 'matte', [1.15, 0.8, 0.2]), 0, -0.44, 0.05), put(ball(0.2, '#e3a884', 'matte', [0.95, 1.1, 0.3]), 0, 0.02, 0.06),
      put(ball(0.055, '#c9785c'), 0, 0, 0.12), ...[-1, 1].map((s) => put(ball(0.08, [LOOK.woodDark, LOOK.steel, LOOK.dark][i % 3]!, 'matte', [1.5, 0.55, 0.5]), s * 0.08, -0.07, 0.12, 0, 0, s * -0.3)), ...[-1, 1].map((s) => put(box(0.09, 0.025, 0.02, LOOK.dark), s * 0.075, 0.09, 0.13, 0, 0, s * 0.35)),
      put(tube(0.25, 0.2, 0.12, [LOOK.dado, LOOK.red, LOOK.dark][i % 3]!, 'matte', 12), 0, 0.25, 0.04, 0.1), ...[0, 1, 2].map((k) => put(ball(0.03, LOOK.gold, 'shiny'), -0.16 + k * 0.08, -0.38, 0.12)),
    ), x, y, z, 0, turn));
    for (const [i, x] of [-10.7, -6.7, 1.4, 6.8, 10].entries()) portrait(x * k, 2.05, -h + 0.18, 0, i);
    for (const [i, z] of [-5, 5].entries()) portrait(-w + 0.16, 2.1, z * k, PI / 2, i + 1);
    for (const s of [-1, 1]) to.add(put(box(0.06, 1.9, 1, s > 0 ? LOOK.red : LOOK.white), w - 0.14, 2.45, s * 1.9), put(tube(0.03, 0.03, 1.3, LOOK.brass, 'shiny', 8), w - 0.18, 3.42, s * 1.9, PI / 2));
  }
}

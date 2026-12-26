import * as THREE from 'three';
import { ball, bake, box, group, lathe, limb, put, sign, tube } from '../../ui/kit.ts';
import { UNITS } from '../../ui/yard.ts';
import { TEXTS } from '../data/texts.ts';
import type { Hall } from '../sim/types.ts';

// Sala balowa w kasynie oficerskim. Wymiary w metrach, podium jest po stronie -z, kamera po stronie +z.

const m = (units: number) => units / UNITS;
const WOOD = ['#7d5a47', '#856350', '#745242'] as const;
const DARK = '#3d2a27';
const GILT = '#d9a441';
const CLOTH = '#f3ead8';
const VELVET = '#8b2231';

export function hallModel(hall: Hall): THREE.Group {
  const W = m(hall.width);
  const D = m(hall.height);
  const root = group(put(box(W + 1.6, 0.3, D + 1.6, DARK), W / 2, -0.21, D / 2));
  // Parkiet w kostkę, po trzy klepki na przemian.
  const cols = 20;
  const rows = 12;
  const cw = W / cols;
  const cd = D / rows;
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) for (let k = 0; k < 3; k++) {
    const along = (c + r) % 2 === 0;
    const color = WOOD[(c * 7 + r * 3 + k) % 3]!;
    const plank = along ? box(cw - 0.03, 0.06, cd / 3 - 0.03, color) : box(cw / 3 - 0.03, 0.06, cd - 0.03, color);
    root.add(put(plank, (c + (along ? 0.5 : (k + 0.5) / 3)) * cw, -0.03, (r + (along ? (k + 0.5) / 3 : 0.5)) * cd));
  }
  // Złota listwa pokazuje, dokąd da się dojść.
  for (const z of [-0.12, D + 0.12]) root.add(put(box(W + 0.48, 0.16, 0.24, GILT), W / 2, 0.02, z));
  for (const x of [-0.12, W + 0.12]) root.add(put(box(0.24, 0.16, D, GILT), x, 0.02, D / 2));

  // Podium z tyłu: szatnia, orkiestra bez orkiestry i bufet.
  root.add(put(box(W + 1.6, 0.6, 3.4, '#6d3b28'), W / 2, 0.24, -1.95), put(box(W + 1.6, 0.05, 3.1, VELVET), W / 2, 0.56, -1.95));
  root.add(put(box(W + 1.6, 1.7, 0.3, '#35493f'), W / 2, 1.35, -3.6), put(box(W + 1.6, 0.14, 0.4, GILT), W / 2, 2.2, -3.6), put(box(W + 1.6, 3.4, 0.26, '#8a5f58'), W / 2, 3.9, -3.62));
  // Okna z nocą za szybą. W grze zasłania je pasek z wynikami, widać je w menu.
  for (let i = 0; i < 6; i++) {
    const x = W / 2 + (i - 2.5) * 3.5;
    root.add(put(box(1.7, 2.7, 0.1, GILT), x, 3.9, -3.46), put(box(1.5, 2.5, 0.1, '#3d5596', 'glow'), x, 3.9, -3.43), put(box(0.08, 2.5, 0.12, GILT), x, 3.9, -3.41), put(box(1.5, 0.08, 0.12, GILT), x, 4.3, -3.41));
    for (const s of [-1, 1]) root.add(put(box(0.42, 3, 0.2, VELVET), x + s * 0.98, 3.85, -3.38));
  }
  for (const s of [-1, 1]) {
    const x = s < 0 ? -0.65 : W + 0.65;
    root.add(put(box(0.3, 1.1, D + 3.4, '#4d6a5b'), x, 0.5, D / 2 - 1.5), put(box(0.42, 0.12, D + 3.4, GILT), x, 1.1, D / 2 - 1.5));
  }
  const top = 0.58;
  const board = (w: number, h: number, x: number, back: string, front: string, lines: [string, number][]) => {
    root.add(put(sign(w, h, back, front, lines), x, top + 0.45 + h / 2, -0.62, -0.18));
    for (const s of [-1, 1]) root.add(put(box(0.08, 0.9 + h, 0.08, DARK), x + s * (w / 2 - 0.2), top + (0.9 + h) / 2 - 0.1, -0.78, -0.18));
  };
  const { signs } = TEXTS;
  board(6.4, 1.15, W / 2, VELVET, '#ffd98a', [[signs.ball, 0.5], [signs.until, 0.26]]);
  board(3.4, 1, 3.1, '#f3ead8', '#241f2b', [[signs.cloakroom, 0.46], [signs.cloakroomRule, 0.27]]);
  board(2.8, 1, W - 3, '#f3ead8', '#241f2b', [[signs.buffet, 0.46], [signs.buffetRule, 0.27]]);
  for (let i = 0; i < 4; i++) {
    const x = W / 2 - 5.4 + i * 3.6;
    // Pulpity na nuty. Orkiestra już poszła.
    root.add(limb([x, top, -2], [x, top + 0.9, -2], 0.04, DARK), put(box(0.6, 0.42, 0.04, CLOTH), x, top + 1.1, -2, -0.5));
  }
  return bake(root, { vary: 0.045 });
}

/** Popiersie zasłużonego generała na cokole. Stoi na środku drogi i zatrzymuje krzesła. */
export function bustModel(radius: number): THREE.Group {
  const r = m(radius);
  const stone = '#e6dcc8';
  const bronze = '#7d6236';
  return bake(group(
    put(tube(r, r, 0.16, stone, 'matte', 8), 0, 0.08, 0),
    put(tube(r * 0.78, r * 0.84, 0.62, stone, 'matte', 8), 0, 0.47, 0),
    put(tube(r * 0.95, r * 0.88, 0.12, stone, 'matte', 8), 0, 0.84, 0),
    put(lathe([[0.02, 0], [0.24, 0.02], [0.4, 0.16], [0.36, 0.32], [0.14, 0.42]], bronze, 'shiny', 10), 0, 0.9, 0),
    put(ball(0.25, bronze, 'shiny', [1, 1.1, 1]), 0, 1.5, 0),
    put(ball(0.09, bronze, 'shiny', [1, 0.8, 1.2]), 0, 1.47, 0.27),
    put(box(0.5, 0.1, 0.1, bronze, 'shiny'), 0, 1.37, 0.24),
  ));
}

export function chairModel(): THREE.Group {
  const parts = group(put(box(0.6, 0.12, 0.58, VELVET), 0, 0.52, 0), put(box(0.66, 0.07, 0.64, GILT), 0, 0.44, 0), put(box(0.44, 0.34, 0.07, VELVET), 0, 0.98, -0.27));
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) parts.add(put(box(0.08, 0.46, 0.08, GILT), x * 0.27, 0.22, z * 0.26));
    parts.add(put(box(0.08, 0.76, 0.08, GILT), x * 0.27, 0.86, -0.28));
  }
  parts.add(put(box(0.66, 0.1, 0.1, GILT), 0, 1.22, -0.28));
  // Środek bryły w środku krzesła, żeby w locie kręciło się wokół siebie.
  return bake(group(put(parts, 0, -0.55, 0)));
}
export const CHAIR_REST = 0.55;

/** Bandaż i plastry. `step` rośnie z ranami, środek układu to środek głowy. */
export function bandage(step: 1 | 2): THREE.Group {
  const white = '#fbf6ea';
  if (step === 1) {
    return bake(group(
      put(box(0.2, 0.065, 0.03, '#f6d9a8'), 0.2, -0.06, 0.3, 0, 0.6, 0.7),
      put(box(0.2, 0.065, 0.03, '#f6d9a8'), 0.2, -0.06, 0.305, 0, 0.6, -0.7),
    ), { shadows: false });
  }
  return bake(group(
    put(tube(0.345, 0.345, 0.13, white, 'matte', 14), 0, 0.17, 0, 0.12, 0, 0.16),
    put(ball(0.1, '#5b3a63', 'matte', [1, 1, 0.5]), -0.13, 0.05, 0.27),
    put(ball(0.045, '#c9434a', 'matte', [1, 1, 0.5]), 0.17, 0.2, 0.3),
  ), { shadows: false });
}

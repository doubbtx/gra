import * as THREE from 'three';
import { ball, bake, box, group, lathe, limb, put, sign, slab, tube } from '../../ui/kit.ts';
import { UNITS } from '../../ui/yard.ts';
import { TEXTS } from '../data/texts.ts';
import type { Hall, ItemKind } from '../sim/types.ts';

// Sala balowa w kasynie oficerskim. Wymiary w metrach, podium jest po stronie -z, kamera po stronie +z.

const m = (units: number) => units / UNITS;
const WOOD = ['#7d5a47', '#856350', '#745242'] as const;
const DARK = '#3d2a27';
const GILT = '#d9a441';
const CLOTH = '#f3ead8';
const VELVET = '#8b2231';
const NIGHT = '#3d5596';

export function hallModel(hall: Hall): THREE.Group {
  const W = m(hall.width);
  const D = m(hall.height);
  const pit = hall.exits.find((e) => e.side === 'top')!;
  const [pitL, pitR] = [m(pit.from), m(pit.to)];
  const PIT_BACK = -2.1;
  const root = group(put(box(W + 0.5, 0.3, D + 0.65, DARK), W / 2, -0.21, D / 2 + 0.3));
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
  // Złota listwa pokazuje, dokąd da się dojść. Przy dziurach jej nie ma.
  root.add(put(box(W + 0.48, 0.16, 0.24, GILT), W / 2, 0.02, D + 0.12));
  for (const [from, to] of [[-0.24, pitL], [pitR, W + 0.24]] as const) root.add(put(box(to - from, 0.16, 0.24, GILT), (from + to) / 2, 0.02, -0.12));

  // Podium z tyłu. W środku jest wycięte, bo siedzi tam orkiestra. To znaczy siedziała.
  const stage = (from: number, to: number, back: number, front: number) => {
    root.add(put(box(to - from, 0.6, front - back, '#6d3b28'), (from + to) / 2, 0.24, (front + back) / 2), put(box(to - from, 0.05, front - back, VELVET), (from + to) / 2, 0.56, (front + back) / 2));
  };
  stage(-0.8, W + 0.8, -3.65, PIT_BACK);
  stage(-0.8, pitL, PIT_BACK, -0.25);
  stage(pitR, W + 0.8, PIT_BACK, -0.25);
  const pitW = pitR - pitL;
  const pitX = (pitL + pitR) / 2;
  root.add(put(box(pitW, 0.1, -PIT_BACK, '#6a4a3a'), pitX, -1.5, PIT_BACK / 2), put(box(pitW, 2.1, 0.1, '#8f3548'), pitX, -0.48, PIT_BACK + 0.02), put(box(pitW, 0.12, 0.2, GILT), pitX, 0.6, PIT_BACK));
  for (const x of [pitL, pitR]) root.add(put(box(0.1, 2.1, -PIT_BACK - 0.2, '#35131f'), x, -0.48, PIT_BACK / 2), put(box(0.2, 0.12, -PIT_BACK, GILT), x, 0.6, PIT_BACK / 2));
  // Instrumenty zostały: tuba, bęben, kontrabas i pulpity.
  root.add(
    put(lathe([[0.1, 0], [0.16, 0.5], [0.3, 0.8], [0.62, 0.95]], GILT, 'shiny', 12), pitX - 2.1, -0.75, -1.25, 0.25, 0, 0.2),
    put(tube(0.6, 0.6, 0.55, '#a8323a', 'matte', 14), pitX + 2.2, -0.85, -1.2, 1.2), put(tube(0.57, 0.57, 0.6, CLOTH, 'matte', 14), pitX + 2.2, -0.85, -1.2, 1.2),
    limb([pitX + 0.75, -1.4, -1.5], [pitX + 0.95, 0.35, -1.75], 0.07, '#5a2f1c'), put(ball(0.42, '#9a5a2c', 'matte', [1, 1.35, 0.5]), pitX + 0.72, -1.15, -1.45),
  );
  for (const x of [-1.1, 0, 1.6]) root.add(limb([pitX + x, -1.4, -0.9], [pitX + x, -0.35, -0.9], 0.04, DARK), put(box(0.6, 0.42, 0.04, CLOTH), pitX + x, -0.2, -0.9, -0.5), put(ball(0.09, '#ffd76a', 'glow'), pitX + x, 0.08, -1.02));

  root.add(put(box(W + 1.6, 1.7, 0.3, '#35493f'), W / 2, 1.35, -3.6), put(box(W + 1.6, 0.14, 0.4, GILT), W / 2, 2.2, -3.6), put(box(W + 1.6, 3.4, 0.26, '#8a5f58'), W / 2, 3.9, -3.62));
  // Okna z nocą za szybą. W grze zasłania je pasek z wynikami, widać je w menu.
  for (let i = 0; i < 6; i++) {
    const x = W / 2 + (i - 2.5) * 3.5;
    root.add(put(box(1.7, 2.7, 0.1, GILT), x, 3.9, -3.46), put(box(1.5, 2.5, 0.1, NIGHT, 'glow'), x, 3.9, -3.43), put(box(0.08, 2.5, 0.12, GILT), x, 3.9, -3.41), put(box(1.5, 0.08, 0.12, GILT), x, 4.3, -3.41));
    for (const s of [-1, 1]) root.add(put(box(0.42, 3, 0.2, VELVET), x + s * 0.98, 3.85, -3.38));
  }
  for (const s of [-1, 1]) sideWall(root, hall, s, W, D);

  const top = 0.58;
  const board = (w: number, h: number, x: number, back: string, front: string, lines: [string, number][]) => {
    root.add(put(sign(w, h, back, front, lines), x, top + 0.45 + h / 2, -0.62, -0.18));
    for (const s of [-1, 1]) root.add(put(box(0.08, 0.9 + h, 0.08, DARK), x + s * (w / 2 - 0.2), top + (0.9 + h) / 2 - 0.1, -0.78, -0.18));
  };
  const { signs } = TEXTS;
  board(3.4, 1, 3.1, '#f3ead8', '#241f2b', [[signs.cloakroom, 0.46], [signs.cloakroomRule, 0.27]]);
  board(2.8, 1, W - 3, '#f3ead8', '#241f2b', [[signs.buffet, 0.46], [signs.buffetRule, 0.27]]);
  root.add(put(sign(5, 0.95, VELVET, '#ffd98a', [[signs.ball, 0.44], [signs.until, 0.24]]), pitX, 1.35, PIT_BACK - 0.25, -0.18));
  for (const s of [-1, 1]) root.add(put(box(0.08, 1.3, 0.08, DARK), pitX + s * 2.3, 1.15, PIT_BACK - 0.4, -0.18));
  return bake(root, { vary: 0.045 });
}

/** Niska ściana z wybitym oknem do samej podłogi. Widać przez nie noc, a na parkiecie leży plama księżyca. */
function sideWall(root: THREE.Group, hall: Hall, s: number, W: number, D: number): void {
  const exit = hall.exits.find((e) => e.side === (s < 0 ? 'left' : 'right'))!;
  const [from, to] = [m(exit.from), m(exit.to)];
  const x = s < 0 ? -0.65 : W + 0.65;
  for (const [a, b] of [[-3.2, from], [to, D + 0.65]] as const) {
    root.add(put(box(0.3, 1.1, b - a, '#4d6a5b'), x, 0.5, (a + b) / 2), put(box(0.42, 0.12, b - a, GILT), x, 1.1, (a + b) / 2), put(box(0.8, 0.1, b - a, DARK), x - s * 0.1, -0.05, (a + b) / 2));
  }
  for (const z of [from, to]) root.add(put(box(0.4, 2.5, 0.2, GILT), x, 1.2, z));
  // Zasłony wywiało na zewnątrz.
  for (const [z, k] of [[from + 0.25, 1], [to - 0.25, -1]] as const) for (let i = 0; i < 3; i++) root.add(put(box(0.5, 2.1 - i * 0.12, 0.09, i % 2 ? '#a42c3c' : VELVET), x + s * (0.25 + i * 0.34), 1.3 - i * 0.1, z + k * (i % 2) * 0.12, 0, k * s * 0.35, s * 0.1 * i));
  const wide = to - from;
  const light = (dx: number, w: number, color: string) => root.add(put(box(w, 0.012, wide - 0.35 - dx * 0.35, color, 'glow'), s < 0 ? dx + w / 2 : W - dx - w / 2, 0.007, (from + to) / 2));
  light(0, 0.7, '#8f9bd6');
  light(0.7, 0.6, '#7d7fb0');
  light(1.3, 0.5, '#7a6a80');
  root.add(put(box(0.7, 0.3, wide, '#59627f'), x + s * 0.1, -0.2, (from + to) / 2));
  // Resztki szyby w ramie i na podłodze.
  const shard = (px: number, py: number, pz: number, size: number, turn: number) => root.add(put(slab((q) => q.moveTo(0, 0).lineTo(size, size * 0.2).lineTo(size * 0.3, size).closePath(), 0.02, 0, '#cfe6ff', 'glow'), px, py, pz, -Math.PI / 2, 0, turn));
  for (let i = 0; i < 7; i++) shard(x - s * (0.55 + ((i * 37) % 11) * 0.09), 0.03, from + 0.4 + (i / 7) * (wide - 0.6), 0.13 + (i % 3) * 0.05, i * 1.7);
}

/** Stół z obrusem, a na nim pieczeń i świecznik. */
export function tableModel(radius: number): THREE.Group {
  const r = m(radius);
  const parts = group(
    put(tube(r, r * 1.04, 0.74, CLOTH, 'matte', 12), 0, 0.4, 0), put(tube(r * 1.02, r * 1.02, 0.06, '#ffffff', 'matte', 12), 0, 0.79, 0), put(tube(r * 1.06, r * 1.06, 0.08, VELVET, 'matte', 12), 0, 0.12, 0),
    put(tube(0.4, 0.34, 0.05, '#c9ced8', 'shiny', 10), 0.18, 0.85, 0.12), put(ball(0.25, '#b5642a', 'shiny', [1.3, 0.8, 0.9]), 0.18, 1, 0.12),
    limb([0.42, 1.02, 0.2], [0.62, 1.16, 0.3], 0.06, '#b5642a'), put(ball(0.06, CLOTH), 0.66, 1.18, 0.32),
    limb([-0.36, 0.84, -0.2], [-0.36, 1.35, -0.2], 0.035, GILT, 'shiny'), put(box(0.5, 0.05, 0.05, GILT, 'shiny'), -0.36, 1.3, -0.2),
  );
  for (const x of [-0.24, 0, 0.24]) parts.add(put(tube(0.035, 0.035, 0.22, CLOTH, 'matte', 6), x - 0.36, 1.44, -0.2), put(ball(0.05, '#ffd76a', 'glow', [0.8, 1.5, 0.8]), x - 0.36, 1.6, -0.2));
  for (let i = 0; i < 4; i++) parts.add(put(tube(0.13, 0.1, 0.02, '#ffffff', 'matte', 9), Math.sin(i * 1.57 + 0.8) * r * 0.75, 0.835, Math.cos(i * 1.57 + 0.8) * r * 0.75));
  return bake(parts);
}

/** To samo po bankiecie. */
export function wreckModel(radius: number): THREE.Group {
  const r = m(radius);
  return bake(group(
    put(tube(r * 1.15, r * 1.25, 0.05, CLOTH, 'matte', 9), 0, 0.04, 0), put(box(r * 1.5, 0.07, r * 0.7, '#7d5a47'), 0.15, 0.14, -0.2, 0.12, 0.5, 0.08), put(box(r * 1.1, 0.07, r * 0.6, '#856350'), -0.3, 0.13, 0.35, -0.1, -0.4, 0.06),
    put(ball(0.23, '#b5642a', 'shiny', [1.3, 0.8, 0.9]), 0.55, 0.22, 0.42), limb([-0.7, 0.12, -0.45], [-0.25, 0.14, -0.62], 0.035, GILT, 'shiny'),
    put(tube(0.13, 0.1, 0.02, '#ffffff', 'matte', 9), -0.55, 0.12, 0.05, 0.3), put(tube(0.13, 0.1, 0.02, '#ffffff', 'matte', 9), 0.2, 0.2, 0.62, -0.3),
  ));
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

function chairModel(): THREE.Group {
  const parts = group(put(box(0.6, 0.12, 0.58, VELVET), 0, 0.52, 0), put(box(0.66, 0.07, 0.64, GILT), 0, 0.44, 0), put(box(0.44, 0.34, 0.07, VELVET), 0, 0.98, -0.27));
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) parts.add(put(box(0.08, 0.46, 0.08, GILT), x * 0.27, 0.22, z * 0.26));
    parts.add(put(box(0.08, 0.76, 0.08, GILT), x * 0.27, 0.86, -0.28));
  }
  parts.add(put(box(0.66, 0.1, 0.1, GILT), 0, 1.22, -0.28));
  return parts;
}

/** Tort na trzy piętra, z wisienką. */
function cakeModel(): THREE.Group {
  const parts = group(put(tube(0.52, 0.46, 0.05, '#c9ced8', 'shiny', 12), 0, 0.05, 0));
  for (const [r, y, color] of [[0.42, 0.2, '#fff3f0'], [0.3, 0.44, '#f7a8b8'], [0.19, 0.66, '#fff3f0']] as const) {
    parts.add(put(tube(r, r, 0.25, color, 'matte', 12), 0, y, 0));
    for (let i = 0; i < 8; i++) parts.add(put(ball(0.055, color === '#f7a8b8' ? '#ffffff' : '#f27f98'), Math.sin(i * 0.785) * r, y + 0.12, Math.cos(i * 0.785) * r));
  }
  parts.add(put(ball(0.09, '#d0303c', 'shiny'), 0, 0.86, 0));
  return parts;
}

/** Waza z ponczem i chochlą. */
function bowlModel(): THREE.Group {
  return group(
    put(tube(0.2, 0.3, 0.12, '#c9ced8', 'shiny', 12), 0, 0.06, 0), put(lathe([[0.1, 0], [0.42, 0.14], [0.52, 0.4], [0.5, 0.44]], '#dfe5ef', 'shiny', 14), 0, 0.1, 0),
    put(tube(0.48, 0.46, 0.06, '#d8487f', 'matte', 14), 0, 0.47, 0), limb([0.15, 0.5, 0], [0.62, 0.95, 0.1], 0.035, GILT, 'shiny'),
    put(ball(0.09, '#ffbf3a'), -0.18, 0.52, 0.12), put(ball(0.08, '#ffbf3a'), 0.08, 0.52, -0.2),
  );
}

/** Beczka ogórków z bufetu, który jest nieczynny. */
function barrelModel(): THREE.Group {
  const parts = group(put(lathe([[0.02, 0], [0.36, 0], [0.47, 0.5], [0.36, 1], [0.02, 1]], '#9a6233', 'matte', 12), 0, 0, 0));
  for (const [y, r] of [[0.12, 0.41], [0.5, 0.485], [0.88, 0.41]] as const) parts.add(put(tube(r, r, 0.09, '#4a4f5c', 'shiny', 12), 0, y, 0));
  parts.add(put(tube(0.3, 0.3, 0.05, '#4f8a3c', 'matte', 10), 0, 1, 0));
  for (const [x, z, turn] of [[0.08, 0.05, 0.4], [-0.1, -0.06, -0.7]] as const) parts.add(put(ball(0.09, '#6fae4a', 'matte', [1, 1, 2]), x, 1.05, z, 0, turn));
  return parts;
}

const ITEM_MODELS: Record<ItemKind, { make: () => THREE.Group; rest: number }> = {
  chair: { make: chairModel, rest: 0.55 },
  cake: { make: cakeModel, rest: 0.42 },
  bowl: { make: bowlModel, rest: 0.34 },
  barrel: { make: barrelModel, rest: 0.5 },
};

/** Rzeczy do rzucania. Środek bryły jest w środku rzeczy, żeby w locie kręciła się wokół siebie. `rest` to jego wysokość, gdy rzecz stoi. */
export function itemModel(kind: ItemKind): { model: THREE.Group; rest: number } {
  const { make, rest } = ITEM_MODELS[kind];
  return { model: bake(group(put(make(), 0, -rest, 0))), rest };
}

/** Pięść na wydłużającej się ręce. Zaczyna się w barku i sięga na jeden metr w przód. */
export function fistModel(sleeve: string, cuff: string): THREE.Group {
  return bake(group(limb([0, 0, 0], [0, 0, 0.78], 0.11, sleeve), limb([0, 0, 0.72], [0, 0, 0.82], 0.14, cuff), put(ball(0.19, '#f7f1e4', 'matte', [1, 0.95, 1.1]), 0, 0, 0.98), put(ball(0.08, '#f7f1e4'), 0.12, 0.1, 0.92)));
}

/** Kastet ze sklepu, zakładany na pięść z `fistModel`. */
export function brassModel(): THREE.Group {
  const parts = group(put(box(0.36, 0.1, 0.1, '#ffbf3a', 'shiny'), 0, 0, 1.12));
  for (let i = 0; i < 4; i++) parts.add(put(ball(0.075, '#ffbf3a', 'shiny'), (i - 1.5) * 0.1, 0.02, 1.2));
  const brass = bake(parts);
  brass.name = 'brass';
  return brass;
}

/** Krem na twarzy. Środek układu to środek głowy. */
export function creamModel(): THREE.Group {
  const parts = group();
  for (const [x, y, r] of [[0, 0.02, 0.24], [0.17, 0.12, 0.13], [-0.18, 0.1, 0.14], [0.1, -0.16, 0.14], [-0.12, -0.17, 0.12], [0, 0.2, 0.13]] as const) parts.add(put(ball(r, y > 0.1 ? '#f7a8b8' : '#fffaf2', 'matte', [1, 1, 0.55]), x, y, 0.3));
  parts.add(put(ball(0.07, '#d0303c', 'shiny'), 0.05, 0.12, 0.45));
  return bake(parts, { shadows: false });
}

/** Rozlany poncz: płaska plama o promieniu jednego metra. */
export function puddleModel(): THREE.Mesh {
  const shape = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = 0.86 + ((i * 7) % 5) * 0.045;
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#e2568d', emissive: '#7a1f48', transparent: true, opacity: 0.82, depthWrite: false }));
}

/** Komiksowa gwiazda w miejscu trafienia, w dwóch warstwach: ciemny brzeg i jasny środek. */
export function burstModel(): THREE.Group {
  const star = (size: number, color: string, z: number) => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = size * (i % 2 ? 0.52 : 0.85 + ((i * 5) % 7) * 0.05);
      if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, toneMapped: false, transparent: true }));
    mesh.position.z = z;
    mesh.renderOrder = 10 + z * 10;
    return mesh;
  };
  const root = new THREE.Group();
  root.add(star(1.16, '#241f2b', 0), star(1, '#ffbf3a', 0.1), star(0.62, '#fffbe8', 0.2));
  return root;
}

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

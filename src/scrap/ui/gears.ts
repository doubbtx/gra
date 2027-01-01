import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, part, path, put, slab, tube } from '../../ui/kit.ts';
import { BALL, BASKET, BATTERY, BLADES, CANNON, CLAWS, COIL, DIESEL, DRILL, ELECTRIC, ENGINE, FIST, FLAME, FRONT, GUN, HARPOON, MAGNET, MINES, MOONSHINE, MORTAR, OIL, PLATE, PROD, RACE, REAR, ROCKET, ROOF, RUBBER, SAW, SHEETS, SIDES, SMOKE, SOUP, SPIKES, SPRING, TOOLS, TYRES, WATER, WEDGE } from '../data/parts.ts';
import { RULES as R } from '../data/rules.ts';

const DARK = '#2f2b36';
const STEEL = '#98a0aa';
const RUST = '#a3582f';
const BRASS = '#d9a441';
const RED = '#c32633';
const WHITE = '#f4eee2';
const TYRE = '#26232b';
const YELLOW = '#f2b632';
/** Gdzie jest złożona rękawica i talerz pod sprężyną. */
const GLOVE = 0.82;
const PLATE_LOW = -0.38;

export type Gear = {
  root: THREE.Group;
  /** To, co się rusza, każde osobno: piła, rękawica ze sprężyną, szczęki. */
  moves: THREE.Object3D[];
  /** Wokół której osi kręci się pierwsza z ruchomych rzeczy. */
  spin?: 'x' | 'z';
  /** Skąd leci ogień, woda albo pocisk. */
  muzzle: THREE.Vector3;
};
function gear(root: THREE.Object3D, muzzle: readonly [number, number, number], moves: readonly THREE.Object3D[] = [], spin?: 'x' | 'z'): Gear {
  const loose = moves.map((one) => {
    const at = one.position.clone();
    one.position.set(0, 0, 0);
    const baked = bake(one, { vary: 0.06 });
    baked.position.copy(at);
    return baked;
  });
  return { root: group(bake(root, { vary: 0.06 }), ...loose), moves: loose, muzzle: new THREE.Vector3(...muzzle), ...(spin && loose.length && { spin }) };
}

// ——— Przód: od zderzaka (z = 0) do przodu ———

function saw(): Gear {
  const disc = group(put(tube(0.66, 0.66, 0.07, STEEL, 'shiny', 24), 0, 0, 0, 0, 0, Math.PI / 2), put(tube(0.24, 0.24, 0.12, RED, 'matte', 10), 0, 0, 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    disc.add(put(box(0.06, 0.26, 0.17, i % 2 ? WHITE : STEEL, 'shiny'), 0, Math.cos(a) * 0.72, Math.sin(a) * 0.72, a + 0.5));
  }
  return gear(group(
    limb([-0.55, 0, -0.1], [-0.18, 0.12, 0.62], 0.07, DARK), limb([0.55, 0, -0.1], [0.18, 0.12, 0.62], 0.07, DARK), limb([-0.2, 0.12, 0.62], [0.2, 0.12, 0.62], 0.05, DARK),
    put(box(0.34, 0.3, 0.3, YELLOW), -0.36, 0.1, 0.1), put(box(1.5, 0.16, 0.14, DARK), 0, 0, -0.06),
  ), [0, 0.12, 1.2], [put(disc, 0, 0.12, 0.62)], 'x');
}
function spikes(): Gear {
  const root = group(put(box(1.9, 0.2, 0.2, DARK), 0, 0, 0), put(box(1.9, 0.16, 0.16, RUST), 0, 0.3, -0.04));
  for (let i = 0; i < 6; i++) root.add(put(tube(0, 0.13, 0.85 + (i % 2) * 0.2, i % 2 ? STEEL : WHITE, 'shiny', 6), -0.8 + i * 0.32, i % 2 ? 0.28 : 0, 0.45, Math.PI / 2));
  return gear(root, [0, 0.1, 0.9]);
}
function wedge(): Gear {
  const root = group(limb([-0.7, 0.1, -0.1], [-0.6, -0.2, 0.3], 0.08, DARK), limb([0.7, 0.1, -0.1], [0.6, -0.2, 0.3], 0.08, DARK));
  for (let i = 0; i < 7; i++) root.add(put(box(0.3, 0.09, 1.22, i % 2 ? DARK : YELLOW), -0.9 + i * 0.3, -0.12, 0.42, 0.66));
  root.add(put(box(2.14, 0.05, 0.12, STEEL, 'shiny'), 0, -0.48, 0.93, 0.66));
  return gear(root, [0, 0, 0.9]);
}
function flame(): Gear {
  return gear(group(
    put(box(1.6, 0.18, 0.18, DARK), 0, 0, 0),
    ...[-0.42, 0.42].flatMap((x) => [put(tube(0.2, 0.2, 0.72, RED, 'matte', 10), x, 0.26, 0.04, 0, 0, Math.PI / 2), put(ball(0.2, RED), x + (x > 0 ? 0.36 : -0.36), 0.26, 0.04), put(tube(0.14, 0.09, 0.62, DARK, 'matte', 8), x * 0.5, 0.06, 0.44, Math.PI / 2), put(tube(0.18, 0.12, 0.16, BRASS, 'shiny', 8), x * 0.5, 0.06, 0.78, Math.PI / 2)]),
    path([[-0.42, 0.44, 0.04], [-0.2, 0.56, 0.2], [-0.2, 0.2, 0.3]], 0.035, BRASS, 'shiny'), path([[0.42, 0.44, 0.04], [0.2, 0.56, 0.2], [0.2, 0.2, 0.3]], 0.035, BRASS, 'shiny'),
  ), [0, 0.06, 0.9]);
}
function prod(): Gear {
  const root = group(put(box(1.5, 0.18, 0.18, DARK), 0, 0, 0), put(box(0.7, 0.34, 0.34, YELLOW), 0, 0.22, 0.04), put(box(0.5, 0.05, 0.36, DARK), 0, 0.34, 0.04));
  for (const x of [-0.42, 0.42]) {
    root.add(limb([x, 0.05, 0], [x * 0.8, 0.1, 0.9], 0.06, STEEL, 'shiny'), put(ball(0.13, '#8fdcff', 'glow'), x * 0.78, 0.1, 1));
    for (let i = 0; i < 4; i++) root.add(put(tube(0.13, 0.13, 0.05, RUST, 'shiny', 10), x * (0.97 - i * 0.045), 0.06, 0.16 + i * 0.13, Math.PI / 2));
  }
  return gear(root, [0, 0.1, 1]);
}

function drill(): Gear {
  const bit = group(put(tube(0, 0.4, 1.3, STEEL, 'shiny', 10), 0, 0, 0.6, Math.PI / 2), put(tube(0.34, 0.34, 0.16, RED, 'matte', 10), 0, 0, -0.06, Math.PI / 2));
  for (let i = 0; i < 18; i++) {
    const [a, r] = [i * 0.85, 0.41 * (1 - i / 19)];
    bit.add(put(box(0.24, 0.12, 0.09, i % 2 ? WHITE : STEEL, 'shiny'), Math.cos(a) * r, Math.sin(a) * r, i * 0.066, 0, 0, a + Math.PI / 2));
  }
  return gear(group(
    put(box(1.5, 0.16, 0.14, DARK), 0, 0, -0.06), put(box(0.86, 0.46, 0.44, YELLOW), 0, 0.14, 0.08), put(box(0.88, 0.1, 0.46, DARK), 0, 0.14, 0.08), put(tube(0.27, 0.3, 0.2, DARK, 'matte', 10), 0, 0.14, 0.36, Math.PI / 2),
    path([[0.36, 0.34, 0], [0.56, 0.44, -0.1], [0.5, 0.1, -0.2]], 0.045, TYRE),
  ), [0, 0.14, 1.7], [put(bit, 0, 0.14, 0.46)], 'z');
}
/** Sprężyna ma początek w zerze, więc rozciąga się samą skalą. */
function fist(): Gear {
  const coil = group();
  for (let i = 0; i < 6; i++) coil.add(put(part(new THREE.TorusGeometry(0.17, 0.035, 5, 12), i % 2 ? STEEL : WHITE, 'shiny'), 0, 0, 0.04 + i * 0.085, 0.16));
  const glove = group(put(ball(0.37, RED, 'matte', [1.05, 0.95, 1.12]), 0, 0.02, 0.36), put(ball(0.17, RED, 'matte', [0.9, 1.1, 1.5]), 0.33, 0.06, 0.26, 0, 0.35), put(tube(0.25, 0.28, 0.24, WHITE, 'matte', 12), 0, 0, 0, Math.PI / 2), put(box(0.44, 0.05, 0.03, '#8f1a26'), 0, 0.04, 0.77));
  return gear(group(put(box(1.5, 0.16, 0.14, DARK), 0, 0, -0.06), put(box(0.72, 0.52, 0.34, '#6d6876'), 0, 0.14, 0.04), put(box(0.74, 0.1, 0.36, YELLOW), 0, 0.34, 0.04), put(tube(0.25, 0.25, 0.1, DARK, 'matte', 12), 0, 0.14, 0.24, Math.PI / 2)), [0, 0.14, 1.2], [put(coil, 0, 0.14, 0.26), put(glove, 0, 0.14, GLOVE)]);
}
/** Lewa i prawa szczęka kręcą się na zawiasach. Zamknięte stykają się czubkami. */
function claws(): Gear {
  const jaw = (side: number) => group(path([[0, 0, 0], [side * 0.34, 0, 0.36], [side * 0.3, 0, 0.84], [-side * 0.2, 0, 1.18]], 0.105, YELLOW, 'matte', 12), put(tube(0, 0.13, 0.4, STEEL, 'shiny', 6), -side * 0.34, 0, 1.3, Math.PI / 2, 0, side * 0.82), put(tube(0.15, 0.15, 0.3, DARK, 'matte', 10), 0, 0, 0), ...[0.5, 0.8].map((z) => put(box(0.1, 0.16, 0.14, STEEL, 'shiny'), side * 0.2, 0, z)));
  return gear(group(put(box(1.5, 0.18, 0.16, DARK), 0, 0, -0.04), put(box(1.1, 0.14, 0.4, '#6d6876'), 0, 0.24, 0.1), put(box(1.1, 0.14, 0.4, '#6d6876'), 0, -0.08, 0.1), put(tube(0.07, 0.07, 0.5, BRASS, 'shiny', 8), 0, 0.08, 0.24, Math.PI / 2)), [0, 0.08, 1.2], [put(jaw(1), 0.4, 0.08, 0.2), put(jaw(-1), -0.4, 0.08, 0.2)]);
}

// ——— Dach: oś obrotu w zerze, lufa do przodu ———

function cannon(): Gear {
  return gear(group(
    put(tube(0.3, 0.34, 0.14, DARK, 'matte', 12), 0, -0.1, 0), put(box(0.4, 0.36, 0.56, STEEL), 0, 0.12, -0.14),
    put(tube(0.15, 0.17, 1.3, '#55604a', 'matte', 12), 0, 0.14, 0.68, Math.PI / 2), put(tube(0.24, 0.24, 0.24, DARK, 'matte', 12), 0, 0.14, 1.34, Math.PI / 2), put(box(0.62, 0.5, 0.06, '#55604a'), 0, 0.16, 0.2), put(tube(0.07, 0.07, 0.5, BRASS, 'shiny', 8), 0.28, 0.1, -0.3, Math.PI / 2),
  ), [0, 0.14, 1.5]);
}
function gun(): Gear {
  const barrels = group(put(tube(0.05, 0.05, 1.1, DARK, 'shiny', 6), 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 6; i++) barrels.add(put(tube(0.04, 0.04, 1, STEEL, 'shiny', 6), Math.cos((i / 6) * Math.PI * 2) * 0.1, Math.sin((i / 6) * Math.PI * 2) * 0.1, 0, Math.PI / 2));
  barrels.add(put(tube(0.16, 0.16, 0.07, DARK, 'matte', 10), 0, 0, 0.36, Math.PI / 2));
  return gear(group(
    put(tube(0.24, 0.28, 0.14, DARK, 'matte', 10), 0, -0.1, 0), put(box(0.34, 0.3, 0.5, '#55604a'), 0, 0.12, -0.1), put(box(0.3, 0.34, 0.34, RUST), 0.32, 0.06, -0.08), path([[0.3, 0.22, -0.05], [0.22, 0.36, 0], [0.08, 0.28, 0.04]], 0.05, BRASS, 'shiny'),
  ), [0, 0.12, 1.2], [put(barrels, 0, 0.12, 0.62)], 'z');
}
function water(): Gear {
  return gear(group(
    put(tube(0.26, 0.3, 0.14, DARK, 'matte', 10), 0, -0.1, 0), put(tube(0.24, 0.24, 0.62, RED, 'matte', 12), 0, 0.14, -0.3, 0, 0, Math.PI / 2), put(tube(0.1, 0.16, 0.95, BRASS, 'shiny', 10), 0, 0.16, 0.5, Math.PI / 2), put(tube(0.17, 0.11, 0.2, RED, 'matte', 10), 0, 0.16, 1.02, Math.PI / 2),
    put(tube(0.16, 0.16, 0.04, RED, 'matte', 10), 0, 0.42, 0.1), limb([0, 0.16, 0.1], [0, 0.42, 0.1], 0.03, STEEL), path([[0.3, 0.1, -0.3], [0.5, -0.05, -0.1], [0.3, -0.2, 0.1]], 0.06, WHITE),
  ), [0, 0.16, 1.15]);
}
function magnet(): Gear {
  return gear(group(
    put(tube(0.26, 0.3, 0.14, DARK, 'matte', 10), 0, -0.1, 0), limb([0, -0.05, -0.2], [0, 0.3, 0.2], 0.08, YELLOW), limb([0, 0.3, 0.2], [0, 0.16, 0.66], 0.07, YELLOW),
    path([[-0.34, 0.12, 1.2], [-0.36, 0.12, 0.92], [-0.22, 0.12, 0.68], [0, 0.12, 0.6], [0.22, 0.12, 0.68], [0.36, 0.12, 0.92], [0.34, 0.12, 1.2]], 0.13, RED, 'matte', 20),
    put(box(0.27, 0.27, 0.2, WHITE), -0.34, 0.12, 1.26), put(box(0.27, 0.27, 0.2, WHITE), 0.34, 0.12, 1.26), put(tube(0.17, 0.17, 0.24, RUST, 'shiny', 10), 0, 0.1, -0.16, 0, 0, Math.PI / 2),
  ), [0, 0.12, 1.35]);
}
function harpoon(): Gear {
  return gear(group(
    put(tube(0.24, 0.28, 0.14, DARK, 'matte', 10), 0, -0.1, 0), put(tube(0.13, 0.13, 0.9, '#55604a', 'matte', 8), 0, 0.14, 0.25, Math.PI / 2), put(tube(0.28, 0.28, 0.2, BRASS, 'matte', 12), 0, 0.02, -0.28, 0, 0, Math.PI / 2), put(tube(0.34, 0.34, 0.04, DARK, 'matte', 12), 0.12, 0.02, -0.28, 0, 0, Math.PI / 2), put(tube(0.34, 0.34, 0.04, DARK, 'matte', 12), -0.12, 0.02, -0.28, 0, 0, Math.PI / 2),
    limb([0, 0.14, 0.5], [0, 0.14, 1.15], 0.04, STEEL, 'shiny'), put(tube(0, 0.12, 0.3, WHITE, 'shiny', 6), 0, 0.14, 1.28, Math.PI / 2), limb([0.02, 0.14, 1.14], [0.2, 0.14, 0.98], 0.035, WHITE, 'shiny'), limb([-0.02, 0.14, 1.14], [-0.2, 0.14, 0.98], 0.035, WHITE, 'shiny'),
  ), [0, 0.14, 1.3]);
}

function mortar(): Gear {
  const tilt = 0.55;
  return gear(group(
    put(tube(0.3, 0.34, 0.14, DARK, 'matte', 12), 0, -0.1, 0), put(box(0.1, 0.5, 0.34, STEEL), 0.3, 0.14, 0), put(box(0.1, 0.5, 0.34, STEEL), -0.3, 0.14, 0),
    put(tube(0.25, 0.27, 0.86, '#55604a', 'matte', 12), 0, 0.34, 0.1, tilt), put(tube(0.3, 0.3, 0.14, DARK, 'matte', 12), 0, 0.34 + Math.cos(tilt) * 0.4, 0.1 + Math.sin(tilt) * 0.4, tilt), put(tube(0.275, 0.275, 0.1, YELLOW, 'matte', 12), 0, 0.3, 0.08, tilt), put(tube(0.2, 0.2, 0.02, '#17131c', 'matte', 12), 0, 0.34 + Math.cos(tilt) * 0.475, 0.1 + Math.sin(tilt) * 0.475, tilt), put(ball(0.27, '#55604a'), 0, -0.02, -0.12),
    ...[0, 1].map((i) => put(tube(0.03, 0.11, 0.36, i ? BRASS : RED, 'shiny', 8), 0.14 - i * 0.28, 0.1, -0.44)), put(box(0.6, 0.12, 0.26, '#8a6848'), 0, -0.08, -0.44),
  ), [0, 0.78, 0.38]);
}
function coil(): Gear {
  const root = group(put(tube(0.26, 0.32, 0.16, DARK, 'matte', 10), 0, -0.08, 0), put(tube(0.1, 0.13, 0.66, '#4a4652', 'matte', 10), 0, 0.3, 0), put(part(new THREE.TorusGeometry(0.25, 0.085, 7, 16), STEEL, 'shiny'), 0, 0.68, 0, Math.PI / 2), put(ball(0.13, '#bfe6ff', 'glow'), 0, 0.72, 0), put(box(0.26, 0.24, 0.24, '#3a6ea5'), 0, 0.02, -0.32), path([[0, 0.14, -0.34], [0.16, 0.3, -0.24], [0.08, 0.2, -0.1]], 0.03, YELLOW));
  for (let i = 0; i < 8; i++) root.add(put(part(new THREE.TorusGeometry(0.155 - i * 0.003, 0.028, 5, 12), RUST, 'shiny'), 0, 0.06 + i * 0.07, 0, Math.PI / 2));
  return gear(root, [0, 0.72, 0]);
}
function soup(): Gear {
  const root = group(
    put(tube(0.24, 0.3, 0.14, DARK, 'matte', 10), 0, -0.1, 0), put(lathe([[0, 0], [0.3, 0.02], [0.38, 0.14], [0.37, 0.4], [0.42, 0.44]], '#4f5a4a', 'matte', 14), 0, -0.02, -0.2), put(tube(0.36, 0.36, 0.03, '#c9a640', 'matte', 14), 0, 0.36, -0.2), put(ball(0.08, '#8fa03c'), 0.12, 0.38, -0.1), put(ball(0.07, '#8fa03c'), -0.14, 0.38, -0.26), put(tube(0.08, 0.08, 0.06, '#a8503a', 'matte', 8), -0.05, 0.38, -0.08),
    put(tube(0.13, 0.17, 0.72, STEEL, 'matte', 10), 0, 0.1, 0.44, Math.PI / 2), put(tube(0.24, 0.14, 0.2, RED, 'matte', 10), 0, 0.1, 0.84, Math.PI / 2), put(tube(0.2, 0.2, 0.02, '#c9a640', 'matte', 10), 0, 0.1, 0.94, Math.PI / 2),
    limb([0.1, 0.36, -0.24], [0.34, 0.74, -0.38], 0.03, STEEL, 'shiny'), limb([-0.42, 0.3, -0.2], [-0.42, 0.42, -0.2], 0.04, DARK), limb([0.42, 0.3, -0.2], [0.42, 0.42, -0.2], 0.04, DARK),
  );
  return gear(root, [0, 0.1, 1]);
}

// ——— Tył: od zderzaka (z = 0) do tyłu, więc w stronę -z ———

function oil(): Gear {
  return gear(group(
    put(tube(0.36, 0.36, 1.1, '#3b5f8f', 'matte', 14), 0, 0.3, -0.34, 0, 0, Math.PI / 2), ...[-0.4, 0, 0.4].map((x) => put(tube(0.385, 0.385, 0.07, '#2e4a70', 'matte', 14), x, 0.3, -0.34, 0, 0, Math.PI / 2)),
    put(tube(0.07, 0.07, 0.3, BRASS, 'shiny', 8), 0, 0.06, -0.66), put(tube(0.1, 0.1, 0.06, DARK, 'matte', 8), 0, -0.1, -0.66), put(ball(0.13, '#17131c', 'shiny', [1, 0.7, 1]), 0, -0.18, -0.66), put(box(1.4, 0.14, 0.16, DARK), 0, 0, 0),
  ), [0, -0.1, -0.7]);
}
function rocket(): Gear {
  const root = group(
    put(tube(0.3, 0.3, 0.9, WHITE, 'matte', 12), 0, 0.34, -0.2, Math.PI / 2), put(tube(0.31, 0.31, 0.16, RED, 'matte', 12), 0, 0.34, -0.1, Math.PI / 2), put(tube(0.2, 0.38, 0.4, DARK, 'matte', 12), 0, 0.34, -0.82, Math.PI / 2), put(tube(0.3, 0.3, 0.04, '#ff9a3c', 'glow', 12), 0, 0.34, -1.01, Math.PI / 2), put(box(1.3, 0.14, 0.16, DARK), 0, 0, 0),
  );
  for (const a of [0.6, 2.55, 3.75, 5.7]) root.add(put(box(0.4, 0.06, 0.46, RED), Math.cos(a) * 0.42, 0.34 + Math.sin(a) * 0.42, -0.45, 0, 0, a));
  return gear(root, [0, 0.34, -1.1]);
}
function mines(): Gear {
  const root = group(put(box(1.5, 0.14, 0.16, DARK), 0, 0, 0), limb([-0.6, 0, 0], [-0.6, 0.8, -0.3], 0.05, DARK), limb([0.6, 0, 0], [0.6, 0.8, -0.3], 0.05, DARK));
  for (let i = 0; i < 3; i++) for (const x of [-0.3, 0.3]) root.add(put(tube(0.25, 0.28, 0.12, '#55604a', 'matte', 12), x, 0.12 + i * 0.27, -0.22 - i * 0.08, 0.35), put(tube(0.08, 0.08, 0.08, RED, 'glow', 8), x, 0.2 + i * 0.27, -0.25 - i * 0.08, 0.35));
  return gear(root, [0, 0, -0.5]);
}
function smoke(): Gear {
  const root = group(put(box(1.4, 0.14, 0.16, DARK), 0, 0, 0), put(box(1.1, 0.3, 0.26, '#6d6876'), 0, 0.16, -0.14));
  for (let i = 0; i < 4; i++) root.add(put(tube(0.13, 0.11, 0.56, i % 2 ? WHITE : '#6d6876', 'matte', 8), -0.42 + i * 0.28, 0.44, -0.3, -0.7), put(tube(0.1, 0.1, 0.03, TYRE, 'matte', 8), -0.42 + i * 0.28, 0.655, -0.482, -0.7));
  return gear(root, [0, 0.6, -0.5]);
}
function plate(): Gear {
  const root = group(put(box(2.1, 1.15, 0.12, STEEL), 0, 0.42, -0.2), put(box(2.1, 0.16, 0.16, DARK), 0, -0.1, -0.22), put(box(1, 0.5, 0.1, RUST), -0.4, 0.62, -0.29, 0, 0, 0.1));
  for (const x of [-0.9, -0.3, 0.3, 0.9]) for (const y of [0, 0.86]) root.add(put(ball(0.07, WHITE), x, y, -0.28));
  for (let i = 0; i < 4; i++) root.add(put(box(0.2, 0.3, 0.04, i % 2 ? DARK : YELLOW), 0.18 + i * 0.2, 0.3, -0.28, 0, 0, 0.5));
  return gear(root, [0, 0, -0.4]);
}

/** Sprężyna rozciąga się w dół, razem z talerzem. */
function spring(): Gear {
  const coils = group();
  for (const x of [-0.42, 0.42]) coils.add(path(Array.from({ length: 19 }, (_, i) => [x + Math.cos(i * 1.05) * 0.16, -i * 0.034, Math.sin(i * 1.05) * 0.16] as const), 0.038, x > 0 ? STEEL : WHITE, 'shiny', 60));
  const plate = group(put(box(1.3, 0.1, 0.5, STEEL), 0, 0, 0), put(box(1.3, 0.04, 0.1, RED), 0, -0.06, 0));
  return gear(group(put(box(1.5, 0.14, 0.16, DARK), 0, 0, 0), put(box(1.4, 0.12, 0.56, YELLOW), 0, 0.34, -0.36), ...[-0.5, -0.17, 0.17, 0.5].map((x) => put(box(0.16, 0.13, 0.57, DARK), x, 0.34, -0.36, 0, 0, 0.3)), limb([-0.62, 0.02, 0], [-0.62, 0.34, -0.2], 0.05, DARK), limb([0.62, 0.02, 0], [0.62, 0.34, -0.2], 0.05, DARK)), [0, 0, -0.5], [put(coils, 0, 0.28, -0.36), put(plate, 0, PLATE_LOW, -0.36)]);
}
function chain(): Gear {
  return gear(group(
    put(box(1.4, 0.14, 0.16, DARK), 0, 0, 0), put(tube(0.24, 0.24, 0.6, RUST, 'matte', 12), 0, 0.24, -0.24, 0, 0, Math.PI / 2), ...[-0.34, 0.34].map((x) => put(tube(0.33, 0.33, 0.07, DARK, 'matte', 12), x, 0.24, -0.24, 0, 0, Math.PI / 2)), ...[-0.2, -0.07, 0.07, 0.2].map((x) => put(part(new THREE.TorusGeometry(0.25, 0.045, 5, 12), STEEL, 'shiny'), x, 0.24, -0.24, 0, Math.PI / 2)),
    put(box(0.3, 0.16, 0.34, DARK), 0, -0.02, -0.28), put(part(new THREE.TorusGeometry(0.12, 0.04, 6, 12), STEEL, 'shiny'), 0, -0.02, -0.5, 0, Math.PI / 2),
  ), [0, -0.02, -0.56]);
}
function tools(): Gear {
  return gear(group(
    put(box(1.4, 0.14, 0.16, DARK), 0, 0, 0), put(box(1.24, 0.44, 0.44, RED), 0, 0.24, -0.3), put(box(1.28, 0.06, 0.48, '#8f1a26'), 0, 0.46, -0.3), put(box(1.24, 0.06, 0.44, RED), 0, 0.66, -0.06, 1.25), put(box(0.3, 0.1, 0.04, BRASS, 'shiny'), 0, 0.36, -0.53),
    limb([-0.4, 0.4, -0.3], [-0.52, 0.94, -0.36], 0.05, STEEL, 'shiny'), put(part(new THREE.TorusGeometry(0.1, 0.045, 6, 10), STEEL, 'shiny'), -0.55, 1.05, -0.37), limb([0.05, 0.4, -0.3], [0.1, 0.9, -0.34], 0.045, '#8a6848'), put(box(0.36, 0.16, 0.16, STEEL), 0.1, 0.94, -0.34, 0, 0, -0.08), limb([0.42, 0.4, -0.3], [0.46, 0.66, -0.34], 0.07, YELLOW), limb([0.46, 0.66, -0.34], [0.5, 0.92, -0.38], 0.03, STEEL, 'shiny'),
    put(box(0.16, 0.05, 0.02, WHITE), 0, 0.2, -0.53), put(box(0.05, 0.16, 0.02, WHITE), 0, 0.2, -0.53),
  ), [0, 0.4, -0.5]);
}

// ——— Silnik: zero jest na wysokości maski, a górą wystaje ———

const block = () => group(put(box(0.7, 0.34, 0.9, '#5a5763'), 0, -0.24, 0), put(tube(0.22, 0.22, 0.06, RED, 'matte', 10), 0, -0.22, 0.49, Math.PI / 2));
function diesel(): Gear {
  return gear(group(
    block(), put(box(0.5, 0.24, 0.84, '#6b7a5a'), 0, 0.08, 0), ...[-0.3, -0.1, 0.1, 0.3].map((z) => put(tube(0.1, 0.1, 0.1, BRASS, 'shiny', 8), 0, 0.24, z)),
    ...[-1, 1].flatMap((x) => [path([[x * 0.24, 0.1, -0.1], [x * 0.46, 0.14, -0.14], [x * 0.5, 0.5, -0.16]], 0.085, DARK), put(tube(0.1, 0.1, 0.08, RUST, 'matte', 8), x * 0.5, 0.44, -0.16)]), put(tube(0.2, 0.2, 0.36, '#3b5f8f', 'matte', 12), 0, 0.2, 0.44, 0, 0, Math.PI / 2),
  ), [0.5, 0.56, -0.16]);
}
function race(): Gear {
  const root = group(block(), put(box(0.44, 0.16, 0.72, STEEL, 'shiny'), 0, 0.06, 0), put(box(0.5, 0.24, 0.5, RED), 0, 0.28, -0.02), put(box(0.42, 0.16, 0.04, '#17131c'), 0, 0.28, 0.25), put(box(0.54, 0.05, 0.54, WHITE), 0, 0.42, -0.02), put(tube(0.18, 0.18, 0.05, BRASS, 'shiny', 12), 0, 0.02, 0.48, Math.PI / 2), put(box(0.1, 0.44, 0.03, TYRE), 0, 0, 0.52));
  for (const x of [-1, 1]) for (let i = 0; i < 4; i++) root.add(path([[x * 0.2, 0.06, -0.3 + i * 0.2], [x * 0.46, 0.14, -0.32 + i * 0.2], [x * 0.72, 0.06, -0.44 + i * 0.2]], 0.05, STEEL, 'shiny'));
  return gear(root, [0.74, 0.06, -0.2]);
}
function electric(): Gear {
  const root = group(block(), put(box(0.64, 0.14, 0.78, '#3a6ea5'), 0, 0.02, 0), put(tube(0.17, 0.17, 0.72, DARK, 'matte', 12), 0, 0.24, 0, Math.PI / 2), put(ball(0.07, '#8fdcff', 'glow'), 0.24, 0.13, 0.34), put(ball(0.07, '#8fdcff', 'glow'), -0.24, 0.13, 0.34), put(box(0.2, 0.2, 0.02, YELLOW), 0, 0, 0.4, 0, 0, Math.PI / 4), path([[0.3, 0.1, -0.2], [0.52, 0.24, -0.3], [0.44, 0, -0.5]], 0.045, YELLOW), path([[-0.3, 0.1, -0.2], [-0.52, 0.24, -0.3], [-0.44, 0, -0.5]], 0.045, RED));
  for (let i = 0; i < 7; i++) root.add(put(part(new THREE.TorusGeometry(0.2, 0.038, 6, 14), RUST, 'shiny'), 0, 0.24, -0.3 + i * 0.1));
  return gear(root, [0, 0.4, 0]);
}
function battery(): Gear {
  return gear(group(
    block(), put(box(0.78, 0.34, 0.6, '#35323d'), 0, 0.14, 0), put(box(0.82, 0.07, 0.64, '#6d6876'), 0, 0.33, 0), ...[-0.24, -0.08, 0.08, 0.24].map((x) => put(tube(0.05, 0.05, 0.05, YELLOW, 'matte', 8), x, 0.38, -0.12)), put(tube(0.09, 0.09, 0.13, RED, 'matte', 10), 0.26, 0.42, 0.14), put(tube(0.09, 0.09, 0.13, '#3b5f8f', 'matte', 10), -0.26, 0.42, 0.14),
    path([[0.26, 0.47, 0.14], [0.5, 0.5, 0], [0.52, 0.1, -0.5]], 0.05, RED), path([[-0.26, 0.47, 0.14], [-0.5, 0.5, 0], [-0.52, 0.1, -0.5]], 0.05, DARK), put(box(0.16, 0.05, 0.02, WHITE), 0.24, 0.16, 0.31), put(box(0.05, 0.16, 0.02, WHITE), 0.24, 0.16, 0.31), put(box(0.16, 0.05, 0.02, WHITE), -0.24, 0.16, 0.31),
  ), [0, 0.5, 0]);
}
function moonshine(): Gear {
  return gear(group(
    block(), put(ball(0.27, '#c8793a', 'shiny', [1, 1.05, 1]), -0.14, 0.2, -0.1), put(tube(0.07, 0.13, 0.16, '#c8793a', 'shiny', 10), -0.14, 0.5, -0.1), path([[-0.14, 0.56, -0.1], [0.06, 0.62, 0], [0.24, 0.42, 0.06]], 0.045, '#c8793a', 'shiny'),
    path(Array.from({ length: 16 }, (_, i) => [0.27 + Math.cos(i * 0.9) * 0.11, 0.42 - i * 0.022, 0.06 + Math.sin(i * 0.9) * 0.11] as const), 0.028, BRASS, 'shiny', 50),
    put(ball(0.19, '#6f9f52', 'shiny', [1, 0.95, 1]), 0.02, 0.1, 0.38), put(tube(0.05, 0.07, 0.12, '#6f9f52', 'shiny', 8), 0.02, 0.3, 0.38), put(tube(0.045, 0.045, 0.07, '#8a6848', 'matte', 8), 0.02, 0.38, 0.38), put(tube(0.21, 0.19, 0.16, '#b98d4f', 'matte', 12), 0.02, 0.03, 0.38), put(tube(0.3, 0.3, 0.05, DARK, 'matte', 12), -0.14, 0, -0.1),
  ), [0.27, 0.2, 0.06]);
}

// ——— Boki: jedna strona, w odległości `OUT` od osi. Auto dopasowuje je do swojej szerokości ———

/** Dalej niż koła najszerszego podwozia. */
const OUT = 1.3;
const SCRAPS = ['#c0532f', '#3f6f8f', '#d9a441', '#6b7a3f', '#9aa3ad'];
function sheets(side: number): THREE.Group {
  const root = group();
  [[-0.98, RUST, 0.05], [0, STEEL, -0.03], [0.98, '#6d7a8a', 0.04]].forEach(([z, color, tilt]) => {
    root.add(put(box(0.07, 0.84, 1.04, color as string), side * OUT, 0.84, z as number, tilt as number, 0, side * 0.08), limb([side * 0.7, 0.72, z as number], [side * OUT, 0.72, z as number], 0.05, DARK));
    for (const [dy, dz] of [[0.32, 0.4], [0.32, -0.4], [-0.32, 0.4], [-0.32, -0.4]] as const) root.add(put(ball(0.055, WHITE), side * (OUT + 0.045 - dy * 0.08), 0.84 + dy, (z as number) + dz));
  });
  root.add(put(box(0.05, 0.3, 0.7, YELLOW), side * (OUT + 0.05), 0.9, 0.1, 0.5));
  return root;
}
/** To, co się kręci z boku. Oś jest w zerze. */
function scythes(side: number): THREE.Group {
  const root = group(put(tube(0.17, 0.22, 0.24, DARK, 'matte', 10), side * OUT, 0, 0, 0, 0, Math.PI / 2), put(ball(0.13, RED), side * (OUT + 0.16), 0, 0));
  for (let i = 0; i < 4; i++) root.add(put(group(put(slab((s) => {
    s.moveTo(0.06, -0.09);
    s.quadraticCurveTo(0.5, -0.1, 0.68, 0.28);
    s.quadraticCurveTo(0.42, 0.06, 0.06, 0.09);
  }, 0.05, 0, i % 2 ? WHITE : STEEL, 'shiny'), side * (OUT + 0.06), 0, 0, 0, Math.PI / 2)), 0, 0, 0, (i * Math.PI) / 2));
  return root;
}
const blades = (side: number) => group(limb([side * 0.6, 0.72, 0], [side * OUT, 0.72, 0], 0.08, DARK), limb([side * 0.7, 0.78, -0.5], [side * (OUT - 0.1), 0.74, 0], 0.045, RUST), limb([side * 0.7, 0.78, 0.5], [side * (OUT - 0.1), 0.74, 0], 0.045, RUST));
function tyres(side: number): THREE.Group {
  const root = group(limb([side * (OUT - 0.1), 1.24, -1.3], [side * (OUT - 0.1), 1.24, 1.3], 0.045, '#8a6848'));
  for (const [i, z] of [-0.94, 0, 0.94].entries()) root.add(put(part(new THREE.TorusGeometry(0.31, 0.15, 7, 14), i === 1 ? '#3a3641' : TYRE), side * OUT, 0.76, z, 0, Math.PI / 2, i * 0.3), limb([side * (OUT - 0.04), 1.24, z - 0.1], [side * OUT, 0.98, z - 0.06], 0.03, '#d4b48c'), limb([side * (OUT - 0.04), 1.24, z + 0.1], [side * OUT, 0.98, z + 0.06], 0.03, '#d4b48c'));
  return root;
}
function rubber(side: number): THREE.Group {
  const root = group(limb([side * (OUT - 0.1), 1.16, -1.36], [side * (OUT - 0.1), 1.16, 1.36], 0.05, STEEL));
  for (let i = 0; i < 7; i++) root.add(put(box(0.05, 0.66 + (i % 2) * 0.08, 0.35, i % 2 ? '#3a3641' : TYRE), side * (OUT - 0.04), 0.8, -1.1 + i * 0.37, 0, side * 0.1, side * 0.05));
  for (const z of [-0.62, 0.62]) root.add(put(tube(0.15, 0.15, 0.56, RED, 'matte', 10), side * (OUT + 0.14), 0.78, z), put(ball(0.15, RED), side * (OUT + 0.14), 1.06, z), put(tube(0.05, 0.05, 0.14, DARK, 'matte', 8), side * (OUT + 0.14), 1.24, z), limb([side * (OUT + 0.14), 1.28, z], [side * (OUT + 0.2), 1.24, z + 0.2], 0.03, DARK), put(tube(0.158, 0.158, 0.16, WHITE, 'matte', 10), side * (OUT + 0.14), 0.8, z));
  return root;
}
function basket(side: number): THREE.Group {
  const [near, far] = [side * (OUT - 0.28), side * (OUT + 0.2)];
  const root = group();
  for (const y of [0.62, 0.86, 1.12]) root.add(limb([far, y, -1], [far, y, 1], 0.032, STEEL), limb([near, y, -1], [far, y, -1], 0.032, STEEL), limb([near, y, 1], [far, y, 1], 0.032, STEEL));
  for (let i = 0; i < 6; i++) root.add(limb([far, 0.62, -1 + i * 0.4], [far, 1.12, -1 + i * 0.4], 0.026, STEEL), limb([near, 0.62, -1 + i * 0.4], [far, 0.62, -1 + i * 0.4], 0.026, STEEL));
  for (let i = 0; i < 7; i++) root.add(put(box(0.26 + (i % 3) * 0.06, 0.2 + (i % 2) * 0.12, 0.28, SCRAPS[i % 5]!), side * (OUT - 0.04), 0.78 + (i % 3) * 0.13, -0.8 + i * 0.26, i * 0.7, i * 1.1, i * 0.4));
  root.add(put(tube(0.24, 0.24, 0.12, TYRE, 'matte', 10), side * (OUT - 0.04), 1.16, 0.34, 0.5, 0, 0.6), limb([side * (OUT - 0.04), 0.8, -0.5], [side * OUT, 1.44, -0.7], 0.05, RUST));
  return root;
}
const FLANKS: Record<number, (side: number) => THREE.Group> = { [SHEETS]: sheets, [BLADES]: blades, [TYRES]: tyres, [RUBBER]: rubber, [BASKET]: basket };
const AXLE = 0.72;
/** Jedna strona boków, do oderwania i na kafelek. */
export const flank = (kind: number, side: number): THREE.Group => bake(group(FLANKS[kind]!(side), ...(kind === BLADES ? [put(scythes(side), 0, AXLE, 0)] : [])), { vary: 0.06 });
const flanks = (kind: number): Gear => gear(group(FLANKS[kind]!(1), FLANKS[kind]!(-1)), [0, 0.8, 0], kind === BLADES ? [put(group(scythes(1), scythes(-1)), 0, AXLE, 0)] : [], 'x');

/** Kula z kolcami, która wlecze się za autem. */
export const ballModel = (): THREE.Group => {
  const root = group(ball(R.ball.r, '#4a4652', 'shiny'), put(part(new THREE.TorusGeometry(0.16, 0.055, 6, 12), STEEL, 'shiny'), 0, 0, R.ball.r + 0.1, 0, Math.PI / 2));
  const way = new THREE.Vector3();
  for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, -1], [1, 1, 1], [-1, 1, 1], [1, 1, -1], [-1, 1, -1], [1, -1, 1], [-1, -1, 1], [1, -1, -1], [-1, -1, -1]] as const) {
    const spike = tube(0, 0.13, 0.3, WHITE, 'shiny', 6);
    way.set(x, y, z).normalize();
    spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
    root.add(spike.translateY(R.ball.r + 0.1));
  }
  return bake(root);
};
export const linkModel = (): THREE.Group => bake(group(put(part(new THREE.TorusGeometry(0.13, 0.045, 6, 10), STEEL, 'shiny'), 0, 0, 0, 0, Math.PI / 2)));

const BUILD: Record<number, Record<number, () => Gear>> = {
  [FRONT]: { [SAW]: saw, [SPIKES]: spikes, [WEDGE]: wedge, [FLAME]: flame, [PROD]: prod, [DRILL]: drill, [FIST]: fist, [CLAWS]: claws },
  [ROOF]: { [CANNON]: cannon, [GUN]: gun, [WATER]: water, [MAGNET]: magnet, [HARPOON]: harpoon, [MORTAR]: mortar, [COIL]: coil, [SOUP]: soup },
  [REAR]: { [OIL]: oil, [ROCKET]: rocket, [MINES]: mines, [SMOKE]: smoke, [PLATE]: plate, [SPRING]: spring, [BALL]: chain, [TOOLS]: tools },
  [ENGINE]: { [DIESEL]: diesel, [RACE]: race, [ELECTRIC]: electric, [BATTERY]: battery, [MOONSHINE]: moonshine },
  [SIDES]: Object.fromEntries(Object.keys(FLANKS).map((kind) => [kind, () => flanks(Number(kind))])),
};
const made = new Map<string, Gear>();
/** Część z pamięci: bryły są wspólne, a rusza się tylko własna kopia. */
export function gearOf(slot: number, part: number): Gear {
  const key = `${slot}-${part}`;
  if (!made.has(key)) made.set(key, BUILD[slot]![part]!());
  const { root, muzzle, spin } = made.get(key)!;
  const copy = root.clone();
  return { root: copy, moves: copy.children.slice(1), muzzle: muzzle.clone(), ...(spin && { spin }) };
}

/** Rękawica wylatuje, a sprężyna rozciąga się za nią. `k` od zera do jedynki. */
export function throwFist({ moves: [coil, glove] }: Gear, k: number): void {
  coil!.scale.z = 1 + k * 4.6;
  glove!.position.z = GLOVE + k * 2.35;
}
/** Szczęki: zero to zamknięte, jedynka to szeroko otwarte. */
export function openJaws({ moves: [left, right] }: Gear, k: number): void {
  left!.rotation.y = k * 0.62;
  right!.rotation.y = -k * 0.62;
}
/** Sprężyna pod zderzakiem wystrzeliwuje w dół. */
export function pushSpring({ moves: [coils, plate] }: Gear, k: number): void {
  coils!.scale.y = 1 + k * 2.6;
  plate!.position.y = PLATE_LOW - k * 1.66;
}

/** Część do zdjęcia na kafelek. */
export function shown(slot: number, part: number): THREE.Group {
  if (slot === SIDES) return flank(part, 1);
  const one = gearOf(slot, part);
  if (one.moves.length === 2 && part === CLAWS) openJaws(one, 0.7);
  if (slot === REAR && part === BALL) {
    one.root.add(put(ballModel(), 0.9, -0.1, -1.5));
    for (let i = 1; i < 4; i++) one.root.add(put(linkModel(), i * 0.1, -0.04, -0.5 - i * 0.14, 0, i * 0.5));
  }
  return one.root;
}

import * as THREE from 'three';
import type { Art } from '../../ui/figure.ts';
import { bake, ball, box, group, lathe, limb, path, put, tube } from '../../ui/kit.ts';
import { driverMesh } from '../../rally/ui/vehicles.ts';
import { CANNON, CHASSIS, FLAME, FRONT, GUN, HARPOON, HOVER, JEEP, MAGNET, MINES, OIL, PLATE, PROD, REAR, ROCKET, ROOF, SAW, SMOKE, SPIKES, TRACKS, TRUCK, WATER, WEDGE } from '../data/parts.ts';

const DARK = '#2f2b36';
const STEEL = '#98a0aa';
const RUST = '#a3582f';
const BRASS = '#d9a441';
const RED = '#c32633';
const WHITE = '#f4eee2';
const TYRE = '#26232b';
const YELLOW = '#f2b632';

/** Oczy kierowcy. Przód auta patrzy w stronę +z, a po lewej ręce jest dodatnie x. */
export const EYE = [0, 1.96, -0.42] as const;
/** Gdzie kręci się broń: na dachu, a we własnym aucie przy prawym ramieniu, żeby było ją widać. */
const TOP = 2.74;
const SIDE = { y: 1.56, x: -0.5, z: 0.34 } as const;

export type Gear = {
  root: THREE.Group;
  /** To, co się kręci: piła albo lufy karabinu. */
  spin?: { object: THREE.Object3D; axis: 'x' | 'z' };
  /** Skąd leci ogień, woda albo pocisk. */
  muzzle: THREE.Vector3;
};
const gear = (root: THREE.Object3D, muzzle: readonly [number, number, number], spin?: Gear['spin'] & { at?: readonly [number, number, number] }): Gear => {
  const all = group(bake(root, { vary: 0.06 }));
  if (spin) {
    const baked = bake(spin.object, { vary: 0.06 });
    if (spin.at) baked.position.set(...spin.at);
    all.add(baked);
    return { root: all, muzzle: new THREE.Vector3(...muzzle), spin: { object: baked, axis: spin.axis } };
  }
  return { root: all, muzzle: new THREE.Vector3(...muzzle) };
};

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
  ), [0, 0.12, 1.2], { object: disc, axis: 'x', at: [0, 0.12, 0.62] });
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
  ), [0, 0.12, 1.2], { object: barrels, axis: 'z', at: [0, 0.12, 0.62] });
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

const BUILD: Record<number, Record<number, () => Gear>> = {
  [FRONT]: { [SAW]: saw, [SPIKES]: spikes, [WEDGE]: wedge, [FLAME]: flame, [PROD]: prod },
  [ROOF]: { [CANNON]: cannon, [GUN]: gun, [WATER]: water, [MAGNET]: magnet, [HARPOON]: harpoon },
  [REAR]: { [OIL]: oil, [ROCKET]: rocket, [MINES]: mines, [SMOKE]: smoke, [PLATE]: plate },
};
const made = new Map<string, Gear>();
/** Część z pamięci: bryły są wspólne, a kręci się tylko własna kopia. */
export function gearOf(slot: number, part: number): Gear {
  const key = `${slot}-${part}`;
  if (!made.has(key)) made.set(key, BUILD[slot]![part]!());
  const { root, muzzle, spin } = made.get(key)!;
  const copy = root.clone();
  return { root: copy, muzzle: muzzle.clone(), ...(spin && { spin: { object: copy.children[copy.children.length - 1]!, axis: spin.axis } }) };
}

// ——— Podwozia ———

type Frame = { shell: THREE.Group; hood: THREE.Group; wheels: { mesh: THREE.Group; r: number; turns: boolean }[]; high: number };

function wheel(r: number, wide: number, hub: string): THREE.Group {
  const root = group(put(tube(r, r, wide, TYRE, 'matte', 14), 0, 0, 0, 0, 0, Math.PI / 2), put(tube(r * 0.5, r * 0.5, wide + 0.05, hub, 'matte', 8), 0, 0, 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    root.add(put(box(wide + 0.04, r * 0.22, r * 0.3, '#3a3641'), 0, Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94, -a), put(box(wide + 0.1, 0.08, 0.08, WHITE), 0, Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3));
  }
  return bake(root);
}

/** Rama szyby i pałąk. Siedzi w niej każdy kierowca, więc kabina jest wszędzie taka sama. */
const cage = (trim: string, wide = 0.78) => group(
  limb([-wide, 1.2, 0.42], [-wide + 0.08, 2.55, 0.2], 0.036, trim), limb([wide, 1.2, 0.42], [wide - 0.08, 2.55, 0.2], 0.036, trim), limb([-wide + 0.08, 2.55, 0.2], [wide - 0.08, 2.55, 0.2], 0.036, trim),
  limb([-wide, 1.1, -1.02], [-wide + 0.08, 2.55, -0.9], 0.05, trim), limb([wide, 1.1, -1.02], [wide - 0.08, 2.55, -0.9], 0.05, trim), limb([-wide + 0.08, 2.55, -0.9], [wide - 0.08, 2.55, -0.9], 0.05, trim),
  limb([-wide + 0.08, 2.55, 0.2], [-wide + 0.08, 2.55, -0.9], 0.04, trim), limb([wide - 0.08, 2.55, 0.2], [wide - 0.08, 2.55, -0.9], 0.04, trim),
  // Daszek, na którym stoi broń
  put(box(wide * 2 - 0.3, 0.05, 0.7, trim), 0, 2.58, -0.4),
  // Deska z zegarami i fotel
  put(box(wide * 2, 0.24, 0.3, DARK), 0, 1.2, 0.36), put(tube(0.12, 0.12, 0.05, WHITE, 'matte', 12), 0.16, 1.3, 0.2, Math.PI / 2 - 0.3), put(tube(0.09, 0.09, 0.05, WHITE, 'matte', 12), -0.1, 1.29, 0.2, Math.PI / 2 - 0.3), put(tube(0.05, 0.05, 0.05, RED, 'glow', 8), -0.32, 1.3, 0.2, Math.PI / 2 - 0.3),
  put(box(0.7, 0.16, 0.6, '#5b3a2a'), 0, 0.86, -0.5), put(box(0.7, 0.7, 0.14, '#5b3a2a'), 0, 1.15, -0.84),
);
const engine = () => group(put(box(0.7, 0.34, 0.9, '#5a5763'), 0, 0.96, 1.05), ...[-0.24, 0, 0.24].flatMap((z) => [put(tube(0.08, 0.08, 0.12, BRASS, 'shiny', 8), 0.2, 1.17, 1.05 + z), put(tube(0.08, 0.08, 0.12, BRASS, 'shiny', 8), -0.2, 1.17, 1.05 + z)]), put(tube(0.22, 0.22, 0.06, RED, 'matte', 10), 0, 0.98, 1.54, Math.PI / 2));
const lamps = (y: number, z: number, x = 0.56) => group(...[-x, x].flatMap((at) => [put(tube(0.17, 0.17, 0.12, DARK, 'matte', 10), at, y, z, Math.PI / 2), put(tube(0.13, 0.13, 0.14, '#fff1c4', 'glow', 10), at, y, z + 0.02, Math.PI / 2)]));
const patch = (x: number, y: number, z: number, side: number, color: string, tilt: number) => group(put(box(0.05, 0.34, 0.5, color), x, y, z, tilt), ...[-0.17, 0.17].map((dz) => put(ball(0.035, WHITE), x + side * 0.03, y + 0.1, z + dz)));

const FRAMES: Record<number, (paint: string, trim: string) => Frame> = {
  [JEEP]: (paint, trim) => ({
    shell: bake(group(
      cage(trim), engine(), lamps(0.98, 1.72),
      put(box(1.56, 0.4, 3.3, paint), 0, 0.72, 0), put(box(0.12, 0.34, 1.4, paint), 0.78, 1.04, -0.5), put(box(0.12, 0.34, 1.4, paint), -0.78, 1.04, -0.5), put(box(1.5, 0.5, 0.12, paint), 0, 1, -1.56), put(box(1.3, 0.46, 0.08, DARK), 0, 0.86, 1.66),
      ...[-0.45, -0.15, 0.15, 0.45].map((x) => put(box(0.1, 0.38, 0.06, WHITE), x, 0.88, 1.7)), patch(0.85, 0.78, 0.4, 1, RUST, 0.12), patch(-0.85, 0.8, -0.3, -1, STEEL, -0.1),
      ...[1.04, -1.04].flatMap((z) => [put(box(0.46, 0.08, 1, trim), 0.95, 1.06, z), put(box(0.46, 0.08, 1, trim), -0.95, 1.06, z)]), put(box(1.7, 0.16, 0.16, STEEL), 0, 0.55, 1.78), put(box(1.7, 0.16, 0.16, STEEL), 0, 0.55, -1.7),
    )),
    hood: bake(group(put(box(1.42, 0.1, 1.2, paint), 0, 1.2, 1.06), put(box(0.34, 0.08, 1.02, trim), 0, 1.27, 1.06), put(box(0.3, 0.14, 0.3, DARK), 0.4, 1.28, 1.2))),
    wheels: [[-0.95, 1.04], [0.95, 1.04], [-0.95, -1.04], [0.95, -1.04]].map(([x, z]) => ({ mesh: put(wheel(0.46, 0.34, trim), x!, 0.46, z!), r: 0.46, turns: z! > 0 })), high: 0.62,
  }),
  [TRUCK]: (paint, trim) => ({
    shell: bake(group(
      cage(trim, 0.9), engine(), lamps(1.02, 1.95, 0.74),
      put(box(1.5, 0.3, 3.9, DARK), 0, 0.66, 0), put(box(1.86, 0.5, 1.5, paint), 0, 0.98, -0.3), put(box(0.24, 0.5, 1.5, paint), 0.82, 0.98, 1.15), put(box(0.24, 0.5, 1.5, paint), -0.82, 0.98, 1.15), put(box(1.86, 0.62, 0.12, DARK), 0, 0.92, 1.9),
      ...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => put(box(0.12, 0.54, 0.06, STEEL), x, 0.92, 1.96)),
      put(box(1.9, 0.08, 1.1, '#8a6848'), 0, 1, -1.45), ...[-0.9, 0.9].map((x) => put(box(0.08, 0.42, 1.1, '#8a6848'), x, 1.2, -1.45)), put(tube(0.38, 0.38, 0.26, TYRE, 'matte', 12), 0.42, 1.18, -1.5), put(box(0.5, 0.4, 0.5, RUST), -0.45, 1.24, -1.5, 0, 0.4),
      put(tube(0.07, 0.07, 1.3, STEEL, 'shiny', 8), 0.98, 1.6, -0.98), put(tube(0.07, 0.07, 1.3, STEEL, 'shiny', 8), -0.98, 1.6, -0.98), patch(0.97, 1, -0.3, 1, STEEL, 0.1), patch(-0.97, 1, 0.9, -1, RUST, -0.15),
    )),
    hood: bake(group(put(box(1.56, 0.12, 1.42, paint), 0, 1.28, 1.14), put(box(1.2, 0.06, 1.2, trim), 0, 1.36, 1.14), put(tube(0.13, 0.13, 0.3, STEEL, 'shiny', 8), -0.4, 1.45, 1.3))),
    wheels: [[-1, 1.28], [1, 1.28], [-1, -0.9], [1, -0.9], [-1, -1.72], [1, -1.72]].map(([x, z]) => ({ mesh: put(wheel(0.5, 0.4, BRASS), x!, 0.5, z!), r: 0.5, turns: z! > 0 })), high: 0.7,
  }),
  [TRACKS]: (paint, trim) => {
    const belts = group();
    for (const x of [-0.95, 0.95]) {
      belts.add(put(box(0.5, 0.16, 2.9, TYRE), x, 0.86, 0), put(box(0.5, 0.16, 2.9, TYRE), x, 0.12, 0), put(box(0.34, 0.6, 2.9, DARK), x, 0.48, 0), ...[-1.45, 1.45].map((z) => put(tube(0.44, 0.44, 0.5, TYRE, 'matte', 12), x, 0.49, z, 0, 0, Math.PI / 2)), ...[-1, -0.33, 0.33, 1].map((z) => put(tube(0.24, 0.24, 0.56, STEEL, 'matte', 10), x, 0.42, z, 0, 0, Math.PI / 2)));
      for (let i = 0; i < 10; i++) belts.add(put(box(0.58, 0.08, 0.13, '#4a4652'), x, 0.96, -1.35 + i * 0.3));
    }
    return {
      shell: bake(group(cage(trim), engine(), belts, lamps(1.1, 1.7), put(box(1.4, 0.6, 3.3, paint), 0, 0.72, 0), put(box(2.4, 0.08, 2.5, trim), 0, 1.02, -0.3), put(box(1.3, 0.44, 0.1, DARK), 0, 0.84, 1.68), patch(0.72, 0.9, 1.1, 1, RUST, 0.1), put(box(1.2, 0.3, 0.5, RUST), 0, 1.16, -1.4))),
      hood: bake(group(put(box(1.36, 0.1, 1.16, paint), 0, 1.2, 1.08), ...[-0.4, 0, 0.4].map((z) => put(box(0.9, 0.05, 0.14, DARK), 0, 1.27, 1.08 + z)))),
      wheels: [], high: 0.66,
    };
  },
  [HOVER]: (paint, trim) => ({
    shell: bake(group(
      cage(trim), engine(), lamps(1.02, 1.66),
      put(lathe([[0, 0.12], [1.2, 0.12], [1.34, 0.3], [1.3, 0.56], [1.08, 0.66], [0, 0.66]], TYRE, 'matte', 18), 0, 0, 0.62), put(lathe([[0, 0.12], [1.2, 0.12], [1.34, 0.3], [1.3, 0.56], [1.08, 0.66], [0, 0.66]], TYRE, 'matte', 18), 0, 0, -0.72),
      put(box(1.9, 0.26, 3.2, paint), 0, 0.78, 0), put(box(1.5, 0.3, 1.3, paint), 0, 1, -0.5), put(box(1.3, 0.3, 0.1, DARK), 0, 0.96, 1.62),
      put(tube(0.62, 0.62, 0.3, trim, 'matte', 16), 0.5, 1.5, -1.45, Math.PI / 2), put(tube(0.54, 0.54, 0.34, DARK, 'matte', 16), 0.5, 1.5, -1.45, Math.PI / 2), put(tube(0.62, 0.62, 0.3, trim, 'matte', 16), -0.5, 1.5, -1.45, Math.PI / 2), put(tube(0.54, 0.54, 0.34, DARK, 'matte', 16), -0.5, 1.5, -1.45, Math.PI / 2),
      ...[-0.5, 0.5].flatMap((x) => [put(box(0.95, 0.12, 0.36, STEEL), x, 1.5, -1.45, 0, 0, 0.6), put(box(0.95, 0.12, 0.36, STEEL), x, 1.5, -1.45, 0, 0, 2.17)]), patch(0.97, 0.8, 0.5, 1, RUST, 0.1),
    )),
    hood: bake(group(put(box(1.4, 0.1, 1.16, paint), 0, 1.2, 1.04), put(box(1.4, 0.05, 0.22, trim), 0, 1.27, 0.7), put(box(1.4, 0.05, 0.22, trim), 0, 1.27, 1.3))),
    wheels: [], high: 0.66,
  }),
};

/** Kierownica z dłońmi kierowcy. Widać ją tylko z własnej kabiny. */
function helm(glove: string): THREE.Group {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.035, 8, 20));
  ring.userData = { color: DARK, finish: 'matte' };
  return bake(group(ring, put(box(0.46, 0.05, 0.03, DARK), 0, 0, 0), put(ball(0.07, RED), 0, 0, 0.02), put(ball(0.1, glove, 'matte', [0.9, 1.25, 1]), 0.25, 0.06, -0.02), put(ball(0.1, glove, 'matte', [0.9, 1.25, 1]), -0.25, 0.06, -0.02)), { shadows: false });
}

/** Złożone auto w świecie. Części, które odpadły, po prostu znikają, a lecą osobno. */
export class Car {
  readonly root = new THREE.Group();
  /** To, co buja się i przewraca. */
  readonly body = new THREE.Group();
  readonly turret = new THREE.Group();
  readonly helm: THREE.Group;
  readonly driver: THREE.Mesh;
  private frame: Frame | null = null;
  readonly gears: (Gear | null)[] = [null, null, null, null];
  private key = '';
  private readonly paint: string;
  private readonly trim: string;
  /** Własne auto oglądane z kabiny. */
  inside = false;
  hooded = true;

  constructor(art: Art, general: number, paint: string, trim: string) {
    this.paint = paint;
    this.trim = trim;
    this.driver = driverMesh(art, general);
    this.driver.position.set(0, 0.17, -0.42);
    this.helm = put(helm('#f4eee2'), 0, 1.5, 0.3, -0.5);
    this.helm.rotation.order = 'YXZ';
    this.root.add(this.body);
    this.body.add(this.turret, this.driver, this.helm);
  }

  /** Składa auto z tych części. `parts` mówi, ile która jeszcze wytrzyma: zero to odpadła. */
  wear(car: readonly number[], parts: readonly number[]): void {
    const key = `${car.join()}|${parts.map((left) => Number(left > 0)).join()}|${this.inside}`;
    if (key === this.key) return;
    const chassis = this.key.split(',')[0] !== String(car[CHASSIS]);
    this.key = key;
    if (chassis || !this.frame) {
      if (this.frame) this.body.remove(this.frame.shell, this.frame.hood, ...this.frame.wheels.map((w) => w.mesh));
      this.frame = FRAMES[car[CHASSIS]!]!(this.paint, this.trim);
      this.body.add(this.frame.shell, this.frame.hood, ...this.frame.wheels.map((w) => w.mesh));
    }
    for (const slot of [FRONT, ROOF, REAR]) {
      const old = this.gears[slot];
      old?.root.removeFromParent();
      const now = parts[slot]! > 0 ? gearOf(slot, car[slot]!) : null;
      this.gears[slot] = now;
      if (!now) continue;
      const high = this.frame.high;
      if (slot === FRONT) this.body.add(put(now.root, 0, high, 1.9));
      else if (slot === REAR) this.body.add(put(now.root, 0, high, -1.8));
      else {
        this.turret.add(put(now.root, this.inside ? SIDE.x : 0, 0, this.inside ? SIDE.z : 0));
        now.root.scale.setScalar(this.inside ? 0.74 : 1);
      }
    }
    this.turret.position.set(0, this.inside ? SIDE.y : TOP, this.inside ? EYE[2] : -0.34);
    this.driver.visible = !this.inside;
    this.helm.visible = this.inside;
  }

  get hood(): THREE.Group | null {
    return this.frame?.hood ?? null;
  }

  /** Koła, piła, kierownica i kierunek broni. `yaw` to kąt broni względem auta. */
  move({ roll, steer, yaw, saw, gun, dt }: { roll: number; steer: number; yaw: number; saw: boolean; gun: boolean; dt: number }): void {
    for (const { mesh, r, turns } of this.frame?.wheels ?? []) {
      mesh.rotation.order = 'YXZ';
      mesh.rotation.x += roll / r;
      if (turns) mesh.rotation.y = -steer * 0.45;
    }
    this.helm.rotation.z = steer * 1.1;
    this.turret.rotation.y = yaw;
    for (const [slot, on] of [[FRONT, saw], [ROOF, gun]] as const) {
      const spin = this.gears[slot]?.spin;
      if (spin && on) spin.object.rotation[spin.axis] += dt * 26;
    }
    if (this.frame) this.frame.hood.visible = this.hooded;
  }

  /** Miejsce wylotu broni w świecie. */
  muzzle(slot: number, into: THREE.Vector3): THREE.Vector3 {
    const one = this.gears[slot];
    if (!one) return this.root.getWorldPosition(into).setY(1.2);
    one.root.updateWorldMatrix(true, false);
    return one.root.localToWorld(into.copy(one.muzzle));
  }
}

/** Podwozie bez niczego, do zdjęcia na kafelek. */
export function bare(chassis: number, paint: string, trim: string): THREE.Group {
  const { shell, hood, wheels } = FRAMES[chassis]!(paint, trim);
  return group(shell, hood, ...wheels.map((w) => w.mesh));
}

import * as THREE from 'three';
import type { Art } from '../../ui/figure.ts';
import { bake, ball, box, group, lathe, limb, put, tube } from '../../ui/kit.ts';
import { driverMesh } from '../../rally/ui/vehicles.ts';
import { BIKE, CHASSIS, CLAWS, COIL, ENGINE, FIST, FRONT, HOVER, JEEP, MORTAR, REAR, ROLLER, ROOF, SIDES, SOUP, SPRING, TRACKS, TRACTOR, TRUCK } from '../data/parts.ts';
import { gearOf, openJaws, pushSpring, throwFist, type Gear } from './gears.ts';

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
/** Wysokie bronie. Przy ramieniu muszą być mniejsze, bo zasłoniłyby pół placu. */
const TALL: readonly number[] = [MORTAR, COIL, SOUP];

/** Czerwona beczułka z paliwem i białym płomieniem na denku. Ma kłuć w oczy, bo w nią się celuje. */
function fuelTank(): THREE.Group {
  const root = bake(group(
    put(tube(0.44, 0.44, 1.3, '#e8232e', 'glow', 16), 0, 0, 0, 0, 0, Math.PI / 2), ...[-0.42, 0.42].map((x) => put(tube(0.47, 0.47, 0.09, YELLOW, 'matte', 16), x, 0, 0, 0, 0, Math.PI / 2)),
    put(tube(0.1, 0.1, 0.18, DARK, 'matte', 8), 0.3, 0.46, 0), put(box(0.5, 0.5, 0.04, YELLOW), 0, 0, -0.44, 0, 0, Math.PI / 4), put(ball(0.11, DARK), 0, -0.05, -0.47), put(tube(0.01, 0.1, 0.24, DARK, 'matte', 6), 0, 0.1, -0.47),
  ));
  root.visible = false;
  return root;
}

// ——— Podwozia ———

/** `high` to wysokość zderzaków, `wide` odległość boków od osi, a `deck` miejsce na silnik: wysokość maski i jej środek. */
type Frame = { shell: THREE.Group; hood: THREE.Group; wheels: { mesh: THREE.Group; r: number; turns: boolean }[]; high: number; wide: number; deck: readonly [y: number, z: number] };
const DECK = [1.2, 1.06] as const;

function wheel(r: number, wide: number, hub: string): THREE.Group {
  const root = group(put(tube(r, r, wide, TYRE, 'matte', 14), 0, 0, 0, 0, 0, Math.PI / 2), put(tube(r * 0.5, r * 0.5, wide + 0.05, hub, 'matte', 8), 0, 0, 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    root.add(put(box(wide + 0.04, r * 0.22, r * 0.3, '#3a3641'), 0, Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94, -a), put(box(wide + 0.1, 0.08, 0.08, WHITE), 0, Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3));
  }
  return bake(root);
}

/** Walec z przodu. Kreski na blasze pokazują, że się toczy. */
function drum(): THREE.Group {
  const root = group(put(tube(0.56, 0.56, 1.94, '#aab1ba', 'shiny', 22), 0, 0, 0, 0, 0, Math.PI / 2), put(tube(0.2, 0.2, 2.02, DARK, 'matte', 10), 0, 0, 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    root.add(put(box(1.9, 0.03, 0.06, '#6d737c'), 0, Math.cos(a) * 0.56, Math.sin(a) * 0.56, a), ...[-0.975, 0.975].map((x) => put(box(0.03, 0.3, 0.08, RUST), x, Math.cos(a) * 0.36, Math.sin(a) * 0.36, a)));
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
const lamps = (y: number, z: number, x = 0.56) => group(...[-x, x].flatMap((at) => [put(tube(0.17, 0.17, 0.12, DARK, 'matte', 10), at, y, z, Math.PI / 2), put(tube(0.13, 0.13, 0.14, '#fff1c4', 'glow', 10), at, y, z + 0.02, Math.PI / 2)]));
const patch = (x: number, y: number, z: number, side: number, color: string, tilt: number) => group(put(box(0.05, 0.34, 0.5, color), x, y, z, tilt), ...[-0.17, 0.17].map((dz) => put(ball(0.035, WHITE), x + side * 0.03, y + 0.1, z + dz)));

const FRAMES: Record<number, (paint: string, trim: string) => Frame> = {
  [JEEP]: (paint, trim) => ({
    shell: bake(group(
      cage(trim), lamps(0.98, 1.72),
      put(box(1.56, 0.4, 3.3, paint), 0, 0.72, 0), put(box(0.12, 0.34, 1.4, paint), 0.78, 1.04, -0.5), put(box(0.12, 0.34, 1.4, paint), -0.78, 1.04, -0.5), put(box(1.5, 0.5, 0.12, paint), 0, 1, -1.56), put(box(1.3, 0.46, 0.08, DARK), 0, 0.86, 1.66),
      ...[-0.45, -0.15, 0.15, 0.45].map((x) => put(box(0.1, 0.38, 0.06, WHITE), x, 0.88, 1.7)), patch(0.85, 0.78, 0.4, 1, RUST, 0.12), patch(-0.85, 0.8, -0.3, -1, STEEL, -0.1),
      ...[1.04, -1.04].flatMap((z) => [put(box(0.46, 0.08, 1, trim), 0.95, 1.06, z), put(box(0.46, 0.08, 1, trim), -0.95, 1.06, z)]), put(box(1.7, 0.16, 0.16, STEEL), 0, 0.55, 1.78), put(box(1.7, 0.16, 0.16, STEEL), 0, 0.55, -1.7),
    )),
    hood: bake(group(put(box(1.42, 0.1, 1.2, paint), 0, 1.2, 1.06), put(box(0.34, 0.08, 1.02, trim), 0, 1.27, 1.06))),
    wheels: [[-0.95, 1.04], [0.95, 1.04], [-0.95, -1.04], [0.95, -1.04]].map(([x, z]) => ({ mesh: put(wheel(0.46, 0.34, trim), x!, 0.46, z!), r: 0.46, turns: z! > 0 })), high: 0.62, wide: 1.2, deck: DECK,
  }),
  [TRUCK]: (paint, trim) => ({
    shell: bake(group(
      cage(trim, 0.9), lamps(1.02, 1.95, 0.74),
      put(box(1.5, 0.3, 3.9, DARK), 0, 0.66, 0), put(box(1.86, 0.5, 1.5, paint), 0, 0.98, -0.3), put(box(0.24, 0.5, 1.5, paint), 0.82, 0.98, 1.15), put(box(0.24, 0.5, 1.5, paint), -0.82, 0.98, 1.15), put(box(1.86, 0.62, 0.12, DARK), 0, 0.92, 1.9),
      ...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => put(box(0.12, 0.54, 0.06, STEEL), x, 0.92, 1.96)),
      put(box(1.9, 0.08, 1.1, '#8a6848'), 0, 1, -1.45), ...[-0.9, 0.9].map((x) => put(box(0.08, 0.42, 1.1, '#8a6848'), x, 1.2, -1.45)), put(tube(0.38, 0.38, 0.26, TYRE, 'matte', 12), 0.42, 1.18, -1.5), put(box(0.5, 0.4, 0.5, RUST), -0.45, 1.24, -1.5, 0, 0.4),
      put(tube(0.07, 0.07, 1.3, STEEL, 'shiny', 8), 0.98, 1.6, -0.98), put(tube(0.07, 0.07, 1.3, STEEL, 'shiny', 8), -0.98, 1.6, -0.98), patch(0.97, 1, -0.3, 1, STEEL, 0.1), patch(-0.97, 1, 0.9, -1, RUST, -0.15),
    )),
    hood: bake(group(put(box(1.56, 0.12, 1.42, paint), 0, 1.28, 1.14), put(box(1.2, 0.06, 1.2, trim), 0, 1.36, 1.14))),
    wheels: [[-1, 1.28], [1, 1.28], [-1, -0.9], [1, -0.9], [-1, -1.72], [1, -1.72]].map(([x, z]) => ({ mesh: put(wheel(0.5, 0.4, BRASS), x!, 0.5, z!), r: 0.5, turns: z! > 0 })), high: 0.7, wide: 1.28, deck: [1.32, 1.14],
  }),
  [TRACKS]: (paint, trim) => {
    const belts = group();
    for (const x of [-0.95, 0.95]) {
      belts.add(put(box(0.5, 0.16, 2.9, TYRE), x, 0.86, 0), put(box(0.5, 0.16, 2.9, TYRE), x, 0.12, 0), put(box(0.34, 0.6, 2.9, DARK), x, 0.48, 0), ...[-1.45, 1.45].map((z) => put(tube(0.44, 0.44, 0.5, TYRE, 'matte', 12), x, 0.49, z, 0, 0, Math.PI / 2)), ...[-1, -0.33, 0.33, 1].map((z) => put(tube(0.24, 0.24, 0.56, STEEL, 'matte', 10), x, 0.42, z, 0, 0, Math.PI / 2)));
      for (let i = 0; i < 10; i++) belts.add(put(box(0.58, 0.08, 0.13, '#4a4652'), x, 0.96, -1.35 + i * 0.3));
    }
    return {
      shell: bake(group(cage(trim), belts, lamps(1.1, 1.7), put(box(1.4, 0.6, 3.3, paint), 0, 0.72, 0), put(box(2.4, 0.08, 2.5, trim), 0, 1.02, -0.3), put(box(1.3, 0.44, 0.1, DARK), 0, 0.84, 1.68), patch(0.72, 0.9, 1.1, 1, RUST, 0.1), put(box(1.2, 0.3, 0.5, RUST), 0, 1.16, -1.4))),
      hood: bake(group(put(box(1.36, 0.1, 1.16, paint), 0, 1.2, 1.08), ...[-0.4, 0, 0.4].map((z) => put(box(0.9, 0.05, 0.14, DARK), 0, 1.27, 1.08 + z)))),
      wheels: [], high: 0.66, wide: 1.3, deck: DECK,
    };
  },
  [HOVER]: (paint, trim) => ({
    shell: bake(group(
      cage(trim), lamps(1.02, 1.66),
      put(lathe([[0, 0.12], [1.2, 0.12], [1.34, 0.3], [1.3, 0.56], [1.08, 0.66], [0, 0.66]], TYRE, 'matte', 18), 0, 0, 0.62), put(lathe([[0, 0.12], [1.2, 0.12], [1.34, 0.3], [1.3, 0.56], [1.08, 0.66], [0, 0.66]], TYRE, 'matte', 18), 0, 0, -0.72),
      put(box(1.9, 0.26, 3.2, paint), 0, 0.78, 0), put(box(1.5, 0.3, 1.3, paint), 0, 1, -0.5), put(box(1.3, 0.3, 0.1, DARK), 0, 0.96, 1.62),
      put(tube(0.62, 0.62, 0.3, trim, 'matte', 16), 0.5, 1.5, -1.45, Math.PI / 2), put(tube(0.54, 0.54, 0.34, DARK, 'matte', 16), 0.5, 1.5, -1.45, Math.PI / 2), put(tube(0.62, 0.62, 0.3, trim, 'matte', 16), -0.5, 1.5, -1.45, Math.PI / 2), put(tube(0.54, 0.54, 0.34, DARK, 'matte', 16), -0.5, 1.5, -1.45, Math.PI / 2),
      ...[-0.5, 0.5].flatMap((x) => [put(box(0.95, 0.12, 0.36, STEEL), x, 1.5, -1.45, 0, 0, 0.6), put(box(0.95, 0.12, 0.36, STEEL), x, 1.5, -1.45, 0, 0, 2.17)]), patch(0.97, 0.8, 0.5, 1, RUST, 0.1),
    )),
    hood: bake(group(put(box(1.4, 0.1, 1.16, paint), 0, 1.2, 1.04), put(box(1.4, 0.05, 0.22, trim), 0, 1.27, 0.7), put(box(1.4, 0.05, 0.22, trim), 0, 1.27, 1.3))),
    wheels: [], high: 0.66, wide: 1.42, deck: DECK,
  }),
  [BIKE]: (paint, trim) => ({
    shell: bake(group(
      cage(trim, 0.62), put(box(0.96, 0.14, 1.8, DARK), 0, 0.72, -0.5), put(box(0.5, 0.3, 1.5, paint), 0, 0.92, 0.5), put(tube(0.24, 0.24, 0.2, DARK, 'matte', 12), 0, 1.22, 1.62, Math.PI / 2), put(tube(0.19, 0.19, 0.22, '#fff1c4', 'glow', 12), 0, 1.22, 1.64, Math.PI / 2),
      ...[-0.25, 0.25].flatMap((x) => [limb([x, 0.52, 1.32], [x, 1.26, 1.02], 0.055, STEEL, 'shiny'), limb([x, 0.52, 1.32], [x, 0.62, 1.84], 0.04, DARK), limb([x, 0.52, -1.24], [x, 0.78, -0.4], 0.055, STEEL)]), put(box(0.44, 0.07, 1.1, trim), 0, 1.1, 1.3, 0.12), put(box(0.46, 0.08, 1.1, trim), 0, 1.1, -1.3, -0.1),
      // Rura wydechowa z lewej, a z prawej kosz z bańką mleka
      limb([0.5, 0.52, 0.5], [0.56, 0.5, -1.5], 0.09, STEEL, 'shiny'), put(tube(0.13, 0.1, 0.3, STEEL, 'shiny', 10), 0.56, 0.5, -1.56, Math.PI / 2), put(box(0.3, 0.06, 0.5, STEEL), 0.62, 0.66, -0.2),
      put(ball(0.56, paint, 'matte', [0.66, 0.66, 2]), -1.02, 0.78, 0.1), put(box(0.52, 0.1, 1, DARK), -1.02, 1.1, -0.15), put(box(0.08, 0.34, 1.1, trim), -1.3, 1.06, -0.15), put(tube(0.2, 0.2, 0.46, '#c9ced6', 'shiny', 12), -1.02, 1.28, -0.34), put(tube(0.13, 0.2, 0.16, '#c9ced6', 'shiny', 12), -1.02, 1.58, -0.34), put(tube(0.15, 0.15, 0.07, RED, 'matte', 12), -1.02, 1.69, -0.34),
      limb([-0.3, 0.56, 0.7], [-1, 0.56, 0.6], 0.05, STEEL), limb([-0.3, 0.56, -0.7], [-1, 0.56, -0.6], 0.05, STEEL), put(ball(0.13, '#fff1c4', 'glow'), -1.02, 0.86, 1.18), put(box(1.3, 0.14, 0.14, STEEL), -0.2, 0.6, 1.84), put(box(1.3, 0.14, 0.14, STEEL), -0.2, 0.6, -1.74),
    )),
    hood: bake(group(put(box(0.62, 0.16, 1, paint), 0, 1.16, 0.72), put(box(0.16, 0.05, 1.02, trim), 0, 1.26, 0.72))),
    wheels: [[0, 1.3, 0.52], [0, -1.26, 0.52], [-1.36, -0.05, 0.4]].map(([x, z, r]) => ({ mesh: put(wheel(r!, r! > 0.5 ? 0.3 : 0.2, trim), x!, r!, z!), r: r!, turns: z! > 1 })), high: 0.62, wide: 1.36, deck: [1.2, 0.78],
  }),
  [TRACTOR]: (paint, trim) => ({
    shell: bake(group(
      cage(trim), lamps(1.06, 1.76, 0.28), put(box(0.62, 0.34, 3.3, DARK), 0, 0.66, 0), put(box(1.3, 0.14, 1.3, DARK), 0, 0.8, -0.5), put(box(1.3, 0.34, 0.12, paint), 0, 1, -1.12),
      ...[-0.45, 0.45].map((x) => put(box(0.08, 0.3, 1.4, paint), x, 0.98, 1.05)), put(box(0.94, 0.5, 0.1, WHITE), 0, 0.92, 1.72), ...[0.78, 0.92, 1.06].map((y) => put(box(0.8, 0.06, 0.12, DARK), 0, y, 1.73)),
      ...[-1, 1].flatMap((x) => [put(box(0.48, 0.08, 0.9, paint), x, 1.74, -0.85), put(box(0.48, 0.08, 0.5, paint), x, 1.56, -0.22, 0.75), put(box(0.48, 0.08, 0.5, paint), x, 1.56, -1.48, -0.75), limb([x * 0.3, 0.44, 1.25], [x * 0.7, 0.42, 1.25], 0.07, STEEL), limb([x * 0.3, 0.84, -0.85], [x * 0.8, 0.84, -0.85], 0.11, STEEL)]),
      put(tube(0.065, 0.065, 0.6, STEEL, 'shiny', 8), 0.6, 1.32, 1.34), put(tube(0.11, 0.11, 0.26, DARK, 'matte', 8), 0.6, 1.32, 1.34), put(box(1.2, 0.14, 0.16, STEEL), 0, 0.62, -1.74), put(box(1.1, 0.14, 0.16, STEEL), 0, 0.62, 1.8),
    )),
    hood: bake(group(put(box(0.98, 0.1, 1.4, paint), 0, 1.18, 1.05), put(box(0.2, 0.06, 1.42, trim), 0, 1.25, 1.05))),
    wheels: [[-0.86, 1.25, 0.42], [0.86, 1.25, 0.42], [-1.02, -0.85, 0.84], [1.02, -0.85, 0.84]].map(([x, z, r]) => ({ mesh: put(wheel(r!, r! > 0.5 ? 0.46 : 0.28, trim), x!, r!, z!), r: r!, turns: z! > 0 })), high: 0.64, wide: 1.42, deck: [1.2, 1.02],
  }),
  [ROLLER]: (paint, trim) => ({
    shell: bake(group(
      cage(trim), put(box(1.5, 0.56, 1.9, paint), 0, 0.9, -0.55), put(box(1.52, 0.14, 1.92, trim), 0, 1.1, -0.55), put(box(0.6, 0.5, 0.7, paint), 0, 1, 0.5), lamps(1.12, 1.66, 0.8),
      ...[-1.04, 1.04].flatMap((x) => [put(box(0.12, 0.26, 1.7, paint), x, 0.72, 0.62), put(tube(0.18, 0.18, 0.16, DARK, 'matte', 10), x, 0.6, 1.14, 0, 0, Math.PI / 2)]), put(box(2.2, 0.2, 0.12, YELLOW), 0, 0.9, 1.74), ...[-0.9, -0.54, -0.18, 0.18, 0.54, 0.9].map((x) => put(box(0.16, 0.21, 0.13, DARK), x, 0.9, 1.745, 0, 0, 0.35)), put(box(2.2, 0.16, 0.14, DARK), 0, 0.72, -0.16),
      put(box(1.3, 0.34, 0.36, RUST), 0, 1.28, -1.36), put(tube(0.06, 0.06, 0.8, STEEL, 'shiny', 8), -0.66, 1.6, -1.2), put(box(1.6, 0.16, 0.16, STEEL), 0, 0.62, -1.72),
    )),
    hood: bake(group(put(box(1.4, 0.1, 1.06, paint), 0, 1.2, 1.08), put(box(0.3, 0.06, 1.08, trim), 0, 1.27, 1.08))),
    wheels: [{ mesh: put(drum(), 0, 0.56, 1.14), r: 0.56, turns: false }, ...[-0.92, 0.92].map((x) => ({ mesh: put(wheel(0.6, 0.44, trim), x, 0.6, -1), r: 0.6, turns: false }))], high: 0.66, wide: 1.28, deck: DECK,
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
  readonly gears: (Gear | null)[] = [null, null, null, null, null, null];
  private key = '';
  private worn: readonly number[] = [];
  private readonly paint: string;
  private readonly trim: string;
  /** Własne auto oglądane z kabiny. */
  inside = false;
  hooded = true;
  /** Bak, który widać dopiero, gdy odpadnie tył. */
  private readonly tank = fuelTank();

  constructor(art: Art, general: number, paint: string, trim: string) {
    this.paint = paint;
    this.trim = trim;
    this.driver = driverMesh(art, general);
    this.driver.position.set(0, 0.17, -0.42);
    this.helm = put(helm('#f4eee2'), 0, 1.5, 0.3, -0.5);
    this.helm.rotation.order = 'YXZ';
    this.root.add(this.body);
    this.body.add(this.turret, this.driver, this.helm, this.tank);
  }

  /** Składa auto z tych części. `parts` mówi, ile która jeszcze wytrzyma: zero to odpadła. */
  wear(car: readonly number[], parts: readonly number[]): void {
    const key = `${car.join()}|${parts.map((left) => Number(left > 0)).join()}|${this.inside}`;
    if (key === this.key) return;
    const chassis = this.key.split(',')[0] !== String(car[CHASSIS]);
    this.key = key;
    this.worn = [...car];
    if (chassis || !this.frame) {
      if (this.frame) this.body.remove(this.frame.shell, this.frame.hood, ...this.frame.wheels.map((w) => w.mesh));
      this.frame = FRAMES[car[CHASSIS]!]!(this.paint, this.trim);
      this.body.add(this.frame.shell, this.frame.hood, ...this.frame.wheels.map((w) => w.mesh));
    }
    for (const slot of [FRONT, ROOF, REAR, ENGINE, SIDES]) {
      const old = this.gears[slot];
      old?.root.removeFromParent();
      const now = parts[slot]! > 0 ? gearOf(slot, car[slot]!) : null;
      this.gears[slot] = now;
      if (!now) continue;
      const { high, wide, deck } = this.frame;
      // We własnym aucie silnik jest niższy, a broń z przodu wyżej, bo inaczej maska by ją zasłoniła.
      if (slot === ENGINE) {
        this.body.add(put(now.root, 0, ...deck));
        now.root.scale.y = this.inside ? 0.55 : 1;
      }
      else if (slot === SIDES) {
        this.body.add(now.root);
        now.root.scale.x = wide / 1.3;
      } else if (slot === FRONT) this.body.add(put(now.root, 0, high + (this.inside ? 0.36 : 0), 1.9));
      else if (slot === REAR) this.body.add(put(now.root, 0, high, -1.8));
      else {
        const tall = TALL.includes(car[ROOF]!);
        this.turret.add(put(now.root, this.inside ? SIDE.x - (tall ? 0.06 : 0) : 0, this.inside && tall ? -0.14 : 0, this.inside ? SIDE.z : 0));
        now.root.scale.setScalar(!this.inside ? 1 : tall ? 0.5 : 0.74);
      }
    }
    this.tank.visible = parts[REAR]! <= 0;
    this.tank.position.set(0, this.frame.high + 0.5, -1.86);
    this.turret.position.set(0, this.inside ? SIDE.y : TOP, this.inside ? EYE[2] : -0.34);
    this.driver.visible = !this.inside;
    this.helm.visible = this.inside;
  }

  get hood(): THREE.Group | null {
    return this.frame?.hood ?? null;
  }

  /** Koła, piła, kierownica i kierunek broni. `yaw` to kąt broni względem auta, a `punch`, `jaw` i `leap` mówią od zera do jedynki, jak daleko wyszła pięść, jak szeroko są szczypce i jak mocno pcha sprężyna. */
  move({ roll, steer, yaw, saw, gun, punch, jaw, leap, dt }: { roll: number; steer: number; yaw: number; saw: boolean; gun: boolean; punch: number; jaw: number; leap: number; dt: number }): void {
    for (const { mesh, r, turns } of this.frame?.wheels ?? []) {
      mesh.rotation.order = 'YXZ';
      mesh.rotation.x += roll / r;
      if (turns) mesh.rotation.y = -steer * 0.45;
    }
    this.helm.rotation.z = steer * 1.1;
    this.turret.rotation.y = yaw;
    for (const [slot, on] of [[FRONT, saw], [ROOF, gun]] as const) {
      const one = this.gears[slot];
      if (one?.spin && on) one.moves[0]!.rotation[one.spin] += dt * 26;
    }
    const sides = this.gears[SIDES];
    if (sides?.spin) sides.moves[0]!.rotation[sides.spin] += roll * 1.6;
    const [front, rear] = [this.gears[FRONT], this.gears[REAR]];
    if (front && this.worn[FRONT] === FIST) throwFist(front, punch);
    if (front && this.worn[FRONT] === CLAWS) openJaws(front, jaw);
    if (rear && this.worn[REAR] === SPRING) pushSpring(rear, leap);
    if (this.frame) this.frame.hood.visible = this.hooded;
    if (this.tank.visible) this.tank.scale.setScalar(1 + Math.max(0, Math.sin(performance.now() / 110)) * 0.09);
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

import type * as THREE from 'three';
import { bake, ball, box, group, limb, path, put, sign, slab, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';
import { VEHICLES } from '../data/parts.ts';
import { trackParts, wheelParts } from './parts.ts';

const { PI } = Math;
type Kind = (typeof VEHICLES)[number]['key'];
const both = (make: (s: number) => THREE.Object3D | THREE.Object3D[]): THREE.Object3D[] => [-1, 1].flatMap(make);

/** Przód z otwartą maską: skrzynia silnika, blok, koła pasowe i przewody. */
const nose = (paint: string, dark: string): THREE.Group => group(
  ...both((s) => [put(box(0.09, 0.46, 1.2, paint), s * 0.73, 0.76, 1.13), put(box(0.13, 0.05, 1.24, dark), s * 0.73, 1, 1.13), put(box(0.24, 0.56, 0.1, paint), s * 0.63, 0.75, 1.74), put(box(0.3, 0.09, 0.2, LOOK.steel, 'shiny'), s * 0.6, 0.42, 1.88)]),
  put(box(1.5, 0.12, 0.14, LOOK.steel, 'shiny'), 0, 0.42, 1.95), put(box(1.4, 0.06, 1.15, LOOK.dark), 0, 0.56, 1.12),
  // Silnik.
  put(box(0.78, 0.24, 0.62, LOOK.iron, 'shiny'), 0.12, 0.7, 1.2), ...[0, 1, 2].map((i) => put(tube(0.075, 0.075, 0.05, LOOK.steel, 'shiny', 10), -0.12 + i * 0.22, 0.83, 1.32)), put(box(0.5, 0.07, 0.12, LOOK.copper, 'shiny'), 0.1, 0.84, 1.44),
  put(tube(0.12, 0.12, 0.05, LOOK.steel, 'shiny', 14), -0.24, 0.84, 1.02, PI / 2 - 0.7), put(tube(0.09, 0.09, 0.05, LOOK.steel, 'shiny', 14), 0.18, 0.84, 1.02, PI / 2 - 0.7), put(box(0.42, 0.1, 0.3, LOOK.dark), -0.4, 0.7, 1.36),
  path([[-0.5, 0.75, 0.72], [-0.3, 0.92, 0.75], [0.1, 0.86, 0.76], [0.35, 0.9, 0.78], [0.55, 0.72, 0.72]], 0.025, LOOK.red), path([[0.5, 0.7, 1.55], [0.62, 0.86, 1.4], [0.6, 0.9, 1.15], [0.5, 0.8, 0.8]], 0.03, LOOK.dark),
  // Maska podniesiona na pręcie.
  put(group(put(box(1.52, 0.05, 1.16, paint), 0, 0, 0.58), put(box(1.3, 0.04, 0.94, dark), 0, -0.035, 0.6), ...[-0.3, 0, 0.3].map((x) => put(box(0.12, 0.03, 0.6, paint), x, 0.035, 0.62))), 0, 1.02, 0.52, -1.86),
  limb([-0.68, 1, 1.2], [-0.62, 1.86, 0.36], 0.018, LOOK.steel, 'shiny'),
);
const headlight = (x: number): THREE.Group => put(group(put(tube(0.2, 0.12, 0.2, LOOK.iron, 'shiny', 14), 0, 0, 0, PI / 2), put(tube(0.165, 0.165, 0.03, LOOK.lamp, 'glow', 14), 0, 0, 0.1, PI / 2)), x, 0.78, 1.84);
const radiator = (): THREE.Group => put(group(box(0.92, 0.6, 0.1, LOOK.iron), ...Array.from({ length: 9 }, (_, i) => put(box(0.03, 0.48, 0.14, LOOK.steel, 'shiny'), -0.36 + i * 0.09, 0, 0)), put(box(0.98, 0.07, 0.18, LOOK.brass, 'shiny'), 0, 0.3, 0)), 0, 0.72, 1.76);
const seat = (x: number, z: number): THREE.Group => put(group(box(0.6, 0.16, 0.5, LOOK.woodDark), put(box(0.6, 0.5, 0.12, LOOK.woodDark), 0, 0.28, -0.27, -0.12), put(box(0.5, 0.05, 0.4, '#96683f'), 0, 0.1, 0.02)), x, 0.72, z);
const wheel = (x: number, z: number): THREE.Group => put(wheelParts(), x, 0.42, z);

const BODIES: Record<Kind, (paint: string, dark: string) => THREE.Object3D[]> = {
  jeep: (paint, dark) => [
    nose(paint, dark), headlight(-0.6), headlight(0.6), wheel(-0.88, 1.15), wheel(-0.88, -1.15), wheel(0.88, -1.15),
    put(box(1.4, 0.14, 3.5, LOOK.dark), 0, 0.44, 0), put(box(1.56, 0.07, 2.3, dark), 0, 0.6, -0.66),
    ...both((s) => [put(box(0.08, 0.36, 2.24, paint), s * 0.77, 0.78, -0.66), put(box(0.12, 0.05, 2.28, dark), s * 0.77, 0.97, -0.66), put(box(0.34, 0.06, 0.96, paint), s * 0.88, 0.9, -1.15), put(box(0.34, 0.24, 0.06, paint), s * 0.88, 0.78, -0.68)]),
    put(box(1.6, 0.42, 0.08, paint), 0, 0.8, -1.8), put(box(1.5, 0.26, 0.14, dark), 0, 0.92, 0.46), ...[-0.5, -0.1, 0.35].map((x) => put(tube(0.07, 0.07, 0.03, LOOK.white, 'matte', 12), x, 0.96, 0.38, PI / 2)),
    // Rama szyby, bak w kanistrze i łopata.
    ...both((s) => limb([s * 0.74, 1, 0.42], [s * 0.7, 1.56, 0.28], 0.03, dark)), limb([-0.7, 1.56, 0.28], [0.7, 1.56, 0.28], 0.03, dark), seat(-0.4, -0.42), seat(0.4, -0.42),
    put(group(box(0.36, 0.46, 0.18, LOOK.red), put(box(0.12, 0.06, 0.1, LOOK.dark), 0.06, 0.26, 0), limb([-0.12, -0.16, 0.1], [0.12, 0.16, 0.1], 0.02, '#e8606a'), limb([0.12, -0.16, 0.1], [-0.12, 0.16, 0.1], 0.02, '#e8606a')), 0.42, 0.9, -1.42, 0, 0.1),
    limb([0.84, 0.86, -0.5], [0.84, 0.86, 0.42], 0.022, LOOK.wood), limb([-0.95, 0.34, -0.55], [-0.6, 0.4, -0.4], 0.04, LOOK.iron),
  ],
  kitchen: (paint, dark) => [
    nose(paint, dark), headlight(0.55), put(tube(0.05, 0.05, 0.1, LOOK.dark, 'matte', 8), -0.55, 0.78, 1.76, PI / 2), radiator(), wheel(0.88, 1.15), wheel(-0.88, -1.15), wheel(0.88, -1.15),
    put(box(1.4, 0.14, 3.5, LOOK.dark), 0, 0.44, 0), put(box(1.56, 0.07, 0.95, dark), 0, 0.6, 0.02), put(box(1.5, 0.26, 0.14, dark), 0, 0.92, 0.46),
    put(group(put(tube(0.23, 0.23, 0.05, LOOK.dark, 'matte', 16), 0, 0, 0), limb([0, 0, 0], [0, -0.3, 0], 0.025, LOOK.iron)), -0.4, 1.12, 0.22, -0.75), put(box(1.4, 0.16, 0.42, LOOK.woodDark), 0, 0.74, -0.08),
    // Piec z kotłem, paleniskiem i półką.
    put(box(1.58, 0.72, 1.46, paint), 0, 0.9, -1.08), put(box(1.66, 0.07, 1.54, LOOK.iron, 'shiny'), 0, 1.27, -1.08), put(tube(0.47, 0.47, 0.05, LOOK.steel, 'shiny', 20), -0.25, 1.3, -0.75), put(tube(0.41, 0.41, 0.03, LOOK.soup, 'matte', 20), -0.25, 1.32, -0.75), ...[[-0.4, -0.65], [-0.12, -0.9], [-0.1, -0.6], [-0.42, -0.92]].map(([x, z]) => put(ball(0.045, '#d9c66a'), x!, 1.335, z!)),
    put(tube(0.15, 0.17, 0.1, LOOK.iron, 'matte', 12), 0.55, 1.33, -1.25), put(box(0.5, 0.3, 0.05, LOOK.dark), -0.3, 0.82, -1.83), put(box(0.4, 0.2, 0.05, LOOK.ember, 'glow'), -0.3, 0.8, -1.845), ...[-0.13, 0, 0.13].map((x) => put(box(0.03, 0.24, 0.06, LOOK.dark), -0.3 + x, 0.82, -1.85)),
    limb([0.92, 1.5, -0.75], [0.92, 1.5, 0.1], 0.02, LOOK.steel, 'shiny'), ...[-0.72, 0.08].map((z) => limb([0.8, 1.25, z], [0.92, 1.5, z], 0.018, LOOK.steel, 'shiny')), put(tube(0.17, 0.13, 0.2, LOOK.copper, 'shiny', 14), 0.42, 1.4, -0.62), put(box(0.06, 0.24, 0.24, dark), -0.82, 0.72, -1.3),
    put(sign(0.86, 0.3, LOOK.white, LOOK.red, [['GROCHÓWKA', 0.5]]), 0.8, 0.95, -0.9, 0, PI / 2), put(sign(0.86, 0.3, LOOK.white, LOOK.red, [['GROCHÓWKA', 0.5]]), -0.8, 1, -0.75, 0, -PI / 2),
  ],
  tank: (paint, dark) => [
    put(box(1.36, 0.46, 3.3, dark), 0, 0.55, 0), put(box(1.9, 0.1, 3.3, paint), 0, 0.9, 0), put(box(1.4, 0.5, 0.1, paint), 0, 0.66, 1.68, -0.5),
    // Koła po obu stronach i jedna gąsienica. Druga jest częścią.
    ...both((s) => [...[-1.05, -0.52, 0, 0.52, 1.05].map((z) => put(group(put(tube(0.25, 0.25, 0.24, LOOK.iron, 'matte', 14), 0, 0, 0, 0, 0, PI / 2), put(tube(0.13, 0.13, 0.27, paint, 'matte', 10), 0, 0, 0, 0, 0, PI / 2)), s * 0.9, 0.31, z)), ...[-1.38, 1.38].map((z) => put(tube(0.2, 0.2, 0.22, LOOK.steel, 'shiny', 8), s * 0.9, 0.48, z, 0, 0, PI / 2)), put(box(0.36, 0.05, 3.2, paint), s * 0.92, 0.95, 0)]),
    put(trackParts(3.35, 0.78, 0.32), 0.92, 0.45, 0), put(box(0.08, 0.3, 0.7, dark), 0.94, 0.78, 0.35),
    // Wieża z dziurą na właz i gniazdem lufy.
    put(slab((s) => { s.moveTo(-0.55, 0.62); s.lineTo(0.55, 0.62); s.lineTo(0.76, 0); s.lineTo(0.52, -0.7); s.lineTo(-0.52, -0.7); s.lineTo(-0.76, 0); }, 0.42, 0.05, paint), 0, 1.2, -0.25, PI / 2), put(box(0.46, 0.34, 0.24, dark), 0, 1.24, 0.42), put(tube(0.13, 0.13, 0.06, '#15131c', 'matte', 12), 0, 1.28, 0.54, PI / 2),
    put(tube(0.33, 0.33, 0.04, '#15131c', 'matte', 16), 0.35, 1.47, -0.35), put(tube(0.38, 0.38, 0.03, dark, 'matte', 16), 0.35, 1.465, -0.35), put(box(0.5, 0.08, 0.36, dark), -0.62, 1.02, -0.65), put(box(0.16, 0.14, 0.2, dark), -0.32, 1.5, -0.1),
    // Otwarty silnik z tyłu i fotel kierowcy z przodu.
    put(box(1.2, 0.03, 0.62, '#1c1a22'), 0, 0.955, -1.45), put(box(0.98, 0.1, 0.4, LOOK.iron, 'shiny'), 0, 0.95, -1.5), ...[-0.1, 0.12].map((x) => put(tube(0.075, 0.075, 0.05, LOOK.steel, 'shiny', 10), x, 1.02, -1.48)), put(group(box(1.24, 0.05, 0.6, paint), ...[-0.4, -0.2, 0, 0.2, 0.4].map((x) => put(box(0.06, 0.03, 0.46, dark), x, 0.03, 0))), 0, 1.2, -1.08, 1.25),
    put(tube(0.3, 0.3, 0.04, '#1c1a22', 'matte', 14), 0.45, 0.955, 1.3), limb([0.55, 0.9, 1.42], [0.55, 0.96, 1.52], 0.03, LOOK.iron), put(tube(0.3, 0.3, 0.05, paint, 'matte', 14), 0.45, 1.16, 0.98, -1.2), put(group(put(tube(0.13, 0.09, 0.16, LOOK.iron, 'shiny', 12), 0, 0, 0, PI / 2), put(tube(0.1, 0.1, 0.02, LOOK.lamp, 'glow', 12), 0, 0, 0.09, PI / 2)), -0.55, 1.04, 1.5),
  ],
};

/** Pojazd w kolorach generała, bez części, które można z niego wyjąć. */
export function carModel(vehicle: number, paint: string): THREE.Group {
  const shade = `#${paint.slice(1).match(/../g)!.map((c) => Math.round(parseInt(c, 16) * 0.62).toString(16).padStart(2, '0')).join('')}`;
  return bake(group(...BODIES[VEHICLES[vehicle]!.key](paint, shade)), { vary: 0.045, grounded: true });
}

/** Korba z przodu. */
export const crankModel = (): THREE.Group => bake(group(put(tube(0.05, 0.05, 0.14, LOOK.steel, 'shiny', 8), 0, 0, 0.05, PI / 2), limb([0, 0, 0.12], [0, 0.26, 0.12], 0.03, LOOK.steel, 'shiny'), limb([0, 0.26, 0.12], [0, 0.26, 0.32], 0.038, LOOK.red, 'shiny')));

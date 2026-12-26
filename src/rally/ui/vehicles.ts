import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Models } from '../../ui/figure.ts';
import { bake, ball, box, group, lathe, limb, part, path, put, tube } from '../../ui/kit.ts';
import { HEAD_TOP } from '../../ui/model.ts';
import { LOOK } from '../data/look.ts';
import type { VehicleKey } from '../data/vehicles.ts';

/** Przód każdego pojazdu patrzy w stronę +z, a koła stoją na wysokości 0. */
export type VehicleModel = {
  /** Kadłub. Buja się na zawieszeniu. */
  body: THREE.Mesh;
  /** Osie z kołami, od przodu: środek i to, czy skręca. `at` mówi, gdzie na osi są koła, a `keep` buduje ją tylko z niektórymi. */
  axles: { mesh: THREE.Mesh; z: number; r: number; turns: boolean; at: readonly number[]; keep(at: readonly number[]): THREE.Mesh }[];
  /** Gąsienice zamiast kół, lewa i prawa. Bez nich widać gołe rolki. `track` to gąsienica rozwinięta na drodze. */
  belts?: { pair: readonly [THREE.Mesh, THREE.Mesh]; track(): THREE.Mesh };
  /** Gdzie siedzi generał, to znaczy gdzie miałby stopy. */
  seat: readonly [x: number, y: number, z: number];
  /** Broń na obrotnicy. Kręci się za celownikiem, a `at` to jej oś. W czołgu kręci się razem z generałem. */
  turret: { mesh: THREE.Mesh; at: readonly [x: number, y: number, z: number]; crewed?: true };
  /** Skąd leci to, co pojazd wystrzeliwuje. Liczone od osi broni, gdy celuje do przodu. */
  muzzle: readonly [x: number, y: number, z: number];
  /** Skąd dymi. */
  exhaust: readonly [x: number, y: number, z: number];
};

const { dark, steel, red, white, gold } = LOOK;
const TYRE = '#26232b';
const GLASS = '#bcd6de';

const only = (root: THREE.Object3D): THREE.Mesh => bake(root, { only: 'matte', vary: 0.045 }).children[0] as THREE.Mesh;

/** Oś z dwoma kołami. Na kołpaku są śruby, żeby było widać, że się kręci. */
function axle(r: number, wide: number, at: readonly number[], hub: string): THREE.Mesh {
  const root = group();
  for (const x of at) {
    const wheel = group(put(tube(r, r, wide, TYRE, 'matte', 12), 0, 0, 0, 0, 0, Math.PI / 2), put(tube(r * 0.55, r * 0.55, wide + 0.06, hub, 'matte', 8), 0, 0, 0, 0, 0, Math.PI / 2));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      wheel.add(put(box(wide + 0.1, 0.09, 0.09, i ? dark : white), 0, Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38), put(box(wide + 0.03, r * 0.2, r * 0.34, '#3a3641'), 0, Math.cos(a) * r * 0.93, Math.sin(a) * r * 0.93, -a));
    }
    root.add(put(wheel, x, 0, 0));
  }
  return only(root);
}

/** Każdą bryłę buduje raz, a potem oddaje jej kopię. */
function once(build: (at: readonly number[]) => THREE.Mesh): (at?: readonly number[]) => THREE.Mesh {
  const made = new Map<string, THREE.Mesh>();
  return (at = []) => {
    const key = at.join();
    if (!made.has(key)) made.set(key, build(at));
    return made.get(key)!.clone();
  };
}
const shaft = (r: number, wide: number, at: readonly number[], hub: string, z: number, turns: boolean): VehicleModel['axles'][number] => ({ mesh: axle(r, wide, at, hub), z, r, turns, at, keep: once((some) => axle(r, wide, some, hub)) });

/** Biało-czerwona szachownica. */
const badge = (size: number) => group(
  put(box(size, size, 0.03, white), 0, 0, 0),
  put(box(size * 0.42, size * 0.42, 0.05, red), size * 0.22, size * 0.22, 0),
  put(box(size * 0.42, size * 0.42, 0.05, red), -size * 0.22, -size * 0.22, 0),
);
const lamp = (x: number, y: number, z: number) => group(put(tube(0.17, 0.17, 0.12, dark, 'matte', 10), x, y, z, Math.PI / 2), put(tube(0.13, 0.13, 0.14, '#fff1c4', 'matte', 10), x, y, z + 0.02, Math.PI / 2));
const fender = (x: number, y: number, z: number, long: number, color: string) => group(put(box(0.5, 0.09, long, color), x, y, z), put(box(0.5, 0.09, 0.34, color), x, y - 0.1, z + long / 2 + 0.1, 0.65), put(box(0.5, 0.09, 0.34, color), x, y - 0.1, z - long / 2 - 0.1, -0.65));

const BUILD: Record<VehicleKey, (paint: string, trim: string) => VehicleModel> = {
  jeep: (paint, trim) => {
    const body = group(
      put(box(1.5, 0.42, 3.2, paint), 0, 0.78, 0),
      put(box(1.36, 0.3, 1.15, paint), 0, 1.1, 1.0),
      put(box(1.4, 0.5, 0.1, dark), 0, 0.95, 1.62),
      ...[-0.45, -0.15, 0.15, 0.45].map((x) => put(box(0.12, 0.38, 0.06, white), x, 0.96, 1.68)),
      put(box(1.62, 0.16, 0.16, steel), 0, 0.62, 1.78),
      put(box(1.62, 0.16, 0.16, steel), 0, 0.62, -1.68),
      put(box(0.1, 0.34, 1.5, paint), 0.7, 1.12, -0.7), put(box(0.1, 0.34, 1.5, paint), -0.7, 1.12, -0.7), put(box(1.5, 0.5, 0.12, paint), 0, 1.14, -1.5),
      // Rama szyby. Samej szyby nie ma, bo generał by się o nią rozbił.
      limb([-0.68, 1.2, 0.42], [-0.68, 1.72, 0.3], 0.045, dark), limb([0.68, 1.2, 0.42], [0.68, 1.72, 0.3], 0.045, dark), limb([-0.68, 1.72, 0.3], [0.68, 1.72, 0.3], 0.045, dark),
      fender(0.86, 1.0, 1.02, 0.7, trim), fender(-0.86, 1.0, 1.02, 0.7, trim), fender(0.86, 1.0, -1.02, 0.7, trim), fender(-0.86, 1.0, -1.02, 0.7, trim),
      lamp(0.52, 1.24, 1.6), lamp(-0.52, 1.24, 1.6),
      put(badge(0.34), 0.79, 0.86, 0, 0, Math.PI / 2), put(badge(0.34), -0.79, 0.86, 0, 0, -Math.PI / 2),
      put(tube(0.4, 0.4, 0.24, TYRE, 'matte', 12), 0, 1.22, -1.7, Math.PI / 2), put(tube(0.2, 0.2, 0.27, trim, 'matte', 8), 0, 1.22, -1.7, Math.PI / 2),
      put(tube(0.3, 0.34, 0.1, dark, 'matte', 10), 0, 1.28, 1.15),
    );
    // Karabinek na masce. Lufa jest krótka, żeby przy strzale za siebie nie sięgała generała.
    const gun = group(
      limb([0, 0, 0], [0, 0.36, 0], 0.08, dark), put(box(0.24, 0.26, 0.6, steel), 0, 0.42, -0.02), put(tube(0.075, 0.075, 0.6, dark, 'matte', 8), 0, 0.44, 0.55, Math.PI / 2), put(tube(0.12, 0.12, 0.2, dark, 'matte', 8), 0, 0.44, 0.84, Math.PI / 2),
      put(box(0.3, 0.26, 0.26, '#6b7a3f'), 0.27, 0.36, 0), put(box(0.12, 0.05, 0.3, trim), 0, 0.57, -0.05),
    );
    const r = 0.44;
    return { body: only(body), axles: [shaft(r, 0.32, [-0.86, 0.86], trim, 1.02, true), shaft(r, 0.32, [-0.86, 0.86], trim, -1.02, false)], seat: [0, 0.42, -0.45], turret: { mesh: only(gun), at: [0, 1.28, 1.15] }, muzzle: [0, 0.44, 0.98], exhaust: [0.6, 0.5, -1.75] };
  },

  tow: (paint, trim) => {
    const body = group(
      put(box(1.5, 0.3, 3.7, dark), 0, 0.72, 0),
      put(box(1.6, 0.75, 1.0, paint), 0, 1.2, 1.25), put(box(1.3, 0.5, 0.1, dark), 0, 1.16, 1.78), ...[-0.4, -0.13, 0.13, 0.4].map((x) => put(box(0.1, 0.42, 0.06, steel), x, 1.16, 1.83)),
      put(box(1.7, 0.55, 1.05, paint), 0, 1.12, 0.25), put(box(1.7, 0.4, 0.1, GLASS), 0, 1.72, 0.76, -0.2), limb([-0.82, 1.4, 0.76], [-0.82, 1.98, 0.66], 0.05, trim), limb([0.82, 1.4, 0.76], [0.82, 1.98, 0.66], 0.05, trim),
      put(box(1.75, 0.2, 0.2, trim), 0, 0.7, 1.95), lamp(0.55, 1.36, 1.8), lamp(-0.55, 1.36, 1.8),
      put(box(1.7, 0.12, 1.6, '#8a6848'), 0, 0.96, -1.05),
      put(tube(0.56, 0.6, 0.12, dark, 'matte', 14), 0, 1.06, -1.1),
      put(badge(0.38), 0.87, 1.14, 0.25, 0, Math.PI / 2), put(badge(0.38), -0.87, 1.14, 0.25, 0, -Math.PI / 2),
      fender(0.9, 1.1, 1.2, 0.75, trim), fender(-0.9, 1.1, 1.2, 0.75, trim),
    );
    // Dźwig na obrotnicy. Stoi stromo, więc przechodzi nad głową generała.
    const crane = group(
      put(tube(0.44, 0.5, 0.14, trim, 'matte', 12), 0, 0.06, 0),
      ...[-0.36, 0.36].flatMap((x) => [limb([x, 0.1, -0.4], [x * 0.35, 2.15, 0.95], 0.08, gold), limb([x, 0.1, 0.25], [x * 0.55, 1.5, 0.52], 0.06, gold)]),
      ...[0.25, 0.5, 0.75].map((k) => limb([-0.36 + 0.24 * k, 0.1 + 2.05 * k, -0.4 + 1.35 * k], [0.36 - 0.24 * k, 0.1 + 2.05 * k, -0.4 + 1.35 * k], 0.05, dark)),
      put(tube(0.2, 0.2, 0.36, dark, 'matte', 10), 0, 2.15, 0.98, 0, 0, Math.PI / 2),
      limb([0, 2.05, 1.1], [0, 1.85, 1.3], 0.04, dark), path([[0, 1.85, 1.3], [0.02, 1.64, 1.38], [0.16, 1.52, 1.32], [0.24, 1.64, 1.18]], 0.08, steel, 'matte', 8),
      put(tube(0.27, 0.27, 0.62, '#5b4a3a', 'matte', 12), 0, 0.42, -0.42, 0, 0, Math.PI / 2), put(tube(0.33, 0.33, 0.08, trim, 'matte', 12), 0.35, 0.42, -0.42, 0, 0, Math.PI / 2), put(tube(0.33, 0.33, 0.08, trim, 'matte', 12), -0.35, 0.42, -0.42, 0, 0, Math.PI / 2),
    );
    const r = 0.5;
    return { body: only(body), axles: [shaft(r, 0.34, [-0.9, 0.9], gold, 1.2, true), shaft(r, 0.44, [-0.88, 0.88], gold, -1.15, false)], seat: [0, 0.72, 0.1], turret: { mesh: only(crane), at: [0, 1.1, -1.1] }, muzzle: [0, 1.75, 1.35], exhaust: [0.75, 1.0, -0.3] };
  },

  launcher: (paint, trim) => {
    const rack = group(put(box(1.5, 0.1, 2.1, steel), 0, 0, 0));
    for (const x of [-0.5, 0, 0.5]) for (const y of [0.22, 0.6]) {
      rack.add(put(tube(0.17, 0.17, 1.8, y > 0.5 ? '#6b7a3f' : '#5d6b38', 'matte', 8), x, y, 0.05, Math.PI / 2), put(tube(0.0, 0.17, 0.42, red, 'matte', 8), x, y, 1.15, Math.PI / 2), put(box(0.42, 0.05, 0.3, white), x, y, -0.75), put(box(0.05, 0.42, 0.3, white), x, y, -0.75));
    }
    const body = group(
      put(box(1.5, 0.3, 3.8, dark), 0, 0.74, 0),
      put(box(1.6, 0.6, 0.95, paint), 0, 1.15, 1.4), put(box(1.35, 0.42, 0.08, dark), 0, 1.14, 1.89), lamp(0.55, 1.42, 1.88), lamp(-0.55, 1.42, 1.88),
      put(box(1.72, 0.5, 1.05, paint), 0, 1.1, 0.45), limb([-0.8, 1.35, 0.95], [-0.8, 1.8, 0.88], 0.045, trim), limb([0.8, 1.35, 0.95], [0.8, 1.8, 0.88], 0.045, trim), limb([-0.8, 1.8, 0.88], [0.8, 1.8, 0.88], 0.045, trim),
      put(box(1.78, 0.18, 0.18, trim), 0, 0.72, 2.0), put(box(1.6, 0.14, 1.9, paint), 0, 0.98, -1.05),
      put(tube(0.6, 0.64, 0.12, dark, 'matte', 14), 0, 1.08, -1.0),
      put(badge(0.36), 0.88, 1.12, 0.45, 0, Math.PI / 2), put(badge(0.36), -0.88, 1.12, 0.45, 0, -Math.PI / 2),
      fender(0.9, 1.12, 1.25, 0.75, trim), fender(-0.9, 1.12, 1.25, 0.75, trim),
    );
    const stand = group(
      put(tube(0.48, 0.52, 0.12, trim, 'matte', 12), 0, 0.05, 0),
      ...[-0.5, 0.5].flatMap((x) => [limb([x * 0.7, 0.1, -0.35], [x, 0.4, -0.55], 0.07, dark), limb([x * 0.7, 0.1, 0.25], [x, 0.95, 0.45], 0.07, dark)]),
      put(rack, 0, 0.74, 0.05, -0.38),
    );
    const r = 0.48;
    return { body: only(body), axles: [shaft(r, 0.34, [-0.9, 0.9], trim, 1.25, true), shaft(r, 0.44, [-0.88, 0.88], trim, -0.75, false), shaft(r, 0.44, [-0.88, 0.88], trim, -1.65, false)], seat: [0, 0.66, 0.35], turret: { mesh: only(stand), at: [0, 1.12, -1.0] }, muzzle: [0, 1.45, 1.2], exhaust: [0.8, 0.6, -1.9] };
  },

  bike: (paint, trim) => {
    const x = 0.42;
    const body = group(
      limb([x, 0.62, -0.95], [x, 0.95, 0.35], 0.09, dark), limb([x, 0.95, 0.35], [x, 0.5, 1.15], 0.07, steel), limb([x, 0.95, 0.35], [x, 1.42, 0.2], 0.06, steel),
      put(ball(0.34, paint, 'matte', [0.75, 0.72, 1.35]), x, 1.02, 0.08), put(box(0.42, 0.14, 0.7, '#5b3a2a'), x, 1.02, -0.6), put(box(0.32, 0.36, 0.46, steel), x, 0.56, 0),
      limb([x - 0.42, 1.46, 0.12], [x + 0.42, 1.46, 0.12], 0.05, dark), put(ball(0.09, trim), x - 0.42, 1.46, 0.12), put(ball(0.09, trim), x + 0.42, 1.46, 0.12), lamp(x, 1.22, 0.66),
      put(box(0.34, 0.07, 0.8, trim), x, 0.98, 1.1, 0.25), put(box(0.34, 0.07, 0.8, trim), x, 0.98, -1.15, -0.2),
      limb([x + 0.24, 0.42, -0.2], [x + 0.24, 0.5, -1.5], 0.08, steel),
      // Kosz z workiem kartofli
      put(lathe([[0.0, -0.95], [0.26, -0.78], [0.42, -0.2], [0.42, 0.35], [0.3, 0.85], [0.0, 1.15]], paint, 'matte', 10), -0.55, 0.72, 0.1, Math.PI / 2),
      put(tube(0.34, 0.34, 0.06, dark, 'matte', 10), -0.55, 1.08, 0.22), put(ball(0.31, '#b59a6a', 'matte', [1, 1.05, 0.9]), -0.55, 1.12, -0.5), put(tube(0.1, 0.16, 0.16, '#a08757', 'matte', 8), -0.55, 1.46, -0.5),
      ...[[-0.45, 1.54, -0.43], [-0.62, 1.52, -0.54], [-0.53, 1.6, -0.56]].map(([a, b, c]) => put(ball(0.1, '#c89a55', 'matte', [1.15, 0.9, 1]), a!, b!, c!)),
      put(badge(0.3), -0.55, 0.86, 0.95, -0.7), limb([-0.3, 0.55, 0.3], [x, 0.6, 0.3], 0.05, dark), limb([-0.3, 0.55, -0.4], [x, 0.6, -0.4], 0.05, dark),
      put(box(0.32, 0.07, 0.75, trim), -1.02, 0.86, -0.1),
    );
    // Działo na kartofle: rura, zbiornik na sprężone powietrze i kartofel w lufie.
    const mortar = group(
      limb([0, 0, 0], [0, 0.34, 0], 0.09, dark), put(tube(0.15, 0.13, 0.95, steel, 'matte', 10), 0, 0.5, 0.3, Math.PI / 2 - 0.22), put(tube(0.19, 0.19, 0.14, trim, 'matte', 10), 0, 0.6, 0.74, Math.PI / 2 - 0.22),
      put(ball(0.12, '#c89a55', 'matte', [1, 0.9, 1.25]), 0, 0.63, 0.84), put(tube(0.17, 0.17, 0.5, red, 'matte', 10), 0, 0.28, -0.14, 0, 0, Math.PI / 2),
    );
    const r = 0.46;
    return { body: only(body), axles: [shaft(r, 0.2, [x], paint, 1.12, true), shaft(r, 0.24, [x], paint, -1.05, false), shaft(0.38, 0.2, [-1.02], paint, -0.1, false)], seat: [x, 0.5, -0.55], turret: { mesh: only(mortar), at: [-0.55, 1.08, 0.22] }, muzzle: [0, 0.64, 0.95], exhaust: [x + 0.24, 0.5, -1.55] };
  },

  kitchen: (paint, trim) => {
    const body = group(
      put(box(1.5, 0.32, 3.5, dark), 0, 0.72, 0),
      put(box(1.55, 0.62, 0.95, paint), 0, 1.12, 1.2), put(box(1.3, 0.4, 0.08, dark), 0, 1.08, 1.7), lamp(0.5, 1.36, 1.68), lamp(-0.5, 1.36, 1.68), put(box(1.7, 0.18, 0.18, trim), 0, 0.7, 1.8),
      put(box(1.65, 0.5, 0.95, paint), 0, 1.06, 0.3), limb([-0.78, 1.3, 0.76], [-0.78, 1.72, 0.7], 0.045, trim), limb([0.78, 1.3, 0.76], [0.78, 1.72, 0.7], 0.045, trim), limb([-0.78, 1.72, 0.7], [0.78, 1.72, 0.7], 0.045, trim),
      // Kocioł, palenisko i komin z daszkiem
      put(box(1.45, 0.45, 1.35, '#3f3a42'), 0, 1.06, -0.98), put(box(0.5, 0.24, 0.06, '#ff8a2a'), 0, 1.04, -1.67),
      put(lathe([[0.0, -0.35], [0.5, -0.25], [0.68, 0.1], [0.68, 0.5], [0.76, 0.54], [0.76, 0.62], [0.62, 0.62], [0.6, 0.5], [0, 0.5]], steel, 'matte', 14), 0, 1.45, -0.98), put(tube(0.61, 0.61, 0.06, LOOK.soup, 'matte', 14), 0, 1.99, -0.98),
      ...[[0.2, -0.8], [-0.25, -1.1], [0.05, -1.25], [-0.3, -0.75], [0.35, -1.1]].map(([a, b]) => put(ball(0.08, LOOK.pea), a!, 2.03, b!)),
      put(tube(0.11, 0.13, 1.5, dark, 'matte', 8), -0.6, 1.95, -1.5), put(tube(0.02, 0.24, 0.16, dark, 'matte', 8), -0.6, 2.82, -1.5),
      put(tube(0.09, 0.09, 0.5, steel, 'matte', 8), 0.3, 0.95, -1.85, 1.0),
      put(badge(0.36), 0.84, 1.06, 0.3, 0, Math.PI / 2), put(badge(0.36), -0.84, 1.06, 0.3, 0, -Math.PI / 2),
      fender(0.88, 1.08, 1.15, 0.72, trim), fender(-0.88, 1.08, 1.15, 0.72, trim), fender(0.88, 1.08, -1.0, 0.72, trim), fender(-0.88, 1.08, -1.0, 0.72, trim),
    );
    // Chochla wielka jak wiosło. Obraca się w kotle i rzuca grochówką tam, gdzie celownik.
    const ladle = group(
      put(tube(0.1, 0.1, 0.3, dark, 'matte', 8), 0, 0.05, 0), limb([0, 0.05, -0.35], [0, 0.72, 0.95], 0.06, '#94714d'), put(ball(0.09, gold), 0, 0.03, -0.38),
      put(lathe([[0, -0.2], [0.17, -0.15], [0.27, 0], [0.3, 0.1], [0.25, 0.1], [0.22, 0.02], [0, 0.02]], steel, 'matte', 12), 0, 0.84, 1.12), put(tube(0.24, 0.24, 0.05, LOOK.soup, 'matte', 12), 0, 0.92, 1.12), put(ball(0.08, LOOK.pea), 0.08, 0.96, 1.16), put(ball(0.08, LOOK.pea), -0.09, 0.96, 1.06),
    );
    const r = 0.46;
    return { body: only(body), axles: [shaft(r, 0.32, [-0.88, 0.88], trim, 1.15, true), shaft(r, 0.32, [-0.88, 0.88], trim, -1.0, false)], seat: [0, 0.6, 0.2], turret: { mesh: only(ladle), at: [0, 2.0, -0.98] }, muzzle: [0, 0.95, 1.15], exhaust: [-0.6, 2.95, -1.5] };
  },

  tank: (paint, trim) => {
    const belt = (x: number) => {
      const root = group(put(box(0.5, 0.16, 2.7, TYRE), 0, 0.74, 0), put(box(0.5, 0.16, 2.7, TYRE), 0, 0.2, 0), put(tube(0.37, 0.37, 0.5, TYRE, 'matte', 12), 0, 0.48, 1.35, 0, 0, Math.PI / 2), put(tube(0.37, 0.37, 0.5, TYRE, 'matte', 12), 0, 0.48, -1.35, 0, 0, Math.PI / 2), put(box(0.36, 0.5, 2.7, TYRE), 0, 0.47, 0));
      for (let i = 0; i < 9; i++) root.add(put(box(0.58, 0.08, 0.14, '#4a4652'), 0, 0.84, -1.3 + i * 0.325), put(box(0.58, 0.08, 0.14, '#4a4652'), 0, 0.13, -1.3 + i * 0.325));
      return only(put(root, x, 0, 0));
    };
    // Rolki siedzą w kadłubie, więc zostają, gdy gąsienica spadnie.
    const rollers = (x: number) => group(
      ...[-1.05, -0.35, 0.35, 1.05].flatMap((z) => [put(tube(0.27, 0.27, 0.6, steel, 'matte', 10), x, 0.44, z, 0, 0, Math.PI / 2), put(tube(0.1, 0.1, 0.66, dark, 'matte', 6), x, 0.44, z, 0, 0, Math.PI / 2)]),
      ...[-1.35, 1.35].map((z) => put(tube(0.2, 0.2, 0.62, steel, 'matte', 8), x, 0.52, z, 0, 0, Math.PI / 2)),
      put(box(0.16, 0.2, 2.8, dark), x * 0.92, 0.5, 0),
    );
    const laid = () => {
      const root = group();
      for (let i = 0; i < 19; i++) root.add(put(box(0.56, 0.07, 0.31, TYRE), Math.sin(i * 0.5) * 0.12, 0.03 + (i % 3) * 0.012, 0.17 + i * 0.34, 0, Math.cos(i * 0.5) * 0.17), put(box(0.6, 0.09, 0.12, '#4a4652'), Math.sin(i * 0.5) * 0.12, 0.05 + (i % 3) * 0.012, 0.17 + i * 0.34, 0, Math.cos(i * 0.5) * 0.17));
      return only(root);
    };
    const plough = group();
    for (let i = 0; i < 6; i++) plough.add(put(box(0.38, 0.72, 0.16, i % 2 ? white : red), -0.95 + i * 0.38, 0, 0));
    const body = group(
      rollers(0.88), rollers(-0.88),
      put(box(1.5, 0.55, 3.0, paint), 0, 0.88, -0.05), put(box(1.5, 0.12, 1.0, paint), 0, 1.08, 1.42, 0.5), put(box(2.3, 0.1, 2.9, trim), 0, 1.0, -0.05),
      put(plough, 0, 0.62, 2.0, -0.28), limb([-0.6, 0.7, 1.4], [-0.6, 0.6, 1.95], 0.09, dark), limb([0.6, 0.7, 1.4], [0.6, 0.6, 1.95], 0.09, dark),
      put(tube(0.24, 0.24, 1.3, '#6b7a3f', 'matte', 10), 0, 1.24, -1.65, 0, 0, Math.PI / 2), put(box(0.12, 0.3, 0.3, dark), 0.8, 1.1, -1.55), put(box(0.12, 0.3, 0.3, dark), -0.8, 1.1, -1.55),
    );
    const tower = group(
      put(lathe([[0.98, 0], [0.92, 0.4], [0.7, 0.62], [0.5, 0.64], [0.5, 0.5], [0, 0.5]], paint, 'matte', 10), 0, 0, 0), put(tube(0.62, 0.62, 0.1, trim, 'matte', 12), 0, 0.66, 0),
      put(tube(0.15, 0.18, 1.6, paint, 'matte', 8), 0, 0.34, 1.6, Math.PI / 2), put(tube(0.23, 0.23, 0.3, dark, 'matte', 8), 0, 0.34, 2.4, Math.PI / 2),
      put(badge(0.42), 0.93, 0.28, 0, 0, Math.PI / 2), put(badge(0.42), -0.93, 0.28, 0, 0, -Math.PI / 2),
    );
    return { body: only(body), axles: [], belts: { pair: [belt(0.88), belt(-0.88)], track: once(laid) }, seat: [0, 0.98, -0.3], turret: { mesh: only(tower), at: [0, 1.1, -0.3], crewed: true }, muzzle: [0, 0.34, 2.6], exhaust: [0.8, 1.2, -1.75] };
  },
};

/** Skąd odpada ta część i co z nią odlatuje. Po lewej jest dodatnie x, bo przód patrzy w stronę +z. Motocykl gubi przednie koło albo koło kosza. */
export function cornerOf(model: VehicleModel, vehicle: VehicleKey, part: number): { x: number; z: number; r: number; axle: number } {
  if (model.belts) return { x: part ? -0.88 : 0.88, z: 0, r: 0.3, axle: -1 };
  const axle = vehicle === 'bike' ? (part ? 2 : 0) : part < 2 ? 0 : model.axles.length - 1;
  const { at, z, r } = model.axles[axle]!;
  return { x: at.length < 2 ? at[0]! : at[part % 2 ? 0 : 1]!, z, r, axle };
}

export const vehicleModel = (key: VehicleKey, paint: string, trim: string): VehicleModel => BUILD[key](paint, trim);

/** Kierowca od pasa w górę, z czapką, w jednej bryle. Reszta i tak siedzi w kabinie. */
export function driverMesh(art: Models, general: number): THREE.Mesh {
  const source = art.generals[general]!;
  const hidden: THREE.Object3D[] = [source.armed, source.empty];
  const pieces: THREE.BufferGeometry[] = [];
  let material: THREE.Material | null = null;
  const take = (object: THREE.Object3D, base: THREE.Matrix4) => {
    if (hidden.includes(object)) return;
    object.updateMatrix();
    const at = base.clone().multiply(object.matrix);
    if (object instanceof THREE.Mesh) {
      const geometry = object.geometry as THREE.BufferGeometry;
      if (geometry.getAttribute('color')) {
        pieces.push(geometry.clone().applyMatrix4(at));
        if (object.material instanceof THREE.MeshLambertMaterial) material ??= object.material;
      }
    }
    for (const child of object.children) take(child, at);
  };
  for (const child of source.upper.children) take(child, new THREE.Matrix4());
  pieces.push((art.hats[general]!.geometry as THREE.BufferGeometry).clone().applyMatrix4(new THREE.Matrix4().makeTranslation(0, HEAD_TOP, 0)));
  const mesh = new THREE.Mesh(mergeGeometries(pieces)!, material!);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Blachy z czołgu ze sklepu, przyspawane z przodu i po bokach. Rozmiar bierze się z kadłuba, więc pasują do każdego pojazdu. */
export function platesModel({ body }: VehicleModel): THREE.Mesh {
  body.geometry.computeBoundingBox();
  const { min, max } = body.geometry.boundingBox!;
  const low = Math.max(0.35, min.y);
  const high = Math.min(1.25, max.y * 0.7) - low;
  const long = (max.z - min.z) * 0.62;
  const wide = max.x - min.x;
  const plate = (w: number, turn: number, x: number, z: number) => {
    const sheet = group(put(box(w, high, 0.09, steel), 0, 0, 0));
    for (const cx of [-1, 1]) for (const cy of [-1, 1]) sheet.add(put(ball(0.055, white), cx * (w / 2 - 0.13), cy * (high / 2 - 0.12), 0.06));
    for (let i = 0; i < 4; i++) sheet.add(put(box(0.12, high * 0.94, 0.02, i % 2 ? dark : gold), (i - 1.5) * 0.17, 0, 0.055, 0, 0, 0.5));
    return put(sheet, x, low + high / 2, z, 0, turn, 0);
  };
  const mesh = only(group(plate(wide * 0.86, 0, 0, max.z + 0.07), plate(long, Math.PI / 2, max.x + 0.07, 0), plate(long, -Math.PI / 2, min.x - 0.07, 0)));
  mesh.name = 'plates';
  return mesh;
}

export const rocketModel = (): THREE.Mesh => only(group(
  put(tube(0.17, 0.17, 1.3, '#6b7a3f', 'matte', 8), 0, 0, 0, Math.PI / 2), put(tube(0, 0.17, 0.45, red, 'matte', 8), 0, 0, 0.87, Math.PI / 2),
  put(box(0.62, 0.06, 0.36, white), 0, 0, -0.55), put(box(0.06, 0.62, 0.36, white), 0, 0, -0.55), put(part(new THREE.ConeGeometry(0.15, 0.7, 7), '#ffb347'), 0, 0, -1.0, -Math.PI / 2),
));

export const potatoModel = (): THREE.Mesh => only(group(put(ball(0.24, '#c89a55', 'matte', [1, 0.85, 1.35], 1), 0, 0, 0), put(ball(0.05, '#8a6848'), 0.14, 0.12, 0.1), put(ball(0.05, '#8a6848'), -0.1, 0.16, -0.08)));
export const shellModel = (): THREE.Mesh => only(group(put(tube(0.16, 0.16, 0.5, gold, 'matte', 9), 0, 0, 0, Math.PI / 2), put(tube(0.02, 0.16, 0.32, dark, 'matte', 9), 0, 0, 0.4, Math.PI / 2)));
/** Porcja grochówki w locie. */
export const blobModel = (): THREE.Mesh => only(group(put(ball(0.34, LOOK.soup, 'matte', [1, 0.8, 1.2], 1), 0, 0, 0), ...[[0.3, 0.1, -0.2], [-0.28, 0.16, 0.05], [0.05, 0.3, -0.35], [-0.1, -0.2, -0.45]].map(([a, b, c]) => put(ball(0.1, LOOK.pea), a!, b!, c!))));

export const hookModel = (): THREE.Mesh => only(group(
  limb([0, 0, -0.35], [0, 0, 0.1], 0.08, steel), path([[0, 0, 0.1], [0.05, 0, 0.42], [0.32, 0, 0.5], [0.42, 0, 0.22]], 0.09, steel, 'matte', 8), path([[0, 0, 0.1], [-0.05, 0, 0.42], [-0.32, 0, 0.5], [-0.42, 0, 0.22]], 0.09, steel, 'matte', 8), put(ball(0.12, gold), 0, 0, 0.1),
));

/** Kałuża grochówki o promieniu 1: rozlana plama, grochy i kawałek kiełbasy. */
export function soupModel(): THREE.Mesh {
  const blob = (r: number, y: number, color: string, wobble: number) => {
    const shape = new THREE.Shape();
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const far = r * (1 + Math.sin(a * 3 + 1) * wobble + Math.sin(a * 5) * wobble * 0.7);
      if (i) shape.lineTo(Math.cos(a) * far, Math.sin(a) * far);
      else shape.moveTo(Math.cos(a) * far, Math.sin(a) * far);
    }
    return put(part(new THREE.ShapeGeometry(shape), color), 0, y, 0, -Math.PI / 2);
  };
  const root = group(blob(1, 0.03, '#7e8a26', 0.06), blob(0.86, 0.045, LOOK.soup, 0.08));
  for (let i = 0; i < 11; i++) root.add(put(ball(0.075, LOOK.pea, 'matte', [1, 0.7, 1]), Math.cos(i * 2.4) * Math.sqrt((i + 0.5) / 11) * 0.75, 0.06, Math.sin(i * 2.4) * Math.sqrt((i + 0.5) / 11) * 0.75));
  root.add(put(tube(0.11, 0.11, 0.07, '#b5543c', 'matte', 9), 0.35, 0.08, -0.2, 0.15), put(tube(0.11, 0.11, 0.07, '#b5543c', 'matte', 9), -0.3, 0.08, 0.35, -0.1), put(tube(0.1, 0.1, 0.06, '#e0822f', 'matte', 7), -0.1, 0.08, -0.5));
  return only(root);
}

/** Pogięta kopia bryły: blacha zapada się i czernieje płatami, tym większymi, im wyższy stopień (1 rysy i wgniecenia, 2 ruina, 3 wrak). */
export function dented(source: THREE.BufferGeometry, stage: number): THREE.BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  const at = geometry.getAttribute('position');
  const color = geometry.getAttribute('color');
  const [deep, spread, soot] = [[0, 1, 1], [0.12, 0.45, 0.6], [0.2, 0.75, 0.38], [0.3, 1, 0.2]][stage]!;
  const noise = (a: number, b: number, c: number) => {
    const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    // Wspólne rogi sąsiednich trójkątów ruszają się razem, więc w blasze nie robią się dziury.
    const [a, b, c] = [Math.round(x * 20), Math.round(y * 20), Math.round(z * 20)];
    const patch = noise(Math.floor(x * 1.3), Math.floor(y * 1.6), Math.floor(z * 1.1));
    if (patch > spread!) continue;
    at.setXYZ(i, x + (noise(a, b, c) - 0.5) * deep! * 2, Math.max(0.05, y + (noise(b, c, a) - 0.75) * deep! * 2), z + (noise(c, a, b) - 0.5) * deep! * 2);
    const dark = soot! + (1 - soot!) * 0.5 * noise(a + 3, c, b);
    color?.setXYZ(i, color.getX(i) * dark, color.getY(i) * dark, color.getZ(i) * dark);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Działo przy torze: łoże z kołami i tarczą w barwach generała i osobno lufa, która się podnosi. */
export function gunModel(paint: string, trim: string): { base: THREE.Mesh; barrel: THREE.Mesh } {
  const base = group(
    put(box(0.5, 0.3, 1.5, paint), 0, 0.75, 0), limb([-0.2, 0.7, -0.5], [-0.85, 0.1, -2.1], 0.11, paint), limb([0.2, 0.7, -0.5], [0.85, 0.1, -2.1], 0.11, paint),
    put(box(1.9, 1.05, 0.08, paint), 0, 1.25, 0.55, -0.14), put(box(1.9, 0.12, 0.1, trim), 0, 1.76, 0.48, -0.14), put(badge(0.44), -0.62, 1.3, 0.63, -0.14),
    ...[-0.95, 0.95].map((x) => group(put(tube(0.62, 0.62, 0.2, TYRE, 'matte', 14), x, 0.62, 0.1, 0, 0, Math.PI / 2), put(tube(0.36, 0.36, 0.26, trim, 'matte', 10), x, 0.62, 0.1, 0, 0, Math.PI / 2))),
  );
  const barrel = group(put(tube(0.17, 0.22, 2.7, dark, 'matte', 10), 0, 0, 1.0, Math.PI / 2), put(tube(0.26, 0.26, 0.4, steel, 'matte', 10), 0, 0, 2.3, Math.PI / 2), put(tube(0.3, 0.3, 0.7, paint, 'matte', 10), 0, 0, -0.35, Math.PI / 2));
  return { base: only(base), barrel: only(barrel) };
}

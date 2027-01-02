import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, part, put, tube } from '../../ui/kit.ts';
import { dice, glow } from '../../ui/yard.ts';
import { LOOK } from '../data/look.ts';

export const DECK = 0.42;

/** Okrągła scena z desek, z barwnym pasem na krawędzi. */
export function stageModel(r: number): THREE.Group {
  const random = dice(Math.round(r * 10));
  const g = group(put(tube(r + 0.2, r + 0.24, DECK - 0.03, LOOK.rim, 'matte', 48), 0, (DECK - 0.03) / 2, 0), put(tube(r + 0.02, r + 0.02, 0.05, LOOK.plank[1], 'matte', 48), 0, DECK - 0.035, 0));
  const wide = 0.62;
  const count = Math.ceil((r * 2) / wide);
  for (let i = 0; i < count; i++) {
    const x = -r + (i + 0.5) * ((r * 2) / count);
    const edge = Math.abs(x) + r / count;
    const long = Math.sqrt(Math.max(0.05, r * r - edge * edge)) * 2;
    g.add(put(box((r * 2) / count - 0.035, 0.09, long, LOOK.plank[Math.floor(random() * 4)]!), x, DECK - 0.045, 0));
  }
  const posts = Math.round(r * 5);
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * Math.PI * 2;
    g.add(put(box(((Math.PI * 2 * r) / posts) * 0.98, 0.2, 0.1, i % 2 ? LOOK.red : LOOK.white), Math.sin(a) * (r + 0.2), DECK - 0.13, Math.cos(a) * (r + 0.2), 0, a));
  }
  return bake(g, { vary: 0.05 });
}

/** Bęben na środku, z którego wychodzą ramiona. Na górze jest lampa ostrzegawcza. */
export function drumModel() {
  const body = bake(group(
    put(tube(0.95, 1.05, 0.3, LOOK.steelDark, 'shiny', 16), 0, 0.15, 0), put(tube(0.72, 0.78, 1.5, LOOK.drum, 'matte', 14), 0, 1, 0),
    ...[0.55, 1.15, 1.7].map((y) => put(tube(0.79, 0.79, 0.09, LOOK.steel, 'shiny', 14), 0, y, 0)),
    ...Array.from({ length: 10 }, (_, i) => put(ball(0.05, LOOK.steel, 'shiny'), Math.sin(i * 0.628) * 0.79, 1.42, Math.cos(i * 0.628) * 0.79)),
    lathe([[0, 2.02], [0.35, 2], [0.72, 1.76]], LOOK.steelDark, 'shiny', 14),
    put(tube(0.2, 0.2, 0.1, LOOK.steel, 'shiny', 10), 0, 2.05, 0),
  ), { vary: 0.04 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7a2a26' }));
  bulb.position.y = 2.1;
  bulb.scale.y = 1.35;
  const halo = glow('#ff5040', 3.4, 0.9);
  halo.position.y = 2.25;
  return { root: group(body, bulb, halo), bulb, halo };
}

export type Bar = { root: THREE.Group; low: THREE.Group; high: THREE.Group; fan: THREE.Mesh };

/** Ramię od bębna na zewnątrz, wzdłuż +z. Obie wysokości leżą w jednym miejscu, a `world` wybiera jedną. */
export function armModel(long: number): Bar {
  const from = 0.7;
  const pieces = Math.round(long / 0.62);
  const size = long / pieces;
  const bar = (r: number, a: string, b: string, sides: number) => Array.from({ length: pieces }, (_, i) => put(tube(r, r, size, i % 2 ? a : b, 'matte', sides), 0, 0, from + (i + 0.5) * size, Math.PI / 2));
  const low = bake(group(
    ...bar(0.2, LOOK.red, LOOK.white, 10), put(ball(0.24, LOOK.red, 'matte', [1, 1, 0.7]), 0, 0, from + long),
    // Kółka przy końcu, bo drąg jedzie tuż nad deskami.
    ...[0.45, 0.95].flatMap((k) => [put(tube(0.3, 0.3, 0.09, LOOK.black, 'matte', 12), 0, 0, from + long * k, Math.PI / 2), put(tube(0.1, 0.1, 0.11, LOOK.steel, 'shiny', 8), 0, 0, from + long * k, Math.PI / 2)]),
  ), { vary: 0.03 });
  const high = bake(group(
    ...bar(0.15, LOOK.yellow, LOOK.black, 8), put(ball(0.2, LOOK.yellow, 'matte', [1, 1, 0.7]), 0, 0, from + long),
    // Wiszące paski pokazują z daleka, że dołem jest wolne.
    ...Array.from({ length: Math.round(long / 0.42) }, (_, i) => put(box(0.03, 0.26, 0.16, i % 2 ? LOOK.yellow : LOOK.black), 0, -0.26, from + 0.35 + i * 0.42)),
    limb([0, -0.06, from], [0, 0.34, 0.2], 0.05, LOOK.steel, 'shiny'),
  ), { vary: 0.03 });
  const fan = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  fan.renderOrder = 3;
  return { root: group(low, high), low, high, fan };
}

/** Korba w układzie skrzynki: wysokość środka koła, promień i dokąd wystaje rączka. */
export const CRANK = { y: 0.82, r: 0.3, handle: 0.3, top: 1.12 } as const;

/** Korba na postumencie, przy której siada odpadnięty. */
export function crankModel(): { root: THREE.Group; wheel: THREE.Group; lamp: THREE.Mesh } {
  const body = bake(group(
    put(box(0.62, CRANK.top - 0.05, 0.44, LOOK.drum), 0, (CRANK.top - 0.05) / 2, 0), put(box(0.7, 0.09, 0.52, LOOK.steelDark, 'shiny'), 0, CRANK.top - 0.045, 0),
    put(tube(0.09, 0.09, 0.2, LOOK.steel, 'shiny', 8), 0, CRANK.y, -0.28, Math.PI / 2),
  ), { vary: 0.04 });
  const wheel = bake(group(
    put(part(new THREE.TorusGeometry(CRANK.r, 0.035, 6, 16), LOOK.red), 0, 0, 0), limb([-CRANK.r, 0, 0], [CRANK.r, 0, 0], 0.025, LOOK.steel), limb([0, -CRANK.r, 0], [0, CRANK.r, 0], 0.025, LOOK.steel),
    limb([0, CRANK.r, 0], [0, CRANK.r, -CRANK.handle], 0.04, LOOK.plank[0]),
  ));
  wheel.position.set(0, CRANK.y, -0.38);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: LOOK.gold }));
  lamp.position.set(-0.2, CRANK.top + 0.05, 0.1);
  return { root: group(body, wheel, lamp), wheel, lamp };
}

/** Festyn w jednostce: słupy z żarówkami i chorągiewkami wokół sceny. Od strony kamery jest przerwa. */
export function festoonModel(r: number): THREE.Group {
  const g = group();
  const lights = group();
  const count = 9;
  const at = (i: number) => 0.62 + (i / (count - 1)) * (Math.PI * 2 - 1.24);
  const top = (i: number): [number, number, number] => [Math.sin(at(i)) * r, 3.9 + (i % 2) * 0.3, Math.cos(at(i)) * r];
  for (let i = 0; i < count; i++) {
    const [x, y, z] = top(i);
    g.add(limb([x, 0, z], [x, y, z], 0.07, LOOK.rim), put(ball(0.12, LOOK.gold, 'shiny'), x, y + 0.08, z));
    if (i === count - 1) break;
    const next = top(i + 1);
    const steps = Math.round(r * 1.1);
    for (let k = 0; k < steps; k++) {
      const spot = (t: number): [number, number, number] => [x + (next[0] - x) * t, y + (next[1] - y) * t - Math.sin(Math.PI * t) * 0.7, z + (next[2] - z) * t];
      const [a, b] = [spot(k / steps), spot((k + 1) / steps)];
      g.add(limb(a, b, 0.016, '#3a3038', 'matte', 4));
      const turn = Math.atan2(next[0] - x, next[2] - z) + Math.PI / 2;
      if (k % 2) g.add(put(ball(0.085, LOOK.bulbs[(k + i) % 4]!, 'glow'), b[0], b[1] - 0.1, b[2]));
      else g.add(put(part(new THREE.ConeGeometry(0.17, 0.36, 3).scale(1, 1, 0.08), LOOK.flags[(k / 2 + i) % 4]!), b[0], b[1] - 0.2, b[2], Math.PI, turn));
      if (k % 4 === 1) {
        const halo = glow(LOOK.bulbs[(k + i) % 4]!, 0.8, 0.55);
        halo.position.set(b[0], b[1] - 0.1, b[2]);
        lights.add(halo);
      }
    }
  }
  return group(bake(g, { vary: 0.03 }), lights);
}

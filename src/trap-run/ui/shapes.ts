import * as THREE from 'three';
import { ball, box, group, limb, part, put, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';

// Klocki, z których składa się zima. Wymiary w metrach.

type Vec = readonly [x: number, y: number, z: number];

/** Kostka z ziarnem, żeby poligon za każdym razem wyglądał tak samo. */
export function dice(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Pofalowana powierzchnia z trójkątów. Wierzchem do góry, gdy `v` rośnie na prawo od `u`. */
export function sheet(us: readonly number[], vs: readonly number[], at: (u: number, v: number) => Vec, color: string, skip?: (u: number, v: number) => boolean): THREE.Mesh {
  const points: number[] = [];
  for (let i = 0; i + 1 < us.length; i++) for (let k = 0; k + 1 < vs.length; k++) {
    if (skip?.((us[i]! + us[i + 1]!) / 2, (vs[k]! + vs[k + 1]!) / 2)) continue;
    const a = at(us[i]!, vs[k]!);
    const b = at(us[i]!, vs[k + 1]!);
    const c = at(us[i + 1]!, vs[k + 1]!);
    const d = at(us[i + 1]!, vs[k]!);
    // Przekątne na przemian, inaczej wszystkie zaspy leżą w jedną stronę.
    points.push(...((i + k) % 2 ? [a, b, d, b, c, d] : [a, b, c, a, c, d]).flat());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return part(geometry, color);
}

/** Czapa śniegu na prostokątnym dachu albo skrzyni. */
export function cap(w: number, d: number, thick = 0.22): THREE.Group {
  return group(
    put(box(w + 0.08, thick * 0.6, d + 0.08, LOOK.snow), 0, thick * 0.3, 0),
    put(box(w * 0.86, thick * 0.6, d * 0.9, LOOK.snow), w * 0.02, thick * 0.75, 0),
  );
}

/** Belka w biało-czerwone pasy wzdłuż osi y. Początek w (0, 0, 0). */
export function striped(length: number, thick: number, count: number): THREE.Group {
  const g = group();
  const step = length / count;
  for (let i = 0; i < count; i++) g.add(put(box(thick, step, thick, i % 2 ? LOOK.white : LOOK.red), 0, (i + 0.5) * step, 0));
  return g;
}

/** Zwój drutu kolczastego wzdłuż osi z, ze środkiem w (0, 0, 0). */
export function coil(length: number, r: number, loops: number, wire: number, color: string = LOOK.dark): THREE.Group {
  const steps = loops * 9;
  const at = (i: number): Vec => {
    const a = (i / 9) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r, (i / steps - 0.5) * length];
  };
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: steps + 1 }, (_, i) => new THREE.Vector3(...at(i))));
  const g = group(part(new THREE.TubeGeometry(curve, steps, wire, 4), color));
  for (let i = 1; i < steps; i += 2) g.add(put(box(wire * 7, wire * 1.6, wire * 1.6, color), ...at(i), i, i * 1.7, i * 0.6));
  return g;
}

export function pine(random: () => number, tall: number): THREE.Group {
  const g = group(put(tube(0.1, 0.17, tall * 0.36, '#5b4238', 'matte', 5), 0, tall * 0.18, 0));
  const greens = ['#3c5a52', '#35504a', '#446459'];
  for (let i = 0; i < 4; i++) {
    const r = tall * (0.19 - i * 0.038);
    const h = tall * 0.31;
    const y = tall * (0.3 + i * 0.18);
    const turn = random() * 3;
    g.add(
      put(part(new THREE.ConeGeometry(r, h, 7), greens[i % 3]!), 0, y, 0, 0, turn),
      // Śnieg leży na górnej części gałęzi, trochę krzywo.
      put(part(new THREE.ConeGeometry(r * 0.8, h * 0.74, 7), LOOK.snow), (random() - 0.5) * r * 0.24, y + h * 0.17, -r * 0.08, 0, turn + 0.3),
    );
  }
  return g;
}

/** `helmet` to zwykły bałwan z poboru, `cap` dowódca, `bucket` rezerwa. Patrzy w stronę +z. */
export function snowman(random: () => number, hat: 'helmet' | 'cap' | 'bucket', salute = true): THREE.Group {
  const lean = (random() - 0.5) * 0.1;
  const s = 0.94 + random() * 0.14;
  const body = group(
    put(ball(0.56, LOOK.snow, 'matte', [1, 0.86, 1], 1), 0, 0.42, 0, random(), random() * 3),
    put(ball(0.42, LOOK.snow, 'matte', [1, 0.92, 1], 1), 0, 1.08, 0, random(), random() * 3),
    put(ball(0.3, LOOK.snow, 'matte', [1, 1, 1], 1), 0, 1.62, 0, random(), random() * 3),
    put(part(new THREE.ConeGeometry(0.07, 0.42, 5), '#ee7a28'), 0, 1.6, 0.46, Math.PI / 2),
  );
  for (const x of [-0.11, 0.11]) body.add(put(ball(0.045, LOOK.ink, 'matte', [1, 1, 1], 0), x, 1.7, 0.27));
  for (const y of [0.92, 1.1, 1.27]) body.add(put(ball(0.05, LOOK.gold, 'matte', [1, 1, 1], 0), 0, y, y === 1.1 ? 0.42 : 0.38));
  // Pas z klamrą
  body.add(put(tube(0.5, 0.52, 0.1, '#6b4a30', 'matte', 9), 0, 0.72, 0), put(box(0.16, 0.13, 0.05, LOOK.gold), 0, 0.72, 0.52));
  const stick = '#5a4030';
  body.add(limb([-0.36, 1.14, 0], [-0.62, 0.62, 0.08], 0.03, stick, 'matte', 4));
  if (salute) body.add(limb([0.36, 1.2, 0], [0.74, 1.36, 0.12], 0.03, stick, 'matte', 4), limb([0.74, 1.36, 0.12], [0.31, 1.8, 0.2], 0.03, stick, 'matte', 4));
  else body.add(limb([0.36, 1.16, 0], [0.7, 0.98, 0.42], 0.03, stick, 'matte', 4));
  if (hat === 'helmet') {
    const green = LOOK.army[Math.floor(random() * 3)]!;
    body.add(put(part(new THREE.SphereGeometry(0.35, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), green), 0, 1.74, 0), put(tube(0.39, 0.4, 0.05, green, 'matte', 9), 0, 1.75, 0));
  } else if (hat === 'bucket') {
    body.add(put(tube(0.31, 0.23, 0.4, '#7f8896', 'matte', 9), 0, 1.98, 0, 0.08, 0, 0.14));
  } else {
    body.add(
      put(tube(0.31, 0.3, 0.16, '#3f4a34', 'matte', 9), 0, 1.86, 0), put(tube(0.48, 0.36, 0.13, '#4f5a3c', 'matte', 9), 0, 1.99, 0, -0.1),
      put(box(0.4, 0.04, 0.2, LOOK.ink), 0, 1.8, 0.32, 0.3), put(ball(0.07, LOOK.gold), 0, 1.9, 0.33),
    );
    // Dowódca ma wąsy z gałązek i medale.
    for (const s of [-1, 1]) body.add(limb([s * 0.02, 1.5, 0.3], [s * 0.2, 1.46, 0.27], 0.035, stick, 'matte', 4));
    for (let i = 0; i < 3; i++) body.add(put(box(0.09, 0.14, 0.04, i % 2 ? LOOK.white : LOOK.red), 0.16 + i * 0.1, 1.22 - i * 0.02, 0.37 - i * 0.07), put(ball(0.05, LOOK.gold, 'matte', [1, 1, 1], 0), 0.16 + i * 0.1, 1.11 - i * 0.02, 0.4 - i * 0.07));
  }
  body.scale.setScalar(s);
  return group(put(body, 0, 0, 0, 0, (random() - 0.5) * 0.1, lean));
}

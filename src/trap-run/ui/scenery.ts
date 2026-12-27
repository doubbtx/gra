import * as THREE from 'three';
import { bake, ball, box, group, limb, paintLast, part, path, put, tube } from '../../ui/kit.ts';
import { UNITS } from '../../ui/yard.ts';
import { LOOK, type TIMES } from '../data/look.ts';
import type { Track } from '../sim/types.ts';
import { BANK, span } from './models.ts';
import { cap, coil, dice, pine, sheet, snowman, striped } from './shapes.ts';

// Wszystko za zaspami. Na torze nie ma stąd niczego.

/** `turning` kręci się w tle, `smoke` to kominy, z których leci dym. */
export type Scenery = { root: THREE.Group; turning: THREE.Object3D; smoke: readonly THREE.Vector3[]; /** Zmienia kolory nieba na inną porę dnia. */ dye: (time: (typeof TIMES)[number]) => void };

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Namiot wojskowy z kominkiem. Kalenica wzdłuż osi x. */
function tent(length: number): THREE.Group {
  const w = 5.2;
  const h = 3.1;
  const g = group();
  const side = (z0: number, y0: number, z1: number, y1: number, color: string, lift = 0) => {
    const run = Math.hypot(z1 - z0, y1 - y0);
    return put(box(length + lift * 2, 0.1, run, color), 0, (y0 + y1) / 2 + lift, (z0 + z1) / 2, -Math.atan2(y1 - y0, z1 - z0));
  };
  for (const s of [-1, 1]) {
    g.add(side(s * w / 2, 0, s * w / 2 * 0.92, 1.35, LOOK.army[1]!), side(s * w / 2 * 0.98, 1.3, 0, h, LOOK.army[0]!));
    // Śnieg zjechał z dachu do połowy.
    g.add(side(s * w * 0.3, 2.06, 0, h + 0.03, LOOK.snow, 0.1));
    for (let i = 0; i < 4; i++) g.add(limb([(i / 3 - 0.5) * length, 1.35, s * w * 0.47], [(i / 3 - 0.5) * length, 0, s * w * 0.72], 0.025, '#d8cdb8', 'matte', 4));
  }
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape([[-w * 0.49, 0], [w * 0.49, 0], [w * 0.46, 1.35], [0, h], [-w * 0.46, 1.35]].map(([x, y]) => new THREE.Vector2(x, y)));
    g.add(put(part(new THREE.ShapeGeometry(shape), LOOK.army[2]!), s * (length / 2 - 0.02), 0, 0, 0, s * (Math.PI / 2)), put(box(0.06, 1.9, 1.3, '#2c3226'), s * (length / 2), 0.95, 0));
  }
  return g.add(put(tube(0.13, 0.13, 1.6, LOOK.dark, 'matte', 7), length * 0.26, 3, -1.1), put(tube(0.24, 0.16, 0.14, LOOK.dark, 'matte', 7), length * 0.26, 3.85, -1.1));
}

/** Drewniana wieża z reflektorem. */
function tower(): THREE.Group {
  const g = group();
  const h = 6.2;
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(limb([x * 1.5, -0.4, z * 1.5], [x, h, z], 0.12, LOOK.wood[0]!, 'matte', 5));
  for (const [a, b] of [[-1, 1], [1, -1]] as const) for (const z of [-1.3, 1.3]) g.add(limb([a * 1.35, 0.9, z], [b * 1.1, 4.6, z * 0.86], 0.06, LOOK.wood[2]!, 'matte', 4), limb([z, 0.9, a * 1.35], [z * 0.86, 4.6, b * 1.1], 0.06, LOOK.wood[2]!, 'matte', 4));
  g.add(put(box(3, 0.16, 3, LOOK.wood[1]!), 0, h, 0));
  for (const s of [-1, 1]) g.add(put(box(3, 0.95, 0.1, LOOK.wood[3]!), 0, h + 0.55, s * 1.45), put(box(0.1, 0.95, 3, LOOK.wood[1]!), s * 1.45, h + 0.55, 0));
  for (const x of [-1.35, 1.35]) for (const z of [-1.35, 1.35]) g.add(put(box(0.12, 2.2, 0.12, LOOK.wood[2]!), x, h + 1.1, z));
  g.add(put(tube(0.1, 2.5, 1.05, LOOK.wood[2]!, 'matte', 4), 0, h + 2.7, 0, 0, Math.PI / 4), put(tube(0.08, 2.3, 1.02, LOOK.snow, 'matte', 4), 0, h + 2.84, 0, 0, Math.PI / 4));
  g.add(put(tube(0.34, 0.26, 0.5, LOOK.dark, 'matte', 8), 0.4, h + 1.4, 1.6, 1.1), put(tube(0.29, 0.29, 0.04, '#fff0c4', 'glow', 8), 0.4, h + 1.51, 1.83, 1.1));
  for (let i = 0; i < 12; i++) g.add(put(box(0.7, 0.07, 0.07, LOOK.wood[3]!), 0, 0.4 + i * 0.5, 1.62 - i * 0.045));
  return g;
}

/** Ciężarówka zasypana po maskę. Przodem do -x. */
function truck(random: () => number): THREE.Group {
  const green = LOOK.army[0]!;
  const g = group(
    put(box(1.9, 1.5, 2.3, green), -2.5, 1.75, 0), put(box(1.5, 0.9, 2.1, LOOK.army[1]!), -3.9, 1.3, 0),
    put(box(0.06, 0.62, 1.9, '#39465f', 'matte'), -3.47, 2.1, 0), put(cap(1.9, 2.3, 0.4), -2.5, 2.5, 0), put(cap(1.4, 2, 0.3), -3.9, 1.75, 0),
    put(box(4.6, 0.3, 2.4, LOOK.dark), 0.9, 1.1, 0), put(box(4.6, 0.7, 2.4, LOOK.army[2]!), 0.9, 1.55, 0),
  );
  for (let i = 0; i < 5; i++) g.add(put(box(0.1, 1.5, 2.46, '#6f7a58'), -1.2 + i * 1.05, 2.4, 0));
  g.add(put(box(4.5, 1.35, 2.4, LOOK.army[1]!), 0.9, 2.45, 0), put(cap(4.6, 2.3, 0.45), 0.9, 3.1, 0));
  for (const x of [-3.7, 0.4, 2.3]) for (const z of [-1.15, 1.15]) g.add(put(tube(0.55, 0.55, 0.36, LOOK.ink, 'matte', 10), x, 0.55, z, Math.PI / 2));
  for (const z of [-0.75, 0.75]) g.add(put(tube(0.17, 0.17, 0.08, '#e9e2c8', 'matte', 8), -4.67, 1.35, z, 0, 0, Math.PI / 2));
  // Zaspa z przodu i łopata, na której skończył się zapał
  for (let i = 0; i < 7; i++) g.add(put(ball(0.95, LOOK.snow, 'matte', [1.3, 0.7, 1], 1), -4.4 + random() * 3, 0.2, -1.6 + random() * 3.4, random(), random() * 3));
  g.add(limb([-5.6, 0.2, 1.9], [-5.9, 1.7, 1.9], 0.035, LOOK.wood[3]!, 'matte', 5), put(box(0.36, 0.5, 0.05, LOOK.steel), -5.56, 0.12, 1.9, 0, Math.PI / 2, 0.2));
  return g;
}

/** Kozioł przeciwpancerny z trzech szyn. */
function hedgehog(): THREE.Group {
  const g = group();
  for (const [a, b] of [[0.62, 0], [-0.62, 2.1], [0.62, 4.2]] as const) g.add(put(group(put(box(0.18, 2.3, 0.18, '#5b4a48'), 0, 0, 0, 0.9, 0, 0)), 0, 0.72, 0, 0, b, a));
  return g.add(put(ball(0.32, LOOK.snow, 'matte', [1.2, 0.6, 1.2], 1), 0, 0.98, 0));
}

/** Kalesony zamarzły na sznurku na kość i stoją w poziomie. */
function laundry(): THREE.Group {
  const g = group(limb([0, 0, 0], [0, 2.9, 0], 0.07, LOOK.wood[0]!, 'matte', 5), limb([6, 0, 0], [6, 2.9, 0], 0.07, LOOK.wood[2]!, 'matte', 5), path([[0, 2.75, 0], [3, 2.5, 0], [6, 2.75, 0]], 0.018, '#efe6d6'));
  const pants = (x: number, color: string, tilt: number) => put(group(
    put(box(0.62, 0.3, 0.07, color), 0, -0.15, 0), put(box(0.26, 0.86, 0.07, color), -0.18, -0.7, 0, 0, 0, -0.06), put(box(0.26, 0.86, 0.07, color), 0.18, -0.7, 0, 0, 0, 0.06),
  ), x, 2.55, 0, tilt);
  g.add(pants(1.1, '#b9d2ea', -1.1), pants(2.2, '#ee9fb0', -0.95), pants(4.9, '#f5ecdc', -1.2));
  for (let i = 0; i < 6; i++) g.add(put(box(0.66, 0.02 + 0.1, 0.06, i % 2 ? '#3f64a8' : '#f5ecdc'), 3.4, 2.45 - i * 0.045, 0.05 + i * 0.09, -1.1));
  for (let i = 0; i < 9; i++) g.add(put(part(new THREE.ConeGeometry(0.035, 0.32, 4), '#d5ecf8', 'matte'), 0.5 + i * 0.62, 2.45, 0, Math.PI));
  return g;
}

/** Wychodek z serduszkiem i wydeptaną ścieżką. */
function outhouse(): THREE.Group {
  const g = group(put(box(1.3, 2.3, 1.3, LOOK.wood[0]!), 0, 1.15, 0));
  for (let i = 0; i < 4; i++) g.add(put(box(0.28, 2.2, 0.06, LOOK.wood[(i % 3) + 1]!), -0.45 + i * 0.3, 1.13, 0.66));
  g.add(put(ball(0.09, '#2a1f1a', 'matte', [1, 1, 0.3]), -0.06, 1.76, 0.69), put(ball(0.09, '#2a1f1a', 'matte', [1, 1, 0.3]), 0.06, 1.76, 0.69), put(part(new THREE.CircleGeometry(0.13, 3), '#2a1f1a'), 0, 1.68, 0.7, 0, 0, -Math.PI / 2));
  return g.add(put(box(1.7, 0.1, 1.8, LOOK.wood[2]!), 0, 2.42, 0.05, 0.16), put(cap(1.7, 1.7, 0.4), 0, 2.45, 0.05, 0.16));
}

/** Budka wartownika. Wartownik poszedł się ogrzać, więc postawili zastępstwo. */
function booth(random: () => number): THREE.Group {
  const h = 2.6;
  const g = group();
  for (const s of [-1, 1]) for (const z of [-0.6, 0.6]) g.add(put(striped(h, 0.12, 7), s * 0.72, 0, z));
  g.add(put(box(1.4, h, 0.08, '#e8dfd0'), 0, h / 2, -0.62), put(box(0.08, h, 1.2, LOOK.red), -0.74, h / 2, 0), put(box(0.08, h, 1.2, LOOK.red), 0.74, h / 2, 0));
  g.add(put(tube(0.05, 1.35, 0.7, '#3f4b45', 'matte', 4), 0, h + 0.34, 0, 0, Math.PI / 4), put(tube(0.04, 1.22, 0.68, LOOK.snow, 'matte', 4), 0, h + 0.46, 0, 0, Math.PI / 4));
  // Miotła zamiast karabinu
  const guard = snowman(random, 'helmet', false);
  guard.add(limb([0.72, 0.05, 0.44], [0.72, 1.9, 0.44], 0.035, LOOK.wood[3]!, 'matte', 5), put(tube(0.05, 0.2, 0.5, '#b08a4a', 'matte', 7), 0.72, 2.05, 0.44, Math.PI));
  return g.add(put(guard, 0, 0, 0.35));
}

/** Bałwany grzeją się przy koksowniku. Jednemu już nie pomoże. */
function campfire(random: () => number): THREE.Group {
  const g = group(put(tube(0.42, 0.3, 0.1, '#3b3238', 'matte', 8), 0, 0.45, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.add(limb([Math.sin(a) * 0.3, 0.45, Math.cos(a) * 0.3], [Math.sin(a) * 0.44, 1.1, Math.cos(a) * 0.44], 0.025, '#3b3238', 'matte', 4));
  }
  for (let i = 0; i < 10; i++) g.add(put(ball(0.15, LOOK.fire[i % 3]!, 'glow', [1, 0.8, 1]), Math.sin(i * 2.4) * 0.2, 0.66 + (i % 3) * 0.17, Math.cos(i * 2.4) * 0.2, i, i));
  g.add(put(tube(1.5, 1.8, 0.03, '#6f6a6c', 'matte', 9), 0, 0.02, 0));
  g.add(put(snowman(random, 'helmet', false), -1.9, 0, -0.7, 0, 1.2), put(snowman(random, 'bucket', false), 1.8, 0, -1, 0, -1.05));
  // Ten stał najbliżej.
  g.add(put(tube(0.75, 0.95, 0.12, '#b9d2ea', 'matte', 9), 0.2, 0.06, 1.75), put(ball(0.46, LOOK.snow, 'matte', [1.15, 0.5, 1.1], 1), 0.2, 0.2, 1.75), put(ball(0.24, LOOK.snow, 'matte', [1.1, 0.8, 1], 1), 0.25, 0.5, 1.7, 0.4));
  g.add(put(part(new THREE.ConeGeometry(0.07, 0.42, 5), '#ee7a28'), 0.25, 0.32, 1.32, -Math.PI / 2 - 0.5), put(part(new THREE.SphereGeometry(0.35, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), LOOK.army[0]!), 0.25, 0.6, 1.72, 0.35, 0, 0.3));
  return g;
}

/** Armata i piramidki śnieżek. Lufą do +x. */
function snowGun(): THREE.Group {
  const g = group(
    put(tube(0.2, 0.3, 3, LOOK.army[2], 'matte', 9), 1, 1.35, 0, 0, 0, -Math.PI / 2 + 0.24), put(tube(0.27, 0.27, 0.26, LOOK.army[2], 'matte', 9), 2.35, 1.68, 0, 0, 0, -Math.PI / 2 + 0.24),
    put(box(0.12, 1.3, 1.9, LOOK.army[0]!), 0.35, 1.15, 0, 0, 0, 0.12), limb([0, 0.9, 0.2], [-2.6, 0.1, 0.75], 0.1, LOOK.army[1], 'matte', 5), limb([0, 0.9, -0.2], [-2.6, 0.1, -0.75], 0.1, LOOK.army[1], 'matte', 5),
  );
  for (const s of [-1, 1]) g.add(put(tube(0.62, 0.62, 0.16, LOOK.ink, 'matte', 12), 0, 0.62, s * 1.05, Math.PI / 2), put(tube(0.4, 0.4, 0.18, LOOK.army[1], 'matte', 8), 0, 0.62, s * 1.05, Math.PI / 2));
  for (const [x, z] of [[-1.2, 2.4], [0.7, 2.7]] as const) for (let y = 0; y < 3; y++) for (let i = 0; i < 3 - y; i++) for (let k = 0; k < 3 - y; k++) {
    g.add(put(ball(0.23, LOOK.snow, 'matte', [1, 1, 1], 1), x + (i - (2 - y) / 2) * 0.46, 0.22 + y * 0.35, z + (k - (2 - y) / 2) * 0.46, i, k));
  }
  return g;
}

function sled(): THREE.Group {
  const g = group();
  for (const s of [-1, 1]) g.add(path([[-1.3, 0.1, s * 0.5], [0.9, 0.1, s * 0.5], [1.4, 0.28, s * 0.5], [1.5, 0.6, s * 0.5]], 0.05, LOOK.wood[2]!), put(box(2.3, 0.08, 0.14, LOOK.wood[1]!), 0, 0.42, s * 0.42), put(box(0.1, 0.3, 0.1, LOOK.wood[0]!), 0.7, 0.25, s * 0.5), put(box(0.1, 0.3, 0.1, LOOK.wood[0]!), -0.8, 0.25, s * 0.5));
  return g.add(put(box(1.1, 0.7, 0.9, '#7b7245'), -0.5, 0.82, 0), put(box(1.16, 0.1, 0.96, '#565232'), -0.5, 0.95, 0), put(cap(1.1, 0.9, 0.16), -0.5, 1.17, 0), put(tube(0.3, 0.3, 0.7, LOOK.army[0]!, 'matte', 9), 0.6, 0.82, 0));
}

/** Blok z wielkiej płyty na horyzoncie, ten sam co przy jednostce. */
function flats(floors: number, sections: number, random: () => number): THREE.Group {
  const w = sections * 4.4;
  const h = floors * 2.7;
  const g = group(put(box(w, h, 7, '#a7a3be'), 0, h / 2, 0), put(box(w + 0.4, 0.7, 7.4, LOOK.snow), 0, h + 0.3, 0));
  for (let f = 0; f < floors; f++) for (let i = 0; i < sections * 2; i++) g.add(put(box(1.2, 1.3, 0.1, random() < 0.28 ? '#ffd98c' : '#7f83a3', 'glow'), -w / 2 + (i + 0.5) * 2.2, f * 2.7 + 1.6, 3.52));
  return g;
}

/** Budynek radaru na wzgórzu. Sama czasza kręci się osobno. */
function radarBase(): THREE.Group {
  const g = group(put(box(7, 3.4, 5, '#8c8a92'), 0, 1.7, 0), put(cap(7.2, 5.2, 0.6), 0, 3.4, 0), put(tube(0.55, 1.1, 5, LOOK.steel, 'matte', 8), 0, 6, 0));
  for (let i = 0; i < 4; i++) g.add(put(box(0.1, 0.9, 0.9, '#ffd98c', 'glow'), -3.52, 1.9, -1.8 + i * 1.2));
  return g.add(put(striped(3.6, 0.16, 7), 3, 3.6, 2), put(ball(0.22, LOOK.red, 'glow'), 3, 7.3, 2));
}

function radarDish(): THREE.Group {
  const g = group(put(box(0.5, 1.2, 0.5, LOOK.dark), 0, 0.4, 0));
  // Wygięta krata: pionowe listwy na łuku
  for (let i = -5; i <= 5; i++) {
    const z = i * 0.78;
    const x = -0.045 * i * i;
    g.add(put(box(0.12, 3 - Math.abs(i) * 0.14, 0.16, i % 2 ? '#d9563c' : LOOK.white), x, 2.2, z, 0, i * 0.09));
  }
  for (const y of [1.1, 2.2, 3.3]) g.add(path([[-1.1, y, -3.9], [-0.28, y, -2], [0, y, 0], [-0.28, y, 2], [-1.1, y, 3.9]], 0.07, LOOK.steel));
  return g.add(limb([0, 1, 0], [-2.4, 1.6, 0], 0.07, LOOK.steel), put(ball(0.26, LOOK.dark), -2.4, 1.7, 0));
}

function sky(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  return new THREE.Mesh(
    new THREE.SphereGeometry(300, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { haze: { value: new THREE.Color() }, top: { value: new THREE.Color() }, warm: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 dir; void main() { dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // Mgła przy ziemi, pas poświaty nad nią i kolor nieba wyżej
      fragmentShader: `varying vec3 dir; uniform vec3 haze; uniform vec3 top; uniform vec3 warm;
        void main() {
          float h = max(normalize(dir).y, 0.0);
          vec3 c = mix(haze, warm, smoothstep(0.01, 0.09, h));
          c = mix(c, mix(warm, top, 0.62), smoothstep(0.08, 0.24, h));
          c = mix(c, top, smoothstep(0.2, 0.62, h));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
}

export function buildScenery(track: Track): Scenery {
  const L = (track.cols * track.cell) / UNITS;
  const W = (track.rows * track.cell) / UNITS;
  const random = dice(61);
  const root = new THREE.Group();
  const waves = Array.from({ length: 6 }, () => [random() * 0.22 + 0.05, random() * 0.22 + 0.05, random() * 6] as const);
  /** Wysokość śniegu. Przy torze jest równo, dalej teren się podnosi, więc widać, co na nim stoi. */
  const ground = (x: number, z: number) => {
    const off = Math.hypot(Math.max(-x, x - L, 0), Math.max(-z, z - W, 0));
    const wave = waves.reduce((sum, [a, b, c]) => sum + Math.sin(x * a + z * b + c), 0) / 6;
    const behind = smooth(L + 16, L + 60, x);
    return smooth(9, 48, off) * 4.2 + wave * smooth(4, 16, off) * 1.5 + behind * 7 * smooth(60, 10, Math.abs(z - W / 2 + 6)) + smooth(70, 150, off) * 9;
  };

  // Teren zaczyna się pod zaspą, a pod torem go nie ma, bo tam są rowy.
  const edge = 1.2;
  const rim = [3, 4.5, 6.5, 9, 12, 16, 21, 27, 34, 43, 54, 68, 86, 110, 145, 190];
  const lines = (size: number, step: number) => [...rim.map((d) => -d).reverse(), ...span(-edge, size + edge, step), ...rim.map((d) => size + d)];
  const jitter = new Map<string, readonly [number, number]>();
  /** O ile wolno przesunąć wierzchołek. Zawsze mniej niż odstęp do sąsiada, bo inaczej teren zawinąłby się na siebie. */
  const play = (at: number, size: number) => Math.min(6, Math.max(1.2, Math.max(-at, at - size) * 0.2));
  const wobble = (x: number, z: number) => {
    const off = Math.hypot(Math.max(-x, x - L, 0), Math.max(-z, z - W, 0));
    const key = `${x}:${z}`;
    if (!jitter.has(key)) jitter.set(key, [(random() - 0.5) * play(x, L), (random() - 0.5) * play(z, W)]);
    const [dx, dz] = jitter.get(key)!;
    return off < 3.2 ? ([x, z] as const) : ([x + dx, z + dz] as const);
  };
  const land = bake(sheet(lines(L, 3.2), lines(W, 3.2), (x, z) => {
    const [px, pz] = wobble(x, z);
    return [px, ground(px, pz) - 0.04, pz];
  }, LOOK.snow, (x, z) => x > -edge && x < L + edge && z > -edge && z < W + edge), { vary: 0.028 });
  land.traverse((o) => (o.castShadow = false));
  root.add(paintLast(land));

  const near = group();
  const stand = <T extends THREE.Object3D>(object: T, x: number, z: number, turn = 0) => near.add(put(object, x, ground(x, z), z, 0, turn));
  const south = W + BANK;
  // Po lewej ręce biegnących
  stand(tent(8), 9, -9.6);
  stand(laundry(), 15.4, -7.4, 0.12);
  stand(tower(), 29, -7.4);
  stand(truck(random), 43, -8.4, 0.16);
  for (let i = 0; i < 4; i++) stand(hedgehog(), 53 + i * 2.7, -5.4 - (i % 2) * 1.1, i * 0.9);
  stand(outhouse(), 69, -8.6, 0.25);
  stand(tent(8), 82, -9.4, 0.1);
  stand(campfire(random), 93, -7.6);
  stand(snowGun(), 102, -7.6, -0.3);
  stand(tower(), 113, -7.6);
  stand(laundry(), 122, -7.2, -0.1);
  for (let i = 0; i < 4; i++) stand(hedgehog(), 131 + i * 2.6, -5.6 - (i % 2) * 1.1, i * 1.1);
  stand(truck(random), 146, -8.4, -0.1);
  stand(tent(8), 158, -9.6, 0.06);
  stand(outhouse(), 168, -8.4, -0.2);
  stand(campfire(random), 177, -7.8);
  // Po prawej
  stand(booth(random), 8.6, south + 1.3, -2.1);
  stand(sled(), 14.5, south + 2, 0.3);
  stand(tent(7), 22, south + 7, 0.08);
  stand(campfire(random), 32.5, south + 3.6);
  for (let i = 0; i < 4; i++) stand(hedgehog(), 41 + i * 2.6, south + 1.8 + (i % 2) * 1.3, i * 1.3);
  stand(snowGun(), 57, south + 3.4, 0.35);
  for (let i = 0; i < 3; i++) stand(put(group(put(coil(1.3, 0.6, 9, 0.03), 0, 0.6, 0)), 0, 0, 0), 66 + i * 1.9, south + 1.9 + (i % 2) * 0.8, i);
  stand(tent(7), 78, south + 7, -0.1);
  stand(truck(random), 89, south + 4.6, 0.1);
  stand(outhouse(), 99, south + 3, 2.9);
  for (let i = 0; i < 4; i++) stand(hedgehog(), 106 + i * 2.6, south + 1.8 + (i % 2) * 1.3, i * 0.7);
  stand(sled(), 119, south + 2.2, -0.3);
  stand(booth(random), 127, south + 1.5, -2);
  stand(tent(7), 136, south + 7, 0.1);
  for (let i = 0; i < 4; i++) stand(hedgehog(), 144 + i * 2.6, south + 1.9 + (i % 2) * 1.3, i * 1.2);
  stand(snowGun(), 160, south + 3.6, 0.3);
  stand(campfire(random), 172, south + 3.4);
  // Szlaban: słupki po obu stronach startu
  const start = track.startX / UNITS + 0.75;
  for (const z of [-0.95, W + 0.95]) near.add(put(box(0.5, 2.1, 0.5, LOOK.white), start, 1, z), put(box(0.54, 0.3, 0.54, LOOK.red), start, 1.75, z), put(cap(0.5, 0.5, 0.16), start, 2.05, z));

  // Za metą kompania honorowa. Ludzi nie starczyło, więc ulepiono.
  const file = 7;
  for (let rank = 0; rank < 3; rank++) for (let i = 0; i < file; i++) {
    // Stoją na śnieżnych schodkach, więc widać też tylne szeregi.
    const at = [L + 5.8 + rank * 2, 0.7 + rank * 0.55, W / 2 + (i - (file - 1) / 2) * 2.05 + (rank % 2) * 0.5] as const;
    near.add(put(snowman(random, random() < 0.16 ? 'bucket' : 'helmet'), ...at, 0, -Math.PI / 2 + (random() - 0.5) * 0.14));
    if (!i) near.add(put(box(2, at[1] + 1, file * 2.05 + 0.6, LOOK.bank), at[0], at[1] / 2 - 0.5, W / 2 + 0.25));
  }
  near.add(put(snowman(random, 'cap'), L + 4.4, 0.9, W / 2 - 8.3, 0, -Math.PI / 2 + 0.5), put(box(1.6, 1.8, 1.6, LOOK.bank), L + 4.4, 0, W / 2 - 8.3));
  near.add(put(limb([0, 0, 0], [0, 9.5, 0], 0.09, '#d8d4da', 'matte', 6), L + 6, 0, W / 2 + 9), put(ball(0.16, LOOK.gold), L + 6, 9.7, W / 2 + 9));
  near.add(put(box(0.05, 0.75, 2.5, LOOK.white), L + 6, 9, W / 2 + 7.7, 0, 0.12), put(box(0.05, 0.75, 2.5, LOOK.red), L + 6, 8.25, W / 2 + 7.7, 0, 0.12));
  root.add(bake(near, { vary: 0.055 }));

  // Las. Bliżej toru rzadki, żeby nie zasłaniał, za metą gęsty.
  const wood = group();
  const trees = (count: number, spot: () => readonly [number, number]) => {
    for (let i = 0; i < count; i++) {
      const [x, z] = spot();
      wood.add(put(pine(random, 5 + random() * 4.5), x, ground(x, z) - 0.1, z));
    }
  };
  trees(100, () => [-8 + random() * (L + 16), -15.5 - random() ** 1.6 * 32]);
  trees(76, () => [-8 + random() * (L + 16), south + 14 + random() ** 1.6 * 28]);
  trees(20, () => [-14 - random() * 26, -12 + random() * 44]);
  trees(58, () => {
    const z = -34 + random() * 86;
    // Przecinka na wprost toru: tędy widać radar.
    return [L + (Math.abs(z - W / 2) < 11 ? 34 : 15) + random() * 34, z];
  });
  const forest = bake(wood, { vary: 0.07 });
  root.add(forest);

  const hill = { x: L + 62, z: W / 2 - 8 };
  const far = group(
    put(radarBase(), hill.x, ground(hill.x, hill.z) - 0.4, hill.z),
    put(flats(11, 4, random), L + 118, ground(L + 118, 62) - 1, 62, 0, -1.9), put(flats(5, 7, random), L + 126, ground(L + 126, 26) - 1, 26, 0, -1.5), put(flats(11, 3, random), L + 112, ground(L + 112, -66) - 1, -66, 0, -1.2),
    put(tube(1.3, 2.1, 40, '#a39bb4', 'matte', 9), L + 122, 24, -34), put(tube(1.45, 1.55, 3, '#c0566a', 'matte', 9), L + 122, 41, -34), put(tube(1.6, 1.7, 3, '#c0566a', 'matte', 9), L + 122, 34, -34),
  );
  const dome = sky();
  root.add(bake(far, { shadows: false, vary: 0.03 }), dome);
  const dish = bake(radarDish(), { shadows: false });
  dish.position.set(hill.x, ground(hill.x, hill.z) + 8, hill.z);
  root.add(dish);

  // Miejsca wylotu kominów policzone tak samo jak namioty, które je mają.
  const chimney = (x: number, z: number, length: number, turn: number) => new THREE.Vector3(length * 0.26, 4, -1.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).add(new THREE.Vector3(x, ground(x, z), z));
  const { haze, top, warm } = dome.material.uniforms;
  const dye: Scenery['dye'] = (time) => {
    haze!.value.set(time.haze);
    top!.value.set(time.top);
    warm!.value.set(time.glow);
  };
  return { root, dye, turning: dish, smoke: [chimney(9, -9.6, 8, 0), chimney(22, south + 7, 7, 0.08)] };
}

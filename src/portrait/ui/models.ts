import * as THREE from 'three';
import { bake, ball, box, group, limb, paintLast, part, put, sign, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';

function dice(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Noc: ciemno u góry, trochę jaśniej nad murem i kilka gwiazd. */
function sky(): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const fade = ctx.createLinearGradient(0, 0, 0, 256);
  fade.addColorStop(0, LOOK.night);
  fade.addColorStop(1, LOOK.dusk);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 1024, 256);
  const random = dice(11);
  ctx.fillStyle = LOOK.star;
  for (let i = 0; i < 90; i++) {
    const size = 1 + random() * 1.6;
    ctx.globalAlpha = 0.3 + random() * 0.7;
    ctx.fillRect(random() * 1024, random() * 190, size, size);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(60, 15), new THREE.MeshBasicMaterial({ map, fog: false }));
}

/** Budka wartownika w ukośne pasy. Pusta, bo wartownik poszedł po herbatę. */
function booth(): THREE.Group {
  const g = group(put(box(1.5, 0.16, 1.4, LOOK.dark), 0, 0.08, 0), put(box(1.62, 0.14, 1.52, LOOK.dark), 0, 2.72, 0));
  const strips = 7;
  for (let i = 0; i < strips; i++) {
    const h = 2.5 / strips;
    const color = i % 2 ? LOOK.white : LOOK.red;
    for (const x of [-0.66, 0.66]) g.add(put(box(0.1, h, 1.24, color), x, 0.16 + h * (i + 0.5), 0));
    g.add(put(box(1.3, h, 0.08, color), 0, 0.16 + h * (i + 0.5), -0.58));
  }
  // W środku zostały stołek, kubek i krzyżówka.
  g.add(put(tube(0.24, 0.24, 0.07, '#8a5a38'), 0.05, 0.72, -0.1), put(tube(0.05, 0.05, 0.55, LOOK.steel), 0.05, 0.42, -0.1), put(tube(0.07, 0.06, 0.13, '#e8e2d2', 'shiny', 8), 0.1, 0.82, -0.05), put(box(0.24, 0.02, 0.18, LOOK.white), -0.08, 0.77, -0.02, 0, 0.4));
  return g;
}

export type Gate = {
  root: THREE.Group;
  /** Snop światła. Początek ma przy reflektorze, a obraca go `aim`. */
  beam: THREE.Mesh;
  /** Reflektor na wieży, który patrzy tam, gdzie świeci. */
  lamp: THREE.Object3D;
};
/** Gdzie stoi reflektor. */
export const LAMP = new THREE.Vector3(-4.4, 7.6, 7.5);

/** Brama jednostki nocą. Szpieg biegnie wzdłuż muru, z lewej na prawą. */
export function gateModel(): Gate {
  const root = new THREE.Group();
  const random = dice(29);
  const floor = group();
  for (let row = 0; row < 9; row++) {
    for (let i = 0; i < 15; i++) {
      const tone = LOOK.ground[Math.floor(random() * 3)]!;
      floor.add(put(box(1.92, 0.1, 1.42, tone), (i - 7) * 1.96 + (row % 2 ? 0.5 : -0.4), -0.05 - random() * 0.012, -2.2 + row * 1.46));
    }
  }
  floor.add(put(box(30, 0.18, 0.3, LOOK.kerb), 0, 0.02, -2.75), put(box(40, 0.05, 30, '#4a4853'), 0, -0.13, 6));
  root.add(paintLast(bake(floor, { vary: 0.06 })));

  const wall = group();
  const top = 3.7;
  // Mur z cegły z odpadającym tynkiem, a pośrodku stalowa brama.
  for (const side of [-1, 1]) {
    wall.add(put(box(11, top, 0.5, LOOK.plaster[0]), side * 7.7, top / 2, -3.3), put(box(11.2, 0.16, 0.72, LOOK.coping), side * 7.7, top + 0.06, -3.3));
    wall.add(put(box(0.8, top + 0.7, 0.8, LOOK.brick[0]), side * 2.35, top / 2 + 0.35, -3.25), put(box(1, 0.18, 1, LOOK.coping), side * 2.35, top + 0.76, -3.25));
    wall.add(put(ball(0.27, LOOK.lamp, 'glow'), side * 2.35, top + 1.1, -3.25));
    for (let i = 0; i < 26; i++) {
      // Cegły wychodzą spod tynku kępami, najczęściej przy ziemi.
      const x = side * (3.4 + random() * 8.4);
      const y = 0.14 + Math.floor(random() * random() * 14) * 0.2;
      wall.add(put(box(0.44, 0.17, 0.06, LOOK.brick[Math.floor(random() * 3)]!), x, y, -3.04));
      if (random() < 0.6) wall.add(put(box(0.44, 0.17, 0.06, LOOK.brick[Math.floor(random() * 3)]!), x + 0.24, y + 0.2, -3.04));
    }
    for (let i = 0; i < 6; i++) wall.add(limb([side * (3 + i * 1.9), top + 0.1, -3.3], [side * (3 + i * 1.9), top + 0.75, -3.05], 0.035, LOOK.steel, 'matte', 5));
    for (const lift of [0.34, 0.54, 0.74]) wall.add(limb([side * 2.8, top + lift, -3.3 + lift * 0.33], [side * 12.6, top + lift, -3.3 + lift * 0.33], 0.014, LOOK.wire, 'matte', 4));
  }
  for (const side of [-1, 1]) {
    wall.add(put(box(1.84, 3.3, 0.1, '#46604f'), side * 0.95, 1.75, -3.32));
    for (const y of [0.35, 1.75, 3.15]) wall.add(put(box(1.84, 0.12, 0.16, '#38503f'), side * 0.95, y, -3.28));
    wall.add(limb([side * 0.12, 0.4, -3.24], [side * 1.78, 3.1, -3.24], 0.05, '#38503f', 'matte', 5));
  }
  wall.add(put(booth(), -5.4, 0, -2.0, 0, 0.32));
  // Szlaban podniesiony na stałe, bo się zaciął.
  const bar = group();
  for (let i = 0; i < 8; i++) bar.add(put(tube(0.07, 0.07, 0.5, i % 2 ? LOOK.white : LOOK.red, 'matte', 8), 0, 0.25 + i * 0.5, 0));
  wall.add(put(box(0.36, 1.1, 0.36, LOOK.dark), 5.1, 0.55, -2.1), put(bar, 5.1, 1, -1.88, 0, 0, -0.32));
  wall.add(put(group(...[0, 1, 2].map((i) => put(box(0.9, 0.34, 0.5, ['#a08a5e', '#93805a', '#ab9669'][i]!), (i % 2) * 0.46, 0.17 + (i === 2 ? 0.34 : 0), 0, 0, i * 0.2))), 7.6, 0, -2.2, 0, -0.2));
  root.add(bake(wall, { vary: 0.05 }));
  root.add(put(sign(2.3, 0.86, LOOK.white, '#a3222c', [['STÓJ, KTO IDZIE', 0.27], ['jak swój, to z ciastem', 0.22]]), -9.0, 2.35, -3.02));
  root.add(put(sign(2.1, 0.8, '#f3d24a', '#2b2530', [['ZAKAZ SZPIEGOWANIA', 0.23], ['pn.–pt. 8–16', 0.24]]), 3.95, 2.45, -3.02));
  root.add(put(paintLast(sky(), 3), 0, 9.6, -16));

  const lamp = new THREE.Group();
  lamp.add(bake(group(put(tube(0.5, 0.36, 0.7, LOOK.steel, 'shiny', 14), 0, 0, 0.1, Math.PI / 2), put(tube(0.45, 0.45, 0.03, LOOK.beam, 'glow', 14), 0, 0, 0.47, Math.PI / 2))));
  lamp.position.copy(LAMP);
  // Stożek światła zwęża się do zera przy reflektorze i blednie w dół.
  const cone = new THREE.ConeGeometry(1, 1, 36, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(cone, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { color: { value: new THREE.Color(LOOK.beam) }, power: { value: 0 } },
    vertexShader: 'varying float far; varying float edge; void main() { far = position.z; vec4 at = modelViewMatrix * vec4(position, 1.0); vec3 out_ = normalize(normalMatrix * vec3(position.xy, 0.0)); edge = abs(dot(out_, normalize(-at.xyz))); gl_Position = projectionMatrix * at; }',
    fragmentShader: 'uniform vec3 color; uniform float power; varying float far; varying float edge; void main() { gl_FragColor = vec4(color * power * edge * edge * mix(0.55, 0.16, far), 1.0); }',
  }));
  beam.position.copy(LAMP);
  root.add(lamp, beam);
  return { root, beam, lamp };
}

/** Kręgi na ziemi i na murze robi samo światło, więc tu jest tylko ściana izby, podłoga i skrzynia dla szpiega. */
export function galleryModel(): THREE.Group {
  const root = new THREE.Group();
  const random = dice(53);
  const wall = group(
    put(box(40, 14, 0.4, LOOK.wall), 0, 7, -0.2),
    put(box(40, 3.4, 0.04, LOOK.oil), 0, 1.7, 0.02),
    put(box(40, 0.07, 0.05, LOOK.oilLine), 0, 3.43, 0.03),
    put(box(40, 0.3, 0.1, '#6b4630'), 0, 0.15, 0.05),
  );
  root.add(paintLast(bake(wall, { vary: 0.012 })));
  const floor = group();
  for (let row = 0; row < 7; row++) {
    for (let i = 0; i < 22; i++) floor.add(put(box(1.56, 0.08, 0.42, LOOK.parquet[Math.floor(random() * 3)]!), (i - 11) * 1.6 + (row % 2) * 0.8, -0.04, 0.3 + row * 0.44));
  }
  floor.add(put(box(40, 0.05, 12, '#3f2a1e'), 0, -0.1, 6));
  root.add(paintLast(bake(floor, { vary: 0.05 })));
  const crate = group(put(box(2.5, 0.62, 1.5, LOOK.crate), 0, 0.31, 0));
  for (const y of [0.1, 0.52]) crate.add(put(box(2.56, 0.12, 1.56, '#8a6238'), 0, y, 0));
  root.add(put(bake(crate), 0, 0, 1.35));
  root.add(put(sign(2.2, 0.36, '#8a6238', LOOK.white, [['DOWÓD RZECZOWY', 0.62]], false), 0, 0.31, 2.14));
  return root;
}

export const FRAME = { width: 2.06, height: 2.72, edge: 0.2, deep: 1.25 } as const;

/** Złota rama z wnęką, w której stoi portret. Środek dolnej krawędzi obrazu to (0, 0, 0). */
export function frameModel(): THREE.Group {
  const { width: w, height: h, edge, deep } = FRAME;
  const g = group(
    put(box(w, h, 0.05, LOOK.canvas), 0, h / 2, 0.03),
    put(box(w, 0.1, deep, '#b7ab93'), 0, 0.0, deep / 2),
  );
  for (const [x, y, sx, sy] of [[0, -edge / 2, w + edge * 2, edge], [0, h + edge / 2, w + edge * 2, edge], [-(w + edge) / 2, h / 2, edge, h + edge * 2], [(w + edge) / 2, h / 2, edge, h + edge * 2]] as const) {
    g.add(put(box(sx, sy, deep, LOOK.goldDark, 'shiny'), x, y, deep / 2), put(box(sx * (sx > sy ? 1.03 : 0.6), sy * (sy > sx ? 1.03 : 0.6), 0.1, LOOK.gold, 'shiny'), x, y, deep + 0.04));
  }
  for (const sx of [-1, 1]) for (const y of [-edge / 2, h + edge / 2]) g.add(put(ball(0.17, LOOK.gold, 'shiny', [1, 1, 0.6]), sx * (w + edge) / 2, y, deep + 0.06));
  g.add(put(ball(0.2, LOOK.gold, 'shiny', [1.7, 0.8, 0.5]), 0, h + edge * 0.8, deep + 0.06));
  return bake(g, { vary: 0.03 });
}

/** Zasłona na ramie. Lewa krawędź to x = 0, więc zwęża się w lewo. */
export function curtainModel(): THREE.Group {
  const { width: w, height: h } = FRAME;
  const folds = 11;
  const g = group();
  for (let i = 0; i < folds; i++) g.add(put(part(new THREE.CylinderGeometry(w / folds / 1.6, w / folds / 1.35, h, 7), LOOK.curtain[i % 3]!), (w / folds) * (i + 0.5), h / 2, 0));
  g.add(limb([0, h - 0.03, 0.06], [w, h - 0.03, 0.06], 0.04, LOOK.gold, 'shiny'));
  return bake(g, { vary: 0.03 });
}

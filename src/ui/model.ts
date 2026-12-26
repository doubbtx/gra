import * as THREE from 'three';
import type { Build, FaceExtra, General, HatShape, Nose, Weapon } from '../data/generals.ts';
import { bake, ball, box, group, lathe, limb, part, path, put, slab, tube, type Finish } from './kit.ts';

// Wymiary w metrach. Generał stoi w punkcie (0, 0, 0) i patrzy w stronę +z.

const GOLD = '#e0a83a';
const SKIN = '#e8a27c';
const GLOVE = '#f3eadb';
const BOOT = '#2a2123';
const TROUSERS = '#5e5945';
const EAGLE = '#f4f2ec';

/** Wysokość, na której siada własna czapka. */
export const HEAD_TOP = 1.92;

/** Orzeł w koronie, uproszczony do kilku ścianek. */
function eagle(y: number, z: number, size = 1, tilt = -0.18): THREE.Mesh {
  const half = [[0.012, 0.064], [0.02, 0.045], [0.014, 0.022], [0.036, 0.018], [0.06, 0.058], [0.086, 0.05], [0.086, 0.01], [0.072, -0.028], [0.048, -0.03], [0.024, -0.016], [0.02, -0.042], [0.036, -0.074], [0.012, -0.084]] as const;
  const mesh = slab((s) => {
    s.moveTo(0, 0.054);
    for (const [x, at] of half) s.lineTo(x, at);
    for (const [x, at] of [...half].reverse()) s.lineTo(-x, at);
    s.closePath();
  }, 0.012, 0.004, EAGLE);
  mesh.scale.setScalar(size);
  return put(mesh, 0, y, z, tilt);
}

/** Generalski wężyk dookoła otoku. */
function braid(y: number, r: number): THREE.Mesh {
  const points: [number, number, number][] = [];
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    points.push([Math.sin(a) * r, y + (i % 2 ? 0.028 : -0.028), Math.cos(a) * r]);
  }
  return path(points, 0.011, '#ffffff', 'matte', 52);
}

function visor(): THREE.Mesh {
  const mesh = slab((s) => {
    s.moveTo(-0.3, -0.05);
    s.quadraticCurveTo(-0.24, -0.3, 0, -0.31);
    s.quadraticCurveTo(0.24, -0.3, 0.3, -0.05);
    s.quadraticCurveTo(0, -0.1, -0.3, -0.05);
  }, 0.012, 0.01, '#1d1b22', 'shiny');
  mesh.scale.y = 1.45;
  return put(mesh, 0, 0.015, 0.05, -Math.PI / 2 + 0.3);
}

const HATS: Record<HatShape, (g: General) => THREE.Group> = {
  /** Uszanka z podwiązanymi nausznikami. */
  ushanka: (g) => group(
    put(lathe([[0.3, -0.02], [0.33, 0.1], [0.31, 0.24], [0.2, 0.31], [0, 0.33]], g.uniform), 0, 0.02, -0.02),
    put(box(0.5, 0.2, 0.1, '#6d5a4c'), 0, 0.12, 0.29, -0.14),
    ...[-1, 1].flatMap((s) => [
      put(ball(0.17, '#6d5a4c', 'matte', [0.55, 1.05, 1.15]), s * 0.33, 0.07, 0),
      put(ball(0.1, '#7d6959', 'matte', [0.7, 0.9, 1]), s * 0.31, 0.25, 0),
    ]),
    put(ball(0.31, '#6d5a4c', 'matte', [1, 0.42, 0.6]), 0, 0.08, -0.17),
    eagle(0.13, 0.35, 1.15, -0.14),
  ),
  /** Szyszak husarski z grzebieniem i nosalem. */
  hussar: (g) => group(
    lathe([[0.35, -0.02], [0.35, 0.06], [0.3, 0.2], [0.17, 0.32], [0, 0.37]], '#c3c9d4', 'shiny'),
    lathe([[0.37, -0.03], [0.4, 0.0], [0.36, 0.035]], g.trim, 'shiny'),
    put(slab((s) => {
      s.moveTo(-0.36, 0.02);
      s.quadraticCurveTo(-0.3, 0.44, 0.06, 0.45);
      s.quadraticCurveTo(0.32, 0.38, 0.36, 0.06);
      s.quadraticCurveTo(0.2, 0.32, 0.02, 0.33);
      s.quadraticCurveTo(-0.2, 0.32, -0.36, 0.02);
    }, 0.05, 0.012, '#c4303a'), 0, 0.02, 0, 0, -Math.PI / 2),
    put(box(0.05, 0.24, 0.025, g.trim, 'shiny'), 0, 0.0, 0.375, 0.06),
    ...[-1, 1].map((s) => put(ball(0.05, g.trim, 'shiny'), s * 0.35, 0.03, 0.08)),
  ),
  chef: (g) => {
    const hat = group(tube(0.3, 0.29, 0.18, g.uniform, 'matte', 12).translateY(0.08));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      hat.add(put(ball(0.2, '#f7f1e6', 'matte', [1, 1.1, 1], 1), Math.sin(a) * 0.21, 0.28, Math.cos(a) * 0.21));
    }
    hat.add(put(ball(0.26, '#f7f1e6', 'matte', [1, 0.8, 1], 1), 0, 0.36, 0), eagle(0.09, 0.31, 1, 0));
    return hat;
  },
  beret: (g) => group(
    put(lathe([[0.27, 0], [0.42, 0.06], [0.45, 0.12], [0.36, 0.2], [0.1, 0.23], [0, 0.23]], g.uniform), 0.1, 0.0, -0.02, 0, 0, -0.2),
    lathe([[0.3, -0.02], [0.315, 0.02], [0.3, 0.06]], '#26211f'),
    put(ball(0.03, '#26211f'), 0.13, 0.25, -0.02),
    eagle(0.1, 0.34, 1.05, -0.3),
  ),
  garrison: (g) => group(
    tube(0.305, 0.3, 0.13, g.trim, 'matte', 16).translateY(0.05),
    put(lathe([[0.3, 0], [0.38, 0.05], [0.55, 0.15], [0.57, 0.2], [0.48, 0.25], [0.2, 0.26], [0, 0.26]], g.uniform, 'matte', 18), 0, 0.11, -0.03, -0.22),
    braid(0.055, 0.313),
    visor(),
    eagle(0.25, 0.455, 1.35, -0.5),
  ),
  /** Kask z budowy: generał od przetargów wziął, co było. */
  hardhat: (g) => group(
    lathe([[0.36, 0], [0.35, 0.1], [0.29, 0.24], [0.15, 0.33], [0, 0.35]], '#f7b32b', 'shiny'),
    lathe([[0.35, -0.02], [0.44, -0.015], [0.44, 0.02], [0.35, 0.05]], '#f7b32b', 'shiny'),
    put(box(0.09, 0.06, 0.56, '#ffc956', 'shiny'), 0, 0.32, 0),
    ...[-1, 1].map((s) => put(box(0.05, 0.05, 0.46, '#ffc956', 'shiny'), s * 0.15, 0.27, 0, 0, 0, s * -0.5)),
    put(box(0.3, 0.12, 0.03, g.trim), 0, 0.12, 0.345, -0.2),
    eagle(0.125, 0.37, 0.9, -0.2),
  ),
  /** Furażerka. */
  sidecap: (g) => group(
    slab((s) => {
      s.moveTo(-0.4, 0.0);
      s.lineTo(-0.33, 0.24);
      s.quadraticCurveTo(0, 0.33, 0.33, 0.25);
      s.lineTo(0.4, 0.0);
      s.quadraticCurveTo(0, -0.05, -0.4, 0);
    }, 0.16, 0.09, g.uniform).rotateY(-Math.PI / 2),
    ...[-1, 1].map((s) => put(slab((p) => {
      p.moveTo(-0.43, 0.0);
      p.lineTo(-0.36, 0.12);
      p.quadraticCurveTo(0, 0.05, 0.36, 0.17);
      p.lineTo(0.43, 0.0);
      p.quadraticCurveTo(0, -0.05, -0.43, 0);
    }, 0.02, 0.012, g.trim), s * 0.185, 0, 0, 0, -Math.PI / 2)),
    put(ball(0.045, g.trim), 0, 0.2, 0.42),
    eagle(0.13, 0.47, 0.95, -0.25),
  ),
  /** Rogatywka: jedyna czapka, która ma tyle rogów, ilu generałów trzeba do wkręcenia żarówki. */
  rogatywka: (g) => {
    const crown = tube(0.6, 0.34, 0.2, g.uniform, 'matte', 4);
    const top = group(crown);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      top.add(limb([Math.sin(a) * 0.58, 0.1, Math.cos(a) * 0.58], [0, 0.11, 0], 0.017, g.trim, 'matte', 4));
    }
    return group(tube(0.305, 0.3, 0.13, g.trim, 'matte', 16).translateY(0.05), put(top, 0, 0.21, -0.02, -0.14), braid(0.055, 0.313), visor(), eagle(0.21, 0.4, 1.25, -0.32));
  },
  /** Garnek z pokrywką w kolorze munduru. Hełmy były w następnym przetargu. */
  pot: (g) => group(
    lathe([[0.36, -0.05], [0.37, -0.03], [0.35, 0.0], [0.35, 0.27], [0.37, 0.29], [0.35, 0.31]], '#9aa3b2', 'shiny', 16),
    lathe([[0.36, 0.3], [0.33, 0.35], [0.16, 0.4], [0, 0.41]], g.uniform, 'shiny', 16),
    put(ball(0.055, g.trim, 'shiny'), 0, 0.45, 0),
    ...[-1, 1].map((s) => path([[s * 0.34, 0.23, -0.09], [s * 0.47, 0.23, -0.07], [s * 0.47, 0.23, 0.07], [s * 0.34, 0.23, 0.09]], 0.028, '#3a3035', 'matte', 10)),
    eagle(0.13, 0.37, 1.15, 0),
  ),
  /** Papierowy stożek z gazety, z łatą w kolorze munduru, żeby było wiadomo czyj. */
  newspaper: (g) => {
    const sheet = (width: number, height: number, color: string, depth: number) => slab((s) => {
      s.moveTo(-width, 0);
      s.lineTo(0, height);
      s.lineTo(width, 0);
      s.closePath();
    }, depth, 0.012, color);
    const hat = group(
      put(sheet(0.52, 0.52, '#efe9dc', 0.2), 0, 0.02, 0),
      put(box(0.98, 0.13, 0.36, '#e2dac9'), 0, 0.04, 0),
      put(sheet(0.27, 0.27, g.uniform, 0.225), 0, 0.27, 0),
    );
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) hat.add(put(box(0.24 - i * 0.05, 0.018, 0.012, '#6f6a66'), s * 0.31, 0.075 - i * 0.035, 0.182));
    hat.add(put(box(0.98, 0.026, 0.372, g.trim), 0, 0.105, 0), eagle(0.2, 0.135, 1.1, 0));
    return hat;
  },
  /** Pachołek drogowy. Podstawa w kolorze munduru, bo pomarańczowe są wszystkie. */
  cone: (g) => group(
    put(box(0.74, 0.06, 0.74, g.uniform), 0, 0.02, 0, 0, Math.PI / 4),
    lathe([[0.31, 0.05], [0.245, 0.2]], '#f26a2a', 'matte', 14),
    lathe([[0.25, 0.2], [0.19, 0.34]], '#fbf6ea', 'matte', 14),
    lathe([[0.19, 0.34], [0.13, 0.48]], '#f26a2a', 'matte', 14),
    lathe([[0.135, 0.48], [0.1, 0.56]], g.trim, 'matte', 14),
    lathe([[0.1, 0.56], [0.06, 0.64], [0, 0.65]], '#f26a2a', 'matte', 14),
    eagle(0.125, 0.3, 0.9, -0.4),
  ),
};

const HAT_FINISH: Partial<Record<HatShape, Finish>> = { hussar: 'shiny', hardhat: 'shiny', pot: 'shiny' };

/** Czapka jako jedna bryła, bo stos potrafi ich mieć kilkanaście. */
export function hatMesh(general: General): THREE.Mesh {
  return bake(HATS[general.hat](general), { only: HAT_FINISH[general.hat] ?? 'matte' }).children[0] as THREE.Mesh;
}

/** Nos od kieliszka jest o ton czerwieńszy niż zwykły. */
const NOSES: Record<Nose, () => THREE.Mesh[]> = {
  bulb: () => [put(ball(0.11, '#dd6248', 'matte', [1.1, 0.95, 1.15]), 0, -0.03, 0.34)],
  long: () => [limb([0, 0.03, 0.29], [0, -0.05, 0.52], 0.062, '#dd7a58'), put(ball(0.075, '#dd6248', 'matte', [1, 0.95, 1]), 0, -0.06, 0.55)],
  snub: () => [put(ball(0.075, '#e08a68', 'matte', [1.25, 0.8, 1.1]), 0, -0.04, 0.33), put(ball(0.055, '#dd6248', 'matte', [1.3, 0.75, 0.9]), 0, 0.0, 0.4)],
  red: () => [put(ball(0.145, '#c9262b', 'matte', [1.12, 1, 1.05]), 0, -0.035, 0.36), ...[-1, 1].map((s) => put(ball(0.07, '#d43a34', 'matte', [1, 0.85, 0.9]), s * 0.12, -0.065, 0.32))],
};

const ring = (r: number, thick: number, color: string): THREE.Mesh =>
  slab((s) => {
    s.absarc(0, 0, r, 0, Math.PI * 2, false);
    s.holes.push(new THREE.Path().absarc(0, 0, r - thick, 0, Math.PI * 2, true) as THREE.Path);
  }, 0.02, 0.004, color, 'shiny');

const FACES: Record<FaceExtra, () => THREE.Object3D[]> = {
  none: () => [],
  glasses: () => [
    ...[-1, 1].flatMap((s) => [put(ring(0.115, 0.024, '#2b2a33'), s * 0.13, 0.07, 0.345, 0, s * 0.18), limb([s * 0.245, 0.08, 0.32], [s * 0.34, 0.08, 0.02], 0.014, '#2b2a33', 'shiny', 5)]),
    limb([-0.03, 0.085, 0.365], [0.03, 0.085, 0.365], 0.014, '#2b2a33', 'shiny', 5),
  ],
  monocle: () => [
    put(ring(0.12, 0.026, GOLD), 0.13, 0.07, 0.345, 0, 0.18),
    path([[0.23, 0.02, 0.32], [0.3, -0.18, 0.28], [0.33, -0.36, 0.2]], 0.01, GOLD, 'shiny', 10),
  ],
  patch: () => [
    put(ball(0.115, '#1f1c24', 'matte', [1, 1.05, 0.45]), 0.125, 0.065, 0.3, 0, 0.35),
    path([[0.03, 0.15, 0.33], [-0.16, 0.2, 0.29], [-0.31, 0.21, 0.08], [-0.3, 0.2, -0.12]], 0.018, '#1f1c24', 'matte', 14),
    path([[0.2, 0.1, 0.29], [0.33, 0.12, 0.08], [0.3, 0.14, -0.12]], 0.018, '#1f1c24', 'matte', 10),
  ],
  cigar: () => [
    limb([0.07, -0.235, 0.3], [0.2, -0.25, 0.54], 0.036, '#6b4427'),
    limb([0.205, -0.25, 0.55], [0.222, -0.252, 0.58], 0.036, '#e2dcd2'),
    put(ball(0.03, '#ff7a2a', 'glow'), 0.235, -0.253, 0.605),
  ],
};

function face(g: General): THREE.Group {
  const head = group(
    ball(0.31, SKIN, 'matte', [1, 1.04, 0.96]),
    put(ball(0.27, SKIN, 'matte', [1.17, 0.72, 1.04]), 0, -0.15, 0.03),
    ...NOSES[g.nose ?? 'bulb'](),
    put(ball(0.31, g.hair, 'matte', [1.02, 0.86, 0.9]), 0, 0.03, -0.05),
    put(ball(0.05, '#6b2723', 'matte', [1.3, 0.6, 0.5]), 0, -0.235, 0.275),
  );
  for (const s of [-1, 1]) {
    head.add(
      put(ball(0.075, SKIN, 'matte', [0.5, 1, 0.8]), s * 0.325, 0, 0),
      put(ball(0.08, '#fffdf6', 'matte', [1, 1.05, 0.8], 2), s * 0.118, 0.07, 0.238),
      put(ball(0.036, '#1b1517', 'matte', [1, 1, 0.6]), s * 0.1, 0.062, 0.302),
      // Ciężka powieka i brew robią minę: wszyscy są niewyspani i obrażeni.
      put(box(0.17, 0.05, 0.08, SKIN), s * 0.118, 0.128, 0.262, 0.3, 0, s * -0.24),
      put(box(0.19, 0.055, 0.06, g.hair), s * 0.125, 0.168, 0.29, 0, s * 0.25, s * 0.32),
      put(ball(0.07, '#e07a5e', 'matte', [1, 0.7, 0.4]), s * 0.205, -0.07, 0.245, 0, s * 0.6),
    );
    if (g.moustache === 'none') continue;
    const moustache = slab((p) => {
      p.moveTo(0, 0.035);
      if (g.moustache === 'handlebar') {
        p.quadraticCurveTo(0.14, 0.05, 0.19, -0.02);
        p.quadraticCurveTo(0.24, 0.0, 0.25, 0.1);
        p.quadraticCurveTo(0.33, -0.05, 0.22, -0.1);
        p.quadraticCurveTo(0.12, -0.14, 0, -0.05);
      } else if (g.moustache === 'walrus') {
        p.quadraticCurveTo(0.17, 0.06, 0.23, -0.19);
        p.lineTo(0.14, -0.15);
        p.lineTo(0.1, -0.18);
        p.lineTo(0, -0.07);
      } else if (g.moustache === 'beard') {
        p.quadraticCurveTo(0.14, 0.03, 0.2, -0.06);
        p.lineTo(0.12, -0.1);
        p.lineTo(0, -0.05);
      } else if (g.moustache === 'pencil') {
        p.lineTo(0.15, 0.0);
        p.lineTo(0.18, 0.04);
        p.lineTo(0.15, -0.045);
        p.lineTo(0, -0.01);
      } else {
        p.lineTo(0.13, 0.0);
        p.lineTo(0.27, 0.13);
        p.lineTo(0.3, -0.02);
        p.lineTo(0.17, -0.12);
        p.lineTo(0, -0.06);
      }
    }, 0.045, 0.018, g.hair);
    moustache.scale.x = s;
    head.add(put(moustache, 0, -0.135, 0.325, -0.1, s * 0.34));
  }
  if (g.moustache === 'beard') {
    // Broda leży na kołnierzu i zasłania podbródek, a usta zostają widoczne.
    head.add(
      put(ball(0.24, g.hair, 'matte', [1.12, 0.95, 0.62]), 0, -0.4, 0.2),
      put(ball(0.15, g.hair, 'matte', [1, 1.3, 0.6]), 0, -0.56, 0.24),
      ...[-1, 1].map((s) => put(ball(0.12, g.hair, 'matte', [0.6, 1.5, 0.9]), s * 0.29, -0.2, 0.1)),
    );
  }
  for (const extra of FACES[g.face ?? 'none']()) head.add(extra);
  return head;
}

/** Lufy. Każda kończy się w tym samym miejscu i jest tak samo szeroka, żeby nabój siedział w niej tak samo widoczny. */
const BARRELS: Record<Weapon, (g: General) => THREE.Object3D[]> = {
  blunderbuss: () => [
    put(lathe([[0, 0], [0.05, 0], [0.056, 0.06], [0.045, 0.3], [0.055, 0.44], [0.1, 0.56], [0.145, 0.64], [0.15, 0.67], [0.125, 0.67], [0.075, 0.56], [0, 0.5]], '#8c8f9c', 'shiny', 12), 0, 0, 0, Math.PI / 2),
    ...[0.1, 0.3].map((z) => put(tube(0.063, 0.063, 0.035, GOLD, 'shiny', 10), 0, 0, z, Math.PI / 2)),
  ],
  /** Trąbka z trzema wentylami. */
  trumpet: () => [
    put(lathe([[0, 0], [0.03, 0], [0.03, 0.38], [0.05, 0.5], [0.09, 0.59], [0.16, 0.655], [0.17, 0.67], [0.13, 0.67], [0.07, 0.58], [0, 0.5]], '#e8b23c', 'shiny', 14), 0, 0, 0, Math.PI / 2),
    path([[0, 0, 0.02], [0, -0.11, 0.03], [0, -0.12, 0.2], [0, -0.11, 0.36], [0, 0, 0.38]], 0.024, '#d79c2c', 'shiny', 18),
    ...[0.13, 0.2, 0.27].flatMap((z) => [put(tube(0.03, 0.03, 0.16, '#d79c2c', 'shiny', 8), 0, -0.01, z), put(tube(0.02, 0.02, 0.03, '#f7eedf', 'shiny', 8), 0, 0.09, z)]),
  ],
  /** Rura z kranem. Ktoś ma w koszarach sucho. */
  pipe: () => [
    put(lathe([[0, 0], [0.06, 0], [0.06, 0.52], [0.15, 0.53], [0.15, 0.67], [0.12, 0.67], [0.08, 0.56], [0, 0.5]], '#7f8792', 'shiny', 12), 0, 0, 0, Math.PI / 2),
    ...[0.05, 0.4].map((z) => put(tube(0.085, 0.085, 0.07, '#5f6672', 'shiny', 6), 0, 0, z, Math.PI / 2)),
    put(tube(0.02, 0.02, 0.12, '#5f6672', 'shiny', 6), 0, 0.1, 0.23),
    put(ring(0.095, 0.03, '#c32633'), 0, 0.17, 0.23, Math.PI / 2),
    ...[0, 1].map((i) => put(box(0.15, 0.016, 0.024, '#c32633', 'shiny'), 0, 0.17, 0.23, 0, (i * Math.PI) / 2)),
  ],
  /** Złożony parasol w kolorach munduru. */
  umbrella: (g) => [
    put(lathe([[0, 0], [0.032, 0], [0.032, 0.52], [0, 0.52]], '#4a4a55', 'shiny', 8), 0, 0, 0, Math.PI / 2),
    ...Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      const from = [Math.sin(a) * 0.04, Math.cos(a) * 0.04, 0.08] as const;
      const to = [Math.sin(a) * 0.115, Math.cos(a) * 0.115, 0.56] as const;
      return limb(from, to, 0.036, i % 2 ? g.trim : g.uniform, 'matte', 5);
    }),
    put(lathe([[0.13, 0.55], [0.15, 0.56], [0.15, 0.67], [0.125, 0.67], [0.1, 0.56]], '#4a4a55', 'shiny', 12), 0, 0, 0, Math.PI / 2),
  ],
};

/** Broń generała. Lufa patrzy w +z. */
export function gunModel(g: General, loaded: boolean): THREE.Group {
  const gun = group(
    ...BARRELS[g.weapon ?? 'blunderbuss'](g),
    put(slab((s) => {
      s.moveTo(0.36, 0.0);
      s.lineTo(-0.02, 0.02);
      s.lineTo(-0.13, -0.03);
      s.lineTo(-0.2, -0.17);
      s.lineTo(-0.15, -0.21);
      s.lineTo(-0.08, -0.19);
      s.lineTo(-0.03, -0.075);
      s.lineTo(0.36, -0.045);
    }, 0.045, 0.014, '#8a4a22'), 0, -0.02, 0, 0, -Math.PI / 2),
    put(slab((s) => {
      s.moveTo(0, 0);
      s.lineTo(-0.04, 0.035);
      s.lineTo(-0.03, 0.07);
      s.lineTo(0.02, 0.012);
    }, 0.02, 0.006, '#565965', 'shiny'), 0.02, 0.04, 0.0, 0, -Math.PI / 2),
    put(slab((s) => {
      s.absarc(0, 0, 0.05, 0, Math.PI * 2, false);
      s.holes.push(new THREE.Path().absarc(0, 0, 0.034, 0, Math.PI * 2, true) as THREE.Path);
    }, 0.012, 0, GOLD, 'shiny'), 0, -0.1, 0.03, 0, Math.PI / 2),
  );
  if (loaded) gun.add(put(lathe([[0.085, 0], [0.09, 0.1], [0.065, 0.18], [0.025, 0.225], [0, 0.23]], '#ffbf3a', 'shiny', 10), 0, 0, 0.55, Math.PI / 2));
  return gun;
}

/** Wielki mosiężny nabój, żeby było go widać z drugiego końca placu. */
export function bulletMesh(): THREE.Group {
  return bake(group(
    put(lathe([[0, -0.2], [0.13, -0.2], [0.13, -0.17], [0.11, -0.16], [0.12, 0.06], [0.1, 0.17], [0.045, 0.25], [0, 0.26]], '#ffb92e', 'shiny', 10), 0, 0, 0, Math.PI / 2),
    put(tube(0.124, 0.124, 0.035, '#b5651d', 'shiny', 10), 0, 0, 0.03, Math.PI / 2),
  ));
}

function wing(side: number): THREE.Group {
  const spine: [number, number, number][] = [[0, 0, 0], [side * 0.14, 0.5, -0.1], [side * 0.14, 1.0, -0.08], [side * 0.0, 1.38, 0.1], [-side * 0.1, 1.46, 0.3]];
  const curve = new THREE.CatmullRomCurve3(spine.map((p) => new THREE.Vector3(...p)));
  const g = group(path(spine, 0.032, '#a5342f', 'matte', 12));
  for (let i = 2; i < 13; i++) {
    const p = curve.getPoint(i / 13);
    g.add(put(ball(0.19, i % 2 ? '#fbf6ea' : '#dcd6ca', 'matte', [1, 0.3, 0.12], 1), p.x + side * 0.16, p.y, p.z - 0.06, 0, 0, side * (0.8 - i * 0.05)));
  }
  return g;
}

/** Peleryna z fałdami. Leży na plecach (`radius` to grubość ciała na danej wysokości) i kończy się nad piętami, żeby nogi miały miejsce na krok. */
function cape(color: string, collar: string, fat: number, radius: (y: number) => number): THREE.Group {
  const heights = [1.42, 1.3, 1.1, 0.88, 0.66, 0.38];
  let widest = 0;
  const outside = heights.map((y, i) => {
    // Materiał opada prosto z najszerszego miejsca, a nie wraca pod brzuch.
    widest = Math.max(widest, (y > 0.5 ? radius(y) : 0) * fat + 0.07 + i * 0.012);
    return [widest, y] as const;
  });
  // Od środka też jest materiał, bo ścianki widać tylko z jednej strony.
  const profile = [...[...outside].reverse(), ...outside.map(([r, y]) => [r - 0.06, y] as const)].map(([r, y]) => new THREE.Vector2(r, y));
  const geometry = new THREE.LatheGeometry(profile, 12, Math.PI - 1.35, 2.7);
  const at = geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const column = Math.floor(i / profile.length);
    // Fałdy idą tylko na zewnątrz, bo w zagłębieniach materiał wchodziłby w ciało.
    const wave = column % 2 ? 1 + 0.11 * Math.max(0, 1.2 - at.getY(i)) : 1;
    at.setXYZ(i, at.getX(i) * wave, at.getY(i) + (column % 2 ? 0.03 : 0) * Number(at.getY(i) < 0.5), at.getZ(i) * wave);
  }
  const top = radius(1.4) * fat + 0.1;
  return group(
    part(geometry, color),
    path([[-top, 1.42, 0.06], [-top * 0.8, 1.45, -top * 0.7], [0, 1.47, -top * 1.05], [top * 0.8, 1.45, -top * 0.7], [top, 1.42, 0.06]], 0.075, collar, 'matte', 12),
    ...[-1, 1].map((s) => put(ball(0.07, GOLD, 'shiny'), s * top, 1.41, 0.08)),
  );
}

/** Szelki plecaka, żeby było go widać także z przodu. */
const straps = (fat: number, radius: (y: number) => number): THREE.Mesh[] => [-1, 1].map((s) => path([
  [s * 0.2, 1.2, -radius(1.2) * fat], [s * 0.21, 1.4, -radius(1.4) * fat * 0.75], [s * 0.22, 1.47, 0], [s * 0.23, 1.38, radius(1.38) * fat * 0.85],
  ...[1.24, 1.1, 0.95].map((y, i) => [Math.sin(0.5 + i * 0.12) * s * (radius(y) + 0.02) * fat, y, Math.cos(0.5 + i * 0.12) * (radius(y) + 0.02) * fat] as const),
], 0.045, '#4a3626', 'matte', 16));

/** Plecak ze zrolowanym kocem i menażką. */
const backpack = (color: string): THREE.Group => group(
  box(0.6, 0.62, 0.28, '#6b6a43'),
  put(box(0.62, 0.24, 0.31, '#7d7b50'), 0, 0.22, -0.01),
  ...[-1, 1].map((s) => put(box(0.06, 0.34, 0.03, '#4a3626'), s * 0.17, 0.02, -0.165)),
  limb([-0.36, 0.42, 0], [0.36, 0.42, 0], 0.115, color, 'matte', 8),
  ...[-1, 1].map((s) => put(tube(0.125, 0.125, 0.05, '#4a3626', 'matte', 8), s * 0.2, 0.42, 0, 0, 0, Math.PI / 2)),
  put(tube(0.1, 0.1, 0.16, '#9aa3b2', 'shiny', 10), 0.22, -0.12, -0.2),
);

export type GeneralModel = {
  /** Cały generał. Wewnątrz są części, które ruszają się osobno. */
  root: THREE.Group;
  upper: THREE.Group;
  legs: [THREE.Group, THREE.Group];
  armed: THREE.Group;
  empty: THREE.Group;
  /** Ręka bez broni, do minigier, w których się nie strzela. */
  free: THREE.Group;
  hat: THREE.Mesh;
};

/** Wysokość bioder. Wokół nich kiwa się tułów i nogi. */
export const HIP = 0.62;

const PROFILES: Record<Build, readonly (readonly [r: number, y: number])[]> = {
  egg: [[0.52, 0.46], [0.56, 0.56], [0.55, 0.7], [0.57, 0.86], [0.51, 1.07], [0.41, 1.27], [0.27, 1.41], [0.17, 1.47]],
  barrel: [[0.42, 0.46], [0.46, 0.56], [0.48, 0.7], [0.53, 0.9], [0.57, 1.12], [0.5, 1.29], [0.3, 1.41], [0.17, 1.47]],
  pear: [[0.53, 0.46], [0.57, 0.56], [0.57, 0.7], [0.52, 0.86], [0.41, 1.07], [0.35, 1.27], [0.25, 1.41], [0.17, 1.47]],
};

export function generalModel(g: General): GeneralModel {
  const fat = g.girth;
  const feet = g.feet ?? 'boots';
  const [shin, shoe, finish] = ({
    boots: [BOOT, BOOT, 'shiny'],
    slippers: ['#8e93a8', g.trim, 'matte'],
    wellies: ['#f0c419', '#f0c419', 'shiny'],
    sandals: ['#f4f1ea', '#f4f1ea', 'matte'],
  } as const)[feet];
  const leg = (s: number) => {
    // Punkt (0, 0, 0) to biodro, bo wokół niego noga się kiwa.
    const parts = group(
      put(ball(0.21, TROUSERS, 'matte', [1.05, 1.1, 1], 1), 0, -0.08, 0),
      put(tube(feet === 'wellies' ? 0.165 : 0.14, 0.12, 0.4, shin, finish, 8), 0, -0.33, 0),
      put(ball(0.155, shoe, finish, [0.95, 0.68, 1.6], 1), 0, -HIP + 0.095, 0.09),
    );
    // Kapcie z pomponem. Do emerytury dwa lata, nie będzie się męczyć w oficerkach.
    if (feet === 'slippers') parts.add(put(ball(0.06, '#fff6f0'), 0, -HIP + 0.2, 0.2));
    // Klapki: podeszwa i szeroki pasek na skarpecie.
    if (feet === 'sandals') parts.add(put(box(0.31, 0.05, 0.52, '#35313c'), 0, -HIP + 0.025, 0.09), put(ball(0.162, g.trim, 'matte', [1, 0.7, 0.55], 1), 0, -HIP + 0.1, 0.15));
    return put(group(bake(parts)), s * 0.2 * fat, HIP, 0);
  };
  const legs: GeneralModel['legs'] = [leg(-1), leg(1)];

  // Najszersze miejsce ma w każdej sylwetce 0,57 m, więc wszystkich trafia się tak samo.
  const profile = PROFILES[g.build ?? 'egg'];
  const radius = (y: number) => {
    for (let i = 1; i < profile.length; i++) {
      const [r1, y1] = profile[i - 1]!;
      const [r2, y2] = profile[i]!;
      if (y <= y2) return r1 + ((r2 - r1) * (y - y1)) / (y2 - y1);
    }
    return 0.2;
  };
  const belt = Math.max(radius(0.68), radius(0.78)) + 0.03;
  const front = g.front ?? 'sash';
  const body = group(
    lathe([[0.28, 0.5], ...profile], g.uniform, 'matte', 16),
    put(lathe([[belt - 0.02, 0], [belt, 0.05], [belt - 0.02, 0.1]], '#3b2620', 'matte', 16), 0, 0.68, 0),
    put(box(0.19, 0.15, 0.04, GOLD, 'shiny'), 0, 0.73, belt - 0.01),
    tube(0.2, 0.25, 0.14, g.trim, 'matte', 10).translateY(1.47),
  );
  const onBody = (o: THREE.Object3D, a: number, y: number, out: number) => {
    const r = radius(y) + out;
    return put(o, Math.sin(a) * r, y, Math.cos(a) * r, 0, a);
  };
  if (front === 'apron') {
    for (let i = -2; i <= 2; i++) body.add(put(box(0.27, 0.68, 0.03, i % 2 ? '#e9dfcd' : '#f3eadb'), Math.sin(i * 0.4) * 0.6, 0.76, Math.cos(i * 0.4) * 0.6, 0, i * 0.4));
    for (const [a, y, r] of [[0.3, 0.72, 0.075], [-0.4, 0.92, 0.055], [0.05, 0.55, 0.06], [-0.65, 0.6, 0.05]] as const) body.add(put(ball(r, '#a33a26', 'matte', [1, 1.2, 0.2]), Math.sin(a) * 0.625, y, Math.cos(a) * 0.625, 0, a));
  } else {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) body.add(onBody(ball(0.034, GOLD, 'shiny', [1, 1, 0.6]), s * 0.24, 0.88 + i * 0.16, 0.01));
    const medal = (a: number, y: number, metal: string) => body.add(onBody(group(
      put(box(0.075, 0.04, 0.025, '#fbf7ee'), 0, 0.02, 0),
      put(box(0.075, 0.04, 0.025, '#d0252f'), 0, -0.02, 0),
      put(ball(0.042, metal, 'shiny', [1, 1, 0.5]), 0, -0.075, 0),
    ), a, y, 0.025));
    if (front === 'sash') {
      const sash: [number, number, number][] = [];
      for (let i = 0; i <= 9; i++) {
        const y = 0.76 + i * 0.062;
        const a = 1.0 - i * 0.235;
        const r = radius(y) + 0.02;
        sash.push([Math.sin(a) * r, y, Math.cos(a) * r]);
      }
      body.add(path(sash, 0.048, g.trim, 'matte', 12));
      // Ordery za długoletnie siedzenie
      for (let row = 0; row < 2; row++) for (let i = 0; i < 3 - row; i++) medal(0.4 + i * 0.2, 1.17 - row * 0.17, row ? '#d5dae2' : GOLD);
    }
    if (front === 'medals') for (const s of [-1, 1]) for (let row = 0; row < 3; row++) for (let i = 0; i < 3; i++) medal(s * (0.42 + i * 0.2), 1.2 - row * 0.15, (row + i) % 2 ? '#d5dae2' : GOLD);
  }
  for (const s of [-1, 1]) {
    const pad = group(tube(0.17, 0.19, 0.06, GOLD, 'shiny', 10));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      pad.add(put(box(0.05, 0.1, 0.05, i % 2 ? '#c98f2b' : GOLD), Math.sin(a) * 0.165, -0.06, Math.cos(a) * 0.165, 0, a));
    }
    body.add(put(pad, s * 0.41, 1.35, 0, 0, 0, s * -0.42));
  }
  body.scale.set(fat, 1, fat);

  const arm = (s: number, elbow: [number, number, number], hand: [number, number, number]) => {
    const cuff = new THREE.Vector3(...elbow).lerp(new THREE.Vector3(...hand), 0.8);
    return group(
      limb([s * 0.41 * fat, 1.23, 0], elbow, 0.12, g.uniform),
      limb(elbow, hand, 0.105, g.uniform),
      limb([cuff.x, cuff.y, cuff.z], hand, 0.128, g.trim),
      put(ball(0.135, GLOVE, 'matte', [1, 1, 1], 1), hand[0], hand[1], hand[2] + 0.08),
    );
  };
  const torso = group(body, put(face(g), 0, 1.71, 0.02), arm(1, [0.77 * fat, 0.97, 0.04], [0.62 * fat, 0.74, 0.34]));
  if (g.back === 'wings') for (const s of [-1, 1]) torso.add(put(wing(s), s * 0.27, 0.86, -0.44));
  if (g.back === 'cape') torso.add(cape(g.trim, g.uniform, fat, radius));
  if (g.back === 'pack') torso.add(put(backpack(g.trim), 0, 1.0, -0.52 * fat - 0.12), ...straps(fat, radius));

  const shoulder = 1.23;
  // Prawa ręka ma trzy wersje: celuje, zwisa bezradnie z pustą bronią albo nie ma broni.
  const armed = group(bake(put(group(arm(-1, [-0.68 * fat, 0.98, 0.12], [-0.46, 1.06, 0.54]), put(gunModel(g, true), -0.46, 1.11, 0.66)), 0, -shoulder, 0)));
  const empty = group(bake(put(group(arm(-1, [-0.75 * fat, 1.0, 0.02], [-0.78 * fat, 0.7, 0.22]), put(gunModel(g, false), -0.78 * fat, 0.64, 0.32, 1.15)), 0, -shoulder, 0)));
  const free = group(bake(put(group(arm(-1, [-0.77 * fat, 0.97, 0.04], [-0.62 * fat, 0.74, 0.34])), 0, -shoulder, 0)));
  armed.position.y = empty.position.y = free.position.y = shoulder;

  const upper = group(bake(torso), armed, empty, free);
  const hat = hatMesh(g);
  // Po tych nazwach minigry znajdują w gotowej figurce części, które same poruszają.
  hat.name = 'hat';
  free.name = 'arm';
  return { root: group(...legs, upper), upper, legs, armed, empty, free, hat };
}

/** Własna ręka z garłaczem, widziana z oczu generała. */
export function handModel(g: General): { root: THREE.Group; full: THREE.Object3D; spent: THREE.Object3D } {
  const fingers = group(put(ball(0.09, GLOVE, 'matte', [0.95, 1.15, 1.1], 1), 0, -0.12, -0.07));
  for (let i = 0; i < 4; i++) fingers.add(limb([-0.062, -0.055 - i * 0.04, -0.01 - i * 0.014], [0.05, -0.062 - i * 0.04, 0.02 - i * 0.014], 0.025, GLOVE, 'matte', 6));
  fingers.add(
    limb([0.052, -0.055, -0.1], [0.055, -0.01, 0.03], 0.026, GLOVE, 'matte', 6),
    limb([0, -0.19, -0.15], [-0.01, -0.23, -0.21], 0.098, g.trim, 'matte', 8),
    limb([-0.012, -0.25, -0.24], [-0.11, -0.48, -0.66], 0.115, g.uniform, 'matte', 8),
    put(ball(0.026, GOLD, 'shiny'), 0.085, -0.22, -0.2),
  );
  const full = bake(gunModel(g, true), { shadows: false });
  const spent = bake(gunModel(g, false), { shadows: false });
  return { root: group(full, spent, bake(fingers, { shadows: false })), full, spent };
}

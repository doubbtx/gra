import * as THREE from 'three';
import type { General, HatShape } from '../data/generals.ts';
import { bake, ball, box, group, lathe, limb, path, put, slab, tube, type Finish } from './kit.ts';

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
};

const HAT_FINISH: Partial<Record<HatShape, Finish>> = { hussar: 'shiny', hardhat: 'shiny' };

/** Czapka jako jedna bryła, bo stos potrafi ich mieć kilkanaście. */
export function hatMesh(general: General): THREE.Mesh {
  return bake(HATS[general.hat](general), { only: HAT_FINISH[general.hat] ?? 'matte' }).children[0] as THREE.Mesh;
}

function face(g: General): THREE.Group {
  const head = group(
    ball(0.31, SKIN, 'matte', [1, 1.04, 0.96]),
    put(ball(0.27, SKIN, 'matte', [1.17, 0.72, 1.04]), 0, -0.15, 0.03),
    put(ball(0.11, '#dd6248', 'matte', [1.1, 0.95, 1.15]), 0, -0.03, 0.34),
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
  return head;
}

/** Garłacz. Lufa patrzy w +z. */
export function blunderbuss(loaded: boolean): THREE.Group {
  const gun = group(
    put(lathe([[0, 0], [0.05, 0], [0.056, 0.06], [0.045, 0.3], [0.055, 0.44], [0.1, 0.56], [0.145, 0.64], [0.15, 0.67], [0.125, 0.67], [0.075, 0.56], [0, 0.5]], '#8c8f9c', 'shiny', 12), 0, 0, 0, Math.PI / 2),
    ...[0.1, 0.3].map((z) => put(tube(0.063, 0.063, 0.035, GOLD, 'shiny', 10), 0, 0, z, Math.PI / 2)),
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

export function generalModel(g: General): GeneralModel {
  const fat = g.girth;
  const slippers = g.extra === 'slippers';
  const leg = (s: number) => {
    // Punkt (0, 0, 0) to biodro, bo wokół niego noga się kiwa.
    const parts = group(
      put(ball(0.21, TROUSERS, 'matte', [1.05, 1.1, 1], 1), 0, -0.08, 0),
      put(tube(0.14, 0.12, 0.4, slippers ? '#8e93a8' : BOOT, slippers ? 'matte' : 'shiny', 8), 0, -0.33, 0),
      put(ball(0.155, slippers ? g.trim : BOOT, slippers ? 'matte' : 'shiny', [0.95, 0.68, 1.6], 1), 0, -HIP + 0.095, 0.09),
    );
    // Kapcie z pomponem. Do emerytury dwa lata, nie będzie się męczyć w oficerkach.
    if (slippers) parts.add(put(ball(0.06, '#fff6f0'), 0, -HIP + 0.2, 0.2));
    return put(group(bake(parts)), s * 0.2 * fat, HIP, 0);
  };
  const legs: GeneralModel['legs'] = [leg(-1), leg(1)];

  const profile = [[0.52, 0.46], [0.56, 0.56], [0.55, 0.7], [0.57, 0.86], [0.51, 1.07], [0.41, 1.27], [0.27, 1.41], [0.17, 1.47]] as const;
  const radius = (y: number) => {
    for (let i = 1; i < profile.length; i++) {
      const [r1, y1] = profile[i - 1]!;
      const [r2, y2] = profile[i]!;
      if (y <= y2) return r1 + ((r2 - r1) * (y - y1)) / (y2 - y1);
    }
    return 0.2;
  };
  const body = group(
    lathe([[0.28, 0.5], ...profile], g.uniform, 'matte', 16),
    put(lathe([[0.565, 0], [0.585, 0.05], [0.565, 0.1]], '#3b2620', 'matte', 16), 0, 0.68, 0),
    put(box(0.19, 0.15, 0.04, GOLD, 'shiny'), 0, 0.73, 0.575),
    tube(0.2, 0.25, 0.14, g.trim, 'matte', 10).translateY(1.47),
  );
  const onBody = (o: THREE.Object3D, a: number, y: number, out: number) => {
    const r = radius(y) + out;
    return put(o, Math.sin(a) * r, y, Math.cos(a) * r, 0, a);
  };
  if (g.extra === 'apron') {
    for (let i = -2; i <= 2; i++) body.add(put(box(0.27, 0.68, 0.03, i % 2 ? '#e9dfcd' : '#f3eadb'), Math.sin(i * 0.4) * 0.6, 0.76, Math.cos(i * 0.4) * 0.6, 0, i * 0.4));
    for (const [a, y, r] of [[0.3, 0.72, 0.075], [-0.4, 0.92, 0.055], [0.05, 0.55, 0.06], [-0.65, 0.6, 0.05]] as const) body.add(put(ball(r, '#a33a26', 'matte', [1, 1.2, 0.2]), Math.sin(a) * 0.625, y, Math.cos(a) * 0.625, 0, a));
  } else {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) body.add(onBody(ball(0.034, GOLD, 'shiny', [1, 1, 0.6]), s * 0.24, 0.88 + i * 0.16, 0.01));
    const sash: [number, number, number][] = [];
    for (let i = 0; i <= 9; i++) {
      const y = 0.76 + i * 0.062;
      const a = 1.0 - i * 0.235;
      const r = radius(y) + 0.02;
      sash.push([Math.sin(a) * r, y, Math.cos(a) * r]);
    }
    body.add(path(sash, 0.048, g.trim, 'matte', 12));
    // Ordery za długoletnie siedzenie
    for (let row = 0; row < 2; row++) for (let i = 0; i < 3 - row; i++) {
      body.add(onBody(group(
        put(box(0.075, 0.04, 0.025, '#fbf7ee'), 0, 0.02, 0),
        put(box(0.075, 0.04, 0.025, '#d0252f'), 0, -0.02, 0),
        put(ball(0.042, row ? '#d5dae2' : GOLD, 'shiny', [1, 1, 0.5]), 0, -0.075, 0),
      ), 0.4 + i * 0.2, 1.17 - row * 0.17, 0.025));
    }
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
  if (g.extra === 'wings') for (const s of [-1, 1]) torso.add(put(wing(s), s * 0.27, 0.86, -0.44));

  const shoulder = 1.23;
  // Prawa ręka ma trzy wersje: celuje, zwisa bezradnie z pustą bronią albo nie ma broni.
  const armed = group(bake(put(group(arm(-1, [-0.68 * fat, 0.98, 0.12], [-0.46, 1.06, 0.54]), put(blunderbuss(true), -0.46, 1.11, 0.66)), 0, -shoulder, 0)));
  const empty = group(bake(put(group(arm(-1, [-0.75 * fat, 1.0, 0.02], [-0.78 * fat, 0.7, 0.22]), put(blunderbuss(false), -0.78 * fat, 0.64, 0.32, 1.15)), 0, -shoulder, 0)));
  const free = group(bake(put(group(arm(-1, [-0.77 * fat, 0.97, 0.04], [-0.62 * fat, 0.74, 0.34])), 0, -shoulder, 0)));
  armed.position.y = empty.position.y = free.position.y = shoulder;

  const upper = group(bake(torso), armed, empty, free);
  const hat = hatMesh(g);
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
  const full = bake(blunderbuss(true), { shadows: false });
  const spent = bake(blunderbuss(false), { shadows: false });
  return { root: group(full, spent, bake(fingers, { shadows: false })), full, spent };
}

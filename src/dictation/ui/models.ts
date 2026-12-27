import * as THREE from 'three';
import { bake, ball, box, group, limb, paintLast, path, put, sign, tube } from '../../ui/kit.ts';
import { DESK, LOOK } from '../data/look.ts';

function dice(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export type Machine = {
  root: THREE.Group;
  /** Karetka z wałkiem i kartką. Jeździ w lewo, gdy ktoś pisze. */
  carriage: THREE.Group;
  /** Dźwignia czcionki, która wyskakuje przy każdym uderzeniu. */
  hammer: THREE.Object3D;
  paper: THREE.Object3D;
};

/** Maszyna do pisania. Klawisze ma od strony +z, a wałek z tyłu. `paper` to wysokość wystającej kartki. */
export function machineModel(color: string, paper: number): Machine {
  const body = group(
    put(box(0.78, 0.07, 0.62, LOOK.machine), 0, 0.045, 0.04),
    put(box(0.74, 0.2, 0.3, color), 0, 0.17, -0.12),
    put(box(0.8, 0.05, 0.34, LOOK.machineLight), 0, 0.285, -0.12),
    // Boki opadają do klawiatury.
    ...[-1, 1].map((s) => limb([s * 0.37, 0.25, 0], [s * 0.37, 0.08, 0.33], 0.035, color, 'matte', 6)),
    ...[-1, 1].map((s) => put(tube(0.1, 0.1, 0.045, LOOK.roller, 'shiny', 12), s * 0.2, 0.33, -0.12)),
    ...[-1, 1].map((s) => put(tube(0.03, 0.03, 0.06, LOOK.red, 'shiny', 8), s * 0.2, 0.35, -0.12)),
    put(box(0.3, 0.05, 0.02, LOOK.gold, 'shiny'), 0, 0.17, 0.035),
  );
  for (let row = 0; row < 4; row++) {
    const y = 0.2 - row * 0.036;
    const z = 0.1 + row * 0.068;
    if (row === 3) body.add(put(box(0.36, 0.022, 0.045, LOOK.key), 0, y, z));
    else for (let i = 0; i < 10; i++) {
      const x = (i - 4.5) * 0.068 + row * 0.012;
      body.add(put(tube(0.026, 0.026, 0.018, LOOK.key, 'shiny', 8), x, y, z), put(tube(0.007, 0.007, 0.05, LOOK.steel, 'matte', 4), x, y - 0.03, z));
    }
  }
  const roller = group(
    put(tube(0.062, 0.062, 0.86, LOOK.roller, 'shiny', 14), 0, 0, 0, 0, 0, Math.PI / 2),
    ...[-1, 1].map((s) => put(tube(0.075, 0.075, 0.06, LOOK.machine, 'shiny', 12), s * 0.47, 0, 0, 0, 0, Math.PI / 2)),
    // Dźwignia powrotu karetki.
    path([[-0.44, 0.02, 0.05], [-0.52, 0.05, 0.12], [-0.6, 0.03, 0.2]], 0.014, LOOK.steel, 'shiny'),
  );
  const carriage = group(bake(roller));
  const sheet = group(put(box(0.54, paper, 0.008, LOOK.paper), 0, paper / 2, -0.055, -0.12));
  const page = bake(sheet, { vary: 0.01 });
  carriage.add(page);
  carriage.position.set(0, 0.36, -0.12);
  const hammer = group(bake(limb([0, 0, 0], [0, 0.15, 0.01], 0.008, LOOK.steel, 'shiny', 4)));
  hammer.position.set(0, 0.27, 0.03);
  return { root: group(bake(body), carriage, hammer), carriage, hammer, paper: page };
}

/** Biurko z tabliczką z przodu. Generał stoi za nim, od strony -z. */
export function deskModel(color: string): THREE.Group {
  const { top, width: w, deep: d } = DESK;
  const random = dice(Math.round(new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }).h * 1000) + 3);
  const g = group(
    put(box(w, 0.07, d, LOOK.desk[1]), 0, top - 0.035, 0),
    put(box(w + 0.06, 0.03, d + 0.06, LOOK.deskDark), 0, top - 0.085, 0),
    put(box(w - 0.08, top - 0.14, 0.05, LOOK.desk[2]), 0, (top - 0.1) / 2 + 0.02, d / 2 - 0.1),
    ...[-1, 1].map((s) => put(box(0.07, top - 0.1, d - 0.1, LOOK.deskDark), s * (w / 2 - 0.05), (top - 0.1) / 2, 0)),
    put(box(w, 0.05, 0.04, color), 0, 0.1, d / 2 - 0.06),
  );
  // Każdy ma na biurku coś, co nie jest pracą.
  const thing = Math.floor(random() * 4);
  if (thing === 0) g.add(put(tube(0.055, 0.045, 0.11, '#e8e2d2', 'shiny', 10), 0.62, top + 0.055, 0.12), put(tube(0.046, 0.046, 0.01, '#4a2c1c', 'shiny', 10), 0.62, top + 0.107, 0.12));
  if (thing === 1) for (let i = 0; i < 6; i++) g.add(put(box(0.24, 0.016, 0.3, i % 3 ? LOOK.paper : '#d9b98a'), 0.6 + random() * 0.03, top + 0.01 + i * 0.017, 0.02, 0, random() * 0.3 - 0.15));
  if (thing === 2) g.add(put(tube(0.05, 0.06, 0.1, LOOK.ink, 'shiny', 8), 0.6, top + 0.05, 0.1), put(tube(0.03, 0.03, 0.03, LOOK.roller, 'shiny', 8), 0.6, top + 0.115, 0.1));
  if (thing === 3) g.add(put(box(0.24, 0.05, 0.17, '#e9dfcd'), 0.6, top + 0.03, 0.08, 0, 0.3), put(box(0.2, 0.05, 0.07, '#8a5a2e'), 0.59, top + 0.075, 0.08, 0, 0.3));
  return bake(g, { grounded: true });
}

/** Rozprysk atramentu: jeden duży placek i kilka kropel dookoła. */
export function blotModel(): THREE.Group {
  const random = dice(17);
  const g = group(ball(0.2, LOOK.ink, 'shiny', [1, 0.86, 0.28], 2));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + random() * 0.5;
    const far = 0.17 + random() * 0.13;
    g.add(put(ball(0.03 + random() * 0.05, LOOK.ink, 'shiny', [1, 1, 0.4], 1), Math.cos(a) * far, Math.sin(a) * far, 0));
  }
  for (const [x, long] of [[-0.09, 0.2], [0.04, 0.3], [0.13, 0.16]] as const) g.add(limb([x, -0.1, 0.01], [x, -0.1 - long, 0.01], 0.022, LOOK.ink, 'shiny', 5));
  return bake(g, { vary: 0 });
}

export type Office = {
  root: THREE.Group;
  /** Szczekaczka na ścianie. Drży, gdy pani Halinka mówi. */
  horn: THREE.Group;
};

/** Kancelaria: ściana, szafy z aktami, zegar i szczekaczka. Rząd biurek stoi przed nią. */
export function officeModel(): Office {
  const root = new THREE.Group();
  const random = dice(41);
  const back = -2.3;
  const wall = group(
    put(box(46, 12, 0.3, LOOK.wall), 0, 6, back - 0.15),
    put(box(46, 1.7, 0.05, LOOK.oil), 0, 0.85, back + 0.02),
    put(box(46, 0.06, 0.07, LOOK.oilLine), 0, 1.72, back + 0.03),
    put(box(46, 0.22, 0.09, LOOK.skirting), 0, 0.11, back + 0.05),
  );
  root.add(paintLast(bake(wall, { vary: 0.012 })));

  const floor = group();
  for (let row = 0; row < 12; row++) for (let i = 0; i < 24; i++) floor.add(put(box(1.18, 0.08, 1.18, LOOK.floor[(row + i) % 2 ? 0 : 1 + Math.floor(random() * 2)]!), (i - 11.5) * 1.2, -0.04, back + 0.5 + row * 1.2));
  floor.add(put(box(60, 0.05, 40, LOOK.floor[1]), 0, -0.11, 14));
  root.add(paintLast(bake(floor, { vary: 0.03 })));

  const things = group();
  // Szafy z aktami po bokach, z papierami, które się nie zmieściły.
  for (const [x, count] of [[-7.4, 3], [7.0, 4]] as const) {
    for (let i = 0; i < count; i++) {
      const at = x + (i - (count - 1) / 2) * 0.86;
      things.add(put(box(0.82, 2.1, 0.6, i % 2 ? LOOK.cabinet : LOOK.cabinetDark), at, 1.05, back + 0.36));
      for (let drawer = 0; drawer < 4; drawer++) {
        const out = random() < 0.16 ? 0.16 : 0;
        const y = 0.3 + drawer * 0.5;
        things.add(put(box(0.72, 0.43, 0.05 + out, LOOK.cabinet), at, y, back + 0.67 + out / 2), put(box(0.2, 0.05, 0.04, LOOK.steel, 'shiny'), at, y + 0.06, back + 0.72 + out), put(box(0.24, 0.1, 0.02, LOOK.paper), at, y - 0.08, back + 0.7 + out));
      }
      for (let pile = 0; pile < 5 + random() * 9; pile++) things.add(put(box(0.5, 0.045, 0.4, [LOOK.paper, '#d9b98a', '#c9b48f', '#b9c4b0'][Math.floor(random() * 4)]!), at + random() * 0.08 - 0.04, 2.13 + pile * 0.047, back + 0.38, 0, random() * 0.4 - 0.2));
    }
  }
  // Paprotka, której nikt nie podlewa, a rośnie.
  const fern = group(put(tube(0.24, 0.17, 0.34, '#a4583c'), 0, 0.17, 0), put(tube(0.21, 0.21, 0.03, '#4a3626'), 0, 0.33, 0));
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const far = 0.32 + random() * 0.26;
    fern.add(path([[0, 0.3, 0], [Math.cos(a) * far * 0.5, 0.72 + random() * 0.25, Math.sin(a) * far * 0.5], [Math.cos(a) * far, 0.5 + random() * 0.2, Math.sin(a) * far]], 0.035, LOOK.leaf[i % 3]!, 'matte', 6));
  }
  things.add(put(fern, -5.45, 0, back + 0.5));
  // Kaloryfer pod szczekaczką.
  for (let i = 0; i < 13; i++) things.add(put(box(0.11, 0.72, 0.13, '#e2ddcc'), (i - 6) * 0.15, 0.56, back + 0.16));
  things.add(limb([-1.05, 0.28, back + 0.16], [1.05, 0.28, back + 0.16], 0.035, '#d2ccb8'), limb([1.05, 0.28, back + 0.16], [1.05, 3.6, back + 0.1], 0.03, '#d2ccb8'));
  // Zegar stoi, ale dwa razy na dobę ma rację.
  things.add(put(tube(0.36, 0.36, 0.09, LOOK.deskDark, 'shiny', 20), -2.6, 3.05, back + 0.06, Math.PI / 2), put(tube(0.31, 0.31, 0.1, LOOK.paper, 'matte', 20), -2.6, 3.05, back + 0.065, Math.PI / 2));
  for (let i = 0; i < 12; i++) things.add(put(box(0.025, 0.06, 0.02, LOOK.roller), -2.6 + Math.sin((i * Math.PI) / 6) * 0.25, 3.05 + Math.cos((i * Math.PI) / 6) * 0.25, back + 0.12, 0, 0, (-i * Math.PI) / 6));
  things.add(limb([-2.6, 3.05, back + 0.13], [-2.47, 3.15, back + 0.13], 0.014, LOOK.roller), limb([-2.6, 3.05, back + 0.13], [-2.6, 3.28, back + 0.13], 0.01, LOOK.roller));
  root.add(bake(things, { vary: 0.05 }));
  root.add(put(sign(2.0, 0.86, LOOK.paper, '#a3222c', [['ORTOGRAFIA', 0.3], ['to też broń', 0.24]]), 2.75, 3.02, back + 0.04));
  root.add(put(sign(1.5, 0.62, '#e9cf6a', '#2b2530', [['CISZA', 0.34], ['pisze się sama', 0.22]]), 4.75, 3.0, back + 0.04));
  root.add(put(sign(1.55, 0.7, LOOK.paper, '#2b4a6b', [['INTERESANTÓW', 0.25], ['nie ma', 0.25]]), -4.6, 3.05, back + 0.04));

  const cone = new THREE.CylinderGeometry(0.42, 0.1, 0.5, 18, 1, true).rotateX(Math.PI / 2);
  const bell = new THREE.Mesh(cone);
  bell.userData = { color: LOOK.horn, finish: 'matte' };
  const horn = group(bake(group(
    put(box(0.2, 0.2, 0.3, LOOK.horn), 0, 0, -0.02),
    put(bell, 0, 0, 0.36),
    put(tube(0.4, 0.4, 0.02, '#2b2932', 'matte', 18), 0, 0, 0.34, Math.PI / 2),
    put(tube(0.1, 0.13, 0.16, LOOK.steel, 'shiny', 12), 0, 0, 0.44, Math.PI / 2),
  )));
  horn.position.set(0, 3.2, back + 0.18);
  horn.rotation.x = 0.16;
  root.add(horn);
  return { root, horn };
}

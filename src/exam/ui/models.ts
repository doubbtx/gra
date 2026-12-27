import * as THREE from 'three';
import { bake, box, group, limb, paintLast, path, put, sign, tube } from '../../ui/kit.ts';
import { DESK, LOOK } from '../data/look.ts';

function dice(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export type Lamp = 'off' | 'gold' | 'green' | 'red';
export type Desk = { root: THREE.Group; lamps: Record<Lamp, THREE.Object3D> };

/** Szkolna ławka z lampką. Generał się w niej ledwo mieści. */
export function deskModel(color: string): Desk {
  const root = group(
    bake(
      group(
        put(box(DESK.width, 0.07, 0.56, LOOK.desk[0]), 0, DESK.top - 0.035, 0),
        put(box(DESK.width - 0.08, 0.62, 0.05, LOOK.desk[1]), 0, DESK.top - 0.4, 0.23),
        put(box(DESK.width - 0.08, 0.07, 0.06, color), 0, DESK.top - 0.12, 0.24),
        ...[-1, 1].map((s) => put(box(0.07, DESK.top, 0.5, LOOK.deskDark), s * (DESK.width / 2 - 0.06), DESK.top / 2, 0)),
        // Kałamarz i serce wycięte scyzorykiem w 1974.
        put(tube(0.05, 0.05, 0.05, LOOK.ink, 'shiny', 10), -0.44, DESK.top + 0.02, -0.12),
        put(tube(0.1, 0.12, 0.05, LOOK.deskDark, 'matte', 12), 0.45, DESK.top + 0.025, 0.08),
      ),
      { vary: 0.03 },
    ),
  );
  const lamps = {} as Desk['lamps'];
  for (const kind of ['off', 'gold', 'green', 'red'] as const) {
    const lamp = (lamps[kind] = put(bake(group(tube(0.06, 0.1, 0.17, LOOK[kind], kind === 'off' ? 'shiny' : 'glow', 12))), 0.45, DESK.top + 0.13, 0.08));
    lamp.visible = kind === 'off';
    root.add(lamp);
  }
  return { root, lamps };
}

/** Kartka z literą na patyku. */
export function cardModel(letter: string): THREE.Group {
  const face = put(sign(0.5, 0.56, LOOK.paper, LOOK.red, [[letter, 0.44]]), 0, 0.42, 0.02);
  return group(put(box(0.035, 0.5, 0.03, LOOK.deskDark), 0, 0.1, 0), face);
}

/** Mokra gąbka od tablicy. */
export function spongeModel(): THREE.Group {
  return bake(group(put(box(0.62, 0.24, 0.4, LOOK.sponge), 0, 0.12, 0), put(box(0.6, 0.07, 0.38, '#5f8f5a'), 0, 0.26, 0)), { vary: 0.08 });
}

/** Aula. `board` to tablica z tła: widać ją w menu i na wynikach, a w grze zasłania ją ta z pytaniem. */
export function hallModel(): { root: THREE.Group; board: THREE.Group } {
  const root = new THREE.Group();
  const random = dice(17);
  const back = -1.7;
  const wall = group(put(box(60, 16, 0.3, LOOK.wall), 0, 8, back - 0.2));
  for (let i = 0; i < 34; i++) wall.add(put(box(1.16, 9, 0.08, LOOK.panel[Math.floor(random() * 3)]!), (i - 16.5) * 1.2, 4.6, back));
  wall.add(put(box(60, 0.2, 0.16, LOOK.rail), 0, 0.1, back + 0.05), put(box(60, 0.12, 0.14, LOOK.rail), 0, 1.35, back + 0.05));
  root.add(paintLast(bake(wall, { vary: 0.02 })));

  const floor = group();
  for (let row = 0; row < 14; row++) for (let i = 0; i < 16; i++) floor.add(put(box(2.36, 0.08, 0.66, LOOK.floor[Math.floor(random() * 3)]!), (i - 7.5) * 2.4 + (row % 2) * 1.2, -0.04, back + 0.4 + row * 0.7));
  floor.add(put(box(60, 0.05, 40, LOOK.floor[1]), 0, -0.11, 16));
  root.add(paintLast(bake(floor, { vary: 0.03 })));

  const slab = group(put(box(9.6, 3.1, 0.12, LOOK.frame), 0, 4.45, back + 0.1), put(box(9.3, 2.8, 0.14, LOOK.board), 0, 4.45, back + 0.12), put(box(9.6, 0.09, 0.3, LOOK.frame), 0, 2.9, back + 0.22));
  for (let i = 0; i < 6; i++) slab.add(put(box(0.16, 0.04, 0.04, i % 3 ? LOOK.paper : '#f2b6b0'), -2.4 + i * 0.35 + random() * 0.1, 2.97, back + 0.26, 0, random()));
  const board = group(bake(slab, { vary: 0.04 }), put(sign(7.2, 1.7, LOOK.board, '#f4f1e4', [['EGZAMIN NA GENERAŁA', 0.3], ['ściągać może tylko komisja', 0.19]], false), 0, 4.5, back + 0.21));
  const things = group();
  // Szafa z pomocami naukowymi i paprotka po bokach.
  for (const s of [-1, 1]) {
    things.add(put(box(1.5, 2.5, 0.6, LOOK.deskDark), s * 8.1, 1.25, back + 0.35));
    for (let shelf = 0; shelf < 4; shelf++) {
      things.add(put(box(1.34, 0.5, 0.08, '#3d2a1f'), s * 8.1, 0.45 + shelf * 0.58, back + 0.64));
      for (let i = 0; i < 9; i++) if (random() < 0.86) things.add(put(box(0.1, 0.3 + random() * 0.14, 0.1, ['#a3483f', '#3f6d8a', '#d0a64a', '#5b7d4e', '#efe4cd'][Math.floor(random() * 5)]!), s * 8.1 + (i - 4) * 0.135, 0.38 + shelf * 0.58, back + 0.7, 0, 0, random() * 0.12 - 0.06));
    }
  }
  const fern = group(put(tube(0.24, 0.17, 0.34, '#a4583c'), 0, 0.17, 0));
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const far = 0.32 + random() * 0.26;
    fern.add(path([[0, 0.3, 0], [Math.cos(a) * far * 0.5, 0.72 + random() * 0.25, Math.sin(a) * far * 0.5], [Math.cos(a) * far, 0.5 + random() * 0.2, Math.sin(a) * far]], 0.035, LOOK.leaf[i % 3]!, 'matte', 6));
  }
  things.add(put(fern, 8.1, 2.5, back + 0.35));
  // Globus, na którym nie ma już połowy tych państw.
  things.add(put(tube(0.16, 0.2, 0.06, LOOK.deskDark, 'shiny', 14), -8.1, 2.53, back + 0.35), limb([-8.1, 2.55, back + 0.35], [-8.1, 2.75, back + 0.35], 0.03, LOOK.steel, 'shiny'), put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 2), new THREE.MeshStandardMaterial({ color: '#4d8fb0', flatShading: true, roughness: 0.6 })), -8.1, 3.06, back + 0.35));
  root.add(bake(things, { vary: 0.04 }));
  root.add(board);
  return { root, board };
}

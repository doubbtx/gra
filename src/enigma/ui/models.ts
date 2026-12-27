import * as THREE from 'three';
import { bake, ball, box, group, limb, paintLast, path, put, sign, tube } from '../../ui/kit.ts';
import { DESK, KEY_COLORS, LOOK } from '../data/look.ts';

function dice(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export type Lamp = 'off' | 'gold' | 'green' | 'red';
export type Station = { root: THREE.Group; rotors: THREE.Object3D[]; lamps: Record<Lamp, THREE.Object3D> };

/** Biurko z maszyną szyfrującą: klawisze, trzy wirniki i lampka na wierzchu. */
export function stationModel(color: string): Station {
  const top = DESK.top;
  const machine = group(
    put(box(0.72, 0.2, 0.44, LOOK.wood[0]), 0, top + 0.1, 0.02),
    put(box(0.64, 0.03, 0.36, LOOK.dark, 'shiny'), 0, top + 0.205, 0.02),
    put(box(0.66, 0.05, 0.04, color), 0, top + 0.13, 0.25),
  );
  for (let i = 0; i < 8; i++) machine.add(put(tube(0.032, 0.036, 0.035, KEY_COLORS[i]!, 'shiny', 10), ((i % 4) - 1.5) * 0.14, top + 0.235, 0.06 + Math.floor(i / 4) * 0.1));
  const root = group(
    bake(
      group(
        put(box(DESK.width, 0.07, 0.56, LOOK.desk[0]), 0, top - 0.035, 0),
        put(box(DESK.width - 0.08, 0.72, 0.05, LOOK.desk[1]), 0, top - 0.44, 0.23),
        ...[-1, 1].map((s) => put(box(0.07, top, 0.5, LOOK.deskDark), s * (DESK.width / 2 - 0.06), top / 2, 0)),
        // Kubek po kawie zbożowej i popielniczka z epoki.
        put(tube(0.05, 0.045, 0.1, LOOK.paper, 'shiny', 12), 0.5, top + 0.05, 0.1),
        put(tube(0.075, 0.06, 0.03, LOOK.dark, 'shiny', 12), -0.5, top + 0.015, 0.12),
        machine,
      ),
      { vary: 0.03 },
    ),
  );
  const rotors = [-1, 0, 1].map((i) => {
    const drum = tube(0.085, 0.085, 0.1, LOOK.brass, 'shiny', 14);
    drum.rotation.z = Math.PI / 2;
    const rotor = group(bake(group(drum, ...Array.from({ length: 7 }, (_, k) => put(box(0.08, 0.02, 0.02, LOOK.dark), 0, Math.cos((k / 7) * Math.PI * 2) * 0.087, Math.sin((k / 7) * Math.PI * 2) * 0.087)))));
    root.add(put(rotor, i * 0.15, top + 0.25, -0.08));
    return rotor;
  });
  const lamps = {} as Station['lamps'];
  for (const kind of ['off', 'gold', 'green', 'red'] as const) {
    const lamp = (lamps[kind] = put(bake(group(tube(0.05, 0.075, 0.15, LOOK[kind], kind === 'off' ? 'shiny' : 'glow', 12))), 0.28, top + 0.29, -0.08));
    lamp.visible = kind === 'off';
    root.add(lamp);
  }
  return { root, rotors, lamps };
}

/** Nos, który rośnie kłamcy. Ma metr i zaczyna się w środku twarzy. */
export const noseModel = (): THREE.Group => bake(group(limb([0, 0, 0], [0, 0.06, 1], 0.055, LOOK.nose, 'matte', 10), put(ball(0.075, '#d95c45'), 0, 0.06, 1), put(limb([0, 0, 0], [0.09, 0.13, 0.02], 0.012, LOOK.deskDark), 0.02, 0.09, 0.72), put(ball(0.05, '#5fa04e', 'matte', [1, 0.4, 0.7]), 0.13, 0.23, 0.75)));

/** Kłąb dymu z przegrzanej maszyny. */
export function smokeModel(): THREE.Group {
  const random = dice(5);
  const cloud = group();
  for (let i = 0; i < 8; i++) cloud.add(put(ball(0.12 + random() * 0.1, LOOK.smoke[i % 3]!), (random() - 0.5) * 0.5, random() * 0.35, (random() - 0.5) * 0.3));
  return bake(cloud);
}

/** Schron. `title` to szyld z tła: widać go w menu i na wynikach, a w grze wiszą przed nim taśmy. */
export function bunkerModel(): { root: THREE.Group; title: THREE.Group } {
  const root = new THREE.Group();
  const random = dice(23);
  const back = -1.8;
  const wall = group(put(box(60, 16, 0.3, LOOK.seam), 0, 8, back - 0.2));
  // Betonowe płyty ze śladami po deskach.
  for (let row = 0; row < 5; row++) for (let i = 0; i < 14; i++) wall.add(put(box(2.28, 1.56, 0.08, LOOK.slab[Math.floor(random() * 3)]!), (i - 6.5) * 2.34 + (row % 2) * 1.17, 0.8 + row * 1.62, back));
  wall.add(put(box(60, 0.34, 0.12, LOOK.dark), 0, 0.17, back + 0.05));
  root.add(paintLast(bake(wall, { vary: 0.03 })));

  const floor = group(put(box(60, 0.05, 40, LOOK.seam), 0, -0.11, 14));
  for (let row = 0; row < 9; row++) for (let i = 0; i < 18; i++) floor.add(put(box(1.46, 0.08, 1.06, LOOK.floor[Math.floor(random() * 3)]!), (i - 8.5) * 1.5, -0.04, back + 0.6 + row * 1.1));
  root.add(paintLast(bake(floor, { vary: 0.03 })));

  const things = group();
  // Rury pod sufitem i kable, które biegną do każdego biurka.
  for (const [y, r] of [[3.1, 0.09], [2.82, 0.06], [6.1, 0.13]] as const) things.add(limb([-14, y, back + 0.25], [14, y, back + 0.25], r, LOOK.pipe, 'shiny', 10));
  for (let i = 0; i < 12; i++) things.add(put(tube(0.13, 0.13, 0.12, LOOK.pipeDark, 'shiny', 10), (i - 5.5) * 2.3, 3.1, back + 0.25, 0, 0, Math.PI / 2));
  for (let i = 0; i < 9; i++) things.add(path([[(i - 4) * 1.52 + 0.7, 2.8, back + 0.3], [(i - 4) * 1.52 + 0.76, 1.9, back + 0.2], [(i - 4) * 1.52 + 0.64, 1.1, back + 0.24], [(i - 4) * 1.52 + 0.7, 0.1, back + 0.4]], 0.03, i % 2 ? LOOK.dark : LOOK.red, 'matte', 12));
  // Zegary: Warszawa, front i kantyna. Każdy chodzi, jak chce.
  for (const [i, turn] of [[-1, 0.4], [0, 2.1], [1, -1.2]] as const) {
    const x = 7.6 * i;
    if (!i) continue;
    things.add(put(tube(0.44, 0.44, 0.1, LOOK.dark, 'shiny', 24), x, 2.1, back + 0.14, Math.PI / 2), put(tube(0.38, 0.38, 0.11, LOOK.paper, 'matte', 24), x, 2.1, back + 0.15, Math.PI / 2), limb([x, 2.1, back + 0.24], [x + Math.sin(turn) * 0.28, 2.1 + Math.cos(turn) * 0.28, back + 0.24], 0.018, LOOK.dark), limb([x, 2.1, back + 0.24], [x + Math.sin(turn + 2) * 0.18, 2.1 + Math.cos(turn + 2) * 0.18, back + 0.24], 0.026, LOOK.dark));
  }
  // Regały z segregatorami, na których nikt nic nie napisał, bo tajne.
  for (const s of [-1, 1]) {
    things.add(put(box(2.1, 1.5, 0.5, LOOK.dark), s * 9.6, 0.75, back + 0.35));
    for (let shelf = 0; shelf < 2; shelf++) for (let i = 0; i < 10; i++) things.add(put(box(0.17, 0.52, 0.3, ['#a3483f', '#3f6d8a', '#d0a64a', '#5b7d4e'][Math.floor(random() * 4)]!), s * 9.6 + (i - 4.5) * 0.195, 0.4 + shelf * 0.68, back + 0.52));
  }
  root.add(bake(things, { vary: 0.04 }));

  const lamps = group();
  for (let i = -2; i <= 2; i++) lamps.add(put(ball(0.17, '#ffe7a8', 'glow', [1, 0.8, 0.7]), i * 3.04, 3.5, back + 0.3), put(tube(0.2, 0.2, 0.05, LOOK.steel, 'shiny', 14), i * 3.04, 3.5, back + 0.17, Math.PI / 2));
  root.add(bake(lamps));

  const title = group(bake(group(put(box(7.4, 1.7, 0.1, LOOK.dark), 0, 4.75, back + 0.16)), {}), put(sign(7.1, 1.46, LOOK.dark, '#ffd36b', [['SCHRON SZYFRANTÓW', 0.34], ['podsłuchiwać wolno tylko służbowo', 0.21]], false), 0, 4.75, back + 0.23));
  root.add(title);
  return { root, title };
}

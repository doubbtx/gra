import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, paintLast, path, put, sign, tube } from '../../ui/kit.ts';
import { LOOK, TABLE } from '../data/look.ts';

/** Powtarzalne losowanie, żeby kantyna za każdym razem wyglądała tak samo. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Kantyna po zamknięciu: bufet z butelkami, jadłospis i okno z księżycem. */
export function roomModel(): THREE.Group {
  const root = new THREE.Group();
  const random = dice(73);
  const back = -6.6;
  const walls = group();
  const wall = (x: number, z: number, turn: number, long: number) => walls.add(put(group(put(box(long, 7, 0.2, LOOK.wall), 0, 3.5, 0), put(box(long, 1.5, 0.24, LOOK.dado), 0, 0.75, 0), put(box(long, 0.1, 0.3, LOOK.trim), 0, 1.54, 0)), x, 0, z, 0, turn));
  wall(0, back, 0, 17);
  wall(-8.2, 0, Math.PI / 2, 15);
  wall(8.2, 0, Math.PI / 2, 15);
  root.add(paintLast(bake(walls, { vary: 0.02 })));

  const floor = group(put(box(17, 0.05, 15, LOOK.seam), 0, -0.12, 0));
  for (let row = 0; row < 11; row++) for (let i = 0; i < 13; i++) floor.add(put(box(1.27, 0.08, 1.27, LOOK.tile[(row + i) % 2]!), (i - 6) * 1.3, -0.04, (row - 5) * 1.3));
  root.add(paintLast(bake(floor, { vary: 0.02 })));

  const things = group();
  // Bufet pod ścianą i dwie półki z tym, co zostało po wypłacie.
  things.add(put(box(6.6, 1.15, 0.8, LOOK.woodDark), -2.9, 0.58, back + 0.7), put(box(6.9, 0.12, 1, LOOK.wood), -2.9, 1.2, back + 0.7));
  for (let i = 0; i < 6; i++) things.add(put(box(0.95, 0.8, 0.05, LOOK.wood), -5.55 + i * 1.06, 0.6, back + 1.12));
  for (const y of [2.35, 3.35]) {
    things.add(put(box(6.2, 0.1, 0.44, LOOK.woodDark), -2.9, y, back + 0.34));
    for (let i = 0; i < 15; i++) {
      const x = -5.7 + i * 0.4 + (random() - 0.5) * 0.12;
      if (random() < 0.16) continue;
      const color = LOOK.glass[Math.floor(random() * 4)]!;
      const tall = 0.34 + random() * 0.16;
      things.add(
        random() < 0.72
          ? put(group(put(tube(0.1, 0.1, tall, color, 'shiny', 10), 0, tall / 2, 0), put(tube(0.035, 0.09, 0.12, color, 'shiny', 10), 0, tall + 0.06, 0), put(tube(0.035, 0.035, 0.14, color, 'shiny', 8), 0, tall + 0.17, 0), put(box(0.13, 0.13, 0.02, LOOK.white), 0, tall * 0.5, 0.095)), x, y + 0.05, back + 0.36)
          : put(tube(0.13, 0.12, 0.24, LOOK.white, 'shiny', 12), x, y + 0.17, back + 0.36),
      );
    }
  }
  // Kocioł z zupą na bufecie i kufle do góry dnem.
  things.add(put(tube(0.42, 0.38, 0.5, LOOK.steel, 'shiny', 18), -4.9, 1.5, back + 0.75), put(tube(0.44, 0.44, 0.05, LOOK.gunLight, 'shiny', 18), -4.9, 1.77, back + 0.75), limb([-4.75, 1.75, back + 0.8], [-4.35, 2.2, back + 0.9], 0.03, LOOK.steel, 'shiny'));
  for (let i = 0; i < 5; i++) things.add(put(tube(0.12, 0.14, 0.27, LOOK.glass[2], 'shiny', 12), -2.9 + i * 0.34, 1.4, back + 0.75));
  // Okno z nocą, a pod nim piec.
  things.add(put(box(2.3, 2.1, 0.12, LOOK.white), 4.4, 3.35, back + 0.12), put(box(2, 1.8, 0.14, LOOK.night, 'glow'), 4.4, 3.35, back + 0.13), put(ball(0.27, LOOK.moon, 'glow', [1, 1, 0.1]), 4.9, 3.75, back + 0.2), put(box(0.08, 1.8, 0.2, LOOK.white), 4.4, 3.35, back + 0.14), put(box(2, 0.08, 0.2, LOOK.white), 4.4, 3.35, back + 0.14), put(box(2.6, 0.12, 0.5, LOOK.white), 4.4, 2.24, back + 0.3));
  things.add(put(tube(0.5, 0.56, 1.5, LOOK.dark, 'matte', 16), 6.7, 0.75, back + 1), put(tube(0.54, 0.54, 0.1, LOOK.gun, 'matte', 16), 6.7, 1.52, back + 1), limb([6.7, 1.5, back + 1], [6.7, 6, back + 1], 0.13, LOOK.dark), put(box(0.4, 0.3, 0.06, '#ff9a3c', 'glow'), 6.55, 0.62, back + 1.54));
  // Beczki i krzesła odstawione pod boczne ściany.
  for (const [x, z] of [[7.3, -2.6], [7.35, -1.4], [-7.4, -2.9]] as const) things.add(put(lathe([[0.36, 0], [0.48, 0.3], [0.5, 0.55], [0.48, 0.8], [0.36, 1.1], [0, 1.1]], LOOK.wood, 'matte', 16), x, 0, z), put(tube(0.49, 0.49, 0.06, LOOK.gun, 'shiny', 16), x, 0.3, z), put(tube(0.49, 0.49, 0.06, LOOK.gun, 'shiny', 16), x, 0.8, z));
  root.add(bake(things, { vary: 0.05 }));
  root.add(put(sign(2.1, 1.7, '#2f3a34', LOOK.white, [['JADŁOSPIS', 0.14], ['pn. grochówka', 0.11], ['wt. grochówka', 0.11], ['śr. co zostało', 0.11], ['kredytu nie ma', 0.1]]), 1.75, 3.35, back + 0.14));
  return root;
}

/** Owalny stół z zielonym suknem i tym, co zostało po poprzednich graczach. */
export function tableModel(): THREE.Group {
  const { radius, top } = TABLE;
  const still = group(
    put(tube(radius + 0.16, radius + 0.1, 0.14, LOOK.wood, 'matte', 56), 0, top - 0.09, 0),
    put(tube(radius + 0.02, radius + 0.02, 0.05, LOOK.brass, 'shiny', 56), 0, top - 0.04, 0),
    put(tube(radius - 0.02, radius - 0.02, 0.06, LOOK.felt, 'matte', 56), 0, top - 0.03, 0),
    put(tube(0.4, 0.6, top - 0.1, LOOK.woodDark, 'matte', 12), 0, (top - 0.1) / 2, 0),
    ...[0, 1, 2].map((i) => put(box(2.7, 0.16, 0.34, LOOK.woodDark), 0, 0.1, 0, 0, (i * Math.PI) / 3)),
  );
  still.scale.x = TABLE.wide;
  return bake(group(still), { vary: 0.02 });
}

/** Rewolwer leżący na boku. Lufa patrzy w +z, a bęben kręci się osobno. */
export function gunModel(): { root: THREE.Group; drum: THREE.Object3D } {
  const frame = bake(group(
    put(tube(0.052, 0.06, 0.62, LOOK.gun, 'shiny', 12), 0, 0.07, 0.5, Math.PI / 2),
    put(tube(0.03, 0.03, 0.03, LOOK.dark, 'matte', 10), 0, 0.07, 0.815, Math.PI / 2),
    put(box(0.026, 0.05, 0.07, LOOK.gunLight, 'shiny'), 0, 0.145, 0.76),
    put(box(0.07, 0.06, 0.42, LOOK.gun, 'shiny'), 0, 0.17, 0.02),
    put(box(0.07, 0.07, 0.42, LOOK.gun, 'shiny'), 0, -0.12, 0.02),
    put(box(0.075, 0.33, 0.1, LOOK.gun, 'shiny'), 0, 0.02, -0.2),
    put(box(0.04, 0.12, 0.06, LOOK.gunLight, 'shiny'), 0, 0.22, -0.24, -0.5),
    path([[0, -0.13, 0.14], [0, -0.28, 0.1], [0, -0.3, -0.06], [0, -0.16, -0.16]], 0.017, LOOK.gunLight, 'shiny'),
    limb([0, -0.14, 0.02], [0, -0.24, -0.01], 0.014, LOOK.gunLight, 'shiny'),
    limb([0, -0.08, -0.22], [0, -0.42, -0.36], 0.075, LOOK.wood, 'matte', 10),
    put(ball(0.09, LOOK.wood, 'matte', [0.9, 0.8, 1]), 0, -0.44, -0.37),
    put(ball(0.022, LOOK.brass, 'shiny'), 0.07, -0.26, -0.29),
  ), { vary: 0.02 });
  const round = group(put(tube(0.135, 0.135, 0.25, LOOK.gunLight, 'shiny', 18), 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    round.add(put(tube(0.036, 0.036, 0.256, LOOK.dark, 'matte', 10), Math.cos(a) * 0.082, Math.sin(a) * 0.082, 0, Math.PI / 2), put(tube(0.03, 0.03, 0.2, LOOK.gun, 'matte', 8), Math.cos(a + 0.52) * 0.136, Math.sin(a + 0.52) * 0.136, 0.05, Math.PI / 2));
  }
  const drum = put(bake(round, { vary: 0 }), 0, 0.03, 0.02);
  // Leży na boku, trochę podparty bębnem.
  const lying = put(group(frame, drum), 0, 0.1, 0, 0, 0, Math.PI / 2 - 0.12);
  return { root: group(lying), drum };
}

/** Lampa nad stołem. `glow` gaśnie razem ze światłem. */
export function lampModel(): { root: THREE.Group; glow: THREE.Group } {
  const root = group(bake(group(limb([0, 0, 0], [0, 3, 0], 0.02, LOOK.dark), put(tube(0.1, 0.12, 0.2, LOOK.brass, 'shiny'), 0, 0.02, 0), put(lathe([[0.1, 0], [0.2, -0.05], [0.78, -0.34], [0.82, -0.4]], LOOK.green, 'shiny', 24), 0, 0, 0), put(lathe([[0.78, -0.35], [0.1, -0.03]], LOOK.white, 'matte', 24), 0, 0, 0)), { shadows: false }));
  const glow = bake(group(put(ball(0.17, LOOK.lamp, 'glow'), 0, -0.25, 0)), { shadows: false });
  root.add(glow);
  return { root, glow };
}

/** Kłąb dymu i błysk po strzale. */
export function smokeModel(): THREE.Group {
  const random = dice(9);
  return bake(group(...Array.from({ length: 7 }, (_, i) => put(ball(0.14 + random() * 0.12, LOOK.smoke[i % 3]!), (random() - 0.5) * 0.42, (random() - 0.5) * 0.36, (random() - 0.5) * 0.36))), { shadows: false });
}
export const flashModel = (): THREE.Group => bake(group(ball(0.2, '#fff3c0', 'glow'), ...Array.from({ length: 7 }, (_, i) => put(tube(0, 0.08, 0.62, i % 2 ? '#ffb23e' : '#ffe38a', 'glow', 5), Math.cos(i * 0.9) * 0.28, Math.sin(i * 0.9) * 0.28, 0, 0, 0, i * 0.9 - Math.PI / 2))), { shadows: false });

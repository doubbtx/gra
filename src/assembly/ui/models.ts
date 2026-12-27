import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, paintLast, path, put, sign, slab, tube } from '../../ui/kit.ts';
import { BENCH, LOOK, TABLE } from '../data/look.ts';

/** Powtarzalne losowanie, żeby magazyn za każdym razem wyglądał tak samo. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Magazyn broni: zielona lamperia, stojaki z karabinami, skrzynie i plakat. Ściany stoją w półkolu za stołem. */
export function roomModel(): THREE.Group {
  const root = new THREE.Group();
  const random = dice(41);
  const back = -7.2;
  const walls = group();
  const wall = (x: number, z: number, turn: number, long: number) => walls.add(put(group(put(box(long, 7, 0.2, LOOK.wall), 0, 3.5, 0), put(box(long, 1.25, 0.24, LOOK.dado), 0, 0.62, 0), put(box(long, 0.09, 0.3, LOOK.white), 0, 1.3, 0)), x, 0, z, 0, turn));
  wall(0, back, 0, 16);
  wall(-7.9, 0, Math.PI / 2, 15);
  wall(7.9, 0, Math.PI / 2, 15);
  wall(0, 7.4, 0, 16);
  root.add(paintLast(bake(walls, { vary: 0.02 })));

  const floor = group(put(box(16, 0.05, 15, LOOK.seam), 0, -0.12, 0));
  for (let row = 0; row < 15; row++) for (let i = 0; i < 6; i++) floor.add(put(box(2.72, 0.08, 0.95, LOOK.floor[Math.floor(random() * 3)]!), (i - 2.5) * 2.75 + (row % 2) * 0.9 - 0.45, -0.04, (row - 7) * 1));
  root.add(paintLast(bake(floor, { vary: 0.03 })));

  const things = group();
  // Stojaki z karabinami, po jednym z każdej strony plakatu.
  for (const s of [-1, 1]) {
    const x = s * 4.1;
    things.add(put(box(3.6, 0.16, 0.34, LOOK.woodDark), x, 0.5, back + 0.35), put(box(3.6, 0.16, 0.26, LOOK.woodDark), x, 1.9, back + 0.3), put(box(3.7, 0.3, 0.5, LOOK.woodDark), x, 0.15, back + 0.36));
    for (let i = 0; i < 7; i++) {
      if (s === 1 && i === 4) continue;
      const gx = x + (i - 3) * 0.48;
      things.add(limb([gx, 1.15, back + 0.42], [gx, 2.5, back + 0.3], 0.035, LOOK.dark, 'shiny'), put(box(0.12, 0.62, 0.17, LOOK.wood), gx, 0.72, back + 0.43, -0.07), put(box(0.09, 0.5, 0.12, LOOK.wood), gx, 1.36, back + 0.4, -0.07), put(box(0.08, 0.2, 0.22, LOOK.iron, 'shiny'), gx, 1.08, back + 0.46));
    }
    // Skrzynie w kątach, jedna na drugiej i trochę krzywo.
    for (const [dx, y, dz, turn] of [[0, 0.4, 0, 0.1], [0.1, 1.2, 0.05, -0.12], [-1.5, 0.4, 0.3, 0.3], [0, 0.4, 2, -0.2]] as const) {
      const crate = group(box(1.3, 0.78, 0.9, LOOK.crate[Math.floor(random() * 3)]!), put(box(1.36, 0.1, 0.96, LOOK.woodDark), 0, 0.3, 0), put(box(1.36, 0.1, 0.96, LOOK.woodDark), 0, -0.3, 0), put(box(0.42, 0.22, 0.03, LOOK.white), 0, 0, 0.46));
      things.add(put(crate, s * (7 + dx * s * 0.4) , y, -5.6 + dz, 0, turn));
    }
    // Półki na bocznych ścianach: hełmy i puszki po farbie.
    for (const y of [1.9, 2.9]) {
      things.add(put(box(0.5, 0.08, 6, LOOK.woodDark), s * 7.5, y, -1.6));
      for (let i = 0; i < 9; i++) things.add(random() < 0.55 ? put(ball(0.26, LOOK.green, 'matte', [1, 0.72, 1.1]), s * 7.5, y + 0.12, -4.2 + i * 0.66) : put(tube(0.17, 0.17, 0.36, [LOOK.red, LOOK.steel, LOOK.crate[0]][i % 3]!, 'shiny', 12), s * 7.5, y + 0.22, -4.2 + i * 0.66));
    }
  }
  things.add(put(box(0.18, 0.18, 14, LOOK.woodDark), -3.4, 5.4, 0), put(box(0.18, 0.18, 14, LOOK.woodDark), 3.4, 5.4, 0));
  root.add(bake(things, { vary: 0.05 }));
  root.add(put(sign(2.9, 1.5, LOOK.white, LOOK.red, [['BROŃ SKŁADA SIĘ', 0.21], ['W SKUPIENIU', 0.21], ['przeklinać po złożeniu', 0.13]]), 0, 3.75, back + 0.14));
  return root;
}

/** Okrągły stół z desek na jednej grubej nodze. */
export function tableModel(): THREE.Group {
  const random = dice(5);
  const { radius, top } = TABLE;
  const boards = group();
  const step = 0.4;
  for (let x = -radius + step / 2; x < radius; x += step) {
    const half = Math.sqrt(Math.max(0, radius * radius - Math.max(Math.abs(x) - step / 2, 0) ** 2));
    boards.add(put(slab((s) => {
      const at = (dx: number) => Math.sqrt(Math.max(0.01, radius * radius - (x + dx) * (x + dx)));
      const w = step / 2 - 0.006;
      s.moveTo(-w, -at(-w));
      s.lineTo(w, -at(w));
      s.lineTo(w, at(w));
      s.lineTo(-w, at(-w));
    }, 0.06, 0, LOOK.table[Math.floor(random() * 3)]!), x, top - 0.03, 0, -Math.PI / 2));
    if (half < 0) break;
  }
  return group(
    bake(boards, { vary: 0.03 }),
    bake(group(
      put(tube(radius + 0.05, radius + 0.02, 0.13, LOOK.edge, 'matte', 48), 0, top - 0.1, 0),
      put(tube(0.42, 0.5, top - 0.1, LOOK.woodDark, 'matte', 10), 0, (top - 0.1) / 2, 0),
      ...[0, 1, 2, 3].map((i) => put(box(2.6, 0.16, 0.3, LOOK.woodDark), 0, 0.1, 0, 0, (i * Math.PI) / 4)),
      // To, co zawsze leży na środku: oliwiarka, szmata i popielniczka.
      put(tube(0.02, 0.13, 0.24, LOOK.red, 'shiny', 10), 0.35, top + 0.16, -0.2), put(tube(0.14, 0.14, 0.1, LOOK.red, 'shiny', 10), 0.35, top + 0.05, -0.2), limb([0.35, top + 0.26, -0.2], [0.55, top + 0.4, -0.2], 0.014, LOOK.steel),
      put(tube(0.17, 0.13, 0.06, LOOK.steel, 'shiny', 14), -0.4, top + 0.03, 0.1), limb([-0.36, top + 0.07, 0.1], [-0.2, top + 0.09, 0.2], 0.022, LOOK.white),
    )),
  );
}

/** Lampa na kablu. `glow` gaśnie razem ze światłem. */
export function lampModel(): { root: THREE.Group; glow: THREE.Group } {
  const root = group(bake(group(limb([0, 0, 0], [0, 3, 0], 0.02, LOOK.dark), put(tube(0.1, 0.12, 0.2, LOOK.dark), 0, 0.02, 0), put(lathe([[0.1, 0], [0.18, -0.06], [0.62, -0.36], [0.66, -0.4]], LOOK.green, 'shiny', 20), 0, 0, 0), put(lathe([[0.62, -0.37], [0.1, -0.04]], LOOK.white, 'matte', 20), 0, 0, 0)), { shadows: false }));
  const glow = bake(group(put(ball(0.15, LOOK.lamp, 'glow'), 0, -0.24, 0)));
  root.add(glow);
  return { root, glow };
}

/** Szmatka z robotą rywala, przechylona do środka stołu, żeby było ją widać. */
export function matModel(): THREE.Group {
  return bake(group(put(box(0.92, 0.02, 0.62, LOOK.cloth), 0, 0.01, 0), put(box(0.86, 0.022, 0.56, LOOK.clothDark), 0, 0.012, 0), put(box(0.82, 0.024, 0.52, LOOK.cloth), 0, 0.014, 0), put(box(0.12, 0.12, 0.1, LOOK.woodDark), -0.12, 0.07, -0.05), put(box(0.12, 0.12, 0.1, LOOK.woodDark), 0.12, 0.07, -0.05)));
}

/** Płachta przed graczem, w centymetrach, płasko w x i y. */
export function clothModel(): THREE.Group {
  const { width, height, gun } = BENCH;
  const random = dice(77);
  const w = width * 1.6;
  const top = height / 2 + 1.5;
  const cloth = group(
    put(slab((s) => {
      s.moveTo(-w / 2, -height * 1.4);
      s.lineTo(w / 2, -height * 1.4);
      s.lineTo(w / 2, top);
      for (let i = 1; i <= 24; i++) s.lineTo(w / 2 - (i / 24) * w, top + (i % 2 ? 0.7 : 0) + (random() - 0.5) * 0.8);
    }, 1, 0.3, LOOK.cloth), 0, 0, -1.2),
  );
  // Przeszycia, zagniecenia i pieczątka właściciela.
  for (let x = -w / 2; x < w / 2; x += 4.4) cloth.add(put(box(2.6, 0.45, 0.2, LOOK.white), x, top - 2.6, -0.35));
  for (const x of [-52, 30, 82]) cloth.add(put(box(0.5, height * 2, 0.16, LOOK.clothDark), x, -10, -0.38, 0, 0, 0.02));
  cloth.add(put(box(w, 0.5, 0.16, LOOK.clothDark), 0, -7, -0.38, 0, 0, -0.004));
  // Drewniane kozły, na których stoi korpus.
  for (const s of [-1, 1]) cloth.add(put(box(2.4, 6, 3, LOOK.woodDark), gun.x + s * 5.4, gun.y, 0.6));
  const stamp = sign(30, 5.2, LOOK.cloth, LOOK.clothDark, [['WŁASNOŚĆ WOJSKA, NIE KRAŚĆ', 0.4]]);
  return paintLast(group(bake(cloth, { vary: 0.025 }), put(stamp, -31, 15.5, -0.3, 0, 0, 0.03)));
}

/** Własna ręka nad płachtą: palce trzymają to, co jest w (0, 0), a rękaw wychodzi z dołu ekranu. */
export function handModel(uniform: string, trim: string, fist: boolean, rubber: boolean): THREE.Group {
  const glove = rubber ? LOOK.rubber : LOOK.glove;
  const hand = fist
    ? group(put(ball(4.6, glove, 'matte', [1.1, 1, 1], 2), 0, 0, 6), ...[0, 1, 2, 3].map((i) => limb([-3.6 + i * 2.3, 2.6, 4], [-3.6 + i * 2.3, 3.4, 8.4], 1.3, glove)), limb([-4.4, -1.4, 7], [-1, 1, 10.4], 1.35, glove))
    : group(put(ball(4.3, glove, 'matte', [1, 1.15, 0.7], 2), 6.4, -8.6, 7), limb([3.4, -7, 7], [0.4, -1, 3.4], 1.15, glove), limb([5.6, -5.6, 8], [3.4, -0.4, 5], 1.15, glove), limb([8, -5.4, 8], [6.4, -1.6, 5.6], 1.1, glove), limb([10, -6.6, 7.6], [9, -3.4, 5.6], 1, glove), limb([3, -10.4, 7], [-1.4, -4.4, 4.6], 1.25, glove));
  const [x, y] = fist ? [0, -4] : [7.4, -12.6];
  // Gumowa rękawica jest o dwa numery za duża i sięga za mankiet.
  hand.add(limb([x + 1, y - 2, 7], [x + 2.6, y - 6, 7.4], rubber ? 5.2 : 4.3, rubber ? glove : trim, 'matte', 12), limb([x + 3, y - 7, 7.6], [x + 22, y - 62, 14], 4.6, uniform, 'matte', 12), put(ball(1, LOOK.brass, 'shiny'), x + 5, y - 5, 11.6));
  if (rubber) hand.scale.setScalar(1.16);
  return bake(hand, { vary: 0.03 });
}

/** Dłoń na kolbie, gdy broń jest już w górze. Ta sama skala co broń. */
export function gripModel(uniform: string, trim: string): THREE.Group {
  const { glove } = LOOK;
  return bake(group(put(ball(4.4, glove, 'matte', [1.1, 1.1, 1.2], 2), 6, -6, 0), ...[0, 1, 2].map((i) => limb([3, -4.4 - i * 2, -3], [2.4, -4.6 - i * 2, 3], 1.15, glove)), limb([10, -9, 0], [14, -12, 0], 4.4, trim, 'matte', 12), limb([15, -13, 0], [44, -40, 6], 4.8, uniform, 'matte', 12)), { vary: 0.03 });
}

/** Kłąb dymu po strzale. */
export function smokeModel(): THREE.Group {
  const random = dice(9);
  return bake(group(...Array.from({ length: 7 }, (_, i) => put(ball(0.14 + random() * 0.12, LOOK.smoke[i % 3]!), (random() - 0.5) * 0.42, (random() - 0.5) * 0.36, (random() - 0.5) * 0.36))), { shadows: false });
}
export const flashModel = (): THREE.Group => bake(group(ball(0.16, '#fff3c0', 'glow'), ...Array.from({ length: 7 }, (_, i) => put(tube(0, 0.07, 0.5, i % 2 ? '#ffb23e' : '#ffe38a', 'glow', 5), Math.cos(i * 0.9) * 0.22, Math.sin(i * 0.9) * 0.22, 0, 0, 0, i * 0.9 - Math.PI / 2))));
export const shellModel = (): THREE.Group => bake(group(tube(0.03, 0.03, 0.13, LOOK.brass, 'shiny', 8)), { shadows: false });
export const springModel = (): THREE.Group => bake(group(path(Array.from({ length: 33 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2) * 0.07, (i / 32) * 0.3 - 0.15, Math.sin((i / 8) * Math.PI * 2) * 0.07] as const), 0.016, LOOK.steel, 'shiny', 64)), { shadows: false });

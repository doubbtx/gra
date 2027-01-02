import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, paintLast, path, put, sign, tube } from '../../ui/kit.ts';
import { CRATE, LOOK, NAIL } from '../data/look.ts';

/** Powtarzalne losowanie, żeby szopa za każdym razem wyglądała tak samo. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Szopa za magazynem: tablica na narzędzia, półka z pudłami, okno i trociny. */
export function roomModel(): THREE.Group {
  const root = new THREE.Group();
  const random = dice(41);
  const back = -6.2;
  const walls = group();
  for (let i = 0; i < 23; i++) walls.add(put(box(0.78, 7, 0.16 + (i % 3) * 0.03, i % 4 === 1 ? LOOK.wallDark : LOOK.wall), (i - 11) * 0.8, 3.5, back));
  for (const s of [-1, 1]) for (let i = 0; i < 17; i++) walls.add(put(box(0.16 + (i % 3) * 0.03, 7, 0.78, i % 4 === 2 ? LOOK.wallDark : LOOK.wall), s * 8.6, 3.5, back + i * 0.8));
  walls.add(put(box(18, 0.3, 0.3, LOOK.woodDark), 0, 4.9, back + 0.2), put(box(18, 0.3, 0.2, LOOK.woodDark), 0, 0.15, back + 0.18));
  root.add(paintLast(bake(walls, { vary: 0.05 })));

  const floor = group(put(box(18, 0.05, 15, LOOK.gap), 0, -0.12, 0));
  for (let i = 0; i < 20; i++) floor.add(put(box(0.86, 0.08, 15, LOOK.floor[i % 2]!), (i - 9.5) * 0.9, -0.04, 0));
  for (let i = 0; i < 26; i++) floor.add(put(ball(0.3 + random() * 0.5, LOOK.woodLight, 'matte', [1.3, 0.08, 1], 1), (random() - 0.5) * 14, 0.01, (random() - 0.6) * 9));
  root.add(paintLast(bake(floor, { vary: 0.04 })));

  const things = group();
  // Tablica na narzędzia. Po młotkach zostały tylko obrysy.
  things.add(put(box(4.4, 2.3, 0.1, LOOK.wood), -3.3, 3.25, back + 0.16), put(box(4.6, 0.12, 0.16, LOOK.woodDark), -3.3, 4.42, back + 0.18), put(box(4.6, 0.12, 0.16, LOOK.woodDark), -3.3, 2.08, back + 0.18));
  for (let i = 0; i < 4; i++) things.add(put(box(0.09, 1, 0.02, LOOK.white), -5 + i * 0.72, 3.1, back + 0.23), put(box(0.5, 0.2, 0.02, LOOK.white), -5 + i * 0.72, 3.68, back + 0.23));
  things.add(limb([-2.05, 2.55, back + 0.28], [-2.05, 3.0, back + 0.28], 0.1, LOOK.red), put(box(0.42, 1.2, 0.03, LOOK.steel, 'shiny'), -2.05, 3.55, back + 0.28, 0, 0, 0.12));
  things.add(limb([-1.5, 2.6, back + 0.28], [-1.5, 3.3, back + 0.28], 0.045, LOOK.woodDark), limb([-1.5, 3.3, back + 0.28], [-1.5, 3.9, back + 0.28], 0.03, LOOK.steel, 'shiny'));
  // Okno ze słońcem.
  things.add(put(box(2.5, 1.9, 0.12, LOOK.white), 1.7, 3.45, back + 0.13), put(box(2.2, 1.6, 0.14, LOOK.sky, 'glow'), 1.7, 3.45, back + 0.14), put(ball(0.3, LOOK.sun, 'glow', [1, 1, 0.1]), 2.3, 3.85, back + 0.2), put(box(0.09, 1.7, 0.2, LOOK.white), 1.7, 3.45, back + 0.15), put(box(2.2, 0.09, 0.2, LOOK.white), 1.7, 3.45, back + 0.15));
  // Półka z pudłami i słoikami gwoździ.
  for (const y of [2.5, 3.6]) {
    things.add(put(box(3.5, 0.12, 0.7, LOOK.woodDark), 5.5, y, back + 0.45));
    for (let i = 0; i < 5; i++) {
      const x = 4.1 + i * 0.7;
      if (random() < 0.45) things.add(put(box(0.5, 0.42 + random() * 0.2, 0.5, i % 2 ? LOOK.woodLight : LOOK.green), x, y + 0.3, back + 0.45, 0, (random() - 0.5) * 0.3));
      else things.add(put(tube(0.18, 0.18, 0.4, LOOK.sky, 'shiny', 12), x, y + 0.26, back + 0.45), put(tube(0.2, 0.2, 0.08, LOOK.red, 'matte', 12), x, y + 0.5, back + 0.45));
    }
  }
  // Skrzynie, które już ktoś zabił, i beczki.
  for (const [x, z, s, turn] of [[-7.1, -3.6, 1.3, 0.2], [-6.9, -3.7, 0.9, -0.3], [7.2, -3.4, 1.4, -0.15], [-7.4, -1.6, 1.1, 0.5]] as const) {
    const y = x === -6.9 ? 1.3 + s / 2 : s / 2;
    things.add(put(group(box(s, s, s, LOOK.wood), ...[-1, 1].flatMap((e) => [put(box(s + 0.08, 0.16, s + 0.08, LOOK.woodDark), 0, e * (s / 2 - 0.1), 0)]), put(box(0.16, s * 1.2, 0.06, LOOK.woodLight), 0, 0, s / 2 + 0.03, 0, 0, 0.75)), x, y, z, 0, turn));
  }
  for (const [x, z] of [[7.4, -1.5], [6.6, -4.7]] as const) things.add(put(lathe([[0.36, 0], [0.48, 0.3], [0.5, 0.55], [0.48, 0.8], [0.36, 1.1], [0, 1.1]], LOOK.woodDark, 'matte', 16), x, 0, z), put(tube(0.49, 0.49, 0.07, LOOK.iron, 'shiny', 16), x, 0.3, z), put(tube(0.49, 0.49, 0.07, LOOK.iron, 'shiny', 16), x, 0.8, z));
  root.add(bake(things, { vary: 0.05 }));
  root.add(put(sign(1.7, 0.62, LOOK.white, LOOK.red, [['MŁOTKI ODDAĆ', 0.19], ['do 1987', 0.16]]), -3.3, 1.55, back + 0.2));
  return root;
}

/** Wielka skrzynia z wiekiem z desek. Pośrodku jest dziura po sęku i ktoś w niej siedzi. */
export function crateModel(): THREE.Group {
  const { w, d, top } = CRATE;
  const root = group();
  const planks = 6;
  for (let i = 0; i < planks; i++) root.add(put(box(w, 0.13, d / planks - 0.025, i % 2 ? LOOK.wood : LOOK.woodLight), 0, top - 0.065, ((i + 0.5) / planks - 0.5) * d));
  root.add(put(box(w - 0.12, 0.1, d - 0.12, LOOK.gap), 0, top - 0.17, 0), put(box(w - 0.3, top - 0.2, d - 0.3, LOOK.wood), 0, (top - 0.2) / 2, 0));
  for (const s of [-1, 1]) root.add(put(box(0.2, top - 0.2, 0.16, LOOK.woodDark), s * (w / 2 - 0.3), (top - 0.2) / 2, d / 2 - 0.1), put(box(w - 0.2, 0.16, 0.14, LOOK.woodDark), 0, s > 0 ? top - 0.3 : 0.1, d / 2 - 0.1));
  for (const x of [-1, 1]) for (const z of [-1, 1]) root.add(put(box(0.42, 0.03, 0.42, LOOK.iron, 'shiny'), x * (w / 2 - 0.2), top + 0.005, z * (d / 2 - 0.2)), put(ball(0.05, LOOK.steel, 'shiny', [1, 0.5, 1]), x * (w / 2 - 0.2), top + 0.03, z * (d / 2 - 0.2)));
  // Dziura po sęku.
  root.add(put(tube(0.34, 0.34, 0.012, LOOK.woodDark, 'matte', 18), 0, top + 0.004, -0.25), put(tube(0.27, 0.27, 0.014, '#120c0a', 'matte', 18), 0, top + 0.008, -0.25));
  return bake(root, { vary: 0.05 });
}

/** Napisy z szablonu na wieku. */
export function stencils(): THREE.Object3D[] {
  const flat = (o: THREE.Object3D, x: number, z: number, turn: number) => put(group(put(o, 0, 0, 0, -Math.PI / 2)), x, CRATE.top + 0.012, z, 0, turn);
  const wood = LOOK.woodLight;
  return [
    flat(sign(1.85, 0.5, wood, LOOK.stencil, [['NIE OTWIERAĆ', 0.24]], false), -1.55, -0.3, 0.05),
    flat(sign(1.6, 0.5, wood, LOOK.stencil, [['NIE KARMIĆ', 0.24]], false), 1.55, -0.28, -0.04),
  ];
}

/** Wszystkie gwoździe mają czubek w początku układu, czyli na wieku. */
export function nailModel(long = false): THREE.Group {
  const tall = long ? NAIL.long : NAIL.tall;
  return bake(group(
    put(tube(0.042, 0.042, tall + 0.35, LOOK.steel, 'shiny', 10), 0, tall / 2 - 0.175, 0),
    put(tube(0.125, 0.11, 0.05, LOOK.steel, 'shiny', 16), 0, tall, 0), put(tube(0.1, 0.12, 0.02, LOOK.white, 'shiny', 16), 0, tall + 0.03, 0),
  ), { vary: 0 });
}
/** Śruba. Na dole wygląda jak gwóźdź, a gwint i rowek widać dopiero, gdy szeregowy zabierze rękę. */
export function screwModel(): THREE.Group {
  const { tall } = NAIL;
  const root = group(put(tube(0.042, 0.042, 0.5, LOOK.steel, 'shiny', 10), 0, -0.1, 0), put(tube(0.06, 0.05, tall - 0.14, LOOK.brass, 'shiny', 10), 0, (tall + 0.14) / 2, 0));
  for (let i = 0; i < 6; i++) root.add(put(tube(0.092, 0.092, 0.022, LOOK.thread, 'shiny', 14), 0, 0.17 + i * 0.052, 0, 0.18));
  root.add(put(ball(0.17, LOOK.brass, 'shiny', [1, 0.55, 1], 2), 0, tall, 0), put(box(0.3, 0.05, 0.05, LOOK.dark), 0, tall + 0.085, 0, 0, 0.5));
  return bake(root, { vary: 0 });
}

const FINGERS = [-0.105, -0.035, 0.035, 0.105] as const;
/** Ręka szeregowego trzymająca gwóźdź. Początek układu jest w gwoździu, a rękaw idzie w stronę -x. */
export function gripModel(sore = false): THREE.Group {
  const glove = sore ? LOOK.sore : LOOK.white;
  const root = group(put(ball(0.17, glove, 'matte', [1.05, 0.85, 1], 2), -0.13, 0, 0));
  // Cztery palce obejmują gwóźdź z przodu, a kciuk zakrywa łepek.
  for (const y of FINGERS) root.add(path([[-0.12, y, 0.12], [0.03, y, 0.13], [0.1, y, 0.02], [0.05, y, -0.1]], sore ? 0.052 : 0.042, glove));
  root.add(limb([-0.12, 0.12, 0.02], [0.03, 0.2, 0.01], sore ? 0.085 : 0.062, glove), put(ball(sore ? 0.12 : 0.075, glove, 'matte', [1.1, 0.8, 1], 1), 0.05, 0.2, 0.01));
  return bake(sleeve(root, sore), { vary: 0.01 });
}
/** Ta sama ręka po puszczeniu: rozczapierzona, cofnięta. */
export function openModel(sore = false): THREE.Group {
  const glove = sore ? LOOK.sore : LOOK.white;
  const fat = sore ? 0.06 : 0.042;
  const root = group(put(ball(0.17, glove, 'matte', [1.05, 0.95, 0.75], 2), -0.2, 0, 0));
  FINGERS.forEach((_, i) => root.add(limb([-0.12, (i - 1.5) * 0.07, 0], [0.12, (i - 1.5) * 0.16, (i % 2) * 0.05], fat, glove)));
  root.add(limb([-0.2, 0.12, 0.02], [-0.12, 0.31, 0.06], sore ? 0.09 : 0.055, glove));
  if (sore) root.add(put(ball(0.13, LOOK.soreDark, 'matte', [1, 1.1, 1], 1), -0.12, 0.34, 0.07));
  return bake(sleeve(root, sore), { vary: 0.01 });
}
function sleeve(root: THREE.Group, sore: boolean): THREE.Group {
  root.add(limb([-0.28, 0, 0], [-0.36, 0, 0], 0.13, sore ? LOOK.sore : LOOK.white), limb([-0.36, 0, 0], [-1.7, -0.1, 0], 0.15, LOOK.sleeve), limb([-0.36, 0, 0], [-0.44, 0, 0], 0.175, LOOK.sleeve));
  return root;
}

/** Hełm i oczy szeregowego, który wygląda zza krawędzi. Zamyka je, gdy leci młotek. */
export function privateModel() {
  const still = bake(group(
    put(ball(0.27, LOOK.skin, 'matte', [1, 1.05, 0.95], 2), 0, 0.02, 0), put(ball(0.075, '#e8956f', 'matte', [1, 0.9, 1], 1), 0, 0, 0.27),
  ), { vary: 0.02 });
  const helmet = bake(group(
    lathe([[0.36, 0.1], [0.38, 0.12], [0.33, 0.26], [0.19, 0.39], [0, 0.43]], LOOK.green, 'matte', 16), put(tube(0.375, 0.375, 0.04, LOOK.iron, 'matte', 16), 0, 0.11, 0),
  ), { vary: 0.02 });
  const open = bake(group(...[-1, 1].flatMap((s) => [put(ball(0.075, LOOK.white, 'matte', [1, 1.15, 0.6], 1), s * 0.1, 0.06, 0.22), put(ball(0.035, LOOK.dark), s * 0.09, 0.05, 0.27)])), { shadows: false });
  const shut = bake(group(...[-1, 1].map((s) => limb([s * 0.04, 0.045, 0.265], [s * 0.17, 0.07, 0.225], 0.016, LOOK.dark))), { shadows: false });
  shut.visible = false;
  const head = group(still, open, shut, helmet);
  return { root: group(head), open, shut, head, helmet };
}

/** Reaguje wyłącznie na wykonany zamach. Zmyłki i sygnał do uderzenia nadal należą do dłoni. */
export function posePrivate(man: ReturnType<typeof privateModel>, swing: number, hurt: boolean, calm: boolean) {
  const flinch = (delay: number, duration: number) => {
    const t = (swing - delay) / duration;
    return calm || t < 0 || t > 1 ? 0 : Math.sin(Math.PI * Math.sqrt(t)) ** 2;
  };
  const duck = flinch(0, hurt ? 0.46 : 0.31);
  const wobble = flinch(0.05, 0.26);
  man.shut.visible = swing < 0.25 || hurt;
  man.open.visible = !man.shut.visible;
  man.head.position.set(0, -0.09 * duck, -0.07 * duck);
  man.head.rotation.set(duck * (hurt ? -0.4 : 0.27), 0, -0.16 * duck);
  man.helmet.position.y = 0.055 * wobble;
  man.helmet.rotation.z = 0.18 * wobble - 0.06 * flinch(0.21, 0.21);
}

/** Młotek: koniec trzonka jest w początku układu, trzonek idzie w górę, a obuch patrzy w +z. */
export function hammerModel(): THREE.Group {
  return bake(group(
    limb([0, -0.12, 0], [0, 0.82, 0], 0.045, LOOK.wood), limb([0, -0.12, 0], [0, 0.22, 0], 0.06, LOOK.red),
    put(box(0.13, 0.15, 0.2, LOOK.iron, 'shiny'), 0, 0.82, 0), put(tube(0.115, 0.095, 0.16, LOOK.steelDark, 'shiny', 14), 0, 0.82, 0.17, Math.PI / 2), put(tube(0.12, 0.12, 0.04, LOOK.steel, 'shiny', 14), 0, 0.82, 0.26, Math.PI / 2),
    ...[-1, 1].map((s) => limb([s * 0.03, 0.82, -0.1], [s * 0.06, 0.76, -0.27], 0.03, LOOK.steelDark, 'shiny')),
  ), { vary: 0.01 });
}
/** Biała rękawica na trzonku, razem z mankietem w kolorze munduru. */
export function fistModel(): THREE.Group {
  return bake(group(put(ball(0.15, LOOK.white, 'matte', [1, 1.05, 1], 2), 0, 0.04, 0.02), ...FINGERS.map((y) => path([[-0.1, y + 0.04, -0.04], [-0.06, y + 0.04, -0.13], [0.07, y + 0.04, -0.13]], 0.042, LOOK.white))), { vary: 0.01 });
}

/** Kapeć zamiast młotka, trzymany za piętę. */
export function slipperModel(): THREE.Group {
  const [cloth, dark] = LOOK.slipper;
  return bake(group(
    put(box(0.3, 0.98, 0.07, dark), 0, 0.42, 0.06), put(ball(0.17, dark, 'matte', [0.9, 1, 0.22], 2), 0, 0.93, 0.06),
    put(ball(0.21, cloth, 'matte', [0.85, 1.35, 0.95], 2), 0, 0.7, -0.03), ...[0.52, 0.68, 0.84].map((y) => put(tube(0.18, 0.18, 0.035, dark, 'matte', 14), 0, y, -0.04)), put(ball(0.075, LOOK.red, 'matte', [1, 1, 1], 1), 0, 0.84, -0.24),
  ), { vary: 0.02 });
}

/** Szyja i głowa gęsi, która mieszka w skrzyni. Patrzy w +z. */
export function gooseModel(): THREE.Group {
  return bake(group(
    path([[0, -0.9, 0], [0, 0.1, -0.04], [0, 0.45, 0], [0, 0.62, 0.06]], 0.13, LOOK.white), put(ball(0.21, LOOK.white, 'matte', [0.9, 0.9, 1.1], 2), 0, 0.72, 0.08),
    put(tube(0.02, 0.105, 0.36, LOOK.beak, 'matte', 8), 0, 0.68, 0.42, Math.PI / 2), put(ball(0.07, LOOK.beak, 'matte', [1, 0.8, 1], 1), 0, 0.77, 0.27),
    ...[-1, 1].flatMap((s) => [put(ball(0.055, LOOK.dark, 'matte', [0.6, 1, 1], 1), s * 0.175, 0.78, 0.15), limb([s * 0.1, 0.89, 0.2], [s * 0.2, 0.84, 0.06], 0.02, LOOK.dark)]),
  ), { vary: 0.01 });
}

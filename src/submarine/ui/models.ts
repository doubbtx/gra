import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, paintLast, path, put, sign, slab, tube } from '../../ui/kit.ts';
import { ITEMS, type ItemKey, RULES } from '../data/rules.ts';
import { LOOK, ROOM, WALLS } from '../data/look.ts';

const W = RULES.room;
const { tall: H, deep: D } = ROOM;
const BACK = -D / 2;
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Co stoi pod ścianą. Nic nie sięga wyżej niż metr, bo wyżej robią się dziury. */
const DECOR: readonly (() => THREE.Group)[] = [
  // Kuchnia: piec, gar grochówki i cebule na sznurku.
  () => {
    const g = group(put(box(1.5, 0.85, 0.7, LOOK.iron), 1.7, 0.42, BACK + 0.4), put(box(1.56, 0.07, 0.76, LOOK.steel, 'shiny'), 1.7, 0.88, BACK + 0.4), put(box(0.5, 0.36, 0.04, LOOK.ink), 1.4, 0.45, BACK + 0.77), put(box(0.4, 0.2, 0.05, '#ff9b3a', 'glow'), 1.4, 0.42, BACK + 0.78));
    g.add(put(lathe([[0, 0], [0.3, 0], [0.34, 0.1], [0.33, 0.42], [0.36, 0.44]], LOOK.red, 'shiny', 16), 1.95, 0.91, BACK + 0.4), put(tube(0.31, 0.31, 0.03, '#c8b040'), 1.95, 1.3, BACK + 0.4));
    for (let i = 0; i < 5; i++) g.add(put(ball(0.11, i % 2 ? '#c98a4b' : '#b5522f', 'matte', [1, 0.9, 1]), 4.5 + (i % 2) * 0.12, 1.15 - i * 0.14, BACK + 0.2));
    return g.add(put(box(1.3, 0.75, 0.6, LOOK.wood), 4.0, 0.38, BACK + 0.35), put(ball(0.2, '#d9a35f', 'matte', [1.6, 0.7, 1]), 3.8, 0.84, BACK + 0.35));
  },
  // Koje: dwie prycze, koc w kratę i nogi śpiącego.
  () => {
    const g = group();
    for (const [x, y] of [[1.8, 0.28], [4.2, 0.28]] as const) {
      g.add(put(box(1.7, 0.12, 0.8, LOOK.iron), x, y, BACK + 0.45), put(box(1.6, 0.2, 0.74, LOOK.white), x, y + 0.15, BACK + 0.45), put(box(1.05, 0.22, 0.78, x < 3 ? LOOK.cloth : LOOK.green), x + 0.25, y + 0.17, BACK + 0.45), put(ball(0.2, LOOK.paper, 'matte', [1.5, 0.6, 1]), x - 0.58, y + 0.33, BACK + 0.45));
      for (const s of [-1, 1]) g.add(put(box(0.08, 0.95, 0.08, LOOK.iron), x + s * 0.84, 0.48, BACK + 0.12));
    }
    return g.add(put(ball(0.13, '#f2b98f', 'matte', [0.7, 1.2, 0.8]), 4.95, 0.62, BACK + 0.35), put(ball(0.13, '#f2b98f', 'matte', [0.7, 1.2, 0.8]), 4.98, 0.62, BACK + 0.58));
  },
  // Latryna: sedes na podwyższeniu, rolka i gazeta.
  () => group(
    put(box(1.3, 0.22, 0.9, LOOK.white), 4.1, 0.11, BACK + 0.48),
    put(lathe([[0, 0], [0.2, 0], [0.16, 0.2], [0.3, 0.42], [0.33, 0.46], [0.24, 0.47]], LOOK.white, 'shiny', 16), 4.1, 0.22, BACK + 0.55),
    put(box(0.55, 0.42, 0.24, LOOK.white, 'shiny'), 4.1, 0.9, BACK + 0.16),
    put(tube(0.1, 0.1, 0.16, LOOK.paper, 'matte', 12), 4.85, 0.75, BACK + 0.16, 0, 0, Math.PI / 2),
    put(box(1.1, 0.8, 0.5, '#8fb3b8'), 1.7, 0.4, BACK + 0.3),
    put(lathe([[0, 0], [0.34, 0.02], [0.42, 0.14], [0.4, 0.16]], LOOK.white, 'shiny', 18), 1.7, 0.8, BACK + 0.32),
    limb([1.7, 0.85, BACK + 0.12], [1.7, 1.12, BACK + 0.14], 0.035, LOOK.brass, 'shiny'),
  ),
  // Mapy: stół z globusem i peryskop zrobiony z rury.
  () => group(
    put(box(1.9, 0.1, 0.8, LOOK.wood), 1.9, 0.78, BACK + 0.45), put(box(0.12, 0.76, 0.6, LOOK.woodDark), 1.15, 0.38, BACK + 0.45), put(box(0.12, 0.76, 0.6, LOOK.woodDark), 2.65, 0.38, BACK + 0.45),
    put(box(1.1, 0.02, 0.56, LOOK.paper), 1.65, 0.85, BACK + 0.48, 0, 0.12), put(ball(0.25, '#4d8fb0', 'shiny'), 2.5, 1.12, BACK + 0.42), put(ball(0.255, '#7fa653', 'matte', [0.6, 0.5, 1]), 2.46, 1.16, BACK + 0.44),
    put(tube(0.13, 0.13, 0.95, LOOK.brass, 'shiny', 12), 4.3, 0.55, BACK + 0.32), put(box(0.42, 0.24, 0.3, LOOK.iron), 4.3, 1.02, BACK + 0.4),
  ),
  // Spiżarnia: słoje z ogórkami i beczka.
  () => {
    const g = group(put(box(2.1, 0.08, 0.55, LOOK.woodDark), 1.8, 0.5, BACK + 0.32), put(box(2.1, 0.08, 0.55, LOOK.woodDark), 1.8, 0.05, BACK + 0.32));
    for (const s of [-1, 1]) g.add(put(box(0.09, 1, 0.55, LOOK.woodDark), 1.8 + s * 1.05, 0.5, BACK + 0.32));
    for (let i = 0; i < 10; i++) g.add(put(tube(0.15, 0.15, 0.32, i % 3 ? '#8fae4e' : '#c9683a', 'shiny', 10), 0.98 + (i % 5) * 0.4, i < 5 ? 0.26 : 0.71, BACK + 0.32), put(tube(0.16, 0.16, 0.05, LOOK.red, 'matte', 10), 0.98 + (i % 5) * 0.4, i < 5 ? 0.44 : 0.89, BACK + 0.32));
    return g.add(put(lathe([[0.3, 0], [0.4, 0.25], [0.42, 0.45], [0.4, 0.66], [0.3, 0.9], [0, 0.9]], LOOK.wood, 'matte', 16), 4.3, 0, BACK + 0.45), put(tube(0.41, 0.41, 0.06, LOOK.iron, 'shiny', 16), 4.3, 0.24, BACK + 0.45), put(tube(0.41, 0.41, 0.06, LOOK.iron, 'shiny', 16), 4.3, 0.66, BACK + 0.45));
  },
  // Maszynownia: silnik z traktora.
  () => {
    const g = group(put(box(1.9, 0.6, 0.7, LOOK.hull), 1.9, 0.34, BACK + 0.42), put(box(1.5, 0.22, 0.56, LOOK.iron), 1.9, 0.72, BACK + 0.42));
    for (let i = 0; i < 4; i++) g.add(put(tube(0.1, 0.12, 0.24, LOOK.steel, 'shiny', 8), 1.35 + i * 0.36, 0.92, BACK + 0.42));
    return g.add(put(tube(0.34, 0.34, 0.12, LOOK.red, 'matte', 16), 3.0, 0.4, BACK + 0.45, 0, 0, Math.PI / 2), path([[4.0, 0.1, BACK + 0.25], [4.0, 0.9, BACK + 0.25], [4.5, 1.05, BACK + 0.25], [4.9, 0.6, BACK + 0.25], [4.9, 0.05, BACK + 0.25]], 0.1, LOOK.brass, 'shiny', 18));
  },
  // Łączność: radio i telefon na korbkę.
  () => group(
    put(box(2, 0.08, 0.7, LOOK.wood), 1.8, 0.72, BACK + 0.4), put(box(0.1, 0.7, 0.6, LOOK.woodDark), 0.95, 0.35, BACK + 0.4), put(box(0.1, 0.7, 0.6, LOOK.woodDark), 2.65, 0.35, BACK + 0.4),
    put(box(0.95, 0.42, 0.4, LOOK.woodDark), 1.5, 0.98, BACK + 0.36), put(tube(0.14, 0.14, 0.03, '#ffd98a', 'glow', 16), 1.28, 1.0, BACK + 0.57, Math.PI / 2), put(box(0.34, 0.25, 0.03, LOOK.brass), 1.72, 0.99, BACK + 0.57),
    put(box(0.3, 0.16, 0.26, LOOK.ink, 'shiny'), 2.4, 0.84, BACK + 0.4), limb([2.2, 1.0, BACK + 0.4], [2.6, 1.0, BACK + 0.4], 0.055, LOOK.ink, 'shiny'),
    put(box(1.2, 0.95, 0.5, LOOK.iron), 4.3, 0.48, BACK + 0.3), ...[0, 1, 2, 3, 4, 5].map((i) => put(ball(0.055, i % 2 ? LOOK.red : LOOK.gold, 'glow'), 3.95 + (i % 3) * 0.35, 0.5 + Math.floor(i / 3) * 0.28, BACK + 0.56)),
  ),
  // Pralnia: balia i sznur z kalesonami.
  () => group(
    put(lathe([[0, 0], [0.5, 0], [0.62, 0.44], [0.66, 0.46]], LOOK.steel, 'shiny', 18), 1.7, 0, BACK + 0.66), ...[0, 1, 2, 3, 4].map((i) => put(ball(0.17, LOOK.white, 'shiny'), 1.35 + i * 0.17, 0.48 + (i % 2) * 0.06, BACK + 0.62 + (i % 3) * 0.08)),
    limb([3.1, 1.2, BACK + 0.25], [5.1, 1.2, BACK + 0.25], 0.02, LOOK.ink), put(box(0.5, 0.3, 0.04, LOOK.white), 3.6, 1.04, BACK + 0.25), put(box(0.2, 0.55, 0.04, LOOK.white), 3.45, 0.66, BACK + 0.25, 0, 0, 0.06), put(box(0.2, 0.55, 0.04, LOOK.white), 3.75, 0.66, BACK + 0.25, 0, 0, -0.06),
    put(box(0.42, 0.5, 0.04, LOOK.red), 4.5, 0.94, BACK + 0.25),
  ),
];
export const KINDS = DECOR.length;
const SIGNS = ['KUCHNIA', 'CISZA NOCNA', 'ZAJĘTE', 'MAPA Z 1938', 'OGÓRKI', 'NIE DOTYKAĆ', 'PODSŁUCH', 'PRALNIA'] as const;

const shells = new Map<number, THREE.Group>();
/** Przedział przecięty wzdłuż, ze ścianą, podłogą i kawałkiem kadłuba nad głową. Lewy dolny róg jest w zerze. */
export function roomModel(kind: number): THREE.Group {
  const found = shells.get(kind);
  if (found) return found.clone();
  const [wall, dark] = WALLS[kind]!;
  const random = dice(kind * 97 + 13);
  const inside = group();
  for (let i = 0; i < 6; i++) inside.add(put(box(W / 6 - 0.02, H, 0.1, i % 2 ? wall : dark), (i + 0.5) * (W / 6), H / 2, BACK - 0.05));
  // Wręgi i rury pod sufitem.
  for (let i = 0; i < 4; i++) inside.add(put(box(0.12, H, 0.16, dark), 0.05 + i * (W / 3), H / 2, BACK + 0.05));
  inside.add(limb([0.1, H - 0.2, BACK + 0.25], [W - 0.1, H - 0.2, BACK + 0.25], 0.07, LOOK.brass, 'shiny'), limb([0.1, H - 0.36, BACK + 0.2], [W - 0.1, H - 0.36, BACK + 0.2], 0.045, LOOK.red));
  inside.add(put(box(W, 0.14, D, LOOK.floor), W / 2, -0.07, 0));
  for (let i = 0; i < 12; i++) inside.add(put(box(0.05, 0.02, D, LOOK.woodDark), (i + 0.5) * 0.5, 0.005, 0));
  inside.add(put(box(0.7, 0.14, 0.34, LOOK.iron), W / 2, H - 0.07, 0.1), put(ball(0.13, '#ffe7ac', 'glow', [1.3, 0.8, 1]), W / 2, H - 0.19, 0.1));
  const shell = group();
  // Przekrój: blacha pomalowana minią, grubsza na grodziach.
  shell.add(put(box(W, 0.26, 0.12, LOOK.cut), W / 2, -0.2, D / 2), put(box(W, 0.26, 0.12, LOOK.cut), W / 2, H + 0.13, D / 2));
  for (const s of [0, W]) shell.add(put(box(0.15, H, 0.14, LOOK.cut), s + (s ? -0.075 : 0.075), H / 2, D / 2), put(box(0.13, H, D, dark), s + (s ? -0.065 : 0.065), H / 2, 0));
  // Kadłub nad głową i pod nogami.
  shell.add(put(box(W, 0.24, D + 0.3, LOOK.hull), W / 2, H + 0.32, -0.15), put(box(W, 0.1, D - 0.5, LOOK.hullDark), W / 2, H + 0.48, -0.2), put(box(W, 0.3, D, LOOK.hullDark), W / 2, -0.42, -0.15));
  for (let i = 0; i < 9; i++) shell.add(put(ball(0.055, LOOK.rivet, 'shiny'), 0.35 + i * 0.66, H + 0.33, D / 2 + 0.01), put(ball(0.05, LOOK.cutDark, 'shiny'), 0.35 + i * 0.66, -0.2, D / 2 + 0.07));
  for (let i = 0; i < 3; i++) shell.add(limb([0.6 + i * 2.4, H + 0.5, -0.9], [0.6 + i * 2.4, H + 0.95, -0.9], 0.035, LOOK.steel));
  shell.add(limb([0, H + 0.95, -0.9], [W, H + 0.95, -0.9], 0.03, LOOK.steel));
  if (random() < 0.6) shell.add(put(tube(0.3, 0.36, 0.3, LOOK.hull, 'matte', 14), 1.6, H + 0.6, -0.1), put(tube(0.38, 0.38, 0.09, LOOK.cut, 'matte', 14), 1.6, H + 0.78, -0.1));
  const room = group(paintLast(bake(inside, { vary: 0.045 })), bake(shell, { vary: 0.05 }), bake(DECOR[kind]!(), { vary: 0.05 }), put(sign(1.7, 0.36, LOOK.paper, LOOK.ink, [[SIGNS[kind]!, 0.56]]), W / 2, H + 0.3, D / 2 + 0.08));
  shells.set(kind, room);
  return room.clone();
}

/** Pompa na pływaku. Dźwignia chodzi osobno. Stoi po lewej stronie przedziału, prawą robi obrót. */
export function pumpModel(): { root: THREE.Group; lever: THREE.Group; hot: THREE.Mesh } {
  const body = group(
    put(tube(0.2, 0.24, 0.72, LOOK.red, 'matte', 12), 0, 0.5, 0), put(tube(0.25, 0.25, 0.08, LOOK.brass, 'shiny', 12), 0, 0.86, 0), put(tube(0.25, 0.28, 0.1, LOOK.iron, 'matte', 12), 0, 0.14, 0),
    put(tube(0.07, 0.07, 0.3, LOOK.steel, 'shiny', 8), 0, 1.0, 0), put(box(0.12, 0.4, 0.3, LOOK.iron), 0, 1.06, 0),
    // Kolanko do grodzi.
    path([[0.02, 0.35, 0.1], [-0.12, 0.35, 0.3], [-0.34, 0.35, 0.34]], 0.1, LOOK.brass, 'shiny', 10),
    // Dwie beczki, dzięki którym wypływa razem z generałem.
    ...[-1, 1].map((s) => put(tube(0.16, 0.16, 0.5, LOOK.drum, 'matte', 12), 0.02, 0.1, s * 0.34, 0, 0, Math.PI / 2)),
  );
  const lever = bake(group(limb([-0.25, 0, 0], [0.62, 0, 0], 0.045, LOOK.steel, 'shiny'), limb([0.6, 0, -0.26], [0.6, 0, 0.26], 0.055, LOOK.woodDark), put(ball(0.09, LOOK.iron), -0.25, 0, 0)));
  lever.position.y = 1.2;
  // Rozgrzana pompa: ta sama rura, tylko świeci.
  const hot = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.255, 0.7, 12), new THREE.MeshBasicMaterial({ color: LOOK.hot, transparent: true, opacity: 0, depthWrite: false }));
  hot.position.y = 0.5;
  return { root: group(bake(body), lever, hot), lever, hot };
}

/** Koło zaworu na rurze od podłogi do sufitu. */
export function valveModel(): { pipe: THREE.Group; wheel: THREE.Group } {
  const wheel = group(put(ball(0.09, LOOK.brass, 'shiny'), 0, 0, 0.02));
  const ring = Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI * 2) * 0.32, Math.sin((i / 12) * Math.PI * 2) * 0.32, 0] as const);
  wheel.add(path(ring, 0.055, LOOK.red, 'shiny', 30));
  for (let i = 0; i < 3; i++) wheel.add(limb([Math.cos((i * Math.PI) / 3) * 0.3, Math.sin((i * Math.PI) / 3) * 0.3, 0], [-Math.cos((i * Math.PI) / 3) * 0.3, -Math.sin((i * Math.PI) / 3) * 0.3, 0], 0.035, LOOK.red, 'shiny'));
  const pipe = group(limb([0, 0.1, 0], [0, H - 0.1, 0], 0.085, LOOK.steel, 'shiny', 10), put(tube(0.16, 0.16, 0.08, LOOK.iron, 'matte', 10), 0, 0.06, 0), put(tube(0.16, 0.16, 0.08, LOOK.iron, 'matte', 10), 0, H - 0.06, 0));
  return { pipe: bake(pipe), wheel: bake(wheel) };
}

/** Dziura w blasze i to, czym się ją zatyka. */
export function holeModel(): THREE.Group {
  const star = (r: number, color: string, z: number) => put(slab((s) => {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const far = r * (i % 2 ? 0.62 : 1);
      if (i) s.lineTo(Math.cos(a) * far, Math.sin(a) * far);
      else s.moveTo(Math.cos(a) * far, Math.sin(a) * far);
    }
  }, 0.02, 0, color), 0, 0, z);
  return bake(group(star(0.34, LOOK.foam, 0.01), star(0.25, LOOK.ink, 0.03)), { shadows: false });
}
/** Strumień: z dziury w stronę widza i w dół. */
export function jetModel(): THREE.Mesh {
  const jet = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.12, 0.06, 0.45], [0.3, -0.18, 0.9], [0.42, -0.9, 1.15], [0.46, -2.6, 1.25]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), 18, 0.085, 7),
    new THREE.MeshLambertMaterial({ color: LOOK.surface, emissive: '#3d8ea0', emissiveIntensity: 0.45, transparent: true, opacity: 0.86 }),
  );
  return jet;
}
const PATCHES: Record<ItemKey, () => THREE.Object3D[]> = {
  slipper: () => [put(ball(0.26, '#c98a4b', 'matte', [1.5, 0.95, 0.5]), 0, 0, 0.1, 0, 0, 0.35), put(ball(0.19, '#7b3f2b', 'matte', [1.3, 1, 0.75]), 0.14, 0.06, 0.16, 0, 0, 0.35), put(ball(0.08, LOOK.red), 0.16, 0.07, 0.31)],
  bread: () => [put(ball(0.27, '#c07a35', 'matte', [1.5, 0.9, 0.7]), 0, 0, 0.1, 0, 0, -0.2), ...[-1, 0, 1].map((i) => put(box(0.05, 0.3, 0.05, '#e9c98b'), i * 0.18, -i * 0.04, 0.28, 0, 0, 0.35))],
  medal: () => [put(box(0.22, 0.34, 0.04, LOOK.red), 0, 0.22, 0.06), put(box(0.07, 0.34, 0.05, LOOK.white), 0, 0.22, 0.065), put(tube(0.27, 0.27, 0.09, LOOK.gold, 'shiny', 16), 0, -0.05, 0.1, Math.PI / 2), put(ball(0.13, '#fff0b8', 'shiny', [1, 1, 0.4], 0), 0, -0.05, 0.16)],
  sock: () => [limb([-0.02, 0.28, 0.1], [0, -0.06, 0.1], 0.14, LOOK.green), limb([0, -0.1, 0.1], [0.26, -0.16, 0.1], 0.14, LOOK.green), put(ball(0.12, LOOK.paper), 0.32, -0.16, 0.13), put(box(0.3, 0.09, 0.3, LOOK.paper), -0.02, 0.36, 0.1)],
  sausage: () => [path([[-0.36, 0.14, 0.1], [-0.18, -0.12, 0.14], [0.16, -0.14, 0.14], [0.36, 0.12, 0.1]], 0.12, '#a5452e', 'shiny', 14), put(ball(0.05, LOOK.paper), -0.4, 0.2, 0.1), put(ball(0.05, LOOK.paper), 0.4, 0.18, 0.1)],
  photo: () => [put(box(0.62, 0.72, 0.05, LOOK.woodDark), 0, 0, 0.06, 0, 0, -0.1), put(box(0.48, 0.58, 0.05, LOOK.paper), 0, 0, 0.08, 0, 0, -0.1), put(ball(0.12, '#f2b98f', 'matte', [1, 1.1, 0.4]), 0, 0.06, 0.11), put(ball(0.19, LOOK.cloth, 'matte', [1, 0.6, 0.3]), -0.02, -0.18, 0.11), put(ball(0.14, '#7d4c28', 'matte', [1.1, 0.6, 0.3]), 0, 0.17, 0.105)],
};
export const patchModels = (): THREE.Group[] => ITEMS.map(({ key }) => bake(group(...PATCHES[key](), put(box(0.86, 0.07, 0.03, '#a9a48f'), 0, 0, 0.3, 0, 0, 0.55), put(box(0.86, 0.07, 0.03, '#a9a48f'), 0, 0, 0.31, 0, 0, -0.55))));

/** Strzałka na grodzi: w którą stronę idzie woda. */
export function arrowModel(): THREE.Mesh {
  const shape = new THREE.Shape([[-0.2, 0.3], [0.06, 0.3], [0.32, 0], [0.06, -0.3], [-0.2, -0.3], [0.04, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: LOOK.gold, transparent: true, depthWrite: false }));
}

/** Hełm nurka z okienkiem, wężem i wiertarka. */
export function diverModel(): { helmet: THREE.Group; drill: THREE.Group; bit: THREE.Group } {
  const helmet = bake(group(
    put(ball(0.5, LOOK.brass, 'shiny', [1, 1, 1]), 0, 1.62, 0), put(tube(0.3, 0.3, 0.16, LOOK.woodDark, 'shiny', 16), 0, 1.62, 0.44, Math.PI / 2), put(tube(0.24, 0.24, 0.05, '#bfeef2', 'glow', 16), 0, 1.62, 0.53, Math.PI / 2),
    put(tube(0.46, 0.56, 0.16, LOOK.brass, 'shiny', 16), 0, 1.2, 0), ...[-1, 1].map((s) => put(tube(0.15, 0.15, 0.1, LOOK.woodDark, 'shiny', 12), s * 0.48, 1.66, 0.05, 0, 0, Math.PI / 2)),
    path([[0, 2.05, -0.2], [0.1, 2.6, -0.4], [-0.15, 3.2, -0.5], [0.15, 4, -0.6], [0, 8, -0.8]], 0.05, LOOK.ink, 'matte', 18),
  ), { shadows: false });
  const bit = bake(group(put(part3(0.1, 0.5), 0, -0.32, 0, Math.PI), ...[0, 1, 2].map((i) => put(box(0.2 - i * 0.05, 0.035, 0.035, LOOK.ink), 0, -0.16 - i * 0.12, 0, 0, i, 0.3))));
  const drill = group(bake(group(put(tube(0.15, 0.15, 0.34, LOOK.red, 'matte', 10), 0, 0.08, 0), put(tube(0.17, 0.17, 0.07, LOOK.ink, 'matte', 10), 0, 0.24, 0), limb([-0.3, 0.16, 0], [0.3, 0.16, 0], 0.045, LOOK.ink))), bit);
  return { helmet, drill, bit };
}
const part3 = (r: number, h: number) => tube(0, r, h, LOOK.steel, 'shiny', 10);

/** Bomba głębinowa: beczka z napisem. */
export const chargeModel = (): THREE.Group => group(bake(group(
  put(tube(0.42, 0.42, 1.05, LOOK.iron, 'matte', 16), 0, 0, 0, 0, 0, Math.PI / 2), ...[-1, 0, 1].map((i) => put(tube(0.45, 0.45, 0.08, LOOK.red, 'matte', 16), i * 0.42, 0, 0, 0, 0, Math.PI / 2)), put(ball(0.1, LOOK.gold, 'glow'), 0.62, 0, 0),
)));

/** Morze za okrętem: smugi światła, piasek na dnie, wodorosty i to, co ktoś już tu utopił. */
export function seaModel(): THREE.Group {
  const wide = 90;
  const sky = new THREE.PlaneGeometry(wide, 46, 1, 6);
  const at = sky.getAttribute('position') as THREE.BufferAttribute;
  const [top, bottom] = LOOK.sea.map((c) => new THREE.Color(c));
  const colors = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) bottom!.clone().lerp(top!, THREE.MathUtils.clamp((at.getY(i) + 14) / 30, 0, 1)).toArray(colors, i * 3);
  sky.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const root = group(put(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true })), 0, 4, -16));
  root.children[0]!.renderOrder = 2;
  const ray = new THREE.MeshBasicMaterial({ color: LOOK.ray, transparent: true, opacity: 0.07, depthWrite: false });
  for (let i = 0; i < 7; i++) root.add(put(new THREE.Mesh(new THREE.PlaneGeometry(1.4 + (i % 3) * 1.2, 34), ray), -24 + i * 8, 8, -12 + (i % 2), 0, 0, -0.35));
  const random = dice(19);
  const floor = group();
  for (let i = 0; i < 46; i++) floor.add(put(ball(1.4 + random() * 2.2, i % 3 ? LOOK.sand : '#6c7d5d', 'matte', [1.8, 0.32, 1], 1), (random() - 0.5) * 70, -5.6 - random() * 0.5, -9 + random() * 9));
  for (let i = 0; i < 26; i++) {
    const [x, z] = [(random() - 0.5) * 60, -8 + random() * 6];
    const tall = 0.8 + random() * 1.8;
    floor.add(path([[x, -5.2, z], [x + 0.25, -5.2 + tall * 0.4, z], [x - 0.2, -5.2 + tall * 0.75, z], [x + 0.2, -5.2 + tall, z]], 0.07, i % 2 ? '#4f8a5a' : '#39705a', 'matte', 8));
  }
  // Zatopiony czołg i sedes, bo dno jest wspólne.
  floor.add(put(group(box(3, 0.9, 1.7, '#4f5f45'), put(box(1.5, 0.7, 1.2, '#5d6d50'), 0.1, 0.75, 0), limb([0.8, 0.8, 0], [2.5, 1.1, 0], 0.12, '#4f5f45')), -7.5, -4.7, -5, 0.1, 0.4, 0.16), put(lathe([[0, 0], [0.2, 0], [0.16, 0.2], [0.32, 0.42], [0.35, 0.46]], LOOK.white, 'shiny', 14), 6.4, -5, -4, 0.3, 0, 0.5));
  root.add(bake(floor, { vary: 0.07, shadows: false }));
  return root;
}

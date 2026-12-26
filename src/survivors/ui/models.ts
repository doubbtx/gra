import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, part, path, put, sign, slab, tube, type Finish } from '../../ui/kit.ts';
import { UNITS } from '../../ui/yard.ts';
import { FIELD } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';

// Biwak nad jeziorem, w nocy. Wymiary w metrach, las i kuchnia są po stronie -z, kamera po stronie +z.

const m = (units: number) => units / UNITS;
export const W = m(FIELD.width);
export const D = m(FIELD.height);
/** Tu na koniec staje zwycięzca: na skrzyniach z konserwami przed kuchnią. */
export const PODIUM = { x: W / 2, y: 0.78, z: -2.1 };
/** Ognisko i latarnie. Od nich idzie całe ciepłe światło. */
export const FIRE = { x: -2.1, y: 0.7, z: D * 0.56 };
export const LAMPS = [{ x: W * 0.3, y: 2.5, z: -1.7 }, { x: -1.3, y: 2.5, z: 1.2 }] as const;

const BARK = '#4a3a34';
const NEEDLES = ['#2c5148', '#33594b', '#274a46'] as const;
const CANVAS = '#7c8258';
const WHITE = '#e9e6da';

/** Jedna bryła z klocków, gotowa do rysowania w wielu kopiach. */
function one(root: THREE.Object3D, only: Finish = 'matte', vary = 0.06): THREE.Mesh {
  return bake(root, { only, vary }).children[0] as THREE.Mesh;
}

/** Zawsze te same liczby, więc las nie zmienia się z partii na partię. */
function lucky(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function spruce(height: number, color: string): THREE.Group {
  const tree = group(put(tube(0.09, 0.15, height * 0.3, BARK, 'matte', 5), 0, height * 0.12, 0));
  for (let i = 0; i < 4; i++) {
    const r = height * (0.27 - i * 0.055);
    tree.add(put(part(new THREE.ConeGeometry(r, height * 0.36, 7), color), 0, height * (0.34 + i * 0.185), 0, 0, i * 1.1, 0));
  }
  return tree;
}

function ground(random: () => number): THREE.Group {
  const root = new THREE.Group();
  const sheet = (w: number, d: number, nx: number, nz: number, color: string, y: number, x: number, z: number, bumps: number) => {
    const flat = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2);
    const at = flat.getAttribute('position') as THREE.BufferAttribute;
    // Punkty lekko rozrzucone, żeby trawa była w kanciaste łaty, a nie w kratkę.
    for (let i = 0; i < at.count; i++) {
      if (Math.abs(at.getX(i)) > w / 2 - 0.01 || Math.abs(at.getZ(i)) > d / 2 - 0.01) continue;
      at.setXYZ(i, at.getX(i) + (random() - 0.5) * (w / nx) * 0.7, random() * bumps, at.getZ(i) + (random() - 0.5) * (d / nz) * 0.7);
    }
    return put(part(flat, color), x, y, z);
  };
  root.add(sheet(100, 80, 36, 28, '#2b4038', -0.12, W / 2, D / 2 - 6, 0.06));
  root.add(sheet(W + 0.5, D + 0.5, 26, 16, '#71865a', 0, W / 2, D / 2, 0));
  return root;
}

/** Wszystko, co stoi w miejscu. Na polanie nie ma nic, bo tam się biega. */
export function campModel(): THREE.Group {
  const random = lucky(41);
  const floor = bake(ground(random), { vary: 0.075 });
  const root = new THREE.Group();

  // Kamienie wzdłuż brzegu polany. Ktoś je pomalował wapnem, bo miała być kontrola.
  const stone = (x: number, z: number) => root.add(put(ball(0.17 + random() * 0.05, WHITE, 'matte', [1.15, 0.75, 1], 1), x, 0.05, z, 0, random() * 3, 0));
  for (let x = 0; x <= W + 0.01; x += W / 26) for (const z of [-0.25, D + 0.25]) stone(x, z);
  for (let z = D / 16; z < D; z += D / 16) for (const x of [-0.25, W + 0.25]) stone(x, z);

  // Las. Z przodu drzewa stoją dalej, żeby nie zasłaniały polany.
  const free = (x: number, z: number) => {
    if (z > -4.6 && z < D + 3.6 && x > -2 && x < W + 1.8) return false;
    if (z > -13 && z < -4 && x > W * 0.6 && x < W + 3) return false;
    return !(x < -0.5 && x > -6 && z > D * 0.25 && z < D * 0.85) && !(x > -6 && x < 9 && z > -8 && z < 1);
  };
  for (let i = 0; i < 300; i++) {
    const x = -16 + random() * (W + 32);
    const z = -17 + random() * (D + 27);
    if (!free(x, z)) continue;
    const height = 3 + random() * 2.4;
    if (z > D && height * 0.95 > z - D) continue;
    root.add(put(spruce(height, NEEDLES[i % 3]!), x, 0, z, 0, random() * 6, 0));
  }
  // Pniaki i paprocie tuż za brzegiem.
  for (let i = 0; i < 26; i++) {
    const x = random() * (W + 4) - 2;
    const z = D + 0.9 + random() * 1.8;
    if (i % 4) for (let k = 0; k < 5; k++) root.add(put(box(0.09, 0.03, 0.55, '#3b6b50'), x, 0.16, z, -0.6, (k / 5) * Math.PI * 2, 0));
    else root.add(put(tube(0.24, 0.3, 0.32, BARK, 'matte', 7), x, 0.14, z), put(tube(0.22, 0.22, 0.03, '#b08c62', 'matte', 7), x, 0.31, z));
  }

  // Jezioro z odbitym księżycem.
  root.add(put(part(new THREE.CircleGeometry(8, 11).rotateX(-Math.PI / 2), '#7d8a78'), W * 0.83, -0.03, -9.2, 0, 0.36, 0));
  root.add(put(part(new THREE.CircleGeometry(7.4, 11).rotateX(-Math.PI / 2), '#274f74', 'glow'), W * 0.83, -0.02, -9.2, 0, 0.3, 0));
  for (const [x, z, w] of [[0, 0, 2.6], [0.5, 0.7, 1.7], [-0.4, 1.3, 1.1], [0.2, -0.8, 1.6]] as const) root.add(put(box(w, 0.02, 0.2, '#cfe4f2', 'glow'), W * 0.8 + x, 0.02, -8.6 + z));

  // Namioty z tyłu po lewej.
  for (const [x, z, turn] of [[2.6, -4.6, 0.25], [6.6, -5.1, -0.1]] as const) root.add(put(tent(), x, 0, z, 0, turn, 0));

  // Kuchnia polowa, garnki i skrzynie z konserwami.
  root.add(put(kitchen(), W / 2 + 3.4, 0, -2.7, 0, -0.15, 0));
  for (const [x, z, h] of [[-0.75, 0, 0.72], [0.75, 0, 0.72], [0, -0.95, 1.1], [-1.7, -0.5, 0.5], [1.75, -0.6, 0.5]] as const) root.add(put(crate(1.45, h, 0.95), PODIUM.x + x, h / 2, PODIUM.z + z));

  // Ognisko z kłodami do siedzenia.
  for (let i = 0; i < 9; i++) root.add(put(ball(0.2, '#6f6a70', 'matte', [1, 0.8, 1], 1), FIRE.x + Math.cos((i / 9) * 6.283) * 0.72, 0.06, FIRE.z + Math.sin((i / 9) * 6.283) * 0.72));
  for (let i = 0; i < 4; i++) root.add(limb([FIRE.x + Math.cos(i * 1.57) * 0.55, 0.08, FIRE.z + Math.sin(i * 1.57) * 0.55], [FIRE.x, 0.62, FIRE.z], 0.08, BARK, 'matte', 5));
  for (const [x, z, turn] of [[-1.5, -0.6, 1.2], [-1.1, 1.5, 2.3], [-0.7, -1.8, 0.4]] as const) root.add(put(tube(0.24, 0.26, 1.7, '#5d4638', 'matte', 7), FIRE.x + x, 0.2, FIRE.z + z, Math.PI / 2, 0, turn));

  for (const lamp of LAMPS) {
    root.add(limb([lamp.x, 0, lamp.z - 0.1], [lamp.x, lamp.y + 0.25, lamp.z - 0.1], 0.06, BARK, 'matte', 6), limb([lamp.x, lamp.y + 0.2, lamp.z - 0.1], [lamp.x, lamp.y + 0.2, lamp.z + 0.3], 0.04, BARK, 'matte', 5));
    root.add(put(tube(0.14, 0.17, 0.3, '#ffd98a', 'glow', 8), lamp.x, lamp.y - 0.08, lamp.z + 0.3), put(tube(0.05, 0.2, 0.12, '#3a3436', 'matte', 8), lamp.x, lamp.y + 0.12, lamp.z + 0.3));
  }

  const board = (w: number, h: number, x: number, z: number, up: number, back: string, front: string, lines: [string, number][]) => {
    root.add(put(sign(w, h, back, front, lines), x, up + h / 2, z, -0.2));
    for (const s of [-1, 1]) root.add(put(box(0.09, up + h, 0.09, BARK), x + s * (w / 2 - 0.25), (up + h) / 2 - 0.05, z - 0.14, -0.1));
  };
  const { signs } = TEXTS;
  board(4.6, 1.2, W * 0.13, -1.5, 0.5, '#f3ead8', '#241f2b', [[signs.gate, 0.46], [signs.gateRule, 0.27]]);
  board(3.5, 1.05, W * 0.86, -1.5, 0.5, '#ffbf3a', '#241f2b', [[signs.boars, 0.42], [signs.boarsRule, 0.28]]);
  board(3.4, 1, W / 2 + 6.9, -1.6, 0.5, '#f3ead8', '#241f2b', [[signs.kitchen, 0.45], [signs.kitchenRule, 0.27]]);
  // Niebo widać tylko na koniec, za plecami zwycięzcy.
  root.add(put(ball(2.1, '#e8f0ff', 'glow'), W / 2 + 6.2, 6.9, -40));
  for (let i = 0; i < 70; i++) root.add(put(box(0.13, 0.13, 0.02, '#c9d8ff', 'glow'), W / 2 - 24 + random() * 48, 5 + random() * 16, -42, 0, 0, 0.78));
  const camp = bake(root, { vary: 0.07 });
  floor.add(...camp.children);
  return floor;
}

function tent(): THREE.Group {
  const side = (s: number) => put(box(0.08, 2.2, 3.4, CANVAS), s * 0.88, 0.86, 0, 0, 0, s * 0.82);
  const front = slab((s) => s.moveTo(-1.62, 0).lineTo(1.62, 0).lineTo(0, 1.62).closePath(), 0.05, 0, '#666c48');
  const door = slab((s) => s.moveTo(-0.55, 0).lineTo(0.55, 0).lineTo(0, 1.25).closePath(), 0.05, 0, '#ffcf7a', 'glow');
  return group(side(-1), side(1), put(front, 0, 0, 1.62), put(door, 0, 0, 1.66), limb([0, 1.6, -1.8], [0, 1.6, 1.8], 0.05, BARK));
}

function crate(w: number, h: number, d: number): THREE.Group {
  const wood = '#8a7a4a';
  const box1 = group(box(w - 0.08, h, d - 0.08, wood));
  for (const y of [-1, 1]) box1.add(put(box(w, 0.1, d, '#6e6038'), 0, y * (h / 2 - 0.05), 0));
  return box1;
}

function kitchen(): THREE.Group {
  const iron = '#59655a';
  const root = group(
    put(box(2.5, 0.9, 1.3, iron), 0, 0.95, 0),
    put(tube(0.5, 0.5, 0.3, '#3f4a43', 'matte', 12), -0.62, 1.5, 0), put(tube(0.44, 0.44, 0.04, '#d9a13a', 'glow', 12), -0.62, 1.65, 0),
    put(tube(0.5, 0.5, 0.3, '#3f4a43', 'matte', 12), 0.62, 1.5, 0), put(lathe([[0.52, 0], [0.4, 0.14], [0.05, 0.2]], '#8c958a', 'shiny', 12), 0.62, 1.64, 0),
    limb([1.05, 1.3, -0.4], [1.05, 2.9, -0.4], 0.12, '#3f4a43'), put(tube(0.05, 0.24, 0.16, '#3f4a43', 'matte', 8), 1.05, 3.02, -0.4),
    put(box(0.6, 0.34, 0.05, '#ff9a3d', 'glow'), -0.6, 0.85, 0.66),
    limb([-0.3, 1.75, 0.1], [-1.25, 2.1, 0.35], 0.04, '#b9b5a6'),
  );
  for (const x of [-1, 1]) for (const z of [-1, 1]) root.add(put(tube(0.36, 0.36, 0.16, '#2b2a2e', 'matte', 12), x * 0.8, 0.34, z * 0.72, Math.PI / 2, 0, 0));
  return root;
}

/** Płomienie. Osobno, bo się ruszają. */
export function flameModel(): THREE.Mesh {
  return one(group(
    put(part(new THREE.ConeGeometry(0.42, 1.25, 7), '#ff8a2e', 'glow'), 0, 0.6, 0),
    put(part(new THREE.ConeGeometry(0.26, 0.85, 6), '#ffd166', 'glow'), 0.05, 0.5, 0.18),
    put(part(new THREE.ConeGeometry(0.2, 0.7, 6), '#ff8a2e', 'glow'), -0.34, 0.4, 0.1, 0, 0, 0.3),
    put(part(new THREE.ConeGeometry(0.2, 0.66, 6), '#ff8a2e', 'glow'), 0.34, 0.38, 0, 0, 0, -0.3),
  ), 'glow');
}

// --- Wrogowie. Patrzą w stronę +z, stopy na zerze. ---

/** Komar wielkości indyka. Skrzydła są osobno, bo machają. */
export function gnatParts(): { body: THREE.Mesh; wing: THREE.Mesh } {
  const skin = '#a9a0c4';
  const legs: THREE.Object3D[] = [];
  for (const s of [-1, 1]) for (const z of [-0.1, 0.04, 0.17]) legs.push(path([[s * 0.06, 0, z], [s * 0.26, 0.1, z * 1.6], [s * 0.34, -0.3, z * 2]], 0.018, '#5f5678', 'matte', 3));
  const body = one(group(
    put(ball(0.15, skin, 'matte', [1, 1, 1.1]), 0, 0.03, 0.05),
    // Napity brzuch.
    put(ball(0.17, '#d6584f', 'matte', [0.85, 0.85, 1.75]), 0, -0.05, -0.3, -0.35),
    put(ball(0.115, skin), 0, 0.05, 0.26),
    put(ball(0.065, '#fff3c4', 'glow'), -0.075, 0.1, 0.33), put(ball(0.065, '#fff3c4', 'glow'), 0.075, 0.1, 0.33),
    limb([0, 0.02, 0.34], [0, -0.2, 0.68], 0.02, '#f0e9ff'),
    ...legs,
  ), 'matte', 0.08);
  const wing = one(group(
    put(ball(0.2, '#dfeaff', 'glow', [1.5, 0.07, 0.75]), 0.32, 0, -0.04, 0, 0.35, 0),
    put(ball(0.2, '#dfeaff', 'glow', [1.5, 0.07, 0.75]), -0.32, 0, -0.04, 0, -0.35, 0),
  ), 'glow');
  return { body, wing };
}

/** Dzik: tułów z głową, para nóg i kartka z donosem na grzbiecie. */
export function boarParts(): { body: THREE.Mesh; legs: THREE.Mesh; paper: THREE.Mesh } {
  const fur = '#8d6247';
  const dark = '#5e4038';
  const bristles: THREE.Object3D[] = [];
  for (let i = 0; i < 7; i++) bristles.push(put(part(new THREE.ConeGeometry(0.07, 0.26, 4), dark), 0, 1.0 - Math.abs(i - 4) * 0.035, 0.42 - i * 0.15, -0.5));
  const body = one(group(
    put(ball(0.42, fur, 'matte', [0.92, 0.88, 1.35]), 0, 0.64, -0.08),
    put(ball(0.34, fur, 'matte', [0.95, 0.95, 1]), 0, 0.68, 0.4),
    put(tube(0.13, 0.22, 0.42, '#a87a5b', 'matte', 8), 0, 0.55, 0.78, Math.PI / 2 + 0.15),
    put(tube(0.135, 0.135, 0.06, '#e8a08f', 'matte', 8), 0, 0.52, 0.99, Math.PI / 2 + 0.15),
    put(ball(0.03, dark), -0.05, 0.53, 1.03), put(ball(0.03, dark), 0.05, 0.53, 1.03),
    path([[-0.13, 0.46, 0.84], [-0.24, 0.52, 0.94], [-0.22, 0.68, 0.96]], 0.04, '#fff7e2', 'matte', 4),
    path([[0.13, 0.46, 0.84], [0.24, 0.52, 0.94], [0.22, 0.68, 0.96]], 0.04, '#fff7e2', 'matte', 4),
    put(ball(0.055, '#ffe06b', 'glow'), -0.16, 0.8, 0.65), put(ball(0.055, '#ffe06b', 'glow'), 0.16, 0.8, 0.65),
    put(part(new THREE.ConeGeometry(0.1, 0.26, 4), dark), -0.22, 1.0, 0.38, 0, 0, 0.35), put(part(new THREE.ConeGeometry(0.1, 0.26, 4), dark), 0.22, 1.0, 0.38, 0, 0, -0.35),
    path([[0, 0.72, -0.62], [0.06, 0.82, -0.76], [-0.05, 0.9, -0.72]], 0.025, dark, 'matte', 4),
    ...bristles,
  ), 'matte', 0.08);
  const legs = one(group(put(tube(0.09, 0.07, 0.42, dark, 'matte', 6), -0.2, -0.2, 0), put(tube(0.09, 0.07, 0.42, dark, 'matte', 6), 0.2, -0.2, 0)));
  // Koperta z czerwoną pieczątką, żeby po samym kształcie było widać, że to dzik z donosu.
  const paper = one(group(
    put(box(0.74, 0.05, 0.54, '#fff7e6', 'glow'), 0, 1.13, -0.1, -0.12),
    put(box(0.36, 0.02, 0.05, '#4b4357', 'glow'), -0.14, 1.17, -0.22, -0.12), put(box(0.36, 0.02, 0.05, '#4b4357', 'glow'), -0.14, 1.155, -0.08, -0.12),
    put(tube(0.13, 0.13, 0.03, '#e2362f', 'glow', 9), 0.2, 1.16, 0.02, -0.12),
  ), 'glow');
  return { body, legs, paper };
}

/** Łoś obwieszony konserwami. */
export function mooseModel(): { root: THREE.Group; legs: THREE.Object3D[] } {
  const fur = '#7d5a48';
  const dark = '#523b36';
  const horn = '#ffe9b8';
  const antler = (s: number) => {
    const palm = slab((p) => p.moveTo(0, 0).lineTo(0.5, 0.1).lineTo(0.95, 0.55).lineTo(0.72, 0.5).lineTo(0.78, 0.85).lineTo(0.5, 0.55).lineTo(0.45, 0.92).lineTo(0.2, 0.5).lineTo(-0.02, 0.6).closePath(), 0.07, 0.03, horn, 'glow');
    palm.scale.x = s;
    return put(palm, s * 0.2, 2.45, 1.05, 0.15, s * 0.3, 0);
  };
  const can = (x: number, y: number, z: number) => group(limb([x, y + 0.42, z], [x, y + 0.1, z], 0.012, '#fff7e6'), put(tube(0.13, 0.13, 0.22, '#ffc94d', 'matte', 9), x, y, z), put(tube(0.135, 0.135, 0.1, '#c32633', 'matte', 9), x, y, z));
  const body = bake(group(
    put(ball(0.62, fur, 'matte', [0.9, 0.95, 1.55]), 0, 1.6, -0.15), put(ball(0.45, fur, 'matte', [0.9, 1.1, 0.9]), 0, 1.85, 0.5),
    limb([0, 1.85, 0.6], [0, 2.2, 1.0], 0.27, fur), put(ball(0.3, fur, 'matte', [0.85, 0.85, 1.1]), 0, 2.3, 1.15),
    put(ball(0.24, '#a5806a', 'matte', [0.95, 0.95, 1.35]), 0, 2.1, 1.5), put(ball(0.045, dark), -0.1, 2.14, 1.8), put(ball(0.045, dark), 0.1, 2.14, 1.8),
    put(ball(0.07, '#fff3c4', 'glow'), -0.22, 2.42, 1.32), put(ball(0.07, '#fff3c4', 'glow'), 0.22, 2.42, 1.32),
    limb([0, 1.95, 1.25], [0, 1.6, 1.2], 0.09, dark), antler(1), antler(-1),
    can(1.0, 2.45, 1.0), can(-1.0, 2.45, 1.0), can(0.62, 2.3, 1.15), can(-0.62, 2.3, 1.15),
  ), { vary: 0.07 });
  const legs = ([[-0.32, 0.45], [0.32, 0.45], [-0.32, -0.7], [0.32, -0.7]] as const).map(([x, z]) => put(bake(group(put(tube(0.15, 0.1, 1.3, dark, 'matte', 7), 0, -0.6, 0), put(tube(0.12, 0.14, 0.14, '#2e2527', 'matte', 7), 0, -1.24, 0))), x, 1.31, z));
  return { root: group(body, ...legs), legs };
}

// --- Rzeczy ---

/** Konserwa. Świeci, bo leży w ciemnej trawie i trzeba ją widzieć z daleka. */
export function tinModel(): THREE.Mesh {
  return one(group(
    tube(0.21, 0.21, 0.34, '#ffce58', 'glow', 10), tube(0.217, 0.217, 0.17, '#d8323c', 'glow', 10),
    put(tube(0.17, 0.17, 0.02, '#fff1b8', 'glow', 10), 0, 0.175, 0), put(box(0.13, 0.03, 0.05, '#c98a1f', 'glow'), 0, 0.19, 0.04),
  ), 'glow');
}

/** Kapeć w kratę, taki dziadkowy. */
export function slipperModel(): THREE.Mesh {
  const checks: THREE.Object3D[] = [];
  for (const x of [-0.08, 0.08]) checks.push(put(box(0.035, 0.02, 0.24, '#ffd166'), x, 0.17, 0.13, 0.25));
  for (const z of [0.05, 0.19]) checks.push(put(box(0.3, 0.02, 0.035, '#ffd166'), 0, 0.19 - z * 0.27, z, 0.25));
  return one(group(
    put(ball(0.18, '#f2e3c6', 'matte', [0.95, 0.3, 1.8]), 0, 0, 0),
    put(ball(0.18, '#c9433f', 'matte', [1, 0.8, 0.95]), 0, 0.06, 0.13),
    put(ball(0.085, '#fff7e6'), 0, 0.2, 0.2), ...checks,
  ));
}

/** Menażka, która krąży wokół właściciela. */
export function messTinModel(): THREE.Mesh {
  return one(group(
    box(0.42, 0.32, 0.28, '#b9c4b2'), put(box(0.45, 0.1, 0.31, '#8f9c8a'), 0, 0.2, 0),
    path([[-0.21, 0.1, 0], [-0.2, 0.42, 0], [0.2, 0.42, 0], [0.21, 0.1, 0]], 0.022, '#eef2e6', 'matte', 6),
  ));
}

const soupPot = () => group(
  lathe([[0.02, 0], [0.4, 0.02], [0.46, 0.34], [0.5, 0.36]], '#93a0a8', 'shiny', 14), put(tube(0.44, 0.44, 0.03, '#d9a13a', 'matte', 14), 0, 0.31, 0),
  ...[[-0.2, 0.1], [0.12, 0.2], [0.18, -0.14], [-0.1, -0.2]].map(([x, z]) => put(ball(0.07, '#8fae4b'), x!, 0.34, z!)),
  put(ball(0.09, '#c46a4e'), 0, 0.34, 0.02), limb([0.24, 0.34, -0.1], [0.62, 0.78, -0.25], 0.035, '#e8e2d2'),
);
const trumpet = () => group(
  limb([-0.52, 0.3, 0], [0.2, 0.3, 0], 0.05, '#e6b13c', 'shiny'), put(lathe([[0.05, 0], [0.08, 0.16], [0.28, 0.34]], '#ffcf5c', 'shiny', 14), 0.18, 0.3, 0, 0, 0, -Math.PI / 2),
  path([[-0.3, 0.3, 0], [-0.4, 0.1, 0], [0.05, 0.08, 0], [0.12, 0.28, 0]], 0.04, '#e6b13c', 'shiny'), put(ball(0.07, '#ffcf5c', 'shiny'), -0.54, 0.3, 0),
  put(box(0.3, 0.26, 0.02, '#c32633'), -0.12, -0.02, 0.03),
);
const boot = () => group(put(tube(0.17, 0.16, 0.5, '#3b3238', 'shiny', 9), -0.08, 0.36, 0), put(ball(0.19, '#3b3238', 'shiny', [1.55, 0.75, 0.95]), 0.1, 0.1, 0), put(box(0.62, 0.06, 0.32, '#c99a55'), 0.08, -0.03, 0), put(tube(0.18, 0.18, 0.05, '#f7eedf', 'matte', 9), -0.08, 0.6, 0));
const glove = () => {
  const root = group(put(ball(0.24, '#f2c79f', 'matte', [1, 1.05, 0.55]), 0, 0.18, 0), put(tube(0.19, 0.21, 0.18, '#54643f', 'matte', 10), 0, -0.12, 0));
  for (const [i, h] of [0.24, 0.3, 0.28, 0.2].entries()) root.add(limb([-0.18 + i * 0.12, 0.32, 0], [-0.22 + i * 0.15, 0.36 + h, 0.02], 0.055, '#f2c79f'));
  root.add(limb([0.2, 0.16, 0.02], [0.42, 0.34, 0.06], 0.06, '#f2c79f'));
  // Dżem. Nikt się nie przyzna, skąd.
  for (const [x, y] of [[-0.2, 0.6], [0.02, 0.62], [0.38, 0.3], [0, 0.16]] as const) root.add(put(ball(0.07, '#b3245a', 'shiny'), x, y, 0.1));
  return root;
};
const letter = () => group(box(0.86, 0.6, 0.05, '#fff7e6'), limb([-0.42, 0.29, 0.04], [0, -0.02, 0.05], 0.014, '#8d8296'), limb([0.42, 0.29, 0.04], [0, -0.02, 0.05], 0.014, '#8d8296'), put(tube(0.15, 0.15, 0.05, '#e2362f', 'matte', 11), 0.02, -0.03, 0.05, Math.PI / 2));

/** Przedmioty na karty, w kolejności ulepszeń, a na końcu donos. */
export function iconModels(): THREE.Object3D[] {
  const lay = (object: THREE.Object3D, rx: number, ry: number, rz = 0, scale = 1) => {
    object.rotation.set(rx, ry, rz);
    object.scale.setScalar(scale);
    return group(object);
  };
  const cook = (root: THREE.Object3D) => bake(root, { shadows: false });
  return [
    lay(slipperModel(), 0.75, -0.7, 0, 1.75), lay(cook(put(soupPot(), 0, -0.2, 0)), 0.55, 0, 0, 0.95), lay(messTinModel(), 0.35, -0.5, 0, 1.25),
    lay(cook(put(trumpet(), 0, -0.2, 0)), 0.1, -0.3, 0.2, 1), lay(cook(put(boot(), 0, -0.28, 0)), 0.2, -0.35, 0, 1.1), lay(cook(put(glove(), 0, -0.24, 0)), 0, -0.2, 0, 1.05), lay(cook(letter()), -0.1, -0.25, -0.12, 1.05),
  ];
}

import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { bake, ball, box, group, limb, put, sign, tube } from '../../ui/kit.ts';

const INK = '#262232';
const PAPER = '#fff1cb';
const STEEL = '#505363';

export type PlaneModel = {
  root: THREE.Group;
  prop: THREE.Object3D;
  /** Części w kolejności z PARTS: silnik, ogon, lewe i prawe skrzydło, kabina. Każda może odpaść osobno. */
  parts: THREE.Object3D[];
  muzzle: THREE.Object3D;
};

/** Dwupłatowiec w kolorach generała. Dziób patrzy w głąb ekranu, a rozmiary części pasują do BOXES w `data/rules.ts`. */
export function planeModel(general: number): PlaneModel {
  const { uniform: color, trim } = GENERALS[general]!;
  const cabin = group(
    put(ball(3, color, 'matte', [1, 1, 2.4]), 0, 0, -1),
    put(tube(1, 2.6, 12, color, 'matte', 14), 0, 0, 6, Math.PI / 2),
    put(ball(2.3, INK, 'matte', [1, 0.4, 1.3]), 0, 2.2, 1.8),
    put(ball(1.9, '#88cddd', 'shiny', [1, 0.8, 0.3]), 0, 3, -1.2),
  );
  for (const x of [-2, 2])
    cabin.add(limb([x * 0.5, -1, -3], [x, -4, -3], 0.22, STEEL), put(tube(1.24, 1.24, 0.68, INK, 'matte', 14), x, -4, -3, 0, 0, Math.PI / 2));
  const wings = [-1, 1].map((side) => {
    const wing = group();
    for (const y of [-1.6, 5]) {
      const z = y > 0 ? -3.5 : -1;
      wing.add(put(box(19, 0.72, 5.3, color), side * 10, y, z), put(ball(2.65, color, 'matte', [0.76, 0.14, 1]), side * 19.4, y, z));
      for (const x of [14.5, 17]) wing.add(put(box(1.15, 0.84, 5.32, trim), side * x, y, z));
      for (let j = 3; j < 14; j += 2) wing.add(put(box(0.08, 0.76, 5.32, INK), side * j, y, z));
    }
    for (const x of [4, 12, 18]) {
      for (const z of [-2, 1]) wing.add(limb([side * x, -1.6, z - 1], [side * x, 5, z - 3.5], 0.18, INK));
      if (x !== 18) wing.add(limb([side * x, -1.5, 0], [side * (x + 6), 5, -2.5], 0.08, STEEL));
    }
    return bake(wing);
  });
  const motor = bake(group(put(tube(2.8, 2.8, 2, STEEL, 'shiny', 16), 0, 0, -6, Math.PI / 2), put(ball(1.6, '#ffd353', 'shiny'), 0, 0, -8)));
  const prop = bake(group(ball(1, INK, 'matte', [0.65, 5.6, 0.24]), ball(1, INK, 'matte', [5.6, 0.65, 0.24])));
  motor.add(put(prop, 0, 0, -7.7));
  const tail = bake(group(
    put(ball(2, color, 'matte', [3, 0.2, 1.2]), 0, 0.2, 10.3),
    put(ball(2, color, 'matte', [0.25, 1.6, 1.3]), 0, 1.8, 10.4),
    put(box(1.05, 1, 4.75, trim), 0, 3, 10.5),
  ));
  const flash = group();
  for (const side of [-1, 1]) {
    cabin.add(put(tube(0.34, 0.34, 6, STEEL, 'shiny'), side * 3.4, 1, -5, Math.PI / 2));
    flash.add(put(tube(0.03, 1.04, 5, '#ffb537', 'glow', 6), side * 3.4, 1, -10, -Math.PI / 2), put(ball(0.78, '#fff9c1', 'glow', [1, 1, 3]), side * 3.4, 1, -8.5));
  }
  const muzzle = bake(flash);
  const parts = [motor, tail, wings[0]!, wings[1]!, bake(cabin)];
  return { root: group(...parts, muzzle), prop, parts, muzzle };
}

/** Balon zaporowy albo ten z mąką nad kuchnią. */
export function balloonModel(flour: boolean): THREE.Group {
  const top = group(
    put(ball(16, flour ? PAPER : '#bf4832', 'matte', [1, 1.3, 1]), 0, 0, 0),
    put(tube(16.2, 16.2, 4.8, flour ? '#d29635' : PAPER), 0, 0, 0),
    put(tube(5, 4, 5, '#956535'), 0, -24, 0),
  );
  for (const side of [-1, 1]) top.add(limb([side * 4, -23, 0], [side * 10, -13, 0], 0.45, INK));
  const model = bake(top);
  if (flour)
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      model.add(put(sign(22, 8, PAPER, INK, [['MĄKA', 0.49]]), 16 * Math.sin(a), 0, 16 * Math.cos(a), 0, a));
    }
  return model;
}

export const cableModel = (height: number): THREE.Group => bake(group(limb([0, 0, 0], [0, height, 0], 0.85, INK)));

/** Chmura, w której można się schować. */
export function cloudModel(seed: number): THREE.Group {
  const g = group();
  for (let j = 0; j < 14; j++) g.add(put(ball(30 + ((j + seed) % 4) * 4, '#fffffe', 'matte', [1.2, 0.83, 1]), Math.sin(j * 4 + seed) * 43, Math.cos(j * 2 + seed) * 16, Math.cos(j * 4 + seed) * 41));
  return bake(g, { shadows: false });
}

/** Wzgórza na horyzoncie i kreski na ziemi, za którymi wiatr zawraca. */
export function rimModel(radius: number): THREE.Group {
  const rim = group();
  for (let i = 0; i < 70; i++) {
    const a = i * 0.09;
    rim.add(put(tube(18, 166, 123 + 70 * Math.sin(i * 17), '#588778', 'matte', 8), Math.cos(a) * 820, 0, Math.sin(a) * 820));
  }
  for (let i = 0; i < 104; i++) {
    const a = i * 0.060415;
    rim.add(put(box(14, 0.8, 4, PAPER, 'glow'), Math.sin(a) * radius, 0.9, Math.cos(a) * radius, 0, a));
  }
  return bake(rim, { shadows: false });
}

/** Brama nad pasem: przelot pod nią naprawia samolot. */
export function gateModel(wide: number, height: number): THREE.Group {
  const g = group();
  for (const side of [-1, 1]) g.add(put(tube(0.9, 1.2, height, PAPER), side * wide, height / 2, 0));
  for (let k = 0; k < 3; k++) for (const side of [-1, 1]) g.add(put(tube(1.05, 1.15, height / 7, '#cc4332'), side * wide, (height * (2 * k + 1.5)) / 7, 0));
  const model = bake(g);
  model.add(put(sign(wide * 2, 7, '#cc4332', PAPER, [['NAPRAWA', 0.6]]), 0, height, 0.2));
  model.add(put(sign(wide * 2, 7, '#cc4332', PAPER, [['NAPRAWA', 0.6]]), 0, height, -0.2, 0, Math.PI));
  return model;
}

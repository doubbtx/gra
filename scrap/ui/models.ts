import * as T from 'three';
import { bake, box, ball, group, paintLast, put, sign, tube } from '../../src/ui/kit.ts';
import { arenas, slots, span, isGun } from '../data/parts.ts';
import { GENERALS } from '../../src/data/generals.ts';
import { driverMesh, vehicleModel, type VehicleModel } from '../../src/rally/ui/vehicles.ts';
import { type Art } from '../../src/ui/figure.ts';
import type { Car } from '../sim/game.ts';
export const dark = '#252435',
  steel = '#647584',
  silver = '#c5d5d9',
  gold = '#ffb016',
  red = '#e43a29',
  cyan = '#39e6ed',
  white = '#fff1cc';
const h = Math.PI / 2;
const axle = (r: number, w: number, c: string) => put(tube(r, r, w, c, 'shiny', 16), 0, 0, 0, 0, 0, h);
function tire() {
  const g = group(axle(0.53, 0.48, dark));
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7;
    g.add(put(box(0.53, 0.12, 0.19, '#393747'), 0, 0.53 * Math.cos(a), 0.53 * Math.sin(a), a));
  }
  for (const s of [-1, 1]) {
    g.add(
      put(axle(0.35, 0.07, steel), s * 0.25, 0, 0, 0, 0, h),
      put(axle(0.21, 0.08, gold), s * 0.3, 0, 0, 0, 0, h),
      put(axle(0.09, 0.1, dark), s * 0.33, 0, 0, 0, 0, h),
    );
  }
  return bake(g);
}
const wheel = tire();
function device(id: number) {
  const g = group(put(box(0.78, 0.22, 0.74, dark), 0, 0, 0));
  if (id === 4) {
    g.add(put(tube(0.57, 0.57, 0.13, silver, 'shiny', 18), 0, 0.14, -0.34), put(tube(0.23, 0.23, 0.22, red), 0, 0.18, -0.34));
    for (let j = 0; j < 14; j++) {
      const a = (j * Math.PI) / 7;
      g.add(put(box(0.17, 0.14, 0.24, white), Math.sin(a) * 0.58, 0.14, Math.cos(a) * 0.58 - 0.34, 0, a + 0.55));
    }
  } else if (id === 5 || id === 7) {
    g.add(put(box(1.17, 0.23, 1.27, id === 5 ? gold : steel), 0, 0.16, -0.26, id === 5 ? -0.56 : -1.22));
    for (let j = -1; j <= 1; j++) g.add(put(box(0.14, 0.25, 1.3, dark), j * 0.35, 0.16, -0.26, id === 5 ? -0.56 : -1.22));
  } else if (id === 6) {
    for (let j = -1; j <= 1; j++) g.add(put(tube(0.01, 0.18, 0.98, silver, 'shiny'), 0.36 * j, 0.1, -0.61, -h));
  } else if (isGun(id)) {
    const color = [red, cyan, '#4e605a', gold][id - 8]!;
    g.add(
      put(tube(0.43, 0.48, 0.34, steel), 0, 0.2, 0),
      put(box(0.83, 0.56, 0.94, color), 0, 0.58, 0),
      put(tube(0.18, 0.18, 1.16, dark), 0, 0.59, -0.76, h),
      put(tube(0.26, 0.26, 0.38, steel, 'shiny'), 0, 0.59, -1.29, h),
      put(tube(0.17, 0.17, 0.04, id === 8 ? gold : dark, 'glow'), 0, 0.59, -1.49, h),
    );
    if (id === 11) g.add(put(tube(0.02, 0.32, 0.58, silver, 'shiny', 4), 0, 0.59, -1.63, -h));
    if (id === 9) g.add(put(ball(0.35, cyan, 'shiny'), 0, 0.65, 0.32));
    if (id === 8) for (const x of [-0.38, 0.38]) g.add(put(tube(0.14, 0.14, 0.9, gold), x, 0.6, 0));
  } else if (id === 12) {
    g.add(put(tube(0.4, 0.4, 0.96, dark), 0, 0.4, 0));
    for (const y of [0.12, 0.66]) g.add(put(tube(0.42, 0.42, 0.12, gold), 0, y, 0));
  } else if (id === 13) {
    for (const x of [-0.25, 0.25]) {
      g.add(put(tube(0.11, 0.11, 0.95, silver), x, 0.54, 0), put(ball(0.18, cyan, 'glow'), x, 1.1, 0));
      for (const y of [0.27, 0.5, 0.73]) g.add(put(tube(0.21, 0.21, 0.13, '#6e46ce'), x, y, 0));
    }
  } else if (id === 14) {
    for (const x of [-0.32, 0.32]) g.add(put(box(0.33, 0.86, 0.4, red), x, 0.43, 0), put(box(0.33, 0.23, 0.4, silver), x, 0.95, 0));
    g.add(put(box(0.8, 0.24, 0.4, red), 0, 0.22, 0));
  } else if (id === 15) {
    g.add(
      put(tube(0.35, 0.35, 1.28, red), 0, 0.36, 0, h),
      put(tube(0, 0.35, 0.55, white), 0, 0.36, -0.9, -h),
      put(tube(0.27, 0.44, 0.47, steel), 0, 0.36, 0.78, h),
      put(tube(0.28, 0.28, 0.05, gold, 'glow'), 0, 0.36, 1.02, h),
    );
  } else if (id === 16) {
    g.add(put(box(0.22, 1.48, 0.24, gold), 0, 0.68, -0.29, -0.48), put(box(1.35, 0.76, 0.76, steel), 0, 1.28, -0.64));
    for (const x of [-0.54, 0.54]) g.add(put(box(0.2, 0.8, 0.82, dark), x, 1.28, -0.64));
  }
  return bake(g);
}
const devices = Array.from({ length: 17 }, (_, i) => device(i));
export const chunk = (id: number) => (id === -3 ? wheel.clone() : id < 0 ? bake(group(box(0.8, 0.55, 0.72, steel))) : devices[id]!.clone());
const bodies = new Map<string, VehicleModel>();
const drivers = new WeakMap<Art, Map<number, T.Mesh>>();
export function vehicle(art: Art, n: number, kit: number[]) {
  const general = GENERALS[n]!,
    id = kit[8]!,
    key = general.uniform + general.trim + id;
  if (!bodies.has(key)) bodies.set(key, vehicleModel((['jeep', 'tank', 'tow', 'launcher'] as const)[id]!, general.uniform, general.trim));
  const chassis = bodies.get(key)!;
  const body = chassis.body.clone(),
    shell = group(),
    root = group(shell);
  const base = group(body);
  base.rotation.y = Math.PI;
  shell.scale.setScalar(span(id));
  shell.add(base);
  let people = drivers.get(art);
  if (!people) {
    people = new Map();
    drivers.set(art, people);
  }
  if (!people.has(n)) people.set(n, driverMesh(art, n));
  const driver = people.get(n)!.clone();
  driver.position.set(...chassis.seat);
  driver.scale.setScalar(0.92);
  base.add(driver);
  const tires = [group(), group(), group(), group()];
  for (const shaft of chassis.axles) {
    for (const at of shaft.at) {
      const mount = tires[Number(at < 0) + Number(shaft.z < 0) * 2]!;
      mount.add(put(shaft.keep([at]), 0, shaft.r, shaft.z));
    }
  }
  const tracks = chassis.belts?.pair.map((b) => b.clone()) ?? [];
  base.add(...tires, ...tracks);
  const radiator = group(put(box(0.7, 0.32, 0.5, dark), 0, 1.08, -1.7));
  for (let i = -2; i <= 2; i++) radiator.add(put(box(0.055, 0.36, 0.51, steel), i * 0.13, 1.1, -1.72));
  const motor = bake(radiator);
  base.add(motor);
  const gear = kit.slice(0, 8).map((part, k) => {
    const [x, y] = slots[k]!,
      a = group();
    if (part >= 0) {
      const model = devices[part]!.clone();
      model.rotation.y = isGun(part) || part === 15 ? 0 : Math.atan2(-x, y);
      model.scale.setScalar(part === 16 ? 0.78 : isGun(part) ? 0.75 : 0.88);
      const bracket = group(put(box(0.56, 0.13, 0.62, dark), 0, -0.08, 0), put(box(0.35, 0.38, 0.28, steel), 0, -0.24, 0));
      a.add(model, bake(bracket));
    }
    shell.add(
      put(
        a,
        x * 1.04,
        isGun(part) ? (y === 1 && id > 1 ? 1.69 : 1.38) : part < 8 || part === 16 ? 0.81 : 1.31,
        -y * (part < 8 || part === 16 ? 2 : 1.52),
      ),
    );
    return a;
  });
  const shadow = put(
    new T.Mesh(new T.CircleGeometry(1.29, 24), new T.MeshBasicMaterial({ color: '#301d2b', transparent: true, opacity: 0.18 })),
    0,
    0.035,
    0,
    -h,
  );
  shadow.scale.y = 1.64;
  root.add(shadow);
  return { root, shell, shadow, gear, motor, tires, tracks, driver, wheelAngle: 0, kit: kit.join(','), n };
}
export function pose(v: ReturnType<typeof vehicle>, p: Car, t: number, garage: boolean, dt: number) {
  v.motor.visible = p.engine;
  v.driver.rotation.z = garage ? 0 : Math.min(0.2, Math.max(-0.2, (p.dx * p.vy - p.dy * p.vx) * 0.03));
  v.tracks.forEach((mesh, i) => (mesh.visible = !!(p.wheels[i] && p.wheels[i + 2])));
  const roll = garage ? 0 : (Math.max(0, p.flip - t) / 62) * Math.PI * 2;
  v.shell.rotation.z = roll + (!p.wheels[0] || !p.wheels[2] ? 0.115 : !p.wheels[1] || !p.wheels[3] ? -0.115 : 0);
  v.shell.position.y = garage ? 0 : p.z;
  if (!garage) v.wheelAngle -= ((p.dx * p.vx + p.dy * p.vy) * dt) / 0.59;
  v.tires.forEach((a, i) => {
    a.visible = p.wheels[i]!;
    for (const wheel of a.children) wheel.rotation.x = garage ? 0 : -v.wheelAngle;
  });
  v.gear.forEach((a, k) => {
    const id = p.kit[k]!;
    if (isGun(id)) a.rotation.y = garage ? 0 : -Math.atan(p.aim);
    if (id === 4) a.rotation.y = t * 0.22;
    if (id === 16) a.rotation.x = garage ? 0 : (Math.max(0, p.ram - t) / 49) * 1.25;
  });
}
export function yard(id: number) {
  const g = group(),
    floor = ['#bd8260', '#68858a', '#77657b'][id]!;
  g.add(put(box(190, 0.32, 180, floor), 0, -0.17, 0));
  for (let x = -28; x <= 28; x += 4)
    for (let y = -20; y <= 20; y += 4) g.add(put(box(3.96, 0.06, 3.96, (x + y) % 8 ? floor : ['#c88a64', '#718e92', '#816e84'][id]!), x, -0.03, y));
  for (const side of [-1, 1]) {
    for (const z of [-20.6, 20.6]) {
      for (let i = -7; i <= 6; i++) {
        const x = i * 4 + 2;
        if (side === 1) {
          g.add(put(box(3.94, 1.12, 0.8, i % 2 ? white : [red, dark, '#b651a8'][id]!), x, 0.56, z), put(box(3.94, 0.18, 0.96, dark), x, 1.19, z));
          if (i % 3 === 0) g.add(put(box(0.27, 5, 0.25, steel), x, 2.5, z), put(box(2, 0.8, 0.12, i % 2 ? gold : red), x + 1, 4.52, z));
        }
      }
    }
    for (let j = -5; j < 5; j++) g.add(put(box(0.8, 1.27, 3.95, j % 2 ? white : [red, dark, '#b651a8'][id]!), side * 27.6, 0.64, j * 4 + 2));
    for (let j = -4; j <= 4; j++) {
      if (id === 1 && Math.abs(j) > 1) continue;
      const x = j * 8,
        z = side * (32 + Math.abs(j % 3) * 1.8),
        height = 4 + ((j + 4) % 4);
      g.add(
        put(box(7.85, height, 6, [steel, '#ae4939', '#34596c'][Math.abs(j) % 3]!), x, height / 2, z),
        put(box(8.15, 0.36, 6.6, dark), x, height, z),
      );
      for (let n = -3; n <= 3; n++) g.add(put(box(0.22, height, 0.3, dark), x + n, height / 2, z - side * 3));
      for (const y of [2.4, height - 0.65]) g.add(put(box(6.6, 0.5, 0.24, gold, 'glow'), x, y, z - side * 3.16));
    }
    for (let j = -2; j <= 2; j++) {
      if (id !== 0) continue;
      const x = side * 38,
        z = j * 11;
      g.add(
        put(tube(3.25, 3.25, 8, '#a8b7b5', undefined, 14), x, 4, z),
        put(tube(3.4, 3.4, 0.86, red), x, 6, z),
        put(tube(0.8, 3.36, 2, steel), x, 9, z),
      );
    }
    for (const x of [-23, 23]) {
      const z = 28 * side;
      g.add(put(box(0.46, 14, 0.46, dark), x, 7, z), put(box(5, 2, 0.6, steel), x, 14, z));
      for (let j = -2; j <= 2; j++) for (const y of [13.55, 14.45]) g.add(put(box(0.79, 0.72, 0.74, white, 'glow'), x + j * 0.92, y, z));
    }
    for (let j = -2; j <= 2; j++) {
      if (id !== 0) continue;
      const x = side * (26 + j * 2);
      g.add(put(tube(0.76, 1.15, 15 + j, steel), x, 7.5, side * 38), put(tube(0.88, 0.96, 2, red), x, 13 + j * 0.5, side * 38));
    }
    // Żuraw kratownicowy nad halami.
    if (id !== 0) continue;
    const x = side * 14,
      z = side * 32;
    for (const a of [-1, 1]) g.add(put(box(0.32, 18, 0.38, gold), x + a, 9, z), put(box(24, 0.24, 0.45, gold), x - side * 5, 17 + a * 0.7, z));
    for (let i = 0; i < 12; i++) g.add(put(box(2.55, 0.18, 0.22, gold), x - side * 5 - 11 + i * 2, 17, z, 0, 0, i % 2 ? 0.62 : -0.62));
    g.add(put(box(0.08, 6, 0.08, dark), x - side * 15, 14, z), put(box(1, 0.9, 0.8, red), x - side * 15, 11, z));
    for (let i = -4; i <= 4; i++) g.add(put(box(2.2, 0.018, 0.13, white), i * 5, 0.01, side * 16));
  }
  for (let j = 0; j < 27; j++)
    g.add(put(tube(3, 18, 14 + (j % 5) * 3, '#937482', undefined, 6), Math.sin(j * 0.24) * 75, 4, Math.cos(j * 0.24) * 75));
  const result = group(paintLast(bake(g, { shadows: false })));
  for (const z of [-28, 28]) result.add(put(sign(13, 2.4, dark, gold, [[arenas[id]!.toUpperCase(), 0.55]]), 0, 6, z, 0, z > 0 ? Math.PI : 0));
  return result;
}

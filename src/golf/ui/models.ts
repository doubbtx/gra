import { elevation, TRACK, GATE, MILL } from '../sim/course.ts';
import { ConeGeometry } from 'three';
import { bake, ball, box, group, limb, paintLast, put, tube } from '../../ui/kit.ts';
import { LAYOUTS, RULES } from '../data/rules.ts';
const pi = Math.PI;
const wood = '#89462b',
  brass = '#ffb93d',
  steel = '#303346',
  cream = '#fff4d8';
export function gun(color: string, gear: boolean) {
  const base = group(put(box(1.7, 0.58, 2.1, color), 0, 0.84, 0.25), put(box(0.75, 0.35, 2.8, wood), 0, 0.45, 1.2, 0.23));
  for (const side of [-1, 1]) {
    const x = side * 1.05;
    base.add(
      put(tube(0.94, 0.94, 0.33, steel), x, 0.94, 0, 0, 0, pi / 2),
      put(tube(0.81, 0.81, 0.39, wood), x, 0.94, 0, 0, 0, pi / 2),
      put(tube(0.66, 0.66, 0.42, color), x, 0.94, 0, 0, 0, pi / 2),
      put(tube(0.29, 0.29, 0.55, brass), x, 0.94, 0, 0, 0, pi / 2),
    );
    for (let k = 0; k < 4; k++) base.add(put(box(0.45, 0.095, 1.38, wood), x, 0.94, 0, (k * pi) / 4));
  }
  const barrel = group(
    put(ball(0.78, steel), 0, 0, 0.4),
    put(tube(0.7, 0.82, 2.5, steel), 0, 0, -0.8, -pi / 2),
    put(tube(0.69, 0.69, 0.32, brass), 0, 0, -2, -pi / 2),
    put(tube(0.57, 0.57, 0.34, '#161328'), 0, 0, -2, -pi / 2),
    put(tube(0.83, 0.83, 0.3, color), 0, 0, -0.2, -pi / 2),
    put(ball(0.22, brass), 0, 0, 1.15),
  );
  for (const z of [0.43, -0.5, -1.69]) barrel.add(put(tube(0.84, 0.84, 0.12, gear ? '#60faff' : brass), 0, 0, z, -pi / 2));
  const pivot = put(bake(barrel), 0, 1.35, 0);
  return { root: group(bake(base), pivot), pivot };
}
/** Parasol nad głową. Trzonek zaczyna się w ręce. */
export function umbrella(color: string, trim: string) {
  const g = group(put(tube(0.05, 0.05, 2.3, steel), 0, 1.15, 0), put(ball(0.11, brass), 0, 2.5, 0));
  for (let k = 0; k < 8; k++) {
    const wedge = put(tube(0, 2.15, 0.85, k % 2 ? color : trim, undefined, 1), 0, 2, 0);
    wedge.geometry = new ConeGeometry(2.15, 0.85, 1, 1, true, (k * pi) / 4, pi / 4);
    g.add(wedge);
    const under = put(tube(0, 2.15, 0.85, steel), 0, 1.96, 0);
    under.geometry = new ConeGeometry(2.12, 0.83, 1, 1, true, (k * pi) / 4, pi / 4).scale(-1, 1, 1);
    g.add(under);
  }
  return bake(g);
}
export function flag() {
  const g = group(
    put(tube(RULES.cup + 0.28, RULES.cup + 0.28, 0.08, cream), 0, 0.1, 0),
    put(tube(RULES.cup, RULES.cup, 0.09, '#241822'), 0, 0.12, 0),
    put(tube(0.075, 0.09, 6, cream), 0, 3, 0),
    put(ball(0.17, brass), 0, 6, 0),
  );
  for (let k = 0; k < 6; k++) g.add(put(tube(0.1, 0.1, 0.48, '#d32e34'), 0, k + 0.25, 0));
  for (let k = 0; k < 10; k++) g.add(put(box(0.27, 1.52 - k * 0.14, 0.12, '#ef233d', 'glow'), 0.13 + k * 0.24, 5.08, 0.15 * Math.sin(k * 0.7)));
  return bake(g);
}
function cow() {
  const g = group(
    put(box(3, 1.55, 1.5, cream), 0, 1.7, 0),
    put(box(1.24, 1.35, 1.3, cream), 1.6, 2.25, 0),
    put(box(0.68, 0.65, 1.36, '#ff9b88'), 2.1, 1.94, 0),
    put(box(1.15, 1.58, 1.53, steel), -0.48, 1.7, 0),
    put(ball(0.36, steel), -1.6, 1.13, 0),
  );
  for (const side of [-1, 1]) {
    for (const x of [-1, 1]) g.add(put(box(0.4, 1.25, 0.4, cream), x, 0.77, 0.48 * side), put(box(0.44, 0.35, 0.44, steel), x, 0.19, 0.48 * side));
    g.add(
      put(ball(0.12, steel), 2.21, 2.51, 0.39 * side),
      put(tube(0.03, 0.16, 0.67, brass), 1.64, 3, 0.44 * side, side * 0.4),
      put(box(0.39, 0.2, 0.72, steel), 1.38, 2.61, 0.8 * side),
    );
  }
  return g;
}
function barn() {
  const g = group(
    put(box(8, 5, 11, '#cc4934'), 0, 2.5, 0),
    put(box(3.9, 4, 0.2, wood), 0, 2, 5.55),
    put(box(4.5, 0.25, 0.24, cream), 0, 4, 5.65),
    put(box(1, 3, 1, '#954029'), -2, 6, 2),
  );
  for (const a of [-1, 1])
    g.add(
      put(box(5.5, 0.5, 12, steel), 2.2 * a, 6, 0, 0, 0, -a * 0.52),
      put(box(0.22, 4, 0.2, cream), 0, 2, 5.72, 0, 0, a * 0.82),
      put(box(0.3, 5, 0.3, cream), 3.94 * a, 2.5, 5.52),
      put(box(0.3, 4, 0.2, cream), 2 * a, 2, 5.7),
    );
  for (let i = 0; i < 8; i++) g.add(put(box(8 - i, 0.5, 11, '#cc4934'), 0, 5 + i * 0.33, 0));
  return g;
}
function pine(x: number, z: number, h: number, snow = false) {
  const tree = group(put(tube(0.3, 0.52, h * 0.5, wood), 0, h * 0.25, 0));
  for (let k = 0; k < 3; k++)
    tree.add(
      put(tube(0, h * (0.33 - 0.058 * k), h * 0.58, snow && k > 0 ? cream : ['#155947', '#237953', '#52a350'][k]!, undefined, 7), 0, h * (0.44 + k * 0.21), 0),
    );
  return put(tree, x, 0, z);
}
function tower() {
  const t = group();
  for (const x of [-2, 2]) for (const z of [-2, 2]) t.add(put(box(0.35, 11, 0.35, wood), x, 5.5, z));
  for (let i = 0; i < 2; i++) for (const a of [-1, 1]) t.add(put(box(0.23, 6, 0.22, wood), 0, 2.4 + i * 4.4, 2, 0, 0, a * 0.73));
  t.add(
    put(box(6, 1.9, 6, '#616848'), 0, 10, 0),
    put(box(4.4, 1.8, 4.4, '#233040'), 0, 11.8, 0),
    put(tube(0.7, 5.2, 2, '#44483b', undefined, 4), 0, 13.4, 0, 0, pi / 4),
    put(tube(0.07, 0.08, 4, steel), 0, 15, 0),
    put(box(3, 1.4, 0.15, '#ed382c'), 1.5, 16, 0),
  );
  return t;
}
function mill() {
  const g = group(put(tube(2.6, 4.8, 14, '#ffe1a1'), 0, 7, 0), put(tube(0.3, 4, 5, '#b03826'), 0, 16.3, 0), put(ball(0.78, brass), 0, 12, 4.6));
  for (let i = 0; i < 4; i++) {
    const wing = group(put(box(0.4, 10, 0.4, wood), 0, 5, 0), put(box(1.65, 7.6, 0.18, cream), 0.86, 6.1, 0));
    for (let k = 0; k < 6; k++) wing.add(put(box(1.9, 0.12, 0.19, wood), 0.85, 2.3 + 1.48 * k, 0.02));
    g.add(put(wing, 0, 12, 4.1, 0, 0, 0.49 + (i * pi) / 2));
  }
  return g;
}
function lighthouse() {
  const g = group();
  for (let i = 0; i < 5; i++) g.add(put(tube(3 - i * 0.25, 3.25 - i * 0.25, 3, i % 2 ? '#e04336' : cream), 0, 1.5 + i * 3, 0));
  g.add(put(tube(2.8, 2.8, 0.58, steel), 0, 15, 0), put(tube(1.7, 1.7, 2.6, '#ffec82', 'glow'), 0, 16.5, 0), put(tube(0.18, 2.5, 2.2, '#c03325'), 0, 18.9, 0));
  return g;
}
export function landscape(id: number) {
  const layout = LAYOUTS[id]!;
  const snow = id === 2,
    canyon = id === 3;
  const floor = group(),
    g = group();
  const base = ['#739449', '#92be45', '#e2f5ff', '#a34425'][id]!;
  floor.add(put(box(440, 0.3, 440, base), 0, canyon ? -27 : -0.17, -40));
  // Horyzont. Nad jeziorem są ośnieżone szczyty, nad kanionem skalne wieże.
  for (let i = 0; i < 32; i++) {
    const t = (i * pi) / 16,
      x = Math.sin(t),
      z = Math.cos(t);
    const h = 12 + ((i * 37) % 23);
    if (canyon) {
      for (let j = 0; j < 4; j++)
        g.add(put(tube(11 - j, 14 - j, 12, j % 2 ? '#b34c31' : '#d8713a', undefined, 7), x * 88, -21 + j * 11 + h * 0.53, z * 122 - 50));
    } else if (snow) {
      g.add(
        put(tube(0, 34, h * 1.6, '#6d93b3', undefined, 6), x * 92, h * 0.8, z * 124 - 46),
        put(tube(0, 12, h * 0.55, cream, undefined, 6), x * 92, h * 1.33, z * 124 - 46),
      );
    } else g.add(put(ball(1, id === 0 ? '#608976' : '#72a048', 'matte', [30, h * 0.63, 26], 1), x * 91, -2, z * 103 - 40));
    if (i % 2 === 0) for (let k = 0; k < 3; k++) g.add(put(ball(1, '#fff5de', 'glow', [7, 3 + (k % 2) * 2, 5], 1), x * 98 + 7 * k, 24 + (i % 11), z * 98 - 50));
  }
  if (id === 0) {
    for (const x of [-6.25, 6.25]) g.add(put(box(0.65, 16.3, 1.7, steel), x, 8, -GATE), put(box(0.89, 0.5, 1.83, brass), x, 16.2, -GATE));

    // Pas ćwiczeń z transzejami, tarczami i dwiema wieżami.
    for (let i = 0; i < 10; i++) if (i !== 5 && i !== 6 && i !== 7) floor.add(put(box(68, 0.1, 10, i % 2 ? '#8fb453' : '#9abc55'), 0, -0.05, 6 - i * 10));
    for (const a of [-1, 1]) {
      g.add(put(tower(), a * 34, 0, a < 0 ? -29 : -64));
      for (let j = 0; j < 18; j++) g.add(pine(a * (39 + ((j * 7) % 16)), 12 - j * 6, 7 + ((j * 3) % 7)));
      for (let j = 0; j < 7; j++) {
        const x = a * 30,
          z = -11 - j * 11;
        g.add(put(box(0.23, 3, 0.26, wood), x, 1.5, z));
        for (let k = 0; k < 5; k++)
          g.add(put(tube(1.65 - 0.33 * k, 1.65 - 0.33 * k, 0.14, k % 2 ? cream : '#e44231', undefined, 22), x, 3.6, z + 0.1 * k, pi / 2));
        floor.add(put(box(0.35, 0.03, 7, cream), a * 21, 0.02, z));
      }
    }
    for (const y of [10, 37, 80]) floor.add(put(box(51, 0.02, 0.22, cream), 0, 0.015, -y));
    for (let i = 0; i < 3; i++) g.add(put(tower(), i * 29 - 29, 0, -94));
  }
  if (id === 1) {
    g.add(put(tube(0.48, 0.88, 11, wood), MILL.x, 5.5, -MILL.y - 0.82), put(box(2.5, 0.7, 1.72, steel), MILL.x, 11, -MILL.y - 0.72));

    // Kręta wiejska droga między pastwiskami.
    for (let i = 0; i < 87; i++) {
      const x = -i * 0.23 + 5 * Math.sin(i * 0.18);
      floor.add(put(box(7, 0.04, 1.1, '#e3b661'), x, 0.002, -i));
      for (const a of [-1, 1]) {
        const f = x + a * (6 + ((i * 7.42) % 16));
        g.add(put(tube(0, 0.15, 0.55, '#599334', undefined, 4), f, 0.25, -i), put(ball(0.16, i % 2 ? cream : '#ffcb24', 'matte', [1, 1, 1], 0), f, 0.5, -i));
      }
    }
    g.add(put(mill(), -37, 0, -60, 0, 0.43), put(mill(), 18, 0, -87));
    for (const a of [-1, 1]) {
      for (let i = 0; i < 19; i++) {
        const z = 4 - i * 4;
        g.add(put(box(0.28, 1.55, 0.28, wood), a * 34, 0.75, z));
        for (const h of [0.48, 1.14]) g.add(put(box(0.19, 0.21, 4.1, '#f2ca89'), a * 34, h, z - 2));
        if (i % 2 === 0) g.add(put(tube(0.34, 0.55, 4, wood), a * 40, 2, z), put(ball(3.2, '#569435'), a * 40, 5, z));
      }
    }
    for (const x of [-20, 28]) g.add(put(tube(3, 3, 11, '#adb5b6'), x, 5.5, -84), put(tube(0.1, 3.4, 2.5, '#993e33'), x, 12, -84));
  }
  if (snow) {
    for (const side of [-1, 1]) floor.add(put(box(93, 0.13, 0.24, steel), 0, 0.14, -TRACK + side * 1.36));
    for (let n = -44; n <= 44; n += 2) floor.add(put(box(0.35, 0.07, 3.65, wood), n, 0.08, -TRACK));

    g.add(put(lighthouse(), -32, 0, -89));
    for (const a of [-1, 1]) {
      for (let i = 0; i < 26; i++) g.add(pine(a * (44 + ((i * 5) % 13)), 8 - i * 4.8, 7 + ((i * 19) % 9), true));
      for (let i = 0; i < 8; i++) g.add(put(ball(1, '#c6def2', 'matte', [10, 4 + (i % 4), 9], 1), a * 45, 0, -i * 14));
    }
    for (let i = 0; i < 45; i++) {
      const x = Math.sin(6.7 * i) * 32,
        y = 48 + Math.cos(1.7 * i) * 32;
      if (x * x + (y - 48) * (y - 48) > 1360) continue;
      for (const a of [-1, 1]) g.add(put(box(0.095, 0.012, 1.9, '#baf4ff'), x + a * 0.35, 0.05, -y + a * 0.91, 0, 0.36 + a * 0.29));
    }
  }
  if (canyon) {
    for (const { x, y, r, z } of layout.islands) {
      for (let k = 0; k < 10; k++)
        floor.add(
          put(tube(r + k * 0.6, r + (k + 1) * 0.6, 4.6, ['#f2ac4b', '#b4512d', '#e38d44', '#913c2b'][k % 4]!, undefined, 32), x, z - 2.3 - k * 4.6, -y),
        );
      floor.add(put(tube(r, r, 0.35, '#ffc464', undefined, 32), x, z - 0.17, -y));
      for (const a of [-1, 1]) {
        const u = x + a * (r - 0.65);
        g.add(
          put(box(0.24, 2.4, 0.24, steel), u, z + 1.2, -y),
          put(box(1.8, 1.3, 0.16, brass), u, z + 2, -y),
          put(box(0.2, 0.72, 0.19, steel), u, z + 2.2, -y),
          put(box(0.2, 0.2, 0.19, steel), u, z + 1.56, -y),
        );
      }
    }
    for (let i = 0; i < 8; i++)
      for (const a of [-1, 1]) {
        const x = a * (40 + ((i * 7) % 11));
        g.add(put(tube(5, 12, 39, '#c36539', undefined, 7), x, -11, -i * 17), put(tube(5, 5.5, 2, '#ee9446', undefined, 7), x, 8, -i * 17));
      }
  }
  for (const { kind, x, y, w, d, h } of layout.blocks) {
    if (kind === 'barn') g.add(put(barn(), x, 0, -y));
    if (kind === 'rock') {
      g.add(put(box(w, h, d, '#4489b3'), x, h / 2, -y), put(box(w + 0.25, 0.5, d + 0.25, '#efffff'), x, h - 0.18, -y));
      for (let k = 0; k < 4; k++) g.add(put(tube(0.05, 0.4, h * 0.58, '#b6efff', undefined, 5), x - w * 0.36 + k * w * 0.24, h * 0.32, -y + d * 0.5));
    }
    if (kind === 'bunker') {
      g.add(
        put(box(w, h, d, '#7d826c'), x, h / 2, -y),
        put(box(w + 0.6, 0.63, d + 0.58, '#50594a'), x, h - 0.3, -y),
        put(box(w * 0.78, 1, d + 0.08, '#272933'), x, h * 0.67, -y),
      );
      for (let j = -1; j < 2; j++) g.add(put(box(0.48, h, d + 0.24, '#696e61'), x + j * w * 0.32, h * 0.5, -y));
      for (let j = 0; j < Math.floor(w / 2); j++) g.add(put(box(1.75, 0.52, 0.2, j % 2 ? steel : brass), x - w / 2 + 1 + j * 2, h - 0.37, -y + d / 2 + 0.34));
    }
  }
  if (!canyon) {
    // Wierzchołki stoku i fizyka lądowania korzystają z tego samego przekroju.
    const [start, end] = id === 0 ? [52, 64] : id === 1 ? [3, 10] : [1, 6];
    const y0 = elevation(id, 0, start!),
      y1 = elevation(id, 0, end!);
    const mid = (start! + end!) / 2;
    const run = end! - start!,
      rise = y1 - y0;
    const ramp = box(95, 0.1, Math.hypot(run, rise), base);
    for (const item of [...g.children, ...floor.children.slice(1)]) {
      const y = -item.position.z;
      if (item.position.y < 10) item.position.y += elevation(id, item.position.x, y);
    }
    floor.add(
      put(ramp, 0, (y0 + y1) / 2 - 0.054, -mid, Math.atan2(rise, run)),
      put(box(95, Math.max(y0, y1), 120, base), 0, Math.max(y0, y1) / 2 - 0.02, id === 0 ? -end! - 60 : 60 - start!),
    );
  }
  for (const { x, y, r, kind } of layout.ground) {
    const z = elevation(id, x, y);
    if (kind === 'cow') g.add(put(cow(), x, z, -y, 0, x * 0.12));
    if (kind === 'hay') {
      g.add(put(tube(r, r, r * 1.45, '#f4af29', undefined, 14), x, r * 0.72, -y));
      for (const k of [0.25, 1.1]) g.add(put(tube(r + 0.04, r + 0.04, 0.14, '#b16b29'), x, k * r, -y));
      g.add(put(tube(0.9 * r, r, 0.36, '#ffce57'), x, 1.45 * r, -y));
    }
    if (kind === 'mud' || kind === 'ice') floor.add(put(tube(r, r, 0.04, kind === 'ice' ? '#75cce4' : '#905238', undefined, 44), x, z + 0.016, -y));
    if (kind === 'mine')
      g.add(
        put(tube(r, r, 0.26, steel), x, z + 0.15, -y),
        put(tube(r * 0.63, r * 0.72, 0.29, '#dd3022'), x, z + 0.4, -y),
        put(limb([-0.52, 0, -0.52], [0.52, 0, 0.52], 0.09, cream), x, z + 0.55, -y),
        put(limb([-0.52, 0, 0.52], [0.52, 0, -0.52], 0.09, cream), x, z + 0.55, -y),
      );
  }
  return group(paintLast(bake(floor, { vary: 0 })), bake(g, { grounded: true }));
}

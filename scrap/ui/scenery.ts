import { hallModel, gateModel, GATE } from '../../src/workshop/ui/hall.ts';
import { BAYS } from '../../src/workshop/data/hall.ts';
import * as T from 'three';
import { bake, box, group, paintLast, put, tube, ball } from '../../src/ui/kit.ts';
import { gold, steel, red, cyan, dark } from './models.ts';
const pi = Math.PI;
// Powtarzalny rysunek nawierzchni. Ślady hamowania zawsze w tych samych miejscach.
function surface(id: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 1152;
  const c = canvas.getContext('2d')!;
  let seed = 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const base = ['#bc7650', '#827764', '#555069', '#333b4b'][id]!;
  c.fillStyle = base;
  c.fillRect(0, 0, 1536, 1152);
  const shade = c.createRadialGradient(768, 576, 88, 768, 576, 800);
  shade.addColorStop(0, '#ffd9a129');
  shade.addColorStop(1, '#0d071e88');
  c.fillStyle = shade;
  c.fillRect(0, 0, 1536, 1152);
  for (let i = 0; i < 8000; i++) {
    c.fillStyle = i % 2 ? '#3b1a251d' : '#fffde819';
    c.fillRect(rand() * 1536, rand() * 1152, 2 + rand() * 11, 1 + rand() * 4);
  }
  for (let x = 0; x < 1536; x += 128)
    for (let y = 0; y < 1152; y += 128) {
      c.lineWidth = 1.6;
      c.strokeStyle = '#20152955';
      c.strokeRect(x, y, 128, 128);
      c.strokeStyle = '#ffffff33';
      c.strokeRect(x + 2, y + 2, 124, 124);
      if (id !== 1)
        for (const a of [7, 121])
          for (const b of [7, 121]) {
            c.fillStyle = '#261f3266';
            c.fillRect(x + a, y + b, 3, 3);
          }
    }
  c.strokeStyle = id === 2 ? '#83e9ffe0' : '#ffeba588';
  c.lineWidth = 4;
  c.strokeRect(54, 48, 1428, 1056);
  c.setLineDash([36, 19]);
  c.strokeRect(68, 62, 1400, 1028);
  c.setLineDash([]);
  for (const r of [170, 183, 438]) {
    c.beginPath();
    c.arc(768, 576, r, 0, 2 * pi);
    c.stroke();
  }
  c.save();
  c.translate(768, 576);
  c.rotate(-0.16);
  c.font = '900 96px Rubik, sans-serif';
  c.textAlign = 'center';
  c.fillStyle = '#ffe2a975';
  c.fillText(['01', '02', '03', ''][id]!, 0, 34);
  c.restore();
  for (let i = 0; i < 29; i++) {
    c.save();
    c.translate(rand() * 1536, rand() * 1152);
    c.rotate(rand() * pi * 2);
    c.lineWidth = 11;
    c.strokeStyle = '#170f231f';
    for (const r of [180, 240]) {
      c.beginPath();
      c.arc(0, 0, r, 0.12, 1.52);
      c.stroke();
    }
    c.restore();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const mesh = new T.Mesh(new T.PlaneGeometry(56, 42), new T.MeshLambertMaterial({ map: texture }));
  mesh.receiveShadow = true;
  return paintLast(put(mesh, 0, 0.013, 0, -pi / 2));
}
export function garageScene() {
  const g = hallModel();
  for (const bay of BAYS) {
    for (const s of [-1, 1]) g.add(put(gateModel(), bay.x + s * GATE.w, 0, bay.side * 9.66, 0, s > 0 ? Math.PI : 0));
  }
  return g;
}
export const skies = [
  ['#ffdeb0', '#e86b4a', '#674273'],
  ['#ffefd2', '#77cbe3', '#4277b4'],
  ['#f5a693', '#88499e', '#252051'],
];
function sky(id: number) {
  const geo = new T.SphereGeometry(110, 40, 36);
  const pos = geo.getAttribute('position'),
    colors = [];
  for (let i = 0; i < pos.count; i++) {
    const a = Math.max(0, pos.getY(i) / 110),
      u = Math.min(1, a * 4),
      k = Math.min(1, a * 1.6);
    const [low, mid, high] = skies[id]!;
    const color = new T.Color(low).lerp(new T.Color(mid), u).lerp(new T.Color(high), k);
    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, fog: false, depthWrite: false }));
}
export function decor(id: number) {
  const g = group(),
    rim = [gold, '#fc5b36', cyan][id]!;
  for (let j = 0; j < 4; j++) {
    const edge = group(),
      l = j % 2 ? 20 : 27,
      z = j % 2 ? 28 : 21;
    for (let x = -l + 2; x < l; x += 4) {
      if (id === 1) {
        for (let layer = 0; layer < 3; layer++)
          for (const r of [-0.9, 0.9]) {
            edge.add(put(tube(0.84, 0.84, 0.49, layer === 1 && x % 3 === 0 ? red : dark, undefined, 12), x + r, layer * 0.53 + 0.25, -z));
            edge.add(put(tube(0.45, 0.45, 0.04, '#141429'), x + r, 1.58, -z));
          }
        const size = 4 + ((x + 24) % 5);
        edge.add(put(tube(0.29, 0.52, size, '#6d4839', undefined, 7), x, size / 2, -z - 4));
        for (let k = 0; k < 3; k++)
          edge.add(put(tube(0, 2.8 - k * 0.48, 5 - k * 0.4, k % 2 ? '#2d6556' : '#284e48', undefined, 7), x, size + k * 1.77, -z - 4));
      } else {
        edge.add(put(box(3.87, 0.14, 0.95, rim, 'glow'), x, 1.39, -z));
        if (id === 2) for (const a of [-1, 1]) edge.add(put(box(1.26, 0.15, 0.14, cyan, 'glow'), x, 1.99 + a * 0.33, -z, 0, 0, -a * 0.52));
        if (id === 0 && x % 3 === 0) {
          for (let k = 0; k < 4; k++) edge.add(put(tube(0.62, 0.85, 0.58, k % 2 ? red : dark), x, 1.65 + k * 0.55, -z - 0.69));
          edge.add(put(tube(0.94, 0.94, 0.18, gold, 'glow'), x, 3.86, -z - 0.69));
        }
      }
    }
    for (const s of [-1, 1]) {
      const x = s * (l - 5);
      edge.add(put(box(1, 7, 1, steel), x, 3.5, -z - 2), put(box(0.65, 5, 1.07, rim, 'glow'), x, 4, -z - 2));
      for (let k = 0; k < 5; k++) edge.add(put(box(0.48, 0.24, 0.3, dark), x, 2 + k * 0.84, -z - 1.4));
      if (id === 0) {
        for (let k = 0; k < 6; k++)
          edge.add(put(ball(1.2 + k * 0.45, k % 2 ? '#886065' : '#926d66', undefined, [1, 0.85, 1], 1), x + k * 1.72, 14 + k * 1.4, -z - 15));
      }
      if (id === 2) {
        const tower = group();
        tower.add(put(box(6, 19, 6, dark), 0, 9, 0));
        for (let k = 0; k < 9; k++) tower.add(put(box(6.11, 0.26, 6.11, k % 3 ? cyan : '#ff67b6', 'glow'), 0, 2 * k, 0));
        edge.add(put(tower, x, 0, -z - 12));
      }
    }
    edge.rotation.y = (j * pi) / 2;
    g.add(edge);
  }
  const root = group(surface(id), bake(g, { shadows: false }), sky(id));
  const sun = new T.Mesh(new T.SphereGeometry(6, 24, 12), new T.MeshBasicMaterial({ color: id === 2 ? '#ff88bc' : '#fff3af', fog: false }));
  root.add(put(sun, -35, 19, -68));
  return root;
}

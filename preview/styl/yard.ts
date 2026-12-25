import * as THREE from 'three';
import { canvasTexture, group, put, type Kit } from './kit.ts';

const RED = '#b9252f';
const WHITE = '#efe9dd';

function textured(kit: Kit, map: THREE.Texture): THREE.Material {
  const m = kit.look.material('#ffffff', 'stone') as THREE.MeshStandardMaterial;
  m.map = map;
  return m;
}

function noisy(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[], count: number, size: number): void {
  let s = 11;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(r() * colors.length)]!;
    ctx.globalAlpha = 0.05 + r() * 0.12;
    ctx.beginPath();
    ctx.ellipse(r() * w, r() * h, size * (0.4 + r()), size * (0.3 + r() * 0.6), r() * 3, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Trylinka: sześciokątne płyty, którymi wyłożona jest połowa polskich koszar. */
function ground(kit: Kit): THREE.Mesh {
  const map = canvasTexture(1024, 1182, (ctx) => {
    ctx.fillStyle = '#5d574c';
    ctx.fillRect(0, 0, 1024, 1182);
    const r = 98.5;
    const tones = ['#a39a88', '#9b9281', '#aca391', '#968d7c'];
    for (let row = -1; row < 9; row++) for (let col = -1; col < 7; col++) {
      const x = col * r * Math.sqrt(3) + (row % 2 ? (r * Math.sqrt(3)) / 2 : 0);
      const y = row * r * 1.5;
      ctx.fillStyle = tones[Math.abs((row + 8) % 8 * 3 + ((col + 6) % 6) * 5) % 4]!;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) ctx.lineTo(x + Math.sin((i * Math.PI) / 3) * (r - 5), y + Math.cos((i * Math.PI) / 3) * (r - 5));
      ctx.closePath();
      ctx.fill();
    }
    if (!kit.look.faceted) noisy(ctx, 1024, 1182, ['#4b4437', '#c9c0ad', '#6d7a45'], 900, 46);
  });
  map.repeat.set(15, 13);
  const m = kit.mesh(new THREE.PlaneGeometry(60, 60), textured(kit, map));
  m.rotation.x = -Math.PI / 2;
  m.castShadow = false;
  return m;
}

/** Miękki cień przy ziemi, bez którego rzeczy wyglądają, jakby wisiały. */
const contact = canvasTexture(128, 128, (ctx) => {
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, 'rgba(20,14,20,0.62)');
  g.addColorStop(1, 'rgba(20,14,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
});
export function grounded(w: number, d: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  return m;
}

/** Betonowy płot z prefabrykatów. */
function fence(kit: Kit, length: number): THREE.Group {
  const g = group();
  const step = 2.1;
  const tones = ['#a8a294', '#9d9788', '#b0aa9c'];
  for (let i = 0; i <= length / step; i++) {
    g.add(put(kit.box(0.17, 2.3, 0.17, '#928c7e', 'stone'), i * step, 1.15, 0));
    if (i >= length / step) break;
    for (let row = 0; row < 4; row++) {
      const y = 0.27 + row * 0.5;
      const x = (i + 0.5) * step;
      g.add(put(kit.box(step - 0.14, 0.48, 0.07, tones[(i + row) % 3]!, 'stone', 0.02), x, y, 0));
      for (let k = 0; k < 4; k++) {
        const at = x - step / 2 + 0.31 + k * 0.49;
        if (row === 3) g.add(put(kit.tube(0.13, 0.13, 0.05, tones[(i + row + 1) % 3]!, 'stone', 18), at, y, 0.045, Math.PI / 2));
        else {
          const d = kit.box(0.27, 0.27, 0.05, tones[(i + row + 1) % 3]!, 'stone', 0.03);
          d.scale.x = 1.15;
          g.add(put(d, at, y, 0.045, 0, 0, Math.PI / 4));
        }
      }
    }
  }
  return g;
}

function barracks(kit: Kit): THREE.Group {
  const w = 17;
  const h = 6.4;
  const wall = canvasTexture(1700, 640, (ctx) => {
    ctx.fillStyle = '#d9b777';
    ctx.fillRect(0, 0, 1700, 640);
    if (!kit.look.faceted) noisy(ctx, 1700, 640, ['#a9823f', '#f2dca8', '#8d6b3a'], 700, 60);
    // Lamperia, jak na każdym państwowym korytarzu
    ctx.fillStyle = '#51694e';
    ctx.fillRect(0, 490, 1700, 150);
    ctx.fillStyle = '#3f543d';
    ctx.fillRect(0, 484, 1700, 10);
    if (!kit.look.faceted) {
      // Odpadający tynk
      ctx.fillStyle = '#b0664a';
      for (const [x, y, s] of [[140, 330, 1], [1120, 90, 0.8], [1530, 400, 1.2]] as const) {
        ctx.beginPath();
        for (let i = 0; i < 9; i++) ctx.lineTo(x + Math.cos(i * 0.7) * (42 + (i % 3) * 16) * s, y + Math.sin(i * 0.7) * (26 + (i % 2) * 16) * s);
        ctx.fill();
      }
    }
  });
  const g = group(put(kit.mesh(new THREE.BoxGeometry(w, h, 6), textured(kit, wall)), 0, h / 2, -3));
  g.add(put(kit.box(w + 0.6, 0.35, 6.7, '#7a3b2e', 'stone'), 0, h + 0.1, -3), put(kit.box(w + 0.2, 0.18, 6.3, WHITE, 'stone'), 0, h - 0.16, -3));
  for (let floor = 0; floor < 2; floor++) for (let i = 0; i < 7; i++) {
    if (floor === 0 && i === 3) continue;
    const x = -6.9 + i * 2.3;
    const y = 2.15 + floor * 2.6;
    const lit = kit.look.lamps && (i * 3 + floor) % 4 === 0;
    const glass = kit.box(1.05, 1.35, 0.08, lit ? '#ffcf6e' : '#4e6b7a', 'gloss', 0.01);
    if (lit) glass.material = new THREE.MeshBasicMaterial({ color: '#ffc963' });
    g.add(put(glass, x, y, 0.02));
    for (const [bw, bh, bx, by] of [[1.25, 0.1, 0, 0.7], [1.45, 0.12, 0, -0.74], [0.1, 1.4, -0.57, 0], [0.1, 1.4, 0.57, 0], [0.06, 1.35, 0, 0], [1.1, 0.06, 0, 0.18]] as const) {
      g.add(put(kit.box(bw, bh, 0.16, WHITE, 'stone', 0.02), x + bx, y + by, 0.05));
    }
  }
  g.add(put(kit.box(1.5, 2.4, 0.14, '#5d3a26', 'gloss'), 0, 1.2, 0.05), put(kit.box(1.8, 0.14, 0.2, WHITE, 'stone'), 0, 2.46, 0.08), put(kit.box(2.4, 0.2, 1.1, '#8f897b', 'stone'), 0, 0.1, 0.5));
  const sign = canvasTexture(1024, 200, (ctx) => {
    ctx.fillStyle = RED;
    ctx.fillRect(0, 0, 1024, 200);
    ctx.strokeStyle = '#f4efe4';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 996, 172);
    ctx.fillStyle = '#f4efe4';
    ctx.textAlign = 'center';
    ctx.font = '800 62px Rubik, Arial, sans-serif';
    ctx.fillText('JEDNOSTKA WOJSKOWA', 512, 92);
    ctx.font = '600 44px Rubik, Arial, sans-serif';
    ctx.fillText('umieranie tylko z przepustką', 512, 152);
  });
  g.add(put(kit.mesh(new THREE.BoxGeometry(4.2, 0.82, 0.1), textured(kit, sign)), 0, 3.35, 0.09));
  for (const x of [-8.1, 8.1]) g.add(put(kit.tube(0.07, 0.07, h, '#8b8f8c', 'metal', 14), x, h / 2, 0.1));
  return g;
}

/** Biało-czerwone pasy na ukos. */
function stripes(): THREE.CanvasTexture {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = WHITE;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = RED;
    for (let i = -1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 128 + 64);
      ctx.lineTo(256, i * 128 - 64);
      ctx.lineTo(256, i * 128);
      ctx.lineTo(0, i * 128 + 128);
      ctx.fill();
    }
  });
}

function booth(kit: Kit): THREE.Group {
  const paint = () => {
    const t = stripes();
    t.repeat.set(1, 2);
    return textured(kit, t);
  };
  const g = group();
  for (const x of [-0.6, 0.6]) g.add(put(kit.mesh(new THREE.BoxGeometry(0.12, 2.5, 1.2), paint()), x, 1.25, 0));
  g.add(put(kit.box(1.2, 2.5, 0.1, '#4d3324', 'stone'), 0, 1.25, -0.55));
  g.add(put(kit.mesh(new THREE.BoxGeometry(1.32, 0.42, 0.1), paint()), 0, 2.3, 0.58));
  const roof = kit.mesh(new THREE.ConeGeometry(1.15, 0.6, 4), '#3f4a3a', 'metal');
  g.add(put(roof, 0, 2.8, 0, 0, Math.PI / 4), put(kit.ball(0.09, '#d9a233', 'metal'), 0, 3.14, 0), put(kit.box(1.5, 0.12, 1.4, '#8f897b', 'stone'), 0, 0.06, 0));
  return g;
}

function barrier(kit: Kit): THREE.Group {
  const t = stripes();
  t.repeat.set(5, 1);
  const pole = kit.mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.6, 16), textured(kit, t));
  t.rotation = Math.PI / 2;
  return group(put(pole, 2.0, 1.05, 0, 0, 0, Math.PI / 2 - 0.0), put(kit.box(0.3, 1.2, 0.3, '#51694e', 'metal'), 0, 0.6, 0), put(kit.box(0.4, 0.35, 0.28, '#3c3b38', 'metal'), -0.42, 1.05, 0));
}

export function sandbags(kit: Kit, length: number, rows: number): THREE.Group {
  const g = group();
  const tones = ['#b39a6b', '#a58c5f', '#bfa678', '#aa9366'];
  for (let row = 0; row < rows; row++) {
    const count = Math.floor(length / 0.62) - (row % 2);
    for (let i = 0; i < count; i++) {
      const bag = kit.ball(0.36, tones[(i * 3 + row * 5) % 4]!, 'cloth', [0.98, 0.44, 0.68]);
      const x = (i - (count - 1) / 2) * 0.62;
      g.add(put(bag, x, 0.15 + row * 0.262, Math.sin(i * 2.7 + row) * 0.02, 0, Math.sin(i * 5 + row * 3) * 0.12, Math.sin(i * 3.1 + row) * 0.05));
      if (!kit.look.faceted) g.add(put(kit.ball(0.05, '#8d774d', 'cloth', [1.3, 0.8, 1]), x + 0.33, 0.16 + row * 0.262, 0));
    }
  }
  g.add(grounded(length + 0.8, 1.5));
  return g;
}

export function crate(kit: Kit, text: string, size = 0.9): THREE.Group {
  const g = group();
  const wood = '#7d7443';
  g.add(put(kit.box(size, size * 0.62, size * 0.66, wood, 'stone', 0.015), 0, size * 0.33, 0));
  for (const y of [0.07, 0.59]) g.add(put(kit.box(size + 0.05, 0.07, size * 0.7, '#5f5831', 'stone', 0.015), 0, size * y, 0));
  const label = canvasTexture(512, 200, (ctx) => {
    ctx.fillStyle = wood;
    ctx.fillRect(0, 0, 512, 200);
    ctx.fillStyle = '#efe9c9';
    ctx.textAlign = 'center';
    ctx.font = '800 74px Rubik, Arial, sans-serif';
    const [first, second] = text.split('|');
    ctx.fillText(first!, 256, 88);
    ctx.font = '700 60px Rubik, Arial, sans-serif';
    ctx.fillText(second!, 256, 160);
  });
  g.add(put(kit.mesh(new THREE.PlaneGeometry(size * 0.84, size * 0.33), textured(kit, label)), 0, size * 0.33, size * 0.335), grounded(size * 1.7, size * 1.4));
  return g;
}

/** Kuchnia polowa: kocioł na kołach z kominem. */
function fieldKitchen(kit: Kit): THREE.Group {
  const green = '#56663f';
  const g = group(put(kit.box(1.9, 0.85, 1.05, green, 'metal', 0.12), 0, 1.0, 0));
  for (const x of [-0.45, 0.45]) g.add(put(kit.tube(0.38, 0.38, 0.12, '#8e9290', 'metal'), x, 1.48, 0), put(kit.ball(0.07, '#2a2826', 'gloss'), x, 1.58, 0));
  g.add(put(kit.tube(0.09, 0.09, 1.5, '#3a3936', 'metal'), -0.85, 2.1, -0.3), put(kit.tube(0.02, 0.17, 0.14, '#3a3936', 'metal'), -0.85, 2.94, -0.3));
  for (const x of [-0.5, 0.5]) for (const z of [-0.6, 0.6]) g.add(put(kit.tube(0.36, 0.36, 0.16, '#262422', 'cloth'), x, 0.36, z, Math.PI / 2), put(kit.tube(0.17, 0.17, 0.18, green, 'metal'), x, 0.36, z, Math.PI / 2));
  g.add(put(kit.box(0.5, 0.34, 0.04, '#33302c', 'metal'), 0.4, 0.95, 0.54));
  for (let i = 0; i < 5; i++) {
    const puff = kit.ball(0.17 + i * 0.09, '#f1ece6', 'cloth');
    puff.castShadow = false;
    g.add(put(puff, -0.85 + i * 0.16 + Math.sin(i * 2) * 0.1, 3.2 + i * 0.36, -0.3));
  }
  g.add(grounded(3, 2.4));
  return g;
}

function birch(kit: Kit, seed: number, tall: number): THREE.Group {
  const g = group(kit.limb({ x: 0, y: 0, z: 0 }, { x: Math.sin(seed) * 0.25, y: tall * 0.72, z: 0 }, 0.12, '#ece7dc'));
  for (let i = 0; i < 7; i++) g.add(put(kit.box(0.16, 0.05, 0.1, '#2d2927', 'cloth', 0.01), Math.sin(seed) * 0.25 * (i / 8) + Math.sin(i * 4) * 0.05, 0.5 + i * tall * 0.09, 0.09));
  const greens = ['#7c9a3e', '#8dab47', '#6b8a38', '#a3b84f'];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + seed;
    const r = i === 0 ? 0 : 0.75;
    g.add(put(kit.ball(0.72 + (i % 3) * 0.16, greens[(i + Math.floor(seed)) % 4]!, 'leaf', [1, 0.86, 1]), Math.sin(a) * r, tall * 0.68 + (i % 4) * 0.48, Math.cos(a) * r));
  }
  return g;
}

export function yard(kit: Kit): THREE.Group {
  const g = group(ground(kit));
  g.add(put(barracks(kit), 1.2, 0, -13.5));
  g.add(put(fence(kit, 10.5), -17.8, 0, -13), put(fence(kit, 8.4), 10.0, 0, -13));
  const left = fence(kit, 21);
  g.add(put(left, -11.5, 0, 6, 0, Math.PI / 2));
  g.add(put(booth(kit), -7.6, 0, -8.6, 0, 0.5), put(barrier(kit), -6.4, 0, -8.0, 0, -0.12));
  g.add(put(fieldKitchen(kit), 6.6, 0, -6.4, 0, -0.45));
  g.add(put(sandbags(kit, 3.6, 5), -3.7, 0, -1.6, 0, 0.12), put(sandbags(kit, 3.0, 4), 3.9, 0, -3.4, 0, -0.35));
  g.add(put(crate(kit, 'AMUNICJA|1 szt.', 1.1), 1.35, 0, 0.1, 0, -0.18), put(crate(kit, 'BUTY|lewe', 0.9), -6.0, 0, -4.4, 0, 0.5));
  for (const [x, z, s, t] of [[-14.5, -16, 1, 6], [-12, -18, 2.4, 7], [-9.4, -17, 4, 6.4], [12, -17, 5, 7], [15.5, -16, 3, 6.2], [-15, -6, 6, 6.5], [-14, 0, 2, 6]] as const) g.add(put(birch(kit, s, t), x, 0, z));

  // Maszt z flagą
  const cloth = new THREE.PlaneGeometry(1.7, 1.05, 16, 6);
  const p = cloth.getAttribute('position');
  const white = new THREE.Color(WHITE);
  const red = new THREE.Color('#c3202c');
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 0.85) * 4.2) * 0.1 * (p.getX(i) + 0.95));
  cloth.computeVertexNormals();
  const flag = canvasTexture(8, 8, (ctx) => {
    ctx.fillStyle = `#${white.getHexString()}`;
    ctx.fillRect(0, 0, 8, 4);
    ctx.fillStyle = `#${red.getHexString()}`;
    ctx.fillRect(0, 4, 8, 4);
  });
  flag.magFilter = THREE.NearestFilter;
  const flagMat = textured(kit, flag);
  flagMat.side = THREE.DoubleSide;
  g.add(put(kit.tube(0.05, 0.07, 7.4, '#dcdad4', 'metal', 14), -4.4, 3.7, -10.4), put(kit.ball(0.11, '#d9a233', 'metal'), -4.4, 7.45, -10.4), put(kit.mesh(cloth, flagMat), -3.52, 6.75, -10.4));
  return g;
}

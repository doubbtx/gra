import * as THREE from 'three';
import { BEAM, GRILL, LIFT, MACHINES, PRESS, YARDS } from '../data/yards.ts';
import type { Mood } from './moods.ts';

const INK = '#2f2b36';
const YELLOW = '#f2b632';
const LIGHT = '#f4eee2';

/** Bok namalowanego placu w metrach: sam plac i brzeg pod prasą. */
const wideOf = (half: number): number => half * 2 + 24;

/** Przypadek, który za każdym razem wygląda tak samo. */
export function dice(seed: number): () => number {
  let s = (seed * 7919 + 13) % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

type Ctx = CanvasRenderingContext2D;
/** Pasy ostrzegawcze w ramce. Środek układu to środek ramki. */
function stripes(ctx: Ctx, w: number, h: number, wide: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(-w / 2, -h / 2, w, h);
  ctx.rect(w / 2 - wide, -h / 2 + wide, -(w - wide * 2), h - wide * 2);
  ctx.clip('evenodd');
  ctx.fillStyle = YELLOW;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.42;
  for (let x = -w / 2 - h; x < w / 2 + h; x += 1) {
    ctx.beginPath();
    ctx.moveTo(x, -h / 2);
    ctx.lineTo(x + h, h / 2);
    ctx.stroke();
  }
  ctx.restore();
}
/** Plama z falistym brzegiem. */
function stain(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number, random: () => number): void {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  const turn = random() * 6;
  const wild = [random() * 0.24, random() * 0.16, random() * 6];
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const k = r * (1 + wild[0]! * Math.sin(a * 2 + turn) + wild[1]! * Math.sin(a * 5 + wild[2]!));
    ctx.lineTo(x + Math.cos(a) * k * 1.15, y + Math.sin(a) * k * 0.85);
  }
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** Cały plac na jednym obrazie: płyty, pęknięcia, ślady opon i znaki wokół maszyn. */
function draw(yard: number, mood: Mood): HTMLCanvasElement {
  const { half: HALF } = YARDS[yard]!;
  // Bok obrazu w metrach i w pikselach. Duży plac ma i więcej pikseli, i więcej plam.
  const wide = wideOf(HALF);
  const pixels = HALF > 40 ? 2560 : 2048;
  const more = (HALF / 34) ** 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = pixels;
  const ctx = canvas.getContext('2d')!;
  const random = dice(yard * 97 + 5);
  const some = (half: number) => (random() - 0.5) * 2 * half;
  // Układ w metrach, środek na środku, a oś y placu idzie w górę obrazu, więc przed rysowaniem trzeba zmienić znak.
  ctx.scale(pixels / wide, pixels / wide);
  ctx.translate(wide / 2, wide / 2);
  ctx.fillStyle = mood.ground;
  ctx.fillRect(-wide / 2, -wide / 2, wide, wide);

  // Betonowe płyty, każda trochę inna
  const size = 5.5;
  const slabs = Math.ceil((HALF + 4) / size) * size;
  for (let x = -slabs; x < slabs; x += size) for (let y = -slabs; y < slabs; y += size) {
    ctx.fillStyle = mood.slabs[Math.floor(random() * mood.slabs.length)]!;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(x + 0.07, y + 0.07, size - 0.14, size - 0.14);
    if (random() < 0.12) {
      ctx.fillStyle = mood.dirt;
      ctx.globalAlpha = 0.5;
      const corner = [x + 0.07, y + 0.07] as const;
      ctx.beginPath();
      ctx.moveTo(...corner);
      ctx.lineTo(x + 1.2 + random() * 1.6, y + 0.07);
      ctx.lineTo(x + 0.6 + random(), y + 0.9 + random());
      ctx.lineTo(x + 0.07, y + 1 + random() * 1.7);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 46 * more; i++) stain(ctx, some(HALF + 6), some(HALF + 6), 1 + random() * 4.5, i % 3 ? mood.dirt : mood.slabs[2]!, 0.13 + random() * 0.16, random);
  // Pęknięcia
  ctx.strokeStyle = mood.track;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (let i = 0; i < 34 * more; i++) {
    let [x, y, a] = [some(HALF + 2), some(HALF + 2), random() * 6.3];
    ctx.lineWidth = 0.06 + random() * 0.07;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      a += some(0.9);
      x += Math.cos(a) * (0.5 + random());
      y += Math.sin(a) * (0.5 + random());
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Ślady opon: długie łuki, kółka po driftach i dwa bieżniki w każdym
  for (let i = 0; i < 26 * more; i++) {
    const round = i % 4 === 0;
    const r = round ? 3.5 + random() * 3 : 12 + random() * 24;
    const [x, y, a] = [some(HALF - 4), some(HALF - 4), random() * 6.3];
    const long = round ? 3 + random() * 3.2 : 0.5 + random() * 0.8;
    ctx.globalAlpha = 0.2 + random() * 0.25;
    for (const side of [-0.95, 0.95]) {
      ctx.lineWidth = 0.42;
      ctx.setLineDash([0.34, 0.1]);
      ctx.beginPath();
      ctx.arc(x - Math.cos(a) * (round ? 0 : r), y - Math.sin(a) * (round ? 0 : r), r + side, a, a + long);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Malowane linie placu: ramka i pole startowe
  ctx.strokeStyle = mood.line;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 0.28;
  ctx.setLineDash([2.4, 1.5]);
  ctx.strokeRect(3 - HALF, 3 - HALF, HALF * 2 - 6, HALF * 2 - 6);
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  const { machines, piles, barrels } = YARDS[yard]!;
  // Ziemia i rdza wokół stert
  for (const [x, y, r] of piles) {
    stain(ctx, x, -y, r * 1.75, mood.dirt, 0.55, random);
    stain(ctx, x + some(1), -y + some(1), r * 1.3, '#7a3f22', 0.35, random);
  }
  for (const [x, y] of barrels) stain(ctx, x, -y, 1.3, '#8e2f22', 0.35, random);

  for (const { kind, x, y, hx, hy, buttons } of machines) {
    const { long, wide } = MACHINES[kind]!;
    // Kabel od przycisku do maszyny, ze strzałkami: widać, co uruchamia
    for (const [bx, by] of buttons) {
      const [dx, dy] = [x - bx, -y + by];
      const d = Math.hypot(dx, dy);
      const end = d - (kind === GRILL ? 2.4 : kind === PRESS ? 3.6 : long * 0.94);
      ctx.save();
      ctx.translate(bx, -by);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.fillStyle = INK;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(1.9, -0.5, Math.max(0, end - 1.9), 1);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#e2453a';
      for (let at = 2.6; at < end - 0.8; at += 1.5) {
        ctx.beginPath();
        ctx.moveTo(at, -0.34);
        ctx.lineTo(at + 0.5, 0);
        ctx.lineTo(at, 0.34);
        ctx.lineTo(at + 0.36, 0.34);
        ctx.lineTo(at + 0.86, 0);
        ctx.lineTo(at + 0.36, -0.34);
        ctx.fill();
      }
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(0, 0, 2.15, 0, 7);
      ctx.fill();
      ctx.fillStyle = YELLOW;
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, 2, (i / 8) * Math.PI * 2, ((i + 0.5) / 8) * Math.PI * 2);
        ctx.arc(0, 0, 1.55, ((i + 0.5) / 8) * Math.PI * 2, (i / 8) * Math.PI * 2, true);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(x, -y);
    if (kind === PRESS || kind === GRILL) {
      ctx.rotate(Math.atan2(-hy, hx));
      const [w, h] = [long * 2 + 1.4, wide * 2 + 1.4];
      ctx.fillStyle = kind === PRESS ? '#565361' : '#37333f';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      if (kind === PRESS) {
        ctx.strokeStyle = '#45424f';
        ctx.lineWidth = 0.1;
        for (let i = -w / 2; i < w / 2; i += 0.55) for (const way of [1, -1]) {
          ctx.beginPath();
          ctx.moveTo(i, (-h / 2) * way);
          ctx.lineTo(i + 1.2, (h / 2) * way);
          ctx.stroke();
        }
        stain(ctx, some(1.5), some(1), 1.5, '#1d1a22', 0.5, random);
      }
      stripes(ctx, w, h, 0.62);
    } else {
      ctx.fillStyle = kind === LIFT ? '#4c5a77' : mood.dirt;
      ctx.globalAlpha = kind === LIFT ? 0.9 : 0.55;
      ctx.beginPath();
      ctx.arc(0, 0, long, 0, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (kind === BEAM) {
        // Wyżłobione koła po belce
        ctx.strokeStyle = mood.track;
        for (let r = 2; r < long; r += 0.9) {
          ctx.globalAlpha = 0.2 + random() * 0.4;
          ctx.lineWidth = 0.1 + random() * 0.2;
          ctx.beginPath();
          const a = random() * 6;
          ctx.arc(0, 0, r, a, a + 3 + random() * 3);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      const parts = kind === BEAM ? 28 : 16;
      for (let i = 0; i < parts; i++) {
        ctx.strokeStyle = i % 2 ? INK : kind === LIFT ? LIGHT : YELLOW;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.arc(0, 0, long + 0.1, (i / parts) * Math.PI * 2, ((i + 1) / parts) * Math.PI * 2);
        ctx.stroke();
      }
      if (kind === LIFT) {
        ctx.strokeStyle = LIGHT;
        ctx.lineWidth = 0.34;
        for (const r of [1.4, 2.8]) {
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, 7);
          ctx.stroke();
        }
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(0.5, 0);
          ctx.lineTo(3.6, 0);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  // Olej i drobny żwir na wierzchu, żeby farba nie wyglądała na nową
  for (let i = 0; i < 12 * more; i++) stain(ctx, some(HALF), some(HALF), 0.4 + random() * 1.3, '#1d1a22', 0.35, random);
  for (let i = 0; i < 5200 * more; i++) {
    ctx.fillStyle = i % 2 ? mood.track : mood.slabs[2]!;
    ctx.globalAlpha = 0.18 + random() * 0.3;
    const r = 0.04 + random() * 0.1;
    ctx.fillRect(some(HALF + 11), some(HALF + 11), r * 1.6, r);
  }
  ctx.globalAlpha = 1;
  return canvas;
}

/** Plac jednego złomowiska i kałuże, w których odbija się niebo. */
export function ground(yard: number, mood: Mood): THREE.Group {
  const map = new THREE.CanvasTexture(draw(yard, mood));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const root = new THREE.Group();
  const { half } = YARDS[yard]!;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(wideOf(half), wideOf(half)).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map }));
  const far = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: mood.ground }));
  far.position.y = -0.06;
  floor.receiveShadow = far.receiveShadow = true;
  root.add(floor, far);
  if (mood.wet) {
    const random = dice(yard + 41);
    const water = new THREE.MeshStandardMaterial({ color: new THREE.Color(mood.low).lerp(new THREE.Color(mood.top), 0.5), roughness: 0.08, metalness: 0.25, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    for (let i = 0; i < 15 * (half / 34) ** 2; i++) {
      const shape = new THREE.Shape();
      const r = 0.8 + random() * 2.1;
      const turn = random() * 6;
      for (let k = 0; k <= 22; k++) {
        const a = (k / 22) * Math.PI * 2;
        const far = r * (1 + 0.2 * Math.sin(a * 2 + turn) + 0.12 * Math.sin(a * 3 + turn * 2));
        shape[k ? 'lineTo' : 'moveTo'](Math.cos(a) * far * 1.4, Math.sin(a) * far * 0.8);
      }
      const puddle = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), water);
      puddle.position.set((random() - 0.5) * (half * 2 - 6), 0.02, (random() - 0.5) * (half * 2 - 6));
      puddle.receiveShadow = true;
      root.add(puddle);
    }
  }
  root.traverse((object) => (object.renderOrder = 1));
  return root;
}

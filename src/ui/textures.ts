import * as THREE from 'three';
import { GENERALS } from '../data/generals.ts';
import type { Arena } from '../sim/types.ts';
import { drawGeneral, drawHat } from './drawGeneral.ts';
import { C } from './palette.ts';

type Ctx = CanvasRenderingContext2D;

export function paint(width: number, height: number, draw: (ctx: Ctx) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeNoise(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Żwir, trawniki w pasy, kwiaty i cienie pod przeszkodami. */
export function groundTexture(arena: Arena): THREE.CanvasTexture {
  const noise = makeNoise(7);
  const k = 1.8;
  return paint(arena.width * k, arena.height * k, (ctx) => {
    ctx.scale(k, k);
    ctx.fillStyle = C.gravel;
    ctx.fillRect(0, 0, arena.width, arena.height);
    ctx.fillStyle = C.gravelDark;
    for (let i = 0; i < 4200; i++) {
      ctx.globalAlpha = 0.35 + noise() * 0.5;
      ctx.beginPath();
      ctx.arc(noise() * arena.width, noise() * arena.height, 0.8 + noise() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const cx = arena.width / 2;
    const cy = arena.height / 2;
    const lawns = new Path2D();
    for (const [x, y] of [[170, 70], [cx + 70, 70], [170, cy + 60], [cx + 70, cy + 60]] as const) {
      lawns.roundRect(x, y, cx - 240, cy - 130, 34);
    }
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 11;
    ctx.stroke(lawns);
    ctx.strokeStyle = C.stone;
    ctx.lineWidth = 7;
    ctx.stroke(lawns);
    ctx.save();
    ctx.clip(lawns);
    for (let i = 0, x = 0; x < arena.width; x += 46, i++) {
      ctx.fillStyle = i % 2 ? C.lawn : C.lawnLight;
      ctx.fillRect(x, 0, 47, arena.height);
    }
    // Źdźbła, żeby trawa z bliska nie była gładką plamą
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 5200; i++) {
      const x = noise() * arena.width;
      const y = noise() * arena.height;
      ctx.strokeStyle = noise() < 0.5 ? '#7fae4d' : '#b7dc82';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + noise() * 3 - 1.5, y - 4 - noise() * 3);
      ctx.stroke();
    }
    ctx.restore();
    for (const [width, color] of [[11, C.ink], [7, C.stone]] as const) {
      ctx.save();
      ctx.clip(lawns);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(cx, cy, 190, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 186, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = C.gravel;
    ctx.fillRect(cx - 190, cy - 190, 380, 380);
    ctx.restore();

    ctx.fillStyle = C.shadow;
    for (const solid of arena.solids) {
      ctx.beginPath();
      if (solid.kind === 'rect') ctx.roundRect(solid.x - 5, solid.y - 5, solid.w + 24, solid.h + 24, 10);
      else ctx.ellipse(solid.x + 8, solid.y + 8, solid.r + 10, solid.r + 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** Kamienna balustrada: cokół, kolumienki i gzyms. Kolumienki są wnękami, przez które nie widać. */
export function wallTexture(width: number, height: number, shade: number): THREE.CanvasTexture {
  const k = 3;
  return paint(Math.max(8, width * k), height * k, (ctx) => {
    ctx.scale(k, k);
    ctx.fillStyle = C.stoneShade;
    ctx.fillRect(0, 0, width, height);
    const columns = Math.max(1, Math.round(width / 26));
    const gap = width / columns;
    ctx.fillStyle = '#a98fa6';
    ctx.fillRect(0, 20, width, height - 42);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = C.ink;
    for (let i = 0; i < columns; i++) {
      const x = gap * (i + 0.5);
      const top = 22;
      const bottom = height - 22;
      ctx.fillStyle = C.stone;
      ctx.beginPath();
      ctx.moveTo(x - 5, top);
      ctx.bezierCurveTo(x - 4, top + 16, x - 11, bottom - 34, x - 9, bottom - 16);
      ctx.quadraticCurveTo(x - 6, bottom - 6, x - 7, bottom);
      ctx.lineTo(x + 7, bottom);
      ctx.quadraticCurveTo(x + 6, bottom - 6, x + 9, bottom - 16);
      ctx.bezierCurveTo(x + 11, bottom - 34, x + 4, top + 16, x + 5, top);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = C.stone;
    for (const [y, h] of [[0, 20], [height - 22, 22]] as const) {
      ctx.fillRect(-4, y, width + 8, h);
      ctx.beginPath();
      ctx.moveTo(0, y === 0 ? h : y);
      ctx.lineTo(width, y === 0 ? h : y);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(80, 25, 60, ${shade})`;
    ctx.fillRect(0, 0, width, height);
  });
}

export function planterTexture(width: number, height: number, shade: number): THREE.CanvasTexture {
  const k = 3;
  return paint(Math.max(8, width * k), height * k, (ctx) => {
    ctx.scale(k, k);
    ctx.fillStyle = '#e07a58';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#c95f41';
    ctx.fillRect(0, height - 9, width, 9);
    ctx.fillStyle = '#f0977a';
    ctx.fillRect(0, 0, width, 9);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.lineTo(width, 9);
    ctx.stroke();
    ctx.fillStyle = `rgba(80, 25, 60, ${shade})`;
    ctx.fillRect(0, 0, width, height);
  });
}

function leaves(ctx: Ctx, w: number, h: number, seed: number, size: number): void {
  const noise = makeNoise(seed);
  ctx.fillStyle = C.hedge;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / (size * size * 0.5); i++) {
    const x = noise() * w;
    const y = noise() * h;
    const r = size * (0.5 + noise() * 0.6);
    ctx.fillStyle = noise() < 0.5 ? C.hedgeDark : C.hedgeLight;
    ctx.globalAlpha = 0.5;
    // Rysujemy też po drugiej stronie, żeby powtórzony wzór nie miał szwu.
    for (const wrap of [0, -w, w]) {
      ctx.beginPath();
      ctx.ellipse(x + wrap, y, r, r * 0.65, noise() * 0.6 - 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function hedgeTexture(): THREE.CanvasTexture {
  return paint(1024, 512, (ctx) => {
    leaves(ctx, 1024, 512, 3, 24);
    // Biały cokół u dołu odcina żywopłot od żwiru.
    ctx.fillStyle = C.ink;
    ctx.fillRect(0, 420, 1024, 92);
    ctx.fillStyle = C.stone;
    ctx.fillRect(0, 427, 1024, 78);
    ctx.fillStyle = C.stoneShade;
    ctx.fillRect(0, 470, 1024, 35);
  });
}

export function bushTexture(): THREE.CanvasTexture {
  return paint(512, 256, (ctx) => leaves(ctx, 512, 256, 11, 16));
}

export function flowersTexture(width: number, depth: number): THREE.CanvasTexture {
  const noise = makeNoise(19);
  return paint(width * 3, depth * 3, (ctx) => {
    ctx.scale(3, 3);
    ctx.fillStyle = C.hedge;
    ctx.fillRect(0, 0, width, depth);
    const petals = ['#ff5d6c', '#ffffff', '#ffc42e', '#b46be0'];
    for (let i = 0; i < width * 0.8; i++) {
      const x = noise() * width;
      const y = noise() * depth;
      ctx.fillStyle = petals[i % 4]!;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  });
}

export function stoneTexture(): THREE.CanvasTexture {
  return paint(512, 256, (ctx) => {
    ctx.fillStyle = C.stone;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = C.stoneShade;
    ctx.fillRect(0, 200, 512, 56);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5;
    for (const y of [34, 200]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.fillStyle = C.stoneShade;
    for (let i = 0; i < 8; i++) ctx.fillRect(i * 64 + 14, 58, 36, 120);
    ctx.fillStyle = C.gold;
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(i * 64 + 32, 118, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  });
}

/**
 * Panorama za żywopłotem. Każda strona świata ma inny znak, żeby po obrocie od razu wiedzieć, gdzie się patrzy:
 * pałac na północy, wiatrak na wschodzie, góry na południu, balon na zachodzie.
 */
export function skyTexture(): THREE.CanvasTexture {
  const W = 4096;
  const H = 1024;
  return paint(W, H, (ctx) => {
    const noise = makeNoise(23);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#4fb0e0');
    sky.addColorStop(0.62, '#a9e2f2');
    sky.addColorStop(0.8, '#ffe3d3');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = C.ink;
    const ink = (width: number) => {
      ctx.lineWidth = width;
      ctx.stroke();
    };

    for (let i = 0; i < 13; i++) {
      const x = (i + 0.2 + noise() * 0.5) * (W / 13);
      const y = 130 + noise() * 340;
      const s = 0.7 + noise() * 0.8;
      for (const [grow, color] of [[6, C.ink], [0, '#ffffff']] as const) {
        ctx.fillStyle = color;
        for (const [dx, dy, r] of [[-62, 8, 34], [-20, -14, 48], [32, -4, 42], [72, 12, 28]] as const) {
          ctx.beginPath();
          ctx.arc(x + dx * s, y + dy * s, r * s + grow, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillRect(x - 66 * s - grow, y + 14 * s, 140 * s + grow * 2, 26 * s + grow);
      }
    }

    // Wzgórza
    for (const [base, height, color, seed] of [[800, 46, '#8fc6a0', 1], [850, 36, '#6fae7c', 5]] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-10, H);
      for (let x = -10; x <= W + 10; x += 16) {
        const a = (x / W) * Math.PI * 2;
        ctx.lineTo(x, base - Math.sin(a * 5 + seed) * height * 0.6 - Math.sin(a * 11 + seed * 2) * height * 0.4);
      }
      ctx.lineTo(W + 10, H);
      ctx.closePath();
      ctx.fill();
      ink(6);
    }

    // Środki stron świata na panoramie
    const north = W * 0.25;
    const east = W * 0.5;
    const south = W * 0.75;
    const west = W * 1;

    const tower = (x: number, w: number, top: number, roof: string) => {
      ctx.fillStyle = C.stone;
      ctx.beginPath();
      ctx.rect(x - w / 2, top, w, 900 - top);
      ctx.fill();
      ink(6);
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(x - w / 2 - 14, top);
      ctx.quadraticCurveTo(x - 6, top - w * 0.6, x, top - w * 1.5);
      ctx.quadraticCurveTo(x + 6, top - w * 0.6, x + w / 2 + 14, top);
      ctx.closePath();
      ctx.fill();
      ink(6);
      ctx.fillStyle = C.ink;
      for (let y = top + 34; y < 780; y += 64) {
        ctx.beginPath();
        ctx.roundRect(x - 9, y, 18, 32, 9);
        ctx.fill();
      }
    };
    tower(north - 270, 74, 610, '#d3222f');
    tower(north + 270, 74, 610, '#d3222f');
    ctx.fillStyle = '#ffb9c6';
    ctx.beginPath();
    ctx.rect(north - 235, 660, 470, 260);
    ctx.fill();
    ink(6);
    ctx.fillStyle = C.ink;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.roundRect(north - 212 + i * 56, 700, 28, 62, 14);
      ctx.fill();
    }
    tower(north - 110, 84, 540, '#2450c4');
    tower(north + 110, 84, 540, '#2450c4');
    tower(north, 112, 440, C.gold);
    // Biało-czerwona nad pałacem
    ctx.beginPath();
    ctx.moveTo(north, 276);
    ctx.lineTo(north, 176);
    ink(8);
    for (const [y, color] of [[178, '#ffffff'], [204, '#dc143c']] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(north, y);
      ctx.quadraticCurveTo(north + 26, y - 14, north + 48, y);
      ctx.quadraticCurveTo(north + 70, y + 12, north + 92, y);
      ctx.lineTo(north + 92, y + 26);
      ctx.quadraticCurveTo(north + 70, y + 38, north + 48, y + 26);
      ctx.quadraticCurveTo(north + 26, y + 12, north, y + 26);
      ctx.closePath();
      ctx.fill();
      ink(5);
    }

    // Wiatrak
    ctx.fillStyle = C.stone;
    ctx.beginPath();
    ctx.moveTo(east - 62, 900);
    ctx.lineTo(east - 38, 600);
    ctx.lineTo(east + 38, 600);
    ctx.lineTo(east + 62, 900);
    ctx.closePath();
    ctx.fill();
    ink(6);
    ctx.fillStyle = '#f08500';
    ctx.beginPath();
    ctx.arc(east, 602, 48, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ink(6);
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(east, 596);
      ctx.rotate(0.45 + (i * Math.PI) / 2);
      ctx.fillStyle = '#fff4e4';
      ctx.beginPath();
      ctx.rect(4, -176, 44, 150);
      ctx.fill();
      ink(5);
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(4, -178);
      ink(8);
      ctx.restore();
    }

    // Góry
    for (const [dx, w, top] of [[-250, 210, 620], [240, 230, 590], [0, 300, 470]] as const) {
      ctx.fillStyle = '#a08aa8';
      ctx.beginPath();
      ctx.moveTo(south + dx - w, 900);
      ctx.lineTo(south + dx, top);
      ctx.lineTo(south + dx + w, 900);
      ctx.closePath();
      ctx.fill();
      ink(6);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(south + dx, top);
      const drop = (900 - top) * 0.33;
      const half = (w * drop) / (900 - top);
      ctx.lineTo(south + dx + half, top + drop);
      ctx.lineTo(south + dx + half * 0.3, top + drop * 0.75);
      ctx.lineTo(south + dx - half * 0.2, top + drop * 1.1);
      ctx.lineTo(south + dx - half, top + drop);
      ctx.closePath();
      ctx.fill();
      ink(6);
    }

    // Balon jest na szwie panoramy, więc rysujemy go po obu stronach.
    for (const x of [west, 0]) {
      ctx.fillStyle = '#7a35b8';
      ctx.beginPath();
      ctx.moveTo(x - 24, 640);
      ctx.bezierCurveTo(x - 170, 520, x - 120, 330, x, 330);
      ctx.bezierCurveTo(x + 120, 330, x + 170, 520, x + 24, 640);
      ctx.closePath();
      ctx.fill();
      ink(6);
      ctx.fillStyle = C.gold;
      ctx.beginPath();
      ctx.moveTo(x - 12, 640);
      ctx.bezierCurveTo(x - 62, 520, x - 44, 332, x, 330);
      ctx.bezierCurveTo(x + 44, 332, x + 62, 520, x + 12, 640);
      ctx.closePath();
      ctx.fill();
      ink(5);
      ctx.fillStyle = '#b0713f';
      ctx.beginPath();
      ctx.roundRect(x - 26, 672, 52, 40, 8);
      ctx.fill();
      ink(5);
      ctx.beginPath();
      ctx.moveTo(x - 22, 640);
      ctx.lineTo(x - 22, 672);
      ctx.moveTo(x + 22, 640);
      ctx.lineTo(x + 22, 672);
      ink(3);
    }
  });
}

/** Rozmiar rysunku generała w jego własnych jednostkach. Stopy stoją 8 jednostek nad dolną krawędzią. */
export const FIGURE = { width: 112, height: 116, foot: 8 };
export const HAT = { width: 84, height: 62, base: 12 };

export function hatTextures(): THREE.CanvasTexture[] {
  return GENERALS.map((general) =>
    paint(HAT.width * 4, HAT.height * 4, (ctx) => {
      ctx.scale(4, 4);
      ctx.translate(HAT.width / 2, HAT.height - HAT.base);
      drawHat(ctx, general);
    }),
  );
}

export function launchedTextures(): THREE.CanvasTexture[] {
  return GENERALS.map((general) =>
    paint(FIGURE.width * 3, FIGURE.height * 3, (ctx) => {
      ctx.scale(3, 3);
      ctx.translate(FIGURE.width / 2, FIGURE.height - FIGURE.foot);
      drawGeneral(ctx, general, { aimX: 0, aimY: 1, loaded: false, hideGun: true, hats: [], walk: 0, sway: 0, stunned: true });
    }),
  );
}

export function dotTexture(kind: 'puff' | 'feather' | 'shadow' | 'ring'): THREE.CanvasTexture {
  return paint(128, 128, (ctx) => {
    ctx.translate(64, 64);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    if (kind === 'feather') {
      ctx.ellipse(0, 0, 58, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = C.ink;
      ctx.stroke();
    } else if (kind === 'ring') {
      ctx.arc(0, 0, 54, 0, Math.PI * 2);
      ctx.lineWidth = 11;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    } else {
      ctx.arc(0, 0, 60, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

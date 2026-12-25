import type { Arena, Solid } from '../sim/types.ts';
import { C } from './palette.ts';

type Ctx = CanvasRenderingContext2D;

export const WALL_HEIGHT = 24;

/** Stałe tło: żywopłot wokół, żwir, trawniki i cienie. Rysowane raz na zmianę rozmiaru okna. */
export function drawGround(ctx: Ctx, arena: Arena, area: { x: number; y: number; w: number; h: number }): void {
  const noise = makeNoise(7);
  ctx.fillStyle = C.hedge;
  ctx.fillRect(area.x, area.y, area.w, area.h);
  for (let y = area.y - 20; y < area.y + area.h + 20; y += 17) {
    for (let x = area.x - 20; x < area.x + area.w + 20; x += 21) {
      if (x > 20 && y > 20 && x < arena.width - 20 && y < arena.height - 20) continue;
      const r = 8 + noise() * 7;
      ctx.fillStyle = noise() < 0.5 ? C.hedgeDark : C.hedgeLight;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(x + noise() * 14, y + noise() * 12, r, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Murek dookoła
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.roundRect(-22, -30, arena.width + 44, arena.height + 56, 20);
  ctx.fill();
  ctx.fillStyle = C.stone;
  ctx.beginPath();
  ctx.roundRect(-19, -27, arena.width + 38, arena.height + 50, 17);
  ctx.fill();
  ctx.fillStyle = C.stoneShade;
  ctx.fillRect(-2, -12, arena.width + 4, 14);
  ctx.fillStyle = C.ink;
  ctx.fillRect(-3, -3, arena.width + 6, arena.height + 6);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, arena.width, arena.height);
  ctx.clip();
  ctx.fillStyle = C.gravel;
  ctx.fillRect(0, 0, arena.width, arena.height);
  ctx.fillStyle = C.gravelDark;
  for (let i = 0; i < 1500; i++) {
    ctx.globalAlpha = 0.35 + noise() * 0.4;
    ctx.beginPath();
    ctx.arc(noise() * arena.width, noise() * arena.height, 1 + noise() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Cztery trawniki z wykrojem na fontannę
  const cx = arena.width / 2;
  const cy = arena.height / 2;
  const lawns = new Path2D();
  const w = cx - 240;
  const h = cy - 130;
  for (const [x, y] of [[170, 70], [cx + 70, 70], [170, cy + 60], [cx + 70, cy + 60]] as const) {
    lawns.roundRect(x, y, w, h, 34);
  }
  ctx.save();
  ctx.clip(lawns);
  for (let i = 0, x = 0; x < arena.width; x += 46, i++) {
    ctx.fillStyle = i % 2 ? C.lawn : C.lawnLight;
    ctx.fillRect(x, 0, 47, arena.height);
  }
  ctx.fillStyle = C.gravel;
  ctx.beginPath();
  ctx.arc(cx, cy, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = C.stone;
  ctx.lineWidth = 7;
  ctx.save();
  ctx.clip(outsideCircle(arena, cx, cy, 190), 'evenodd');
  ctx.stroke(lawns);
  ctx.restore();
  ctx.save();
  ctx.clip(lawns);
  ctx.beginPath();
  ctx.arc(cx, cy, 190, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Kwiaty w narożnikach trawników
  const petals = ['#ff5d6c', '#ffffff', '#ffc42e', '#b46be0'];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (let i = 0; i < 14; i++) {
        const x = cx + sx * (cx - 215 + noise() * 80 - 40);
        const y = cy + sy * (cy - 100 + noise() * 50 - 28);
        ctx.fillStyle = petals[i % petals.length]!;
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C.goldDark;
        ctx.beginPath();
        ctx.arc(x, y, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.fillStyle = C.shadow;
  for (const solid of arena.solids) {
    ctx.beginPath();
    if (solid.kind === 'rect') ctx.roundRect(solid.x + 9, solid.y + 6, solid.w, solid.h + 5, 6);
    else ctx.ellipse(solid.x + 10, solid.y + 9, solid.r + 2, solid.r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function outsideCircle(arena: Arena, x: number, y: number, r: number): Path2D {
  const path = new Path2D();
  path.rect(0, 0, arena.width, arena.height);
  path.arc(x, y, r, 0, Math.PI * 2);
  return path;
}

function makeNoise(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Linia, względem której decydujemy, czy generał stoi przed przeszkodą, czy za nią. */
export function baselineOf(solid: Solid): number {
  return solid.kind === 'rect' ? solid.y + solid.h : solid.y;
}

export function drawSolid(ctx: Ctx, solid: Solid, time: number): void {
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  if (solid.kind === 'rect') drawBalustrade(ctx, solid);
  else if (solid.look === 'fountain') drawFountain(ctx, solid, time);
  else drawTopiary(ctx, solid);
}

function drawBalustrade(ctx: Ctx, s: Extract<Solid, { kind: 'rect' }>): void {
  const top = s.y - WALL_HEIGHT;
  const front = s.y + s.h - WALL_HEIGHT;
  ctx.fillStyle = C.stoneShade;
  ctx.beginPath();
  ctx.rect(s.x, front, s.w, WALL_HEIGHT);
  ctx.fill();
  ctx.stroke();
  const columns = Math.max(2, Math.round(s.w / 17));
  const gap = s.w / columns;
  for (let i = 0; i < columns; i++) {
    ctx.fillStyle = C.stone;
    ctx.beginPath();
    ctx.ellipse(s.x + gap * (i + 0.5), front + WALL_HEIGHT * 0.58, gap * 0.28, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.lineWidth = 2.6;
  ctx.fillStyle = C.stone;
  ctx.beginPath();
  ctx.roundRect(s.x - 3, top - 2, s.w + 6, s.h + 4, 6);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = C.stoneShade;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(s.x + 4, top + 5, s.w - 8, s.h - 10, 4);
  ctx.stroke();
}

function drawFountain(ctx: Ctx, s: Extract<Solid, { kind: 'disc' }>, time: number): void {
  const lift = 18;
  ctx.fillStyle = C.stoneShade;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.r, 0, Math.PI);
  ctx.lineTo(s.x - s.r, s.y - lift);
  ctx.lineTo(s.x + s.r, s.y - lift);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.stone;
  ctx.beginPath();
  ctx.arc(s.x, s.y - lift, s.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.water;
  ctx.beginPath();
  ctx.arc(s.x, s.y - lift + 2, s.r - 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = C.waterLight;
  ctx.lineWidth = 3;
  for (let i = 0; i < 2; i++) {
    const p = (time / 2200 + i / 2) % 1;
    ctx.globalAlpha = 1 - p;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - lift + 8, 18 + p * 42, 14 + p * 36, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Pomnik czapki
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.6;
  ctx.fillStyle = C.stone;
  ctx.beginPath();
  ctx.moveTo(s.x - 15, s.y - 4);
  ctx.lineTo(s.x - 10, s.y - 58);
  ctx.lineTo(s.x + 10, s.y - 58);
  ctx.lineTo(s.x + 15, s.y - 4);
  ctx.quadraticCurveTo(s.x, s.y + 4, s.x - 15, s.y - 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.stoneShade;
  ctx.beginPath();
  ctx.roundRect(s.x - 17, s.y - 66, 34, 9, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.gold;
  ctx.beginPath();
  ctx.moveTo(s.x - 40, s.y - 66);
  ctx.quadraticCurveTo(s.x - 22, s.y - 78, s.x - 16, s.y - 90);
  ctx.quadraticCurveTo(s.x, s.y - 106, s.x + 16, s.y - 90);
  ctx.quadraticCurveTo(s.x + 22, s.y - 78, s.x + 40, s.y - 66);
  ctx.quadraticCurveTo(s.x, s.y - 58, s.x - 40, s.y - 66);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = C.waterLight;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s.x + side * 13, s.y - 44);
    ctx.quadraticCurveTo(s.x + side * 36, s.y - 58, s.x + side * 42, s.y - 14 + Math.sin(time / 130 + side) * 2);
    ctx.stroke();
  }
}

function drawTopiary(ctx: Ctx, s: Extract<Solid, { kind: 'disc' }>): void {
  ctx.fillStyle = '#d8694a';
  ctx.beginPath();
  ctx.moveTo(s.x - s.r + 3, s.y - 14);
  ctx.lineTo(s.x - s.r + 9, s.y + s.r - 7);
  ctx.quadraticCurveTo(s.x, s.y + s.r + 3, s.x + s.r - 9, s.y + s.r - 7);
  ctx.lineTo(s.x + s.r - 3, s.y - 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.hedge;
  ctx.beginPath();
  ctx.arc(s.x, s.y - 26, s.r + 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.hedgeLight;
  for (const [x, y, r] of [[-10, -38, 9], [7, -32, 6], [-14, -20, 5], [3, -44, 5]] as const) {
    ctx.beginPath();
    ctx.arc(s.x + x, s.y + y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

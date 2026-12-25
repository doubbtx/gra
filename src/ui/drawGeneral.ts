import type { General, HatShape, Moustache } from '../data/generals.ts';
import { C } from './palette.ts';

type Ctx = CanvasRenderingContext2D;

function outline(ctx: Ctx, width = 2.4): void {
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function shape(ctx: Ctx, fill: string, draw: () => void, width?: number): void {
  ctx.beginPath();
  draw();
  ctx.fillStyle = fill;
  ctx.fill();
  outline(ctx, width);
}

function plume(ctx: Ctx, x: number, y: number, color: string, lean: number): void {
  shape(ctx, color, () => {
    ctx.moveTo(x - 3, y);
    ctx.quadraticCurveTo(x - 9 + lean, y - 14, x + lean, y - 21);
    ctx.quadraticCurveTo(x + 10 + lean, y - 13, x + 3, y);
    ctx.closePath();
  }, 2);
}

function badge(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  shape(ctx, color, () => ctx.arc(x, y, r, 0, Math.PI * 2), 1.8);
}

/** Każdy kapelusz stoi na punkcie (0, 0) i rośnie w górę. Kształt odróżnia państwa bez pomocy koloru. */
const HATS: Record<HatShape, (ctx: Ctx, g: General) => void> = {
  bicorne(ctx, g) {
    plume(ctx, 0, -19, g.trim, 5);
    shape(ctx, g.uniform, () => {
      ctx.moveTo(-33, 1);
      ctx.quadraticCurveTo(-20, -8, -15, -17);
      ctx.quadraticCurveTo(0, -31, 15, -17);
      ctx.quadraticCurveTo(20, -8, 33, 1);
      ctx.quadraticCurveTo(0, 8, -33, 1);
    });
    ctx.beginPath();
    ctx.moveTo(-27, -1);
    ctx.quadraticCurveTo(0, 5, 27, -1);
    ctx.strokeStyle = g.trim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    badge(ctx, 0, -11, 5, C.gold);
  },
  shako(ctx, g) {
    plume(ctx, 0, -28, g.trim, 0);
    shape(ctx, g.uniform, () => {
      ctx.moveTo(-15, 0);
      ctx.lineTo(-19, -29);
      ctx.quadraticCurveTo(0, -34, 19, -29);
      ctx.lineTo(15, 0);
      ctx.quadraticCurveTo(0, 5, -15, 0);
    });
    ctx.beginPath();
    ctx.moveTo(-17.5, -22);
    ctx.quadraticCurveTo(0, -26, 17.5, -22);
    ctx.strokeStyle = g.trim;
    ctx.lineWidth = 3;
    ctx.stroke();
    shape(ctx, C.ink, () => ctx.ellipse(0, 2, 17, 5, 0, 0, Math.PI), 1.5);
    badge(ctx, 0, -11, 6, C.gold);
  },
  bearskin(ctx, g) {
    shape(ctx, '#4a2f55', () => {
      ctx.moveTo(-18, 1);
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI + (Math.PI * i) / 8;
        const r = i % 2 ? 24 : 20;
        ctx.lineTo(Math.cos(a) * r, -14 + Math.sin(a) * (r + 3));
      }
      ctx.lineTo(18, 1);
      ctx.quadraticCurveTo(0, 6, -18, 1);
    });
    shape(ctx, g.uniform, () => ctx.ellipse(-17, -20, 6, 13, 0.2, 0, Math.PI * 2), 2);
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.quadraticCurveTo(0, 5, 14, 0);
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 3;
    ctx.stroke();
  },
  kepi(ctx, g) {
    shape(ctx, g.uniform, () => {
      ctx.moveTo(-16, 0);
      ctx.lineTo(-13, -20);
      ctx.quadraticCurveTo(4, -28, 16, -15);
      ctx.lineTo(16, 0);
      ctx.quadraticCurveTo(0, 5, -16, 0);
    });
    shape(ctx, g.trim, () => ctx.ellipse(2, -18, 12, 4.5, 0.28, 0, Math.PI * 2), 1.8);
    ctx.beginPath();
    ctx.moveTo(-15, -4);
    ctx.quadraticCurveTo(0, 1, 16, -4);
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 3;
    ctx.stroke();
    shape(ctx, C.ink, () => ctx.ellipse(0, 1, 19, 6, 0, 0, Math.PI), 1.5);
  },
  peaked(ctx, g) {
    shape(ctx, g.uniform, () => {
      ctx.moveTo(-15, -7);
      ctx.quadraticCurveTo(-36, -14, -28, -22);
      ctx.quadraticCurveTo(0, -36, 28, -22);
      ctx.quadraticCurveTo(36, -14, 15, -7);
      ctx.closePath();
    });
    shape(ctx, g.trim, () => {
      ctx.moveTo(-15, 0);
      ctx.lineTo(-16, -8);
      ctx.quadraticCurveTo(0, -4, 16, -8);
      ctx.lineTo(15, 0);
      ctx.quadraticCurveTo(0, 5, -15, 0);
    }, 2);
    shape(ctx, C.ink, () => ctx.ellipse(0, 1, 17, 6, 0, 0, Math.PI), 1.5);
    badge(ctx, 0, -17, 5, C.gold);
  },
  crested(ctx, g) {
    shape(ctx, g.uniform, () => {
      ctx.moveTo(-20, -8);
      ctx.quadraticCurveTo(-24, -40, 6, -37);
      ctx.quadraticCurveTo(26, -32, 20, -14);
      ctx.quadraticCurveTo(0, -30, -20, -8);
    });
    shape(ctx, C.gold, () => {
      ctx.moveTo(-17, 0);
      ctx.quadraticCurveTo(-18, -23, 0, -23);
      ctx.quadraticCurveTo(18, -23, 17, 0);
      ctx.quadraticCurveTo(0, 5, -17, 0);
    });
    shape(ctx, g.trim, () => ctx.ellipse(0, 1, 18, 5, 0, 0, Math.PI), 1.5);
    badge(ctx, 0, -11, 4, g.uniform);
  },
  tricorne(ctx, g) {
    shape(ctx, g.uniform, () => {
      ctx.moveTo(-32, -11);
      ctx.quadraticCurveTo(-14, -12, -12, -24);
      ctx.quadraticCurveTo(0, -31, 12, -24);
      ctx.quadraticCurveTo(14, -12, 32, -11);
      ctx.quadraticCurveTo(16, 3, 0, 5);
      ctx.quadraticCurveTo(-16, 3, -32, -11);
    });
    ctx.beginPath();
    ctx.moveTo(-27, -9);
    ctx.quadraticCurveTo(-8, -9, 0, 0);
    ctx.quadraticCurveTo(8, -9, 27, -9);
    ctx.strokeStyle = g.trim;
    ctx.lineWidth = 3;
    ctx.stroke();
    badge(ctx, 12, -16, 4.5, C.gold);
  },
  fourCornered(ctx, g) {
    shape(ctx, g.uniform, () => {
      ctx.moveTo(-14, -5);
      ctx.lineTo(-29, -21);
      ctx.lineTo(0, -31);
      ctx.lineTo(29, -21);
      ctx.lineTo(14, -5);
      ctx.closePath();
    });
    ctx.beginPath();
    ctx.moveTo(-26, -20);
    ctx.lineTo(0, -13);
    ctx.lineTo(26, -20);
    ctx.moveTo(0, -13);
    ctx.lineTo(0, -5);
    ctx.strokeStyle = g.trim;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    shape(ctx, g.trim, () => {
      ctx.moveTo(-15, 0);
      ctx.lineTo(-15, -7);
      ctx.quadraticCurveTo(0, -2, 15, -7);
      ctx.lineTo(15, 0);
      ctx.quadraticCurveTo(0, 5, -15, 0);
    }, 2);
    shape(ctx, C.ink, () => ctx.ellipse(0, 1, 17, 5.5, 0, 0, Math.PI), 1.5);
  },
};

export function drawHat(ctx: Ctx, general: General): void {
  HATS[general.hat](ctx, general);
}

function drawMoustache(ctx: Ctx, kind: Moustache): void {
  const hair = '#5b3420';
  if (kind === 'handlebar') {
    ctx.beginPath();
    ctx.moveTo(-15, -6);
    ctx.quadraticCurveTo(-13, 3, 0, -1);
    ctx.quadraticCurveTo(13, 3, 15, -6);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = hair;
    ctx.lineWidth = 3.6;
    ctx.stroke();
  } else if (kind === 'walrus') {
    shape(ctx, '#e9e2ea', () => {
      ctx.moveTo(0, -4);
      ctx.quadraticCurveTo(-14, -5, -13, 8);
      ctx.quadraticCurveTo(-5, 7, 0, 2);
      ctx.quadraticCurveTo(5, 7, 13, 8);
      ctx.quadraticCurveTo(14, -5, 0, -4);
    }, 1.8);
  } else if (kind === 'pencil') {
    ctx.beginPath();
    ctx.moveTo(-9, 1);
    ctx.quadraticCurveTo(-4, -2.5, 0, 0);
    ctx.quadraticCurveTo(4, -2.5, 9, 1);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.stroke();
  } else {
    for (const side of [-1, 1]) {
      shape(ctx, '#c9762f', () => {
        ctx.moveTo(side * 14, -9);
        ctx.quadraticCurveTo(side * 21, 3, side * 9, 8);
        ctx.quadraticCurveTo(side * 9, 0, side * 14, -9);
      }, 1.8);
    }
    ctx.beginPath();
    ctx.moveTo(-10, 5);
    ctx.quadraticCurveTo(0, -3, 10, 5);
    ctx.strokeStyle = '#c9762f';
    ctx.lineWidth = 3.4;
    ctx.stroke();
  }
}

export type GeneralPose = {
  aimX: number;
  aimY: number;
  loaded: boolean;
  /** Zdobyte czapki, od najniższej. */
  hats: readonly General[];
  walk: number;
  /** Wychylenie stosu czapek na boki. */
  sway: number;
  stunned?: boolean;
  time?: number;
  hideGun?: boolean;
};

/** Ile pikseli dokłada do wysokości jedna czapka. Wysokie stosy się ściskają, żeby mieściły się na ekranie. */
export function hatStep(count: number): number {
  return count <= 4 ? 14 : Math.max(4.5, 58 / count);
}

/** Rysuje generała, którego stopy stoją w punkcie (0, 0). */
export function drawGeneral(ctx: Ctx, general: General, pose: GeneralPose): void {
  const facingAway = pose.aimY < -0.55;
  const stride = Math.sin(pose.walk) * 5;
  const bob = Math.abs(Math.cos(pose.walk)) * (pose.walk ? 2 : 0);
  if (facingAway && !pose.hideGun) drawGun(ctx, pose);

  for (const side of [-1, 1]) {
    shape(ctx, C.ink, () => ctx.ellipse(side * 9 + pose.aimX * 2, -2 + side * stride * 0.5, 8, 5.5, 0, 0, Math.PI * 2), 2);
    shape(ctx, C.stone, () => ctx.roundRect(side * 9 - 6, -15 + side * stride * 0.4, 12, 12, 4), 2);
  }

  ctx.save();
  ctx.translate(0, -bob);
  // Mundur: gruszka z szarfą, guzikami i epoletami.
  const body = () => {
    ctx.moveTo(0, -45);
    ctx.bezierCurveTo(18, -45, 27, -28, 26, -19);
    ctx.bezierCurveTo(25, -7, 12, -5, 0, -5);
    ctx.bezierCurveTo(-12, -5, -25, -7, -26, -19);
    ctx.bezierCurveTo(-27, -28, -18, -45, 0, -45);
  };
  shape(ctx, general.uniform, body);
  ctx.save();
  ctx.beginPath();
  body();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.ellipse(-9, -27, 9, 12, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = general.trim;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(facingAway ? 24 : -24, -40);
  ctx.lineTo(facingAway ? -22 : 22, -8);
  ctx.stroke();
  ctx.restore();
  if (!facingAway) {
    for (const [x, y] of [[-5, -13], [6, -13], [7, -28]] as const) badge(ctx, x + pose.aimX * 3, y, 2.6, C.gold);
  }
  for (const side of [-1, 1]) {
    shape(ctx, C.gold, () => ctx.ellipse(side * 19, -36, 8.5, 5, side * 0.5, 0, Math.PI * 2), 2);
  }

  // Głowa
  const headX = pose.aimX * 2;
  shape(ctx, C.skin, () => ctx.arc(headX, -51, 14, 0, Math.PI * 2));
  if (facingAway) {
    ctx.beginPath();
    ctx.arc(headX, -51, 12.4, 0.1, Math.PI - 0.1);
    ctx.fillStyle = '#7b4a2d';
    ctx.fill();
  } else {
    const fx = headX + pose.aimX * 5;
    const fy = -52 + pose.aimY * 2;
    ctx.fillStyle = C.ink;
    if (pose.stunned) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = C.ink;
      ctx.beginPath();
      for (const side of [-1, 1]) {
        ctx.moveTo(fx + side * 5 - 2.5, fy - 2.5);
        ctx.lineTo(fx + side * 5 + 2.5, fy + 2.5);
        ctx.moveTo(fx + side * 5 + 2.5, fy - 2.5);
        ctx.lineTo(fx + side * 5 - 2.5, fy + 2.5);
      }
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(fx - 5, fy, 2.3, 0, Math.PI * 2);
      ctx.arc(fx + 5, fy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(fx, -45 + pose.aimY);
    drawMoustache(ctx, general.moustache);
    ctx.restore();
    shape(ctx, C.blush, () => ctx.arc(fx, -48 + pose.aimY, 3.8, 0, Math.PI * 2), 1.8);
  }

  // Czapki: własna na dole, zdobyte wyżej. Im wyżej, tym bardziej się chwieją.
  const all = [general, ...pose.hats];
  const step = hatStep(all.length);
  all.forEach((owner, i) => {
    ctx.save();
    const k = i / Math.max(4, all.length);
    ctx.translate(headX + pose.sway * k * (1 + k) * 26, -61 - i * step);
    ctx.rotate(pose.sway * (0.05 + k * 0.32));
    drawHat(ctx, owner);
    ctx.restore();
  });

  if (pose.stunned) {
    const t = (pose.time ?? 0) / 160;
    for (let i = 0; i < 3; i++) {
      const a = t + (i * Math.PI * 2) / 3;
      badge(ctx, headX + Math.cos(a) * 24, -62 + Math.sin(a) * 7, 3.4, C.gold);
    }
  }
  ctx.restore();
  if (!facingAway && !pose.hideGun) drawGun(ctx, pose);
}

function drawGun(ctx: Ctx, pose: GeneralPose): void {
  ctx.save();
  ctx.translate(pose.aimX * 19, -23 + pose.aimY * 14);
  ctx.rotate(Math.atan2(pose.aimY, pose.aimX));
  if (pose.aimX < 0) ctx.scale(1, -1);
  // Pusty pistolet zwisa, więc już po sylwetce widać, kto jest bezbronny.
  if (!pose.loaded) ctx.rotate(0.75);
  shape(ctx, '#8b4a24', () => ctx.roundRect(-7, -3, 12, 11, 3), 2);
  shape(ctx, pose.loaded ? '#6b6f86' : '#a9a5b2', () => {
    ctx.moveTo(-3, -5);
    ctx.lineTo(17, -5);
    ctx.lineTo(23, -8);
    ctx.lineTo(23, 5);
    ctx.lineTo(17, 2);
    ctx.lineTo(-3, 2);
    ctx.closePath();
  }, 2);
  if (pose.loaded) badge(ctx, 24, -1.5, 4.2, C.gold);
  shape(ctx, C.stone, () => ctx.arc(-1, 1, 5.5, 0, Math.PI * 2), 2);
  ctx.restore();
}

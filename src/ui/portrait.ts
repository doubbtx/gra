import { GENERALS } from '../data/generals.ts';
import { drawGeneral, drawHat } from './drawGeneral.ts';

function sketch(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): string {
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  draw(ctx);
  return canvas.toDataURL();
}

export const PORTRAITS = GENERALS.map((general) =>
  sketch(76, 104, (ctx) => {
    ctx.translate(38, 100);
    // Trochę mniejszy, żeby zmieściły się pióropusz i skrzydła Pompy.
    ctx.scale(0.9, 0.9);
    drawGeneral(ctx, general, { aimX: 0.15, aimY: 0.4, loaded: true, hideGun: true, hats: [], walk: 0, sway: 0 });
  }),
);

export const HAT_ICONS = GENERALS.map((general) =>
  sketch(72, 54, (ctx) => {
    ctx.translate(36, 46);
    drawHat(ctx, general);
  }),
);

import { C } from './palette.ts';

/** `x` i `y` to czubek ogonka, `age` to wiek w milisekundach. Z `right` dymek stoi na prawo od ogonka. */
export type Bubble = { x: number; y: number; scale: number; text: string; age: number; right?: boolean };

/** Rozmiar ekranu w pikselach CSS. `unit` pomniejsza dymki w małym oknie, `calm` wyłącza wyskakiwanie. */
type Screen = { width: number; unit: number; calm: boolean };

/** Dymki komiksowe. */
export function drawBubbles(ctx: CanvasRenderingContext2D, bubbles: readonly Bubble[], screen: Screen): void {
  const u = Math.max(0.8, screen.unit);
  for (const b of bubbles) {
    const shout = b.text === b.text.toUpperCase();
    ctx.save();
    ctx.font = `${shout ? 800 : 600} 17px Rubik, system-ui, sans-serif`;
    const lines = wrap(ctx, b.text, 176);
    const w = Math.max(...lines.map((line) => ctx.measureText(line).width)) + 26;
    const h = lines.length * 21 + 16;
    const pop = screen.calm ? 1 : 1 + Math.max(0, 1 - b.age / 130) * 0.35;
    const k = b.scale * u * pop;
    // Dymek zostaje na ekranie, pod paskiem wyników, nawet gdy głowa jest już poza kadrem.
    const left = b.right ? b.x + 16 * k : Math.max(8, Math.min(screen.width - w * k - 8, b.x - (w * k) / 2));
    const top = Math.max(68, b.y - (h + 16) * k);
    ctx.translate(left, top);
    ctx.scale(k, k);
    const tipX = (b.x - left) / k;
    const tipY = (b.y - top) / k;
    const root = Math.max(18, Math.min(w - 18, tipX));
    const box = () => ctx.roundRect(0, 0, w, h, shout ? 5 : 15);
    const tail = () => {
      if (tipY < h) return;
      // W tę samą stronę co ramka. Odwrotnie wspólny kawałek zostałby pusty.
      ctx.moveTo(root + 9, h - 3);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(root - 9, h - 3);
      ctx.closePath();
    };
    ctx.lineJoin = 'round';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 6;
    ctx.beginPath();
    box();
    tail();
    ctx.stroke();
    ctx.fillStyle = shout ? C.gold : '#ffffff';
    ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, i) => ctx.fillText(line, w / 2, 19 + i * 21));
    ctx.restore();
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const last = lines.at(-1);
    if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

import { C } from '../../ui/palette.ts';
import { TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import type { LoopState } from '../sim/types.ts';
import type { Spot, World } from './world.ts';

/** Punkty nad czyjąś paletą. */
export type Popup = { text: string; since: number; shift: number; dock: number; color: string };
export type OverlayFrame = { world: World; state: LoopState; human: number; winner: number; popups: readonly Popup[]; /** Cudza paleta w zasięgu rąk człowieka albo -1. */ loot: number; time: number; calm: boolean };

export const POPUP_MS = 1100;
/** Tak długo w drugiej zmianie kopia człowieka ma podpis. */
const COPY_TAG_TICKS = 6 * TICKS_PER_SECOND;

/** Płaska warstwa nad magazynem: podpisy i punkty. */
export class Overlay {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private size = { width: 1, height: 1, ratio: 1 };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height, ratio };
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
  }

  draw(f: OverlayFrame): void {
    const { ctx } = this;
    const { width, height, ratio } = this.size;
    const { world, state, human } = f;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const unit = Math.min(1.25, Math.max(0.72, world.metre() / 40));
    if (human < 0 || f.winner >= 0) return;
    // Podpisana jest tylko pierwsza kopia, w drugiej zmianie. Potem każdy już wie, o co chodzi.
    const copy = state.actors.find((a) => a.owner === human && a.tape >= 0);
    if (state.round === 1 && copy && !copy.down && state.phase === 'work' && state.tick - state.startedAt < COPY_TAG_TICKS) this.tag(world.overHead(copy.id), TEXTS.yourCopy, '#ffffff', unit);
    // Przy cudzej palecie podpis podpowiada, że spacja teraz kradnie.
    const looting = f.loot >= 0;
    this.tag(world.overHead(human), looting ? TEXTS.steal : TEXTS.you, looting ? '#ff8a73' : C.gold, unit * (state.phase === 'countdown' ? 1.5 : 1.15));
    for (const p of f.popups) this.popup(p, world.overDock(p.dock), f.time, f.calm, unit);
  }

  /** Podpis ze strzałką w dół. */
  private tag(at: Spot, text: string, color: string, unit: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.font = `800 ${15 * unit}px Rubik, system-ui, sans-serif`;
    const w = ctx.measureText(text).width + 18 * unit;
    const h = 22 * unit;
    const y = at.y - h - 7 * unit;
    ctx.beginPath();
    ctx.roundRect(at.x - w / 2, y, w, h, 7 * unit);
    ctx.moveTo(at.x - 7 * unit, y + h - 1);
    ctx.lineTo(at.x + 7 * unit, y + h - 1);
    ctx.lineTo(at.x, y + h + 7 * unit);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5 * unit;
    ctx.strokeStyle = C.ink;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, at.x, y + h / 2 + unit);
    ctx.restore();
  }

  private popup(p: Popup, at: Spot, time: number, calm: boolean, unit: number): void {
    const { ctx } = this;
    const t = (time - p.since) / POPUP_MS;
    if (t < 0 || t > 1) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - t) * 3);
    ctx.font = `900 ${32 * unit}px Rubik, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8 * unit;
    ctx.strokeStyle = C.ink;
    const x = at.x + (70 + p.shift * 34) * unit;
    const y = at.y - (calm ? 0 : t * 46 * unit);
    ctx.strokeText(p.text, x, y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, x, y);
    ctx.restore();
  }
}

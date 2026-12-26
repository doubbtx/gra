import { C } from '../../ui/palette.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { flies, gone, hatReady, isOut, results } from '../sim/brawl.ts';
import type { SwapState } from '../sim/types.ts';
import type { Spot, World } from './world.ts';

export type OverlayFrame = {
  world: World;
  state: SwapState;
  human: number;
  /** Ile ticków temu gracz przy tym komputerze zmienił ciało. */
  sinceSwap: number;
  /** Czapka każdego gracza jako obrazek. */
  hats: readonly CanvasImageSource[];
  time: number;
  calm: boolean;
};

const RED = '#ff5a68';
/** Tyle ticków po zamianie sala jest jeszcze przyciemniona wokół Ciebie. */
const SPOTLIGHT_TICKS = 45;
const CROWN = new Path2D('M-1 .7L-1.15-.6-.5 0 0-.95.5 0 1.15-.6 1 .7Z');

/** Płaska warstwa nad salą: serca, korona prowadzącego, podpis i snop światła na Tobie po zamianie. */
export class Overlay {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly heart = new Path2D('M0 .95C-1.5 0-1-.95-.45-.95-.15-.95 0-.7 0-.5 0-.7.15-.95.45-.95 1-.95 1.5 0 0 .95Z');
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
    const { world, state } = f;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const me = state.players[f.human];
    const unit = Math.min(1.25, Math.max(0.7, world.middle(0).r / 62));
    if (me) this.spotlight(f, me.body);
    if (state.phase === 'over') return;

    const best = Math.max(...state.players.map((p) => p.points));
    const { places } = results(state);
    const leaders = best > 0 ? state.players.filter((p) => places[p.id] === 1).map((p) => p.body) : [];
    for (const b of state.bodies) {
      const mine = b.id === me?.body;
      if (!mine && (gone(state, b) || flies(state, b))) continue;
      const top = world.overHead(b.id);
      const size = unit * (mine ? 1.25 : 1);
      if (!gone(state, b)) this.hearts(top, b.health, size);
      let y = top.y - 13 * size;
      // Prowadzącego widać z daleka, żeby było wiadomo, w kogo bić.
      if (leaders.length === 1 && b.id === leaders[0]) y = this.crown({ x: top.x, y }, size);
      if (!mine) continue;
      // Zaraz po zamianie napis jest większy i maleje, bo wtedy każdy szuka siebie. Leci razem z czapką.
      const flight = world.travelling(me!.id);
      const grow = 1.15 + 0.75 * Math.max(0, 1 - f.sinceSwap / (RULES.swapTicks + SPOTLIGHT_TICKS));
      // Czapka na podpisie znaczy, że można nią rzucić.
      this.tag(flight ? { x: flight.x, y: flight.y - 26 } : { x: top.x, y }, isOut(state, b) ? TEXTS.comeback : TEXTS.you, C.gold, unit * grow, hatReady(state, me!.id) ? f.hats[me!.id] : undefined);
    }
  }

  private spotlight(f: OverlayFrame, body: number): void {
    const { ctx } = this;
    const { world, sinceSwap } = f;
    const dark = Math.min(1, sinceSwap / 4, 1 - (sinceSwap - RULES.swapTicks) / SPOTLIGHT_TICKS);
    if (dark <= 0) return;
    const spot = world.travelling(f.human) ?? world.middle(body);
    const reach = world.middle(body).r * 2.3;
    const light = ctx.createRadialGradient(spot.x, spot.y, reach * 0.72, spot.x, spot.y, reach);
    light.addColorStop(0, 'rgba(24, 16, 38, 0)');
    light.addColorStop(1, `rgba(24, 16, 38, ${0.68 * dark})`);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, this.size.width, this.size.height);
  }

  /** Korona nad prowadzącym. Oddaje miejsce nad sobą. */
  private crown(at: Spot, unit: number): number {
    const { ctx } = this;
    ctx.save();
    ctx.translate(at.x, at.y - 9 * unit);
    ctx.scale(10 * unit, 9 * unit);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 0.55;
    ctx.strokeStyle = C.ink;
    ctx.stroke(CROWN);
    ctx.fillStyle = C.gold;
    ctx.fill(CROWN);
    ctx.restore();
    return at.y - 20 * unit;
  }

  /** Puste serce zostaje samą obwódką. Ostatnie jest większe, bo to ono decyduje. */
  private hearts(top: Spot, health: number, unit: number): void {
    const { ctx } = this;
    const step = 14 * unit;
    for (let i = 0; i < RULES.health; i++) {
      ctx.save();
      ctx.translate(top.x + (i - (RULES.health - 1) / 2) * step, top.y);
      const size = 6.8 * unit * (health === 1 && i === 0 ? 1.25 : 1);
      ctx.scale(size, size);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 0.75;
      ctx.strokeStyle = C.ink;
      ctx.stroke(this.heart);
      ctx.fillStyle = i < health ? RED : '#5b5165';
      ctx.fill(this.heart);
      ctx.restore();
    }
  }

  /** Podpis ze strzałką w dół, z czapką przed napisem albo bez. */
  private tag(at: Spot, text: string, color: string, unit: number, hat?: CanvasImageSource): void {
    const { ctx } = this;
    ctx.save();
    ctx.font = `800 ${15 * unit}px Rubik, system-ui, sans-serif`;
    const icon = hat ? 32 * unit : 0;
    const w = ctx.measureText(text).width + 18 * unit + icon;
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
    ctx.fillText(text, at.x + icon / 2, y + h / 2 + unit);
    if (hat) ctx.drawImage(hat, at.x - w / 2 + 2 * unit, y - 5 * unit, 38 * unit, 28.5 * unit);
    ctx.restore();
  }
}

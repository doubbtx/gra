import { drawBubbles } from '../../ui/bubbles.ts';
import { C } from '../../ui/palette.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { isDown, ticksLeft } from '../sim/brawl.ts';
import type { SwapState } from '../sim/types.ts';
import type { Speech } from './voices.ts';
import type { Spot, World } from './world.ts';

export type Popup = { text: string; body: number; since: number };
export type OverlayFrame = { world: World; state: SwapState; human: number; speeches: readonly Speech[]; popups: readonly Popup[]; time: number; calm: boolean };

export const POPUP_MS = 1300;
/** Tyle ticków po zamianie sala jest jeszcze przyciemniona wokół Ciebie. */
const SPOTLIGHT_TICKS = 50;

/** Płaska warstwa nad salą: serca, podpisy, dymki i snop światła na Tobie po zamianie. */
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
    const { world, state, time } = f;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const me = state.players[f.human];
    const unit = Math.min(1.25, Math.max(0.7, world.middle(0).r / 62));
    if (me) this.spotlight(f, me.body);
    this.bubbles(f, unit);
    if (state.phase === 'over') return;

    const tops = new Map<number, Spot>();
    for (const b of state.bodies) {
      const top = world.overHead(b.id);
      if (state.phase !== 'swap' && !isDown(state, b)) this.hearts(top, b.health, unit * (b.id === me?.body || b.id === me?.next ? 1.25 : 1));
      tops.set(b.id, { x: top.x, y: top.y - 13 * unit });
    }
    if (me) {
      const left = ticksLeft(state);
      if (state.phase === 'play' && left <= RULES.warningTicks) this.link(tops.get(me.body)!, tops.get(me.next)!, time, f.calm);
      if (me.next >= 0) tops.set(me.next, this.tag(tops.get(me.next)!, TEXTS.soonYou, '#ffffff', unit * 1.15));
      // Zaraz po zamianie napis jest większy i maleje, bo wtedy każdy szuka siebie.
      const flight = state.phase === 'swap';
      const since = state.turn > 0 && state.phase === 'play' ? RULES.turnTicks - left : SPOTLIGHT_TICKS;
      const grow = flight ? 1.9 : 1.3 + 0.6 * Math.max(0, 1 - since / SPOTLIGHT_TICKS);
      const from = flight ? world.hatOf(me.id, me.body) : tops.get(me.body)!;
      tops.set(me.body, this.tag({ x: from.x, y: from.y - (flight ? 26 : 0) }, TEXTS.you, C.gold, unit * grow));
    }
    for (const p of f.popups) this.popup(p, world.middle(p.body), time, f.calm, unit);
  }

  private spotlight(f: OverlayFrame, body: number): void {
    const { ctx } = this;
    const { state, world } = f;
    const since = state.phase === 'play' && state.turn > 0 ? RULES.turnTicks - ticksLeft(state) : Infinity;
    const t = state.phase === 'swap' ? 1 - (state.phaseEndsAt - state.tick) / RULES.swapTicks : 0;
    const dark = state.phase === 'swap' ? Math.min(1, t * 7) : Math.max(0, 1 - since / SPOTLIGHT_TICKS);
    if (dark <= 0) return;
    const { r } = world.middle(body);
    const spot = t > 0 && t < 0.85 ? world.hatOf(f.human, body) : world.middle(body);
    const reach = r * (t > 0 && t < 0.85 ? 1.5 : 2.3);
    const light = ctx.createRadialGradient(spot.x, spot.y, reach * 0.72, spot.x, spot.y, reach);
    light.addColorStop(0, 'rgba(24, 16, 38, 0)');
    light.addColorStop(1, `rgba(24, 16, 38, ${0.68 * dark})`);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, this.size.width, this.size.height);
  }

  /** Pełne serce jest czerwone, puste zostaje samą obwódką. */
  private hearts(top: Spot, health: number, unit: number): void {
    const { ctx } = this;
    const step = 12.5 * unit;
    for (let i = 0; i < RULES.health; i++) {
      ctx.save();
      ctx.translate(top.x + (i - (RULES.health - 1) / 2) * step, top.y);
      ctx.scale(6 * unit, 6 * unit);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 0.75;
      ctx.strokeStyle = C.ink;
      ctx.stroke(this.heart);
      ctx.fillStyle = i < health ? '#ff5a68' : '#5b5165';
      ctx.fill(this.heart);
      ctx.restore();
    }
  }

  /** Podpis ze strzałką w dół. Oddaje miejsce nad sobą. */
  private tag(at: Spot, text: string, color: string, unit: number): Spot {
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
    return { x: at.x, y: y - 4 * unit };
  }

  /** Przed zamianą kreskowany łuk pokazuje, dokąd zaraz poleci Twoja czapka. */
  private link(from: Spot, to: Spot, time: number, calm: boolean): void {
    const { ctx } = this;
    const peak = Math.min(from.y, to.y) - 90;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo((from.x + to.x) / 2, peak, to.x, to.y - 30);
    ctx.setLineDash([16, 12]);
    ctx.lineDashOffset = calm ? 0 : -time / 14;
    ctx.lineCap = 'round';
    ctx.lineWidth = 9;
    ctx.strokeStyle = C.ink;
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.strokeStyle = C.gold;
    ctx.stroke();
    ctx.restore();
  }

  private popup(p: Popup, at: Spot & { r: number }, time: number, calm: boolean, unit: number): void {
    const { ctx } = this;
    const t = (time - p.since) / POPUP_MS;
    if (t < 0 || t > 1) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - t) * 3);
    ctx.font = `900 ${38 * unit}px Rubik, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 9 * unit;
    ctx.strokeStyle = C.ink;
    const x = at.x + at.r * 1.15;
    const y = at.y - (calm ? 0 : t * at.r * 0.9);
    ctx.strokeText(p.text, x, y);
    ctx.fillStyle = C.gold;
    ctx.fillText(p.text, x, y);
    ctx.restore();
  }

  /** Dymki leżą pod sercami i podpisami, bo te mówią, co się dzieje, a kwestia tylko śmieszy. */
  private bubbles(f: OverlayFrame, unit: number): void {
    if (f.state.phase === 'swap') return;
    const me = f.state.players[f.human];
    drawBubbles(this.ctx, f.speeches.map((s) => {
      const { body } = f.state.players[s.player]!;
      const spot = f.world.overHead(body);
      const lift = f.state.phase === 'over' ? 0 : body === me?.body || body === me?.next ? 52 : 16;
      return { x: spot.x, y: spot.y - lift * unit, scale: f.state.phase === 'over' ? 1.5 : 0.95, text: s.text, age: f.time - s.since };
    }), { width: this.size.width, unit, calm: f.calm });
  }
}

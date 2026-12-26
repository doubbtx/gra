import { drawBubbles } from '../../ui/bubbles.ts';
import { C } from '../../ui/palette.ts';
import { FOES, MOOSE, RULES, SENT, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import type { SurvivorsState } from '../sim/types.ts';
import { isBeast } from '../sim/watch.ts';
import type { Speech } from './voices.ts';
import type { Spot, World } from './world.ts';

/** Napis, który wyskakuje przy graczu. */
export type Popup = { text: string; player: number; since: number; bad?: boolean };
export type OverlayFrame = { world: World; state: SurvivorsState; human: number; speeches: readonly Speech[]; popups: readonly Popup[]; hurtAt: number; time: number; calm: boolean };

export const POPUP_MS = 1300;
const HURT_MS = 320;

/** Płaska warstwa nad polaną: serca, podpisy, dymki i czerwony brzeg po trafieniu. */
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
    const unit = Math.min(1.25, Math.max(0.72, world.middle(0).r / 46));
    this.bubbles(f, unit);
    if (state.phase === 'over') return;
    const me = state.players[f.human];
    if (me) this.edge(f);
    this.foes(f, unit);
    if (!me) return;
    const beast = isBeast(state, me);
    const top = world.overHead(me.id);
    if (beast) this.countdown(top, Math.ceil((me.beastUntil - state.tick) / TICKS_PER_SECOND), unit);
    else this.hearts(top, me.health, unit * 1.15);
    this.tag({ x: top.x, y: top.y - (beast ? 24 : 13) * unit }, TEXTS.you, C.gold, unit * 1.05);
    for (const p of f.popups) this.popup(p, world.middle(p.player), time, f.calm, unit);
  }

  /** Czerwony brzeg ekranu zaraz po trafieniu. */
  private edge(f: OverlayFrame): void {
    const dark = 1 - (f.time - f.hurtAt) / HURT_MS;
    if (dark <= 0 || dark > 1) return;
    const { width, height } = this.size;
    const light = this.ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.42, width / 2, height / 2, Math.max(width, height) * 0.62);
    light.addColorStop(0, 'rgba(226, 38, 47, 0)');
    light.addColorStop(1, `rgba(226, 38, 47, ${0.6 * dark})`);
    this.ctx.fillStyle = light;
    this.ctx.fillRect(0, 0, width, height);
  }

  /** Pasek zdrowia nad łosiem i wykrzyknik nad dzikami, które biegną na Ciebie. */
  private foes(f: OverlayFrame, unit: number): void {
    const { foes, players } = f.state;
    for (let i = 0; i < foes.id.length; i++) {
      if (foes.kind[i] === MOOSE) {
        const at = f.world.foeSpot(i, 3.7);
        if (!at) continue;
        this.meter(at, foes.health[i]! / (FOES[MOOSE]!.health * players.length), unit);
      }
      if (foes.kind[i] !== SENT || foes.aim[i] !== f.human) continue;
      const at = f.world.foeSpot(i, 1.7);
      if (at) this.shout(at, unit);
    }
  }

  private meter(at: Spot, share: number, unit: number): void {
    const { ctx } = this;
    const w = 92 * unit;
    const h = 11 * unit;
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.roundRect(at.x - w / 2 - 3, at.y - 3, w + 6, h + 6, 7);
    ctx.fill();
    ctx.fillStyle = '#ff5a68';
    ctx.beginPath();
    ctx.roundRect(at.x - w / 2, at.y, Math.max(h, w * share), h, 5);
    ctx.fill();
  }

  private shout(at: Spot, unit: number): void {
    this.write('!', at.x, at.y, 30 * unit, '#ff5a68');
  }

  private write(text: string, x: number, y: number, size: number, color: string): void {
    const { ctx } = this;
    ctx.font = `900 ${size}px Rubik, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.24;
    ctx.strokeStyle = C.ink;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  /** Za ile sekund dzik znów będzie generałem. */
  private countdown(top: Spot, seconds: number, unit: number): void {
    this.write(String(seconds), top.x, top.y - 8 * unit, 26 * unit, '#ffffff');
  }

  /** Pełne serce jest czerwone, puste zostaje samą obwódką. */
  private hearts(top: Spot, health: number, unit: number): void {
    const { ctx } = this;
    const step = 14 * unit;
    for (let i = 0; i < RULES.health; i++) {
      ctx.save();
      ctx.translate(top.x + (i - (RULES.health - 1) / 2) * step, top.y);
      ctx.scale(6.6 * unit, 6.6 * unit);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 0.75;
      ctx.strokeStyle = C.ink;
      ctx.stroke(this.heart);
      ctx.fillStyle = i < health ? '#ff5a68' : '#5b5165';
      ctx.fill(this.heart);
      ctx.restore();
    }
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

  private popup(p: Popup, at: Spot & { r: number }, time: number, calm: boolean, unit: number): void {
    const t = (time - p.since) / POPUP_MS;
    if (t < 0 || t > 1) return;
    this.ctx.save();
    this.ctx.globalAlpha = Math.min(1, (1 - t) * 3);
    this.write(p.text, at.x + at.r * 1.5, at.y - (calm ? 0 : t * at.r * 1.2), 30 * unit, p.bad ? '#ff8d96' : C.gold);
    this.ctx.restore();
  }

  /** Dymki leżą pod sercami i podpisami, bo te mówią, co się dzieje, a kwestia tylko śmieszy. */
  private bubbles(f: OverlayFrame, unit: number): void {
    const over = f.state.phase === 'over';
    drawBubbles(this.ctx, f.speeches.map((s) => {
      const spot = f.world.overHead(s.player);
      const lift = over ? 0 : s.player === f.human ? 54 : 10;
      return { x: spot.x, y: spot.y - lift * unit, scale: over ? 1.5 : 0.95, text: s.text, age: f.time - s.since };
    }), { width: this.size.width, unit, calm: f.calm });
  }
}

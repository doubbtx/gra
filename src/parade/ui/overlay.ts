import { drawBubbles } from '../../ui/bubbles.ts';
import { C } from '../../ui/palette.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import type { Show } from '../sim/types.ts';
import type { Speech } from './voices.ts';
import type { Spot, World } from './world.ts';

/** Napis, który unosi się nad rekrutem i znika. */
export type Popup = { text: string; recruit: number; since: number; big: boolean };
export type OverlayFrame = {
  world: World;
  show: Show;
  human: number;
  /** Rekrut człowieka albo -1. */
  mine: number;
  /** Tick, w którym człowiek wskoczył w tego rekruta. */
  joined: number;
  /** Rekrut pod kursorem albo -1. */
  aimed: number;
  cursor: Spot;
  speeches: readonly Speech[];
  popups: readonly Popup[];
  time: number;
  calm: boolean;
};

export const POPUP_MS = 1500;
/** Kto tyle ticków po komendzie nadal źle stoi, tego widać z daleka. */
const LATE = 50;
/** Tyle ticków po zmianie miejsca ulica jest przyciemniona wokół Ciebie. */
const SPOTLIGHT = 55;

/** Płaska warstwa nad ulicą: podpis „Ty”, celownik, napisy i dymki. */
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
    const { world, show, time } = f;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const unit = Math.min(1.25, Math.max(0.7, world.middle(0).r / 62));
    if (show.phase !== 'over') {
      const since = show.tick - f.joined;
      if (f.mine >= 0 && f.joined > 0 && since < SPOTLIGHT) this.spotlight(world.middle(f.mine), 1 - since / SPOTLIGHT);
      if (f.human >= 0) show.recruits.forEach((r, i) => {
        const left = r.hiccupUntil - show.tick;
        // Napis pokazuje się przy każdym podskoku, u gracza i u prawdziwego rekruta tak samo.
        if (left > 0 && left % 50 > 26) this.label(world.overHead(i), TEXTS.hiccup, '#ffffff', C.ink, unit * 0.8, 15);
      });
      if (f.mine >= 0) {
        const wrong = show.phase === 'march' && show.order.number > 0 && show.tick - show.order.at > LATE && since > LATE && show.recruits[f.mine]!.pose !== show.order.right;
        const grow = show.phase === 'countdown' ? 1.5 : 1.05 + 0.75 * Math.max(0, 1 - since / SPOTLIGHT) * (f.joined > 0 ? 1 : 0);
        this.tag(world.overHead(f.mine), wrong ? TEXTS.fix : TEXTS.you, wrong ? '#ffffff' : C.gold, unit * grow);
      }
      if (f.human >= 0 && show.phase === 'march') this.sight(f, unit);
    }
    for (const p of f.popups) this.popup(p, world.overHead(p.recruit), time, f.calm, unit);
    const talking = f.speeches.filter((s) => s.until > time).map((s) => {
      const at = world.overHead(s.recruit);
      return { ...at, scale: 1.1, text: s.text, age: time - s.since };
    });
    drawBubbles(ctx, talking, { width, unit, calm: f.calm });
  }

  private spotlight(at: Spot & { r: number }, dark: number): void {
    const { ctx } = this;
    const reach = at.r * 2.4;
    const light = ctx.createRadialGradient(at.x, at.y, reach * 0.6, at.x, at.y, reach);
    light.addColorStop(0, 'rgba(24, 16, 38, 0)');
    light.addColorStop(1, `rgba(24, 16, 38, ${0.5 * dark})`);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, this.size.width, this.size.height);
  }

  /** Narożniki wokół wskazanego rekruta, a przy kursorze kółko, które się domyka, gdy można znowu wskazać. */
  private sight(f: OverlayFrame, unit: number): void {
    const { ctx } = this;
    const me = f.show.players[f.human]!;
    const wait = me.readyAt - f.show.tick;
    ctx.lineCap = 'round';
    if (f.aimed >= 0 && f.aimed !== f.mine && wait <= 0 && f.mine >= 0) {
      const { x, y, r } = f.world.middle(f.aimed);
      const w = r * 0.62;
      const h = r * 1.12;
      const arm = r * 0.26;
      ctx.beginPath();
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        ctx.moveTo(x + sx * w, y + sy * (h - arm));
        ctx.lineTo(x + sx * w, y + sy * h);
        ctx.lineTo(x + sx * (w - arm), y + sy * h);
      }
      for (const [color, line] of [[C.ink, 7], ['#ffffff', 3.4]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = line * Math.max(0.8, unit);
        ctx.stroke();
      }
    }
    if (wait <= 0) return;
    const all = me.readyAt > 0 ? Math.max(wait, RULES.againAfterWrong) : 1;
    ctx.beginPath();
    ctx.arc(f.cursor.x, f.cursor.y, 19, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(36, 31, 43, 0.75)';
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(f.cursor.x, f.cursor.y, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - wait / all));
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }

  private label(at: Spot, text: string, fill: string, edge: string, unit: number, size: number): void {
    const { ctx } = this;
    ctx.font = `800 ${size * unit * 1.3}px Rubik, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = edge;
    ctx.lineWidth = 6 * unit;
    ctx.strokeText(text, at.x, at.y);
    ctx.fillStyle = fill;
    ctx.fillText(text, at.x, at.y);
  }

  /** Podpis w ramce z ogonkiem w dół. */
  private tag(at: Spot, text: string, color: string, unit: number): void {
    const { ctx } = this;
    ctx.font = `800 ${16 * unit}px Rubik, system-ui, sans-serif`;
    const w = ctx.measureText(text).width + 18 * unit;
    const h = 24 * unit;
    const y = at.y - h - 6 * unit;
    ctx.beginPath();
    ctx.roundRect(at.x - w / 2, y, w, h, 7 * unit);
    ctx.moveTo(at.x + 7 * unit, y + h - 1);
    ctx.lineTo(at.x, y + h + 8 * unit);
    ctx.lineTo(at.x - 7 * unit, y + h - 1);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5 * unit;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, at.x, y + h / 2 + unit);
  }

  private popup(p: Popup, at: Spot, time: number, calm: boolean, unit: number): void {
    const { ctx } = this;
    const t = (time - p.since) / POPUP_MS;
    if (t < 0 || t >= 1) return;
    ctx.globalAlpha = Math.min(1, (1 - t) * 4);
    this.label({ x: at.x, y: at.y - (calm ? 14 : 8 + t * 20) * unit }, p.text, p.big ? C.gold : '#ffffff', C.ink, unit * (p.big ? 1.5 : 1.05), 17);
    ctx.globalAlpha = 1;
  }
}

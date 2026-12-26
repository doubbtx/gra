import { drawBubbles } from '../../ui/bubbles.ts';
import { C } from '../../ui/palette.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { flies, gone, isOut, results, ticksLeft } from '../sim/brawl.ts';
import type { SwapState } from '../sim/types.ts';
import type { Speech } from './voices.ts';
import type { Spot, World } from './world.ts';

/** Punkty nad ciałem. `small` to cudze, a `bad` to stracone. */
export type Popup = { text: string; body: number; since: number; small?: boolean; bad?: boolean };
/** Komiksowy napis w miejscu uderzenia. Współrzędne są w jednostkach sali. */
export type Shout = { text: string; x: number; y: number; since: number; size: number; turn: number };
export type OverlayFrame = {
  world: World;
  state: SwapState;
  human: number;
  speeches: readonly Speech[];
  popups: readonly Popup[];
  shouts: readonly Shout[];
  /** Kiedy ktoś ostatnio uderzył ciało, w które gracz zaraz wejdzie. */
  alarm: number;
  /** Czapka każdego gracza jako obrazek. */
  hats: readonly CanvasImageSource[];
  time: number;
  calm: boolean;
};

export const POPUP_MS = 1300;
export const SHOUT_MS = 620;
/** Tyle podpis przyszłego ciała jest czerwony po cudzym ciosie. */
const ALARM_MS = 500;
const RED = '#ff5a68';
/** Tort na twarzy zasłania obraz: środek i promień każdej plamy jako część ekranu. */
const CREAM = [[0.2, 0.34, 0.2], [0.42, 0.62, 0.21], [0.66, 0.34, 0.2], [0.85, 0.64, 0.19], [0.62, 0.9, 0.15], [0.12, 0.8, 0.18], [0.93, 0.24, 0.12], [0.4, 0.22, 0.11]] as const;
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
    const cream = me && state.phase === 'play' ? state.bodies[me.body]!.creamUntil - state.tick : 0;
    // Pod sercami i podpisami, żeby dało się znaleźć siebie, ale już nie to, kto obok stoi.
    if (cream > 0) this.cream(cream / RULES.creamTicks, f.calm);
    this.bubbles(f, unit);
    if (state.phase === 'over') return;

    const tops = new Map<number, Spot>();
    for (const b of state.bodies) {
      const top = world.overHead(b.id);
      if (state.phase !== 'swap' && !gone(state, b) && !flies(state, b)) this.hearts(top, b.health, unit * (b.id === me?.body || b.id === me?.next ? 1.25 : 1));
      tops.set(b.id, { x: top.x, y: top.y - 13 * unit });
    }
    this.leader(f, tops, unit);
    if (me) {
      const left = ticksLeft(state);
      if (state.phase === 'play' && left <= RULES.warningTicks) this.link(tops.get(me.body)!, tops.get(me.next)!, time, f.calm);
      if (me.next >= 0) tops.set(me.next, this.tag(tops.get(me.next)!, TEXTS.soonYou, time - f.alarm < ALARM_MS ? RED : '#ffffff', unit * (time - f.alarm < ALARM_MS && !f.calm ? 1.35 : 1.15)));
      // Zaraz po zamianie napis jest większy i maleje, bo wtedy każdy szuka siebie.
      const flight = state.phase === 'swap';
      const since = state.turn > 0 && state.phase === 'play' ? RULES.turnTicks - left : SPOTLIGHT_TICKS;
      const grow = flight ? 1.9 : 1.3 + 0.6 * Math.max(0, 1 - since / SPOTLIGHT_TICKS);
      const from = flight ? world.hatOf(me.id, me.body) : tops.get(me.body)!;
      const mine = state.bodies[me.body]!;
      const away = !flight && isOut(state, mine);
      const spot = this.tag({ x: from.x, y: from.y - (flight ? 26 : 0) }, away ? TEXTS.comeback : TEXTS.you, C.gold, unit * grow);
      tops.set(me.body, spot);
      if (!flight && mine.heldBy >= 0) this.grip(spot, (mine.holdUntil - state.tick) / RULES.holdTicks, TEXTS.struggle, unit, time, f.calm);
      if (!flight && mine.holds >= 0) this.grip(spot, (state.bodies[mine.holds]!.holdUntil - state.tick) / RULES.holdTicks, '', unit, time, f.calm);
    }
    for (const s of f.shouts) this.shout(s, world.spotAt(s.x, s.y), time, f.calm, unit);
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

  /** Ciało, w które zaraz wejdzie prowadzący, ma nad sobą jego czapkę. Warto je zbić, póki nie jest jego. */
  private leader(f: OverlayFrame, tops: Map<number, Spot>, unit: number): void {
    const { state } = f;
    const best = Math.max(...state.players.map((p) => p.points));
    if (state.phase !== 'play' || best <= 0 || f.human < 0) return;
    const { places } = results(state);
    const lead = state.players[places.indexOf(1)]!;
    if (lead.id === f.human || lead.next < 0 || lead.next === state.players[f.human]!.body) return;
    const top = tops.get(lead.next)!;
    tops.set(lead.next, this.tag(top, TEXTS.soonLeader, '#ffb3a8', unit * 0.95, f.hats[lead.id]));
  }

  /** Serca składają się z czterech kawałków. Puste zostaje samą obwódką. */
  private hearts(top: Spot, health: number, unit: number): void {
    const { ctx } = this;
    const step = 12.5 * unit;
    const count = RULES.health / RULES.heart;
    for (let i = 0; i < count; i++) {
      ctx.save();
      ctx.translate(top.x + (i - (count - 1) / 2) * step, top.y);
      ctx.scale(6 * unit, 6 * unit);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 0.75;
      ctx.strokeStyle = C.ink;
      ctx.stroke(this.heart);
      ctx.fillStyle = '#5b5165';
      ctx.fill(this.heart);
      const full = Math.min(1, Math.max(0, health / RULES.heart - i));
      if (full > 0) {
        ctx.clip(this.heart);
        ctx.fillStyle = RED;
        ctx.fillRect(-1.2, -1, 2.4 * full, 2);
      }
      ctx.restore();
    }
  }

  /** Podpis ze strzałką w dół, z czapką przed napisem albo bez. Oddaje miejsce nad sobą. */
  private tag(at: Spot, text: string, color: string, unit: number, hat?: CanvasImageSource): Spot {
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
    ctx.font = `900 ${(p.small ? 24 : 38) * unit}px Rubik, system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = (p.small ? 6 : 9) * unit;
    ctx.strokeStyle = C.ink;
    const x = at.x + at.r * 1.15;
    const y = at.y - (calm ? 0 : t * at.r * 0.9);
    // Przy prawej ścianie napis idzie w lewo, żeby nie wyszedł poza ekran.
    ctx.textAlign = x + ctx.measureText(p.text).width > this.size.width - 8 ? 'right' : 'left';
    ctx.strokeText(p.text, x, y);
    ctx.fillStyle = p.bad ? RED : p.small ? '#ffffff' : C.gold;
    ctx.fillText(p.text, x, y);
    ctx.restore();
  }

  /** „ŁUP!” wyskakuje w miejscu uderzenia i zaraz znika. */
  private shout(s: Shout, at: Spot, time: number, calm: boolean, unit: number): void {
    const { ctx } = this;
    const t = (time - s.since) / SHOUT_MS;
    if (t < 0 || t > 1) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - t) * 4);
    ctx.translate(at.x, at.y - (34 + (calm ? 0 : t * 26)) * unit);
    ctx.rotate(s.turn);
    const pop = calm ? 1 : t < 0.12 ? 0.5 + (t / 0.12) * 0.75 : 1.25 - Math.min(0.25, (t - 0.12) * 1.6);
    ctx.scale(pop, pop);
    ctx.font = `900 ${s.size * unit}px Rubik, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = s.size * 0.26 * unit;
    ctx.strokeStyle = C.ink;
    ctx.strokeText(s.text, 0, 0);
    ctx.fillStyle = '#fff4d6';
    ctx.fillText(s.text, 0, 0);
    ctx.restore();
  }

  /** Pasek pokazuje, jak długo chwyt jeszcze wytrzyma. */
  private grip(at: Spot, left: number, text: string, unit: number, time: number, calm: boolean): void {
    const { ctx } = this;
    const w = 92 * unit;
    const h = 11 * unit;
    ctx.save();
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.roundRect(at.x - w / 2 - 3 * unit, at.y - h - 6 * unit, w + 6 * unit, h + 6 * unit, 7 * unit);
    ctx.fill();
    ctx.fillStyle = text ? RED : C.gold;
    ctx.beginPath();
    ctx.roundRect(at.x - w / 2, at.y - h - 3 * unit, w * Math.min(1, Math.max(0.06, left)), h, 5 * unit);
    ctx.fill();
    if (text) {
      const beat = calm ? 1 : 1 + Math.abs(Math.sin(time / 90)) * 0.12;
      ctx.translate(at.x, at.y - h - 26 * unit);
      ctx.scale(beat, beat);
      ctx.font = `900 ${26 * unit}px Rubik, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 8 * unit;
      ctx.strokeStyle = C.ink;
      ctx.strokeText(text, 0, 0);
      ctx.fillStyle = C.gold;
      ctx.fillText(text, 0, 0);
    }
    ctx.restore();
  }

  /** Plamy kremu na ekranie. Spływają i maleją, aż tort się skończy. */
  private cream(left: number, calm: boolean): void {
    const { ctx } = this;
    const { width, height } = this.size;
    const grow = Math.min(1, (1 - left) * 16) * Math.min(1, left * 2.4);
    ctx.save();
    for (const [i, [x, y, r]] of CREAM.entries()) {
      const size = r * height * grow;
      const slide = calm ? 0 : (1 - left) * height * (0.05 + (i % 3) * 0.05);
      // Każda plama to kilka kulek kremu: najpierw wspólny ciemny brzeg, potem środek, potem połysk.
      const lobes = Array.from({ length: 8 }, (_, k) => {
        const a = (k / 8) * Math.PI * 2 + i;
        const far = k === 7 ? 0 : size * 0.5;
        return [x * width + Math.cos(a) * far, y * height + slide + Math.sin(a) * far, size * (k === 7 ? 0.62 : 0.34 + ((k * 5 + i) % 4) * 0.05)] as const;
      });
      const paint = (color: string, extra: number, dx = 0, dy = 0) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (const [lx, ly, lr] of lobes) {
          ctx.moveTo(lx + dx + lr + extra, ly + dy);
          ctx.arc(lx + dx, ly + dy, Math.max(0, lr + extra), 0, Math.PI * 2);
        }
        ctx.fill();
      };
      const pink = i % 3 === 1;
      paint(C.ink, 5);
      paint(pink ? '#e58aa0' : '#e8d9c4', 0);
      paint(pink ? '#f7a8b8' : '#fffaf2', -size * 0.05, -size * 0.03, -size * 0.05);
      if (i % 4) continue;
      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.arc(x * width, y * height + slide, size * 0.2 + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d0303c';
      ctx.beginPath();
      ctx.arc(x * width, y * height + slide, size * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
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

import type * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { C } from '../../ui/palette.ts';
import { LOOK, VIEW } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { dropAt, ZERO } from '../sim/flight.ts';
import { isUp, pointsOf, reloadOf } from '../sim/snipers.ts';
import type { SniperState } from '../sim/types.ts';
import { at } from './meadow.ts';
import { TRAIL_MS, type World } from './world.ts';

/** Napis, który unosi się nad trafionym celem i znika. */
export type Popup = { text: string; at: THREE.Vector3; since: number; mine: boolean };
export type OverlayFrame = { world: World; state: SniperState; alpha: number; human: number; cast: readonly number[]; popups: readonly Popup[]; time: number };

export const POPUP_MS = 1500;
/** Kreski na odległość: 2 to 200 metrów i tak dalej. */
const MARKS = [2, 3, 4, 5, 6, 7];

/** Płaska warstwa nad łąką: luneta z kreskami, smugi, oddech, przeładowanie i napisy. */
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

  /** Środek krzyża na ekranie. */
  private get middle(): [number, number] {
    return [this.size.width / 2, (this.size.height + VIEW.bar) / 2];
  }

  draw(f: OverlayFrame): void {
    const { ctx } = this;
    const { width, height, ratio } = this.size;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (f.human < 0) return;
    const unit = Math.max(0.7, Math.min(1.5, height / 800));
    this.trails(f, unit);
    const r = ((height - VIEW.bar) * VIEW.lens) / 2;
    if (f.world.zoom > 0.6 && f.state.phase === 'shoot') this.lens(f, r, unit);
    else if (f.state.phase === 'shoot') {
      this.prizes(f, unit);
      this.dot(unit);
    }
    if (f.state.phase === 'shoot') this.gauges(f, r, unit);
    for (const p of f.popups) this.popup(f, p, unit);
  }

  /** Świecący pocisk i smuga za nim. Każdy kawałek smugi gaśnie osobno, więc zostaje widać przede wszystkim to, gdzie pocisk skręcił. */
  private trails({ world, cast, human, time }: OverlayFrame, unit: number): void {
    const { ctx } = this;
    ctx.lineCap = 'round';
    for (const trail of world.trails.values()) {
      const mine = trail.player === human;
      const color = mine ? '#ffd873' : GENERALS[cast[trail.player]!]!.uniform;
      /** Z bliska smuga jest gruba, a daleko cienka jak nitka. */
      const wide = (far: number): number => Math.min(mine ? 9 : 4, (mine ? 1.7 : 1.3) + (mine ? 85 : 30) / far) * unit;
      let before: { x: number; y: number } | null = null;
      for (const { spot: point, far, at: born } of trail.points) {
        const spot = world.project(point);
        const age = Math.min(1, (time - born) / TRAIL_MS);
        if (spot && before && age < 1) {
          for (const [ink, width, alpha] of mine ? ([[color, 2.6, 0.28], ['#fffbe6', 1, 0.9]] as const) : ([[color, 1, 0.65]] as const)) {
            ctx.globalAlpha = (1 - age) * (1 - age) * alpha;
            ctx.strokeStyle = ink;
            ctx.lineWidth = wide(far) * width;
            ctx.beginPath();
            ctx.moveTo(before.x, before.y);
            ctx.lineTo(spot.x, spot.y);
            ctx.stroke();
          }
        }
        before = spot;
      }
      const last = trail.points.at(-1)!;
      if (!before || time - trail.since > 40) continue;
      const { x, y } = before as { x: number; y: number };
      const r = wide(last.far) * 1.25 + unit;
      if (mine) {
        const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4);
        glow.addColorStop(0, 'rgba(255, 190, 70, 0.75)');
        glow.addColorStop(1, 'rgba(255, 150, 40, 0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, r * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = mine ? '#ffffff' : color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** Czarna obwódka, krzyż i kreski. Rysowane w tysięcznych, więc zgadzają się z tym, jak opada pocisk. */
  private lens({ world }: OverlayFrame, r: number, unit: number): void {
    const { ctx } = this;
    const { width, height } = this.size;
    const [cx, cy] = this.middle;
    const { mil } = world;
    ctx.fillStyle = '#0d0b11';
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
    ctx.fill();
    const edge = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r);
    edge.addColorStop(0, 'rgba(13, 11, 17, 0)');
    edge.addColorStop(1, 'rgba(13, 11, 17, 0.75)');
    ctx.fillStyle = edge;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1, 0, Math.PI * 2);
    ctx.fill();

    const line = (x1: number, y1: number, x2: number, y2: number, w: number) => {
      ctx.lineWidth = w * unit;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };
    ctx.strokeStyle = ctx.fillStyle = '#17131c';
    ctx.lineCap = 'butt';
    const gap = 0.55 * mil;
    const wide = 13.5 * mil;
    line(cx - r, cy, cx - wide, cy, 5);
    line(cx + wide, cy, cx + r, cy, 5);
    line(cx, cy - r, cx, cy - 9 * mil, 5);
    line(cx, cy + 22 * mil, cx, cy + r, 5);
    line(cx - wide, cy, cx - gap, cy, 1.4);
    line(cx + gap, cy, cx + wide, cy, 1.4);
    line(cx, cy - 9 * mil, cx, cy - gap, 1.4);
    line(cx, cy + gap, cx, cy + 22 * mil, 1.4);
    for (let i = 2; i <= 12; i += 2) for (const side of [-1, 1]) line(cx + side * i * mil, cy - (i % 4 ? 5 : 9) * unit, cx + side * i * mil, cy + (i % 4 ? 5 : 9) * unit, 1.4);
    ctx.font = `800 ${Math.round(16 * unit)}px Rubik, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    for (const mark of MARKS) {
      const y = cy + (dropAt(mark * 100) / (mark * 100) - ZERO) * 1000 * mil;
      const half = (mark % 2 ? 26 : 17) * unit;
      line(cx - half, y, cx + half, y, 1.8);
      ctx.lineWidth = 3.5 * unit;
      ctx.strokeStyle = 'rgba(247, 238, 223, 0.75)';
      ctx.strokeText(String(mark), cx + half + 6 * unit, y);
      ctx.strokeStyle = '#17131c';
      ctx.fillText(String(mark), cx + half + 6 * unit, y);
    }
    ctx.fillStyle = C.gold;
    ctx.beginPath();
    ctx.arc(cx, cy, 2.2 * unit, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Gołym okiem dalekich celów prawie nie widać, więc nad każdym stoi, ile jest wart. */
  private prizes({ world, state }: OverlayFrame, unit: number): void {
    const { ctx } = this;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `800 ${Math.round(15 * unit)}px Rubik, sans-serif`;
    for (const t of state.targets) {
      const spot = isUp(state, t) && world.project(at(t.x, t.y, t.z + RULES.size[t.kind].h));
      if (!spot) continue;
      const spite = t.kind === 'barrel' ? TEXTS.barrel : t.kind === 'bell' ? TEXTS.bell : '';
      this.words(spite || String(pointsOf(t)), spot.x, spot.y - 6 * unit, t.kind === 'gold' || spite ? C.gold : C.stone, unit * 0.7);
    }
  }

  private dot(unit: number): void {
    const { ctx } = this;
    ctx.fillStyle = C.stone;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3 * unit;
    ctx.beginPath();
    ctx.arc(...this.middle, 4 * unit, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
  }

  /** Oddech z lewej strony lunety, przeładowanie z prawej, a wiatromierz na górze. */
  private gauges({ state, alpha, human }: OverlayFrame, r: number, unit: number): void {
    const { ctx } = this;
    const [cx, cy] = this.middle;
    const p = state.players[human]!;
    const arc = (from: number, to: number, color: string, w: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = w * unit;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, r - 16 * unit, from, to, to < from);
      ctx.stroke();
    };
    const span = 0.62;
    const [low, high] = [Math.PI - span / 2, Math.PI + span / 2];
    if (p.breath < 0.995) {
      arc(low, high, C.ink, 13);
      arc(low, low + span * Math.max(0.01, p.breath), p.winded ? LOOK.red : '#8fd0ff', 7);
    }
    const left = p.readyAt - state.tick + 1 - alpha;
    if (left > 0) {
      const done = 1 - Math.min(1, left / reloadOf(p));
      arc(span / 2, -span / 2, C.ink, 13);
      arc(span / 2, span / 2 - span * Math.max(0.01, done), C.gold, 7);
    }
    if (!p.gauge) return;
    const wind = state.wind.now;
    const text = TEXTS.wind(Math.abs(wind).toFixed(1).replace('.', ','));
    const y = cy - r + 54 * unit;
    ctx.font = `800 ${Math.round(24 * unit)}px Rubik, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    this.words(text, cx, y, C.gold, unit);
    // Strzałka mówi, dokąd wieje.
    const side = wind < 0 ? -1 : 1;
    const x = cx + side * 74 * unit;
    ctx.fillStyle = C.gold;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5 * unit;
    ctx.beginPath();
    ctx.moveTo(x + side * 16 * unit, y);
    ctx.lineTo(x - side * 4 * unit, y - 11 * unit);
    ctx.lineTo(x - side * 4 * unit, y + 11 * unit);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }

  private popup({ world, time }: OverlayFrame, p: Popup, unit: number): void {
    const spot = world.project(p.at);
    if (!spot) return;
    const t = (time - p.since) / POPUP_MS;
    const { ctx } = this;
    ctx.globalAlpha = Math.min(1, (1 - t) * 3);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round((p.mine ? 40 : 19) * unit * (p.mine ? Math.min(1, 0.6 + t * 5) : 1))}px Rubik, sans-serif`;
    this.words(p.text, spot.x, spot.y - (p.mine ? 34 : 20) * unit - t * 40 * unit, p.mine ? C.gold : C.stone, p.mine ? unit * 1.3 : unit * 0.8);
    ctx.globalAlpha = 1;
  }

  private words(text: string, x: number, y: number, color: string, unit: number): void {
    const { ctx } = this;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6 * unit;
    ctx.strokeStyle = C.ink;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
}

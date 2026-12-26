import { GENERALS } from '../../data/generals.ts';
import { drawBubbles } from '../../ui/bubbles.ts';
import { C } from '../../ui/palette.ts';
import { RULES } from '../data/rules.ts';
import { ahead, isSpun, vehicleOf } from '../sim/race.ts';
import type { Racer, RallyState, Track } from '../sim/types.ts';
import type { Speech } from './speech.ts';
import type { World } from './world.ts';

export type OverlayFrame = { world: World; state: RallyState; cast: readonly number[]; human: number; winner: number; speeches: readonly Speech[]; time: number; calm: boolean };

/** Kogo trafi teraz sprzęt gracza, jeśli to sprzęt, który celuje. */
export function targetOf(state: RallyState, r: Racer): Racer | null {
  const { gadget } = vehicleOf(r);
  if (state.phase !== 'race' || r.finishedAt >= 0 || isSpun(state, r) || (r.charge < 1 && r.left === 0)) return null;
  if (gadget === 'gun') return ahead(state, r, RULES.gun.range, RULES.gun.aim);
  if (gadget === 'rocket') return ahead(state, r, RULES.rocket.range, RULES.rocket.aim);
  if (gadget === 'hook') return ahead(state, r, (RULES.hook.speed * RULES.hook.life) / 60, 0);
  return null;
}

/** Płaska warstwa nad trasą: celownik, mapka i dymki. */
export class Overlay {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly track: Track;
  /** Prostokąt, w którym mieści się cała trasa. */
  private readonly box: { x: number; y: number; w: number; h: number };
  private size = { width: 1, height: 1, ratio: 1 };

  constructor(canvas: HTMLCanvasElement, track: Track) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.track = track;
    const [xs, ys] = [track.marks.map((m) => m.x), track.marks.map((m) => m.y)];
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    this.box = { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height, ratio };
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
  }

  draw(f: OverlayFrame): void {
    const { ctx } = this;
    const { width, height, ratio } = this.size;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const unit = Math.min(1.2, Math.max(0.75, height / 800));
    if (f.human >= 0 && f.winner < 0 && f.state.phase !== 'garage') {
      this.target(f, unit);
      this.map(f, unit);
    }
    drawBubbles(ctx, f.speeches.map((s) => {
      const spot = f.world.overHead(s.player);
      return { x: spot.x, y: spot.shown ? spot.y : height * 0.4, scale: f.winner >= 0 ? 1.4 : 1, text: s.text, age: f.time - s.since };
    }), { width, unit, calm: f.calm });
  }

  /** Cztery rogi dookoła tego, w kogo teraz celuje sprzęt. */
  private target({ world, state, human, calm, time }: OverlayFrame, unit: number): void {
    const prey = targetOf(state, state.racers[human]!);
    if (!prey) return;
    const head = world.overHead(prey.id);
    if (!head.shown) return;
    const { ctx } = this;
    const size = Math.min(130, Math.max(24, (900 / head.far) * unit)) * (calm ? 1 : 1 + Math.sin(time / 90) * 0.05);
    const y = head.y + size * 0.75;
    const corner = size * 0.32;
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const [cx, cy] = [head.x + (sx * size) / 2, y + (sy * size) / 2];
      ctx.moveTo(cx - sx * corner, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy - sy * corner);
    }
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [color, wide] of [[C.ink, 9], [C.gold, 4]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide * unit;
      ctx.stroke();
    }
  }

  private map({ state, cast, human }: OverlayFrame, unit: number): void {
    const { ctx, box, track } = this;
    const k = (150 * unit) / Math.max(box.w, box.h);
    const left = this.size.width - box.w * k - 26 * unit;
    const top = 60 + 26 * unit;
    const at = (p: { x: number; y: number }) => [left + (p.x - box.x) * k, top + (p.y - box.y) * k] as const;
    ctx.beginPath();
    for (const m of track.marks) ctx.lineTo(...at(m));
    ctx.closePath();
    ctx.lineJoin = 'round';
    for (const [color, wide] of [[C.ink, 11], ['#f7eedf', 5]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide * unit;
      ctx.stroke();
    }
    // Linia mety.
    const [m] = track.marks;
    ctx.beginPath();
    ctx.moveTo(...at({ x: m!.x - m!.ty * 12, y: m!.y + m!.tx * 12 }));
    ctx.lineTo(...at({ x: m!.x + m!.ty * 12, y: m!.y - m!.tx * 12 }));
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4 * unit;
    ctx.stroke();
    const dot = (r: Racer, size: number, color: string) => {
      ctx.beginPath();
      ctx.arc(...at(r), size * unit, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.5 * unit;
      ctx.stroke();
    };
    for (const r of state.racers) if (r.id !== human && r.finishedAt < 0) dot(r, 4.5, GENERALS[cast[r.id]!]!.uniform);
    dot(state.racers[human]!, 7, C.gold);
  }
}

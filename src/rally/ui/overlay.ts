import { GENERALS } from '../../data/generals.ts';
import { C } from '../../ui/palette.ts';
import { LOOK } from '../data/look.ts';
import { atStake, inRace, inSight, isSpun, vehicleOf } from '../sim/race.ts';
import type { Racer, RallyState, Track } from '../sim/types.ts';
import { pointsOf } from './hud.ts';
import type { World } from './world.ts';

/** Tyle milisekund widać na celowniku, że strzał doszedł. */
const HIT_MS = 320;
/** Od tylu niezapisanych punktów widać je nad rywalem. Warto wtedy w niego trafić, bo połowę bierze strzelec. */
const WORTH = 400;

export type OverlayFrame = { world: World; state: RallyState; cast: readonly number[]; human: number; winner: number; time: number; calm: boolean; /** Kursor i punkt pod nim, liczony od pojazdu. Null, gdy gracz nie celuje. */ mouse: { x: number; y: number }; sight: { x: number; y: number } | null };

/** Płaska warstwa nad trasą: celownik i mapka. */
export class Overlay {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly track: Track;
  /** Prostokąt, w którym mieści się cała trasa. */
  private readonly box: { x: number; y: number; w: number; h: number };
  private size = { width: 1, height: 1, ratio: 1 };
  /** Kiedy ostatnio gracz kogoś trafił i czy porządnie. */
  private hitAt = -Infinity;
  private solid = false;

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

  /** Gracz trafił: `solid` to bączek, a bez niego sama kula. */
  hit(time: number, solid: boolean): void {
    if (!solid && this.solid && time - this.hitAt < HIT_MS) return;
    this.hitAt = time;
    this.solid = solid;
  }

  draw(f: OverlayFrame): void {
    const { ctx } = this;
    const { width, height, ratio } = this.size;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const unit = Math.min(1.2, Math.max(0.75, height / 800));
    if (f.human >= 0 && f.winner < 0 && f.state.phase !== 'garage') {
      if (!f.calm) this.wind(f);
      this.stakes(f, unit);
      this.map(f, unit);
      this.reticle(f, unit);
    }
  }

  /** Ile rywale mają do stracenia. */
  private stakes({ state, world, human }: OverlayFrame, unit: number): void {
    const { ctx } = this;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    for (const r of state.racers) {
      const points = atStake(r);
      if (r.id === human || points < WORTH) continue;
      const spot = world.overHead(r.id);
      if (!spot.shown || spot.far > 48) continue;
      const size = Math.max(14, 25 - spot.far * 0.22) * unit;
      ctx.font = `900 ${size}px Rubik, system-ui, sans-serif`;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = size * 0.3;
      ctx.strokeText(pointsOf(points), spot.x, spot.y - 4);
      ctx.fillStyle = LOOK.combo[r.mult - 1]!;
      ctx.fillText(pointsOf(points), spot.x, spot.y - 4);
    }
  }

  /** Pęd na brzegach ekranu: po haku mocny, w tunelu za kimś słabszy. */
  private wind({ world, time }: OverlayFrame): void {
    if (world.rush < 0.05) return;
    const { ctx } = this;
    const { width, height } = this.size;
    const reach = Math.hypot(width, height) / 2;
    ctx.beginPath();
    for (let i = 0; i < 22; i++) {
      const a = i * 2.399 + Math.floor(time / 60 + i * 0.37) * 1.7;
      const from = 0.7 + ((i * 7) % 5) * 0.05;
      const [c, s] = [Math.cos(a) * reach, Math.sin(a) * reach];
      ctx.moveTo(width / 2 + c * from, height / 2 + s * from);
      ctx.lineTo(width / 2 + c * (from + 0.16), height / 2 + s * (from + 0.16));
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgb(255 250 235 / ${0.34 * world.rush})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  /** Celownik pod kursorem. Pierścień wypełnia się, gdy sprzęt się ładuje, a pełny jest złoty. */
  private reticle({ state, human, mouse, sight, time }: OverlayFrame, unit: number): void {
    if (!sight) return;
    const { ctx } = this;
    const me = state.racers[human]!;
    const ready = me.charge >= 1 && !isSpun(state, me);
    const far = Math.hypot(sight.x, sight.y) || 1;
    // Kula leci od razu, więc od razu wiadomo, czy trafi. Reszta sprzętu wymaga wyprzedzenia i tego celownik nie zdradza.
    const sure = inRace(me) && vehicleOf(me).gadget === 'gun' && inSight(state, me, sight.x / far, sight.y / far).victim;
    const color = sure ? '#ff5a4a' : ready || me.left > 0 ? C.gold : '#cfc6da';
    const r = 17 * unit;
    ctx.lineCap = 'butt';
    const ring = (from: number, to: number, style: string, wide: number) => {
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, r, from, to);
      ctx.strokeStyle = style;
      ctx.lineWidth = wide * unit;
      ctx.stroke();
    };
    ring(0, Math.PI * 2, C.ink, 8);
    ring(0, Math.PI * 2, '#6d6379', 3.5);
    const full = me.left > 0 ? 1 : me.charge;
    ring(-Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * full, color, 3.5);
    ctx.beginPath();
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      ctx.moveTo(mouse.x + x * r * 0.62, mouse.y + y * r * 0.62);
      ctx.lineTo(mouse.x + x * r * 1.6, mouse.y + y * r * 1.6);
    }
    for (const [style, wide] of [[C.ink, 7], [color, 3]] as const) {
      ctx.strokeStyle = style;
      ctx.lineWidth = wide * unit;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, 2.6 * unit, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    const age = (time - this.hitAt) / HIT_MS;
    if (age < 0 || age >= 1) return;
    const out = r * (this.solid ? 1.5 + age * 0.7 : 1.2);
    ctx.beginPath();
    for (const [x, y] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
      ctx.moveTo(mouse.x + x * out * 0.55, mouse.y + y * out * 0.55);
      ctx.lineTo(mouse.x + x * out, mouse.y + y * out);
    }
    ctx.lineCap = 'round';
    ctx.globalAlpha = 1 - age * age;
    for (const [style, wide] of [[C.ink, this.solid ? 11 : 7], ['#fff', this.solid ? 5.5 : 3]] as const) {
      ctx.strokeStyle = style;
      ctx.lineWidth = wide * unit;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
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
    const me = state.racers[human]!;
    // Kto siedzi przy dziale, ten widzi też, gdzie są stanowiska.
    if (me.post >= 0) for (const p of track.posts) {
      const [x, y] = at(p);
      ctx.fillStyle = C.ink;
      ctx.fillRect(x - 5 * unit, y - 5 * unit, 10 * unit, 10 * unit);
      ctx.fillStyle = '#b9aecb';
      ctx.fillRect(x - 2.5 * unit, y - 2.5 * unit, 5 * unit, 5 * unit);
    }
    for (const r of state.racers) if (r.id !== human && inRace(r)) dot(r, 4.5, GENERALS[cast[r.id]!]!.uniform);
    // Wrak to krzyżyk, a miejsce, w które zaraz spadnie pocisk z działa, to czerwone kółko.
    ctx.beginPath();
    for (const r of state.racers) {
      if (r.wreckedAt < 0) continue;
      const [x, y] = at({ x: r.wreckX, y: r.wreckY });
      for (const s of [-1, 1]) {
        ctx.moveTo(x - 4 * unit, y - 4 * unit * s);
        ctx.lineTo(x + 4 * unit, y + 4 * unit * s);
      }
    }
    for (const [color, wide] of [[C.ink, 6], ['#b9aecb', 2.5]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide * unit;
      ctx.stroke();
    }
    ctx.strokeStyle = '#ff2f3f';
    ctx.lineWidth = 3 * unit;
    for (const s of state.shells) {
      if (s.kind !== 'mortar') continue;
      const left = (s.until - state.tick) / 60;
      ctx.beginPath();
      ctx.arc(...at({ x: s.x + s.hx * s.speed * left, y: s.y + s.hy * s.speed * left }), 7 * unit, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (me.wreckedAt < 0 || me.post >= 0) dot(me, 7, C.gold);
  }
}

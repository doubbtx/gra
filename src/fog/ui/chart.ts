import { LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { aimOf, far, isUp, nearestSpot, nextTo, towards, whereAt } from '../sim/fog.ts';
import type { FogState, Point, Shot } from '../sim/types.ts';
import type { Ears } from './ears.ts';
import { cells, TEXTS } from '../data/texts.ts';

const INK = '#3a2f26';
const TAU = Math.PI * 2;
/** Klawisze i strony mapy, w które pchają. */
export const WAYS = [['W', 0, -1], ['D', 1, 0], ['S', 0, 1], ['A', -1, 0]] as const;
/** Dokąd zaprowadzi każdy z czterech klawiszy. */
export function keySpots(state: FogState, human: number): { key: string; spot: number }[] {
  const me = state.players[human]!;
  if (!isUp(me) || me.to >= 0) return [];
  const near = nextTo(state.spots, me.from);
  const seen = new Set<number>();
  return WAYS.flatMap(([key, x, y]) => {
    const spot = towards(state.spots, me, near, x, y);
    if (spot < 0 || seen.has(spot)) return [];
    seen.add(spot);
    return [{ key, spot }];
  });
}

/** Mapa w kratkę na papierze. Ta sama rysuje się przy dziale i w odtajnionych aktach. */
export class Chart {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private base: HTMLCanvasElement | null = null;
  private baseKey = '';
  /** Piksele płótna na kratkę i margines na litery. */
  private cell = 1;
  private edge = 1;
  private scale = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  /** Dopasowuje płótno do szerokości w pikselach strony i rysuje papier. */
  private paper(state: FogState, width: number): void {
    const { w, h } = state;
    this.scale = Math.min(2, devicePixelRatio || 1);
    const edge = width > 700 ? 28 : 17;
    const cell = (width - edge * 1.5) / w;
    const key = [width, this.scale, w, h, state.spots[0]!.x, state.spots[1]!.y].join();
    [this.edge, this.cell] = [edge, cell];
    if (key !== this.baseKey) {
      this.baseKey = key;
      const height = Math.round(h * cell + edge * 1.5);
      Object.assign(this.canvas, { width: Math.round(width * this.scale), height: Math.round(height * this.scale) });
      Object.assign(this.canvas.style, { width: `${width}px`, height: `${height}px` });
      this.base = document.createElement('canvas');
      Object.assign(this.base, { width: this.canvas.width, height: this.canvas.height });
      this.sheet(this.base.getContext('2d')!, state, width, height);
    }
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.drawImage(this.base!, 0, 0);
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    Object.assign(this.ctx, { lineCap: 'round', lineJoin: 'round', globalAlpha: 1 });
  }

  private x(x: number): number {
    return this.edge + x * this.cell;
  }
  private y(y: number): number {
    return this.edge + y * this.cell;
  }

  private sheet(c: CanvasRenderingContext2D, state: FogState, width: number, height: number): void {
    const { w, h, spots, marks } = state;
    const { cell, edge } = this;
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    c.fillStyle = LOOK.paper;
    c.fillRect(0, 0, width, height);
    // Zagięcia papieru i poziomice.
    for (let i = 1; i < 4; i++) {
      c.fillStyle = i % 2 ? '#00000010' : '#ffffff26';
      c.fillRect((width * i) / 4, 0, width / 4, height);
    }
    c.strokeStyle = '#a8935e66';
    c.lineWidth = 1;
    for (let k = 0; k < 7; k++) {
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const [x, y] = [(i / 40) * w, ((k + 0.5) / 7) * h + Math.sin(i * 0.27 + k * 1.7 + state.spots[0]!.x) * 0.34];
        i ? c.lineTo(this.x(x), this.y(y)) : c.moveTo(this.x(x), this.y(y));
      }
      c.stroke();
    }
    c.strokeStyle = '#7d6a4466';
    c.beginPath();
    for (let x = 0; x <= w; x++) (c.moveTo(this.x(x), this.y(0)), c.lineTo(this.x(x), this.y(h)));
    for (let y = 0; y <= h; y++) (c.moveTo(this.x(0), this.y(y)), c.lineTo(this.x(w), this.y(y)));
    c.stroke();
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.strokeRect(this.x(0), this.y(0), w * cell, h * cell);
    c.fillStyle = INK;
    c.font = `700 ${Math.round(edge * 0.72)}px Rubik, system-ui, sans-serif`;
    Object.assign(c, { textAlign: 'center', textBaseline: 'middle' });
    for (let x = 0; x < w; x++) c.fillText('ABCDEFGHIJKLMNOP'[x]!, this.x(x + 0.5), edge * 0.54);
    for (let y = 0; y < h; y++) c.fillText(String(y + 1), edge * 0.5, this.y(y + 0.5));
    const s = Math.min(1.5, cell / 30);
    for (const { x, y, kind } of marks) {
      c.save();
      c.translate(this.x(x), this.y(y));
      c.scale(s, s);
      if (kind === 'trees') for (const [a, b] of [[-6, 3], [5, 4], [0, -5]] as const) this.dot(c, a, b, 5, '#7f9a55', '#4f6a35');
      if (kind === 'pond') {
        c.beginPath();
        c.ellipse(0, 0, 13, 8, 0.2, 0, TAU);
        Object.assign(c, { fillStyle: '#8fb9c9', strokeStyle: '#4f7f95', lineWidth: 1.5 });
        c.fill();
        c.stroke();
      }
      if (kind === 'house') this.block(c, -7, -5, 14, 10, '#b5482f');
      if (kind === 'church') {
        this.block(c, -6, -3, 12, 9, '#b5482f');
        this.lines(c, [[0, -3, 0, -14], [-4, -10, 4, -10]], 2.4);
      }
      if (kind === 'mill') {
        this.dot(c, 0, 0, 4, '#8b5a30', INK);
        this.lines(c, [[-9, -9, 9, 9], [-9, 9, 9, -9]], 2.2);
      }
      c.restore();
    }
    for (const spot of spots) this.nest(c, spot, s);
  }

  /** Worki stanowiska: podkowa otwarta na południe. */
  private nest(c: CanvasRenderingContext2D, { x, y }: Point, s: number): void {
    c.beginPath();
    c.arc(this.x(x), this.y(y), 4.6 * s, Math.PI * 0.85, Math.PI * 2.15);
    Object.assign(c, { strokeStyle: '#6d5330', lineWidth: 2.4 * s });
    c.stroke();
  }
  private dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, line = INK, wide = 1.4): void {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    Object.assign(c, { fillStyle: fill, strokeStyle: line, lineWidth: wide });
    c.fill();
    c.stroke();
  }
  private block(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string): void {
    Object.assign(c, { fillStyle: fill, strokeStyle: INK, lineWidth: 1.4 });
    c.fillRect(x, y, w, h);
    c.strokeRect(x, y, w, h);
  }
  private lines(c: CanvasRenderingContext2D, list: readonly (readonly [number, number, number, number])[], wide: number, color: string = INK): void {
    Object.assign(c, { strokeStyle: color, lineWidth: wide });
    c.beginPath();
    for (const [a, b, x, y] of list) (c.moveTo(a, b), c.lineTo(x, y));
    c.stroke();
  }
  private label(text: string, x: number, y: number, size: number, color: string, back: string = LOOK.paper): void {
    const c = this.ctx;
    Object.assign(c, { font: `800 ${size}px Rubik, system-ui, sans-serif`, textAlign: 'center', textBaseline: 'middle', strokeStyle: back, lineWidth: size * 0.34, fillStyle: color });
    c.strokeText(text, x, y);
    c.fillText(text, x, y);
  }

  /** Mapa przy dziale: własne działo, lufa z podziałką, błyski i to, dokąd da się pchnąć. */
  live(state: FogState, human: number, ears: Ears, want: Point, width: number, time: number): void {
    this.paper(state, width);
    const c = this.ctx;
    const { cell } = this;
    const { tick, w, h } = state;
    const me = state.players[human]!;
    const X = (p: Point) => this.x(p.x);
    const Y = (p: Point) => this.y(p.y);
    c.save();
    c.beginPath();
    c.rect(this.x(0), this.y(0), w * cell, h * cell);
    c.clip();
    for (const creak of ears.creaks) {
      c.globalAlpha = 0.5 * (1 - (tick - creak.at) / 100);
      c.beginPath();
      c.arc(X(creak), Y(creak), cell * 0.42, 0, TAU);
      c.fillStyle = '#6d5330';
      c.fill();
    }
    // Promień w stronę błysku. Po huku ma kolor i liczbę kratek.
    for (const mark of ears.shown) {
      if (mark.spot) continue;
      const age = mark.heard ? (tick - mark.heard) / 300 : 0;
      c.globalAlpha = mark.heard ? 1 - age * 0.75 : 0.5;
      const long = w + h;
      c.setLineDash(mark.heard ? [] : [4, 5]);
      this.lines(c, [[X(mark.from), Y(mark.from), this.x(mark.from.x + mark.way.x * long), this.y(mark.from.y + mark.way.y * long)]], mark.heard ? 2.6 : 1.6, mark.heard ? LOOK.red : INK);
      c.setLineDash([]);
    }
    c.globalAlpha = 1;
    if (isUp(me) && state.phase !== 'files') {
      const aim = aimOf(state, me);
      const k = far(aim, me) || 1;
      const goal = { x: me.x + want.x, y: me.y + want.y };
      if (far(goal, aim) > 0.12) {
        c.globalAlpha = 0.55;
        c.beginPath();
        c.arc(X(goal), Y(goal), cell * 0.16, 0, TAU);
        Object.assign(c, { strokeStyle: INK, lineWidth: 2 });
        c.stroke();
        c.globalAlpha = 1;
      }
      this.lines(c, [[X(me), Y(me), X(aim), Y(aim)]], 3, INK);
      // Podziałka co kratkę, od własnego działa.
      for (let i = 1; i <= k; i++) {
        const [x, y] = [X(me) + (X(aim) - X(me)) * (i / k), Y(me) + (Y(aim) - Y(me)) * (i / k)];
        this.lines(c, [[x - me.dy * 4, y + me.dx * 4, x + me.dy * 4, y - me.dx * 4]], 2.2, INK);
      }
      c.beginPath();
      c.arc(X(aim), Y(aim), cell * RULES.blast.kill, 0, TAU);
      Object.assign(c, { fillStyle: me.load ? '#00000018' : '#ffbf3a88', strokeStyle: INK, lineWidth: 2 });
      c.fill();
      c.stroke();
      this.lines(c, [[X(aim) - 5, Y(aim), X(aim) + 5, Y(aim)], [X(aim), Y(aim) - 5, X(aim), Y(aim) + 5]], 2);
    }
    for (const shot of state.shots) {
      if (shot.by !== human || tick - shot.land > 9 * 60) continue;
      c.globalAlpha = Math.max(0, 1 - (tick - shot.land) / 540) * 0.8;
      const [x, y] = [this.x(shot.toX), this.y(shot.toY)];
      this.lines(c, [[x - 4, y - 4, x + 4, y + 4], [x - 4, y + 4, x + 4, y - 4]], 2.4, '#6d5330');
    }
    c.globalAlpha = 1;
    for (const f of state.flights) {
      if (f.by !== human) continue;
      const k = (tick - f.at) / (f.land - f.at);
      this.dot(c, this.x(f.x + (f.toX - f.x) * k), this.y(f.y + (f.toY - f.y) * k), 3.4, f.what === 'shell' ? INK : LOOK.red);
    }
    c.restore();
    for (const mark of ears.shown) {
      if (!mark.heard) continue;
      const fresh = tick - mark.heard < 40;
      c.globalAlpha = 1 - ((tick - mark.heard) / 300) * 0.6;
      if (mark.spot) this.label(TEXTS.apsik, X(mark.spot), Math.max(this.y(0.2), Y(mark.spot) - 11), 13, LOOK.red);
      else {
        // Liczba stoi na brzegu mapy, a nie w miejscu błysku: to trzeba odmierzyć samemu.
        const { from, way } = mark;
        const out = Math.min(way.x > 0 ? (w - from.x) / way.x : way.x < 0 ? -from.x / way.x : 99, way.y > 0 ? (h - from.y) / way.y : way.y < 0 ? -from.y / way.y : 99);
        this.label(cells(mark.d), this.x(from.x + way.x * (out - 0.32)), this.y(from.y + way.y * (out - 0.32)), fresh ? 18 : 14, LOOK.red);
      }
    }
    c.globalAlpha = 1;
    if (!isUp(me) || state.phase === 'files') return;
    const load = me.load > 0;
    for (const { key, spot } of keySpots(state, human)) {
      const at = state.spots[spot]!;
      c.globalAlpha = load ? 0.45 : 1;
      this.dot(c, X(at), Y(at), 8.5, LOOK.gold, INK, 2);
      Object.assign(c, { fillStyle: INK, font: '800 11px Rubik, system-ui, sans-serif', textAlign: 'center', textBaseline: 'middle' });
      c.fillText(key, X(at), Y(at) + 0.5);
    }
    c.globalAlpha = 1;
    if (me.to >= 0) this.lines(c, [[X(me), Y(me), X(state.spots[me.to]!), Y(state.spots[me.to]!)]], 2, LOOK.gold);
    if (me.crackers && state.phase === 'fight') {
      const long = Math.min(me.reach, RULES.cracker.reach);
      const spot = state.spots[nearestSpot(state.spots, { x: me.x + me.dx * long, y: me.y + me.dy * long }, me.to < 0 ? me.from : -1)]!;
      this.star(X(spot), Y(spot), 7, '#ffffff00', LOOK.red);
    }
    // Własne działo pulsuje na początku, żeby było wiadomo, gdzie się stoi.
    const pulse = state.phase === 'ready' ? 3 + Math.sin(time / 130) * 3 : 0;
    this.dot(c, X(me), Y(me), 7.5 + pulse, LOOK.red, LOOK.white, 3);
  }

  private star(x: number, y: number, r: number, fill: string, line: string): void {
    const c = this.ctx;
    c.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const k = i % 2 ? r * 0.5 : r;
      c.lineTo(x + Math.sin(a) * k, y + Math.cos(a) * k);
    }
    c.closePath();
    Object.assign(c, { fillStyle: fill, strokeStyle: line, lineWidth: 2 });
    c.fill();
    c.stroke();
  }

  /** Cała walka jeszcze raz, z pociskami i twarzami. `at` to tick walki, który właśnie się powtarza. */
  files(state: FogState, human: number, at: number, colors: readonly string[], heads: readonly (HTMLImageElement | undefined)[], width: number): void {
    this.paper(state, width);
    const c = this.ctx;
    const s = Math.min(1.5, this.cell / 46);
    for (const lure of state.lures) {
      const age = at - lure.at;
      if (age < 0 || age > 420) continue;
      c.globalAlpha = 1 - age / 420;
      this.star(this.x(lure.x), this.y(lure.y), 15 * s, colors[lure.by]!, INK);
    }
    for (const shot of state.shots) this.arc(shot, at, colors[shot.by]!, shot.by === human || shot.on === human, s);
    c.globalAlpha = 1;
    const size = 19 * s;
    state.players.forEach((_, id) => {
      const spot = whereAt(state, id, at);
      if (!spot) return;
      const [x, y] = [this.x(spot.x), this.y(spot.y)];
      this.dot(c, x, y, size, colors[id]!, id === human ? LOOK.gold : INK, id === human ? 5 : 3);
      const head = heads[id];
      if (!head?.complete || !head.naturalWidth) return;
      const tall = size * 2.5;
      c.drawImage(head, x - (tall * head.naturalWidth) / head.naturalHeight / 2, y - tall * 0.58, (tall * head.naturalWidth) / head.naturalHeight, tall);
    });
    for (const shot of state.shots) {
      const age = at - shot.land;
      if (shot.on < 0 || age < 0 || age > 420) continue;
      const grow = 1 + Math.max(0, 1 - age / 50) * 0.9;
      const [x, y, r] = [this.x(shot.onX), this.y(shot.onY), 17 * s * grow];
      c.globalAlpha = Math.min(1, (420 - age) / 120);
      this.lines(c, [[x - r, y - r, x + r, y + r], [x - r, y + r, x + r, y - r]], 9 * s, LOOK.white);
      this.lines(c, [[x - r, y - r, x + r, y + r], [x - r, y + r, x + r, y - r]], 5.5 * s, LOOK.red);
    }
    c.globalAlpha = 1;
  }

  /** Łuk pocisku od działa do miejsca upadku. */
  private arc(shot: Shot, at: number, color: string, mine: boolean, s: number): void {
    if (at < shot.at) return;
    const hit = shot.on >= 0;
    const stay = hit ? 540 : 200;
    const age = at - shot.land;
    if (age > stay) return;
    const c = this.ctx;
    const [x0, y0, x1, y1] = [this.x(shot.x), this.y(shot.y), this.x(shot.toX), this.y(shot.toY)];
    const long = Math.hypot(x1 - x0, y1 - y0);
    const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2 - long * 0.28];
    const part = Math.min(1, (at - shot.at) / (shot.land - shot.at));
    const point = (k: number) => [(1 - k) * (1 - k) * x0 + 2 * k * (1 - k) * mx + k * k * x1, (1 - k) * (1 - k) * y0 + 2 * k * (1 - k) * my + k * k * y1] as const;
    c.globalAlpha = age > 0 ? Math.min(1, (stay - age) / (stay * 0.5)) * (hit ? 1 : 0.55) : 1;
    for (const [wide, paint] of [[(mine ? 7.5 : 5) * s, mine ? INK : '#3a2f2666'], [(mine ? 4.5 : 3) * s, color]] as const) {
      c.beginPath();
      c.moveTo(x0, y0);
      for (let i = 1; i <= 16; i++) c.lineTo(...point((i / 16) * part));
      Object.assign(c, { strokeStyle: paint, lineWidth: wide });
      c.stroke();
    }
    if (age < 0) this.dot(c, ...point(part), 5 * s, INK);
    else if (age < 70) {
      c.beginPath();
      c.arc(x1, y1, (6 + age * 0.4) * s, 0, TAU);
      Object.assign(c, { strokeStyle: hit ? LOOK.red : '#6d5330', lineWidth: 4 * s * (1 - age / 70) + 0.5 });
      c.stroke();
    }
  }
}

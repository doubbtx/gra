import { GENERALS } from '../../data/generals.ts';
import { C } from '../../ui/palette.ts';
import { LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { atStake, inRace, inSight, isSpun, vehicleOf, WEAPON } from '../sim/race.ts';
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
  private track!: Track;
  /** Prostokąt, w którym mieści się cała trasa. */
  private box!: { x: number; y: number; w: number; h: number };
  private size = { width: 1, height: 1, ratio: 1 };
  /** Kiedy ostatnio gracz kogoś trafił i czy porządnie. */
  private hitAt = -Infinity;
  private solid = false;

  constructor(canvas: HTMLCanvasElement, track: Track) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.lay(track);
  }

  /** Mapka innej trasy. */
  lay(track: Track): void {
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

  /** Gracz trafił: `solid` to mocne trafienie, a bez niego sama kula. */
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
      if (this.track.end) this.leaps(f, unit);
      this.repair(f, unit);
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

  /** Po skoku na mecie nad pojazdem wisi jego długość. */
  private leaps({ state, world }: OverlayFrame, unit: number): void {
    const { ctx, track } = this;
    for (const r of state.racers) {
      if (r.flown <= 0 || r.travel > track.goal + 125) continue;
      const spot = world.overHead(r.id);
      if (!spot.shown || spot.far > 130) continue;
      const size = Math.max(17, 32 - spot.far * 0.2) * unit;
      ctx.font = `900 ${size}px Rubik, system-ui, sans-serif`;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = size * 0.3;
      ctx.strokeText(`${Math.round(r.flown)} m`, spot.x, spot.y - 6);
      ctx.fillStyle = C.gold;
      ctx.fillText(`${Math.round(r.flown)} m`, spot.x, spot.y - 6);
    }
  }

  /** Komu coś odpadło, temu znak nad najbliższym punktem naprawy pokazuje, gdzie zjechać. */
  private repair({ state, world, human, time, calm }: OverlayFrame, unit: number): void {
    const me = state.racers[human]!;
    if (!inRace(me) || me.part < 0) return;
    const { ctx, track } = this;
    const ahead = (meters: number) => (((meters - me.travel) % track.length) + track.length) % track.length;
    const pit = track.pits.reduce((a, b) => (ahead(b.meters) < ahead(a.meters) ? b : a));
    const spot = world.above(pit.x, pit.y, 5.6);
    if (!spot.shown || ahead(pit.meters) > 170) return;
    const size = Math.max(15, 30 - spot.far * 0.1) * unit;
    const y = spot.y - size * 1.6 - (calm ? 0 : Math.abs(Math.sin(time / 260)) * size * 0.35);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(spot.x - size * 0.55, y + size * 0.7);
    ctx.lineTo(spot.x, y + size * 1.6);
    ctx.lineTo(spot.x + size * 0.55, y + size * 0.7);
    ctx.closePath();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = size * 0.34;
    ctx.stroke();
    ctx.fillStyle = C.gold;
    ctx.fill();
    this.nut(spot.x, y, size, C.gold, size * 0.17);
  }

  /** Nakrętka: znak punktu naprawy. */
  private nut(x: number, y: number, size: number, color: string, line: number): void {
    const { ctx } = this;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) ctx.lineTo(x + Math.cos((i / 6) * Math.PI * 2) * size, y + Math.sin((i / 6) * Math.PI * 2) * size);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = line;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, size * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = C.ink;
    ctx.fill();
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
    const { victim: sure, part } = inRace(me) && vehicleOf(me).gadget === 'gun' ? inSight(state, me, sight.x / far, sight.y / far, far) : { victim: null, part: -1 };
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
    // W co trafia seria i ile kul jeszcze brakuje, żeby to odpadło. Naraz psuje się jedna rzecz.
    if (sure && sure.part < 0 && !vehicleOf(sure).armour) this.target(mouse.x + r * 2.5, mouse.y - r * 1.7, 15 * unit, part === WEAPON, sure.chips[part]! / RULES.gun.chips);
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

  /** Znak koła albo broni. Pierścień wypełnia się z każdą kulą. */
  private target(x: number, y: number, r: number, weapon: boolean, done: number): void {
    const { ctx } = this;
    const disc = (radius: number, color: string) => {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    };
    disc(r * 1.28, C.ink);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.06, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, done));
    ctx.strokeStyle = '#ff5a4a';
    ctx.lineWidth = r * 0.3;
    ctx.lineCap = 'butt';
    ctx.stroke();
    if (!weapon) {
      disc(r * 0.72, '#f7eedf');
      disc(r * 0.4, C.ink);
      disc(r * 0.17, '#f7eedf');
      return;
    }
    // Karabin z profilu: lufa, komora, kolba i magazynek.
    ctx.fillStyle = '#f7eedf';
    for (const [left, top, wide, high] of [[-0.1, -0.24, 0.86, 0.16], [-0.42, -0.32, 0.56, 0.36], [-0.76, -0.2, 0.36, 0.44], [-0.16, 0.02, 0.2, 0.42]] as const) ctx.fillRect(x + left * r, y + top * r, wide * r, high * r);
  }

  private map({ state, cast, human, time }: OverlayFrame, unit: number): void {
    const { ctx, box, track } = this;
    // Zjazd jest długi i wąski, więc jego mapka ciągnie się w dół ekranu.
    const k = ((track.end ? 270 : 150) * unit) / Math.max(box.w, box.h);
    const left = this.size.width - box.w * k - 26 * unit;
    const top = 60 + 26 * unit;
    const at = (p: { x: number; y: number }) => [left + (p.x - box.x) * k, top + (p.y - box.y) * k] as const;
    ctx.beginPath();
    // Na trasie bez okrążeń lista punktów zaczyna się od linii startu, a jej koniec to droga przed nią.
    const first = track.end ? Math.round(track.end / track.step) : 0;
    for (const m of [...track.marks.slice(first), ...track.marks.slice(0, first)]) ctx.lineTo(...at(m));
    if (!track.end) ctx.closePath();
    ctx.lineJoin = 'round';
    for (const [color, wide] of [[C.ink, track.end ? 9 : 11], ['#f7eedf', track.end ? 4 : 5]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide * unit;
      ctx.stroke();
    }
    // Linia mety.
    const m = track.marks[track.end ? Math.round(track.goal / track.step) : 0];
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
    // Punkt naprawy to nakrętka. Złota i większa, gdy jest co naprawiać.
    const broken = inRace(me) && me.part >= 0;
    for (const p of track.pits) {
      const [x, y] = at(p);
      const size = (broken ? 8 + Math.sin(time / 180) * 1.2 : 5) * unit;
      this.nut(x, y, size, broken ? C.gold : '#b9aecb', 2.5 * unit);
    }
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

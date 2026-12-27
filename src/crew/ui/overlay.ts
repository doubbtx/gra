import { GENERALS } from '../../data/generals.ts';
import { LOOK, PAINTS } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { groundOf, isDown, isLoaded, keysOf, leaderOf, seatOf } from '../sim/crew.ts';
import { flightTo, type Garden } from '../sim/garden.ts';
import type { CrewState } from '../sim/types.ts';
import type { World } from './world.ts';

export type Popup = { text: string; x: number; y: number; high: number; since: number; mine: boolean };
/** Skąd przyszło trafienie w nasz czołg. */
export type Hurt = { x: number; y: number; since: number };
export const POPUP_MS = 1100;
export const HURT_MS = 1300;
const INK = '#241f2b';
const PAPER = '#f7eedf';
const FONT = 'Rubik, system-ui, sans-serif';

export type View = { world: World; state: CrewState; human: number; cast: readonly number[]; /** Kiedy ostatnio pocisk spadł na podłogę. */ dropped: number; popups: readonly Popup[]; hurts: readonly Hurt[]; time: number };

const sees = (state: CrewState, from: number, to: number): boolean => {
  const [a, b] = [state.tanks[from]!, state.tanks[to]!];
  return flightTo(groundOf(state), a.x, a.y, b.x, b.y, 2.5) === 1;
};

/** Rysunki na szybie: podpisy czołgów, celownik, mapka i skąd padł strzał. */
export class Overlay {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private size = { width: 1, height: 1, ratio: 1 };
  private chart: { garden: Garden; image: HTMLCanvasElement } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height, ratio };
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
  }

  private text(text: string, x: number, y: number, size: number, color: string, weight = 800, align: CanvasTextAlign = 'center'): void {
    const { ctx } = this;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.28;
    ctx.strokeStyle = INK;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  draw(v: View | null): void {
    const { ctx, size } = this;
    ctx.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    if (!v) return;
    const seat = seatOf(v.state, v.human);
    this.names(v, seat.tank);
    for (const p of v.popups) {
      const t = (v.time - p.since) / POPUP_MS;
      const at = v.world.project(p.x, p.high + t * 1.6, p.y);
      if (!at.shown || t >= 1) continue;
      ctx.globalAlpha = Math.min(1, (1 - t) * 3);
      this.text(p.text, at.x, at.y, p.mine ? 34 : 19, p.mine ? LOOK.gold : PAPER, 900);
      ctx.globalAlpha = 1;
    }
    if (v.state.phase === 'play') {
      this.hurts(v, seat.tank);
      if (seat.role === 'gunner' && !isDown(v.state, v.state.tanks[seat.tank]!)) this.sight(v, seat.tank);
      if (seat.role === 'driver' && !isDown(v.state, v.state.tanks[seat.tank]!)) this.levers(v, seat.tank);
    }
    // Mapkę ma tylko kierowca. Działonowy musi pytać, gdzie kto jest.
    if (seat.role === 'driver' && v.state.phase !== 'seats') this.map(v, seat.tank);
  }

  /** Kto siedzi w którym czołgu i ile ma blach. */
  private names({ world, state, cast }: View, mine: number): void {
    const { ctx } = this;
    const leader = leaderOf(state);
    state.tanks.forEach((tank, i) => {
      if (isDown(state, tank) || (i === mine && state.phase !== 'seats')) return;
      const at = world.tank(i, 4.1);
      // Kto stoi za altanką, tego nie widać, więc podpis też by go zdradzał.
      if (!at.shown || (i !== mine && !sees(state, mine, i))) return;
      const names = state.roster[state.round]![i]!.map((who) => (who < cast.length ? GENERALS[cast[who]!]!.name : TEXTS.recruit)).join(' + ');
      this.text(names, at.x, at.y, 15, i === leader ? LOOK.gold : PAPER, 700);
      const w = 15;
      const from = at.x - ((RULES.tank.health - 1) * w) / 2;
      for (let k = 0; k < RULES.tank.health; k++) {
        ctx.fillStyle = INK;
        ctx.fillRect(from + k * w - 7, at.y + 11, 14, 8);
        ctx.fillStyle = k < tank.health ? PAINTS[i]!.dot : '#6d6675';
        ctx.fillRect(from + k * w - 5, at.y + 13, 10, 4);
      }
    });
  }

  /**
   * Celownik jest tam, gdzie naprawdę patrzy lufa, razem z bujaniem, a nie tam, gdzie mysz. Mysz to kropka na środku.
   * Kreski pod krzyżem pokazują, jak nisko będzie pocisk po 16, 24, 32 i 40 metrach. Bez liczb: odległość ocenia się na oko.
   */
  private sight(v: View, mine: number): void {
    const { ctx, size } = this;
    const { world, state, dropped, time } = v;
    const tank = state.tanks[mine]!;
    const ready = isLoaded(state, mine);
    const color = ready ? LOOK.gold : PAPER;
    const line = (points: readonly (readonly [number, number])[], width = 3) => {
      for (const [w, c] of [[width + 4, INK], [width, color]] as const) {
        ctx.lineCap = 'round';
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.beginPath();
        points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
    };
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(size.width / 2, size.height / 2, 4.5, 0, 7);
    ctx.fill();
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.arc(size.width / 2, size.height / 2, 2.5, 0, 7);
    ctx.fill();
    const at = world.cross(state, mine);
    if (at.shown) {
      const { x, y } = at;
      line([[x - 34, y], [x - 12, y]]);
      line([[x + 12, y], [x + 34, y]]);
      line([[x, y - 26], [x, y - 10]]);
      let from: readonly [number, number] = [x, y + 8];
      for (const [i, far] of [16, 24, 32, 40].entries()) {
        const spot = world.path(state, mine, far);
        if (!spot.shown) continue;
        // Im dalej, tym krótsza kreska.
        const half = 26 - i * 5;
        line([from, [spot.x, spot.y]], 2);
        line([[spot.x - half, spot.y], [spot.x + half, spot.y]], 3.5);
        from = [spot.x, spot.y];
      }
    }
    if (!ready && tank.ammo) this.loading(v, mine, Math.max(0, 1 - (time - dropped) / 450));
  }

  /** Klawisze do załadowania działa. Wciśnięte są złote, a po pomyłce rząd się trzęsie. */
  private loading({ state, time }: View, mine: number, wrong: number): void {
    const { ctx, size } = this;
    const { step, keyAt } = state.tanks[mine]!;
    const keys = keysOf(state, mine);
    const side = Math.min(64, size.height * 0.09);
    const gap = side * 1.2;
    const y = size.height * 0.77;
    const from = size.width / 2 - ((keys.length - 1) * gap) / 2 + Math.sin(time / 18) * wrong * 12;
    keys.forEach((key, i) => {
      const x = from + i * gap;
      const now = i === step && state.tick >= keyAt;
      const big = side * (now ? 1.12 : 1);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.roundRect(x - big / 2 - 4, y - big / 2 - 4, big + 8, big + 14, 14);
      ctx.fill();
      ctx.fillStyle = wrong > 0 ? '#ff6a5a' : i < step ? LOOK.gold : now ? PAPER : '#a59db0';
      ctx.beginPath();
      ctx.roundRect(x - big / 2, y - big / 2, big, big, 11);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = `900 ${big * 0.62}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(TEXTS.keycaps[key]!, x, y + big * 0.04);
    });
  }

  /** Dźwignie kierowcy, zryw i lampka, że działo jest nabite. */
  private levers({ state }: View, mine: number): void {
    const { ctx, size } = this;
    const tank = state.tanks[mine]!;
    const high = Math.min(92, size.height * 0.13);
    const base = size.height - 58;
    const lever = (x: number, speed: number, label: string) => {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.roundRect(x - 15, base - high - 6, 30, high + 12, 12);
      ctx.fill();
      ctx.fillStyle = '#5b5268';
      ctx.fillRect(x - 3, base - high + 4, 6, high - 8);
      const part = Math.max(-1, Math.min(1, speed / (speed < 0 ? RULES.tank.back : RULES.tank.forward)));
      const y = base - high / 2 - (part * (high - 24)) / 2;
      ctx.fillStyle = part > 0.05 ? LOOK.gold : part < -0.05 ? '#ff8a6a' : PAPER;
      ctx.beginPath();
      ctx.roundRect(x - 20, y - 8, 40, 16, 7);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.stroke();
      this.text(label, x, base + 22, 15, PAPER, 700);
    };
    const middle = size.width / 2;
    lever(middle - 108, tank.left, TEXTS.levers[0]);
    lever(middle + 108, tank.right, TEXTS.levers[1]);
    const part = Math.max(0, Math.min(1, 1 - (tank.boostAt - state.tick) / RULES.boost.readyTicks));
    const [w, h, x, y] = [130, 12, middle - 65, base - 8];
    ctx.fillStyle = INK;
    ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
    ctx.fillStyle = part >= 1 ? LOOK.gold : '#8f86a0';
    ctx.fillRect(x, y, w * part, h);
    const ready = isLoaded(state, mine);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(middle, base - 54, 15, 0, 7);
    ctx.fill();
    ctx.fillStyle = ready ? '#7be05a' : tank.ammo ? '#5b5268' : '#ff5148';
    ctx.beginPath();
    ctx.arc(middle, base - 54, 10, 0, 7);
    ctx.fill();
    this.text(ready ? TEXTS.loaded : tank.ammo ? TEXTS.loading : TEXTS.noShells, middle, base - 26, 16, ready ? '#b9f59f' : PAPER, 700);
  }

  private hurts({ world, state, hurts, time }: View, mine: number): void {
    const { ctx, size } = this;
    const me = state.tanks[mine]!;
    for (const h of hurts) {
      const t = (time - h.since) / HURT_MS;
      if (t >= 1) continue;
      const a = Math.atan2(h.y - me.y, h.x - me.x) - world.heading - Math.PI / 2;
      const r = Math.min(size.width, size.height) * 0.3;
      ctx.globalAlpha = 1 - t;
      ctx.lineCap = 'butt';
      for (const [w, c] of [[24, INK], [16, '#ff4a3d']] as const) {
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.arc(size.width / 2, size.height / 2, r, a - 0.26, a + 0.26);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  private chartOf(garden: Garden): HTMLCanvasElement {
    if (this.chart?.garden === garden) return this.chart.image;
    const scale = 4;
    const image = document.createElement('canvas');
    image.width = garden.width * scale;
    image.height = garden.height * scale;
    const ctx = image.getContext('2d')!;
    ctx.scale(scale, scale);
    ctx.fillStyle = '#cdb98d';
    ctx.fillRect(0, 0, garden.width, garden.height);
    ctx.fillStyle = '#7fa852';
    for (let x = 8; x < garden.width - 8; x += 27) for (let y = 8; y < garden.height - 8; y += 27) ctx.fillRect(x, y, 19, 19);
    for (const s of garden.solids) {
      ctx.fillStyle = s.kind === 'tree' ? '#4b7a35' : '#6a4a3c';
      if ('r' in s) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.kind === 'tree' ? 1.5 : s.r, 0, 7);
        ctx.fill();
      } else ctx.fillRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h);
    }
    this.chart = { garden, image };
    return image;
  }

  /** Mapka w rogu. Północ jest zawsze u góry, a własny czołg ma białą obwódkę i klin tam, dokąd się patrzy. */
  private map({ world, state }: View, mine: number): void {
    const { ctx, size } = this;
    const garden = groundOf(state);
    const wide = Math.min(210, size.width * 0.2, size.height * 0.3);
    const scale = wide / garden.width;
    const high = garden.height * scale;
    const [x, y] = [size.width - wide - 16, size.height - high - 16];
    ctx.fillStyle = INK;
    ctx.fillRect(x - 5, y - 5, wide + 10, high + 10);
    ctx.drawImage(this.chartOf(garden), x, y, wide, high);
    const at = (px: number, py: number) => [x + px * scale, y + py * scale] as const;
    for (const crate of state.crates) {
      if (crate.backAt) continue;
      const spot = garden.crossings[crate.spot]!;
      const [cx, cy] = at(spot.x, spot.y);
      ctx.fillStyle = INK;
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
      ctx.fillStyle = crate.kind === 'ammo' ? '#8fd14f' : '#ff5148';
      ctx.fillRect(cx - 3.5, cy - 3.5, 7, 7);
    }
    const me = state.tanks[mine]!;
    const [mx, my] = at(me.x, me.y);
    ctx.fillStyle = 'rgba(247, 238, 223, 0.4)';
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.arc(mx, my, 34, world.heading - 0.5, world.heading + 0.5);
    ctx.fill();
    state.tanks.forEach((tank, i) => {
      if (isDown(state, tank)) return;
      const [tx, ty] = at(tank.x, tank.y);
      const r = i === mine ? 7.5 : 6.5;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(Math.atan2(tank.dirY, tank.dirX));
      ctx.beginPath();
      ctx.moveTo(r + 2.5, 0);
      ctx.lineTo(-r, r * 0.85);
      ctx.lineTo(-r * 0.5, 0);
      ctx.lineTo(-r, -r * 0.85);
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.lineWidth = i === mine ? 6 : 4;
      ctx.strokeStyle = i === mine ? '#ffffff' : INK;
      ctx.stroke();
      ctx.fillStyle = PAINTS[i]!.dot;
      ctx.fill();
      ctx.restore();
    });
  }
}

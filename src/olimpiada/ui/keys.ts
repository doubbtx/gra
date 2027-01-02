import { type SportKey, WAY } from '../data/rules.ts';
import type { Input } from '../sim/types.ts';

export type Act = 'left' | 'right' | 'up' | 'down' | 'act' | 'lower' | 'higher';
const KEYS: Record<string, Act> = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'act', KeyQ: 'lower', KeyE: 'higher',
};
/** Co jest wciśnięte, do pokazania na ekranie. W pokazie wciska bot. */
export type Pad = { readonly held: Record<Act, boolean>; readonly swinging: boolean; readonly aim: number };
const ACTS: readonly Act[] = ['left', 'right', 'up', 'down', 'act', 'lower', 'higher'];
const TICK_MS = 1000 / 60;
/** Dłuższych przerw między naciśnięciami nie trzeba już odtwarzać. */
const ENOUGH = 6;
const MEMORY_MS = 160;
/** Kółko myszy i gładzik wysyłają całą serię zdarzeń. Jeden bieg na tyle milisekund. */
const WHEEL_MS = 110;
/** Machnięcie: tyle pikseli w jedną stronę w ostatnich `SWING_MS`. Próg jest niski, bo liczy się kierunek i chwila, a nie rozmach. */
const SWING = 26;
const SWING_MS = 70;
/** Tak blisko środka nie wiadomo, pod jakim kątem jest mysz. */
const HUB = 14;
const TAU = Math.PI * 2;

/**
 * Klawisze i mysz do wszystkich sportów. Naciśnięcia czekają w kolejce i wychodzą po jednym na tick, w takich odstępach, w jakich padły.
 * Inaczej na wolnym komputerze dwa szybkie kroki zlałyby się w jeden i wyszło potknięcie.
 */
export class Keys implements Pad {
  active = false;
  onRelease: () => void = () => {};
  /** Co jest teraz wciśnięte. */
  readonly held: Record<Act, boolean> = { left: false, right: false, up: false, down: false, act: false, lower: false, higher: false };
  /** Jaki sport trwa. Od tego zależy, co znaczy ruch myszy. */
  sport: SportKey = 'sprint';
  /** Środek kółek w rzucie kotłem, we współrzędnych okna. */
  readonly centre = { x: innerWidth / 2, y: innerHeight / 2 };
  /** Co jest pod myszą w szermierce. */
  pick: (x: number, y: number) => number = () => -1;
  aim = 0;
  private swung = -Infinity;
  private readonly cursor = { x: innerWidth / 2, y: innerHeight / 2 };
  private readonly down = Object.fromEntries(ACTS.map((act) => [act, new Set<string>()])) as Record<Act, Set<string>>;
  private queue: { act: Act; at: number; spot: number }[] = [];
  private trail: { x: number; y: number; at: number }[] = [];
  private way = 0;
  private wheeled = -Infinity;
  private last = -Infinity;
  private since = ENOUGH;
  private readonly surface: HTMLElement;

  constructor(surface: HTMLElement) {
    this.surface = surface;
    addEventListener('keydown', (e) => {
      const act = KEYS[e.code];
      if (!act || !this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) this.press(act, e.code);
    });
    addEventListener('keyup', (e) => KEYS[e.code] && this.lift(KEYS[e.code]!, e.code));
    surface.addEventListener('mousedown', (e) => {
      if (!this.active || e.button) return;
      Object.assign(this.cursor, { x: e.clientX, y: e.clientY });
      this.press('act', 'mouse');
    });
    addEventListener('mouseup', (e) => !e.button && this.lift('act', 'mouse'));
    addEventListener('mousemove', (e) => this.move(e.clientX, e.clientY));
    surface.addEventListener('wheel', (e) => {
      if (!this.active) return;
      e.preventDefault();
      const now = performance.now();
      if (!e.deltaY || now - this.wheeled < WHEEL_MS) return;
      this.wheeled = now;
      this.push(e.deltaY < 0 ? 'higher' : 'lower');
    }, { passive: false });
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
    addEventListener('blur', () => this.clear());
  }

  private push(act: Act, spot = 0): void {
    this.queue.push({ act, at: performance.now(), spot });
  }
  press(act: Act, by: string): void {
    this.down[act].add(by);
    this.held[act] = true;
    // Spacja i klik w sportach na mysz dotyczą tego, co jest pod kursorem. We wstążce liczy się tylko ruch.
    if (act !== 'act') this.push(act);
    else if (this.sport !== 'ribbon') this.push(act, this.sport === 'fence' ? this.pick(this.cursor.x, this.cursor.y) : 0);
  }
  lift(act: Act, by: string): void {
    this.down[act].delete(by);
    this.held[act] = this.down[act].size > 0;
  }

  private move(x: number, y: number): void {
    Object.assign(this.cursor, { x, y });
    if (!this.active || this.sport !== 'ribbon') return;
    const now = performance.now();
    // Po przerwie w ruchu każda strona znowu się liczy, także ta sama.
    if (now - (this.trail.at(-1)?.at ?? -Infinity) > SWING_MS * 1.3) {
      this.trail = [];
      this.way = 0;
    }
    this.trail = this.trail.filter(({ at }) => now - at < SWING_MS);
    this.trail.push({ x, y, at: now });
    const [dx, dy] = [x - this.trail[0]!.x, y - this.trail[0]!.y];
    const [wide, tall] = [Math.abs(dx), Math.abs(dy)];
    if (Math.max(wide, tall) < SWING || Math.max(wide, tall) < Math.min(wide, tall) * 1.25) return;
    const way = wide > tall ? (dx < 0 ? WAY.left : WAY.right) : dy < 0 ? WAY.up : WAY.down;
    if (way === this.way) return;
    this.way = way;
    this.swung = now;
    // Następne machnięcie liczy się od tego miejsca, a nie od początku poprzedniego.
    this.trail = [{ x, y, at: now }];
    this.push('act', way);
  }
  /** Kąt wokół zawodnika, zero jest po prawej i rośnie przeciwnie do zegara, albo wychylenie w bok od środka ekranu. */
  private point(): number {
    if (this.sport === 'hammer') {
      const [dx, dy] = [this.cursor.x - this.centre.x, this.cursor.y - this.centre.y];
      if (Math.hypot(dx, dy) > HUB) this.aim = (Math.atan2(-dy, dx) / TAU + 1) % 1;
    } else if (this.sport === 'ski') {
      const { left, width } = this.surface.getBoundingClientRect();
      this.aim = Math.max(-1, Math.min(1, (this.cursor.x - left - width / 2) / (width * 0.2)));
    } else this.aim = 0;
    return this.aim;
  }

  /** Czy właśnie machnięto myszą. */
  get swinging(): boolean {
    return performance.now() - this.swung < 130;
  }

  capture(): void {}
  release(): void {
    this.active = false;
    this.clear();
  }
  clear(): void {
    this.queue = [];
    this.trail = [];
    for (const act of ACTS) {
      this.down[act].clear();
      this.held[act] = false;
    }
  }
  reset(): void {
    this.clear();
  }

  /** Do wywołania raz na tick. */
  take(): Input {
    this.since++;
    const now = performance.now();
    while (this.queue.length && now - this.queue[0]!.at > MEMORY_MS) this.queue.shift();
    const next = this.queue[0];
    const ready = next && this.since >= Math.min(ENOUGH, Math.round((next.at - this.last) / TICK_MS));
    if (ready) {
      this.queue.shift();
      this.last = next.at;
      this.since = 0;
    }
    const act = ready ? next.act : null;
    const { held } = this;
    return {
      left: act === 'left', right: act === 'right', up: act === 'up', act: act === 'act', lower: act === 'lower', higher: act === 'higher',
      holdUp: held.up || act === 'up', holdDown: held.down || act === 'down', hold: held.act || (act === 'act' && this.sport !== 'ribbon'),
      spot: act === 'act' ? next!.spot : 0, aim: this.point(),
    };
  }
}

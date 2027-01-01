import type { Input } from '../sim/types.ts';

const SENSE = 0.0023;
/** Dźwig: tyle placu na piksel ruchu myszy. */
const CRANE = 0.0021;
const [UP, DOWN] = [0.5, -0.62];
/** Po tylu milisekundach bez ruchu myszy głowa sama wraca do przodu. */
const REST_MS = 1300;
const KEYS = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export type Mode = 'build' | 'drive' | 'crane';

/** Przy składaniu kursor jest wolny, w aucie mysz obraca głowę, a w dźwigu przesuwa cień po placu. */
export class Controls {
  private readonly surface: HTMLElement;
  private readonly held = new Set<string>();
  private tapped = { roof: false, front: false, rear: false };
  private buttons = { roof: false, front: false };
  private locked = false;
  private mode: Mode = 'build';
  private moved = 0;
  private asked = { pick: 0, done: false };
  /** Głowa względem maski: w prawo na plus, i w górę. */
  turn = 0;
  pitch = 0;
  /** Dokąd jedzie dźwig, jako część połowy placu. */
  spot = { x: 0, y: 0 };
  active = false;
  onRelease: () => void = () => {};

  constructor(surface: HTMLElement) {
    this.surface = surface;
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey || !KEYS.has(e.code) || this.mode === 'build') return;
      e.preventDefault();
      if (e.repeat) return;
      this.held.add(e.code);
      if (e.code === 'Space') this.tapped.rear = true;
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('pointermove', (e) => {
      if (!this.active || this.mode === 'build') return;
      // Przeglądarki czasem zgłaszają jeden ogromny skok.
      const [x, y] = [e.movementX, e.movementY].map((by) => Math.max(-250, Math.min(250, by))) as [number, number];
      if (this.mode === 'crane') {
        this.spot.x = Math.max(-1, Math.min(1, this.spot.x + x * CRANE));
        this.spot.y = Math.max(-1, Math.min(1, this.spot.y - y * CRANE));
        return;
      }
      this.turn += x * SENSE;
      if (this.turn > Math.PI) this.turn -= Math.PI * 2;
      if (this.turn < -Math.PI) this.turn += Math.PI * 2;
      this.pitch = Math.max(DOWN, Math.min(UP, this.pitch - y * SENSE));
      if (x || y) this.moved = performance.now();
    });
    // Zdarzenia `mouse`, a nie `pointer`, bo te drugie milczą, gdy drugi przycisk idzie w dół przy wciśniętym pierwszym.
    surface.addEventListener('mousedown', (e) => {
      if (!this.active || this.mode === 'build') return;
      if (!this.locked) this.capture();
      if (e.button === 0) this.buttons.roof = this.tapped.roof = true;
      if (e.button === 2) this.buttons.front = this.tapped.front = true;
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.buttons.roof = false;
      if (e.button === 2) this.buttons.front = false;
    });
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === surface;
      if (was && !this.locked && this.active && this.mode !== 'build') this.onRelease();
    });
  }

  pick(tile: number): void {
    this.asked.pick = tile;
  }

  ready(): void {
    this.asked.done = true;
  }

  /** Zmiana miejsca: garaż, kabina albo dźwig. */
  sit(mode: Mode, at: { x: number; y: number } = { x: 0, y: 0 }): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.clear();
    this.turn = this.pitch = 0;
    this.spot = { ...at };
    if (mode === 'build' && document.pointerLockElement) document.exitPointerLock();
    if (mode !== 'build' && this.active) this.capture();
  }

  /** Głowa wraca do przodu, gdy mysz odpoczywa i nikt nie strzela. Wołać w każdej klatce. */
  settle(dt: number): void {
    if (this.mode !== 'drive' || this.buttons.roof || performance.now() - this.moved < REST_MS) return;
    const k = Math.exp(-dt * 3.2);
    this.turn *= k;
    this.pitch *= k;
  }

  capture(): void {
    if (this.mode === 'build') return;
    try {
      const result: unknown = this.surface.requestPointerLock();
      if (result instanceof Promise) result.catch(() => {});
    } catch {
      // Zostaje gra bez przechwycenia myszy.
    }
  }

  release(): void {
    this.active = false;
    this.clear();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  clear(): void {
    this.held.clear();
    this.tapped = { roof: false, front: false, rear: false };
    this.buttons = { roof: false, front: false };
    this.asked = { pick: 0, done: false };
  }

  reset(): void {
    this.clear();
    this.mode = 'build';
    this.turn = this.pitch = 0;
  }

  /** `way` to kierunek maski, bo celownik idzie za głową, a głowa siedzi w aucie. */
  read(way: { hx: number; hy: number }): Input {
    const on = (...codes: string[]) => (codes.some((code) => this.held.has(code)) ? 1 : 0);
    const { tapped, buttons, asked, turn, mode, spot } = this;
    this.tapped = { roof: false, front: false, rear: false };
    this.asked = { pick: 0, done: false };
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const aim = mode === 'crane' ? spot : { x: way.hx * cos + way.hy * sin, y: way.hy * cos - way.hx * sin };
    return {
      gas: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), steer: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), ...aim,
      roof: buttons.roof || tapped.roof, front: buttons.front || tapped.front, rear: tapped.rear || Boolean(on('Space')), ...asked,
    };
  }
}

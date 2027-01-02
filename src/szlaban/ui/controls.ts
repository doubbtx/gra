import type { Input } from '../sim/types.ts';

const MEMORY_MS = 110;
const JUMP = new Set(['Space', 'KeyW', 'ArrowUp']);
const DUCK = new Set(['KeyS', 'ArrowDown', 'ControlLeft', 'ShiftLeft']);

/** Lewy przycisk albo spacja skacze, prawy albo S kuca, dopóki jest trzymany. */
export class Controls {
  active = false;
  onRelease: () => void = () => {};
  private readonly held = new Set<string>();
  private jumped = -Infinity;
  /** Krótkie stuknięcie też musi dojść, nawet gdy zaczęło się i skończyło między dwoma tickami. */
  private ducked = false;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.metaKey || e.altKey || !(JUMP.has(e.code) || DUCK.has(e.code))) return;
      e.preventDefault();
      if (!e.repeat) this.down(e.code, JUMP.has(e.code));
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    // Zdarzenia `mouse`, a nie `pointer`, bo te drugie milczą, gdy drugi przycisk idzie w dół przy wciśniętym pierwszym.
    surface.addEventListener('mousedown', (e) => {
      if (this.active && (e.button === 0 || e.button === 2)) this.down(`mouse${e.button}`, e.button === 0);
    });
    addEventListener('mouseup', (e) => this.held.delete(`mouse${e.button}`));
    addEventListener('blur', () => this.held.clear());
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
  }

  private down(key: string, jump: boolean): void {
    if (jump) this.jumped = performance.now();
    else {
      this.held.add(key);
      this.ducked = true;
    }
  }

  capture(): void {}
  release(): void {
    this.active = false;
    this.clear();
  }
  clear(): void {
    this.held.clear();
    this.jumped = -Infinity;
    this.ducked = false;
  }
  reset(): void {
    this.clear();
  }

  take(): Input {
    const jump = performance.now() - this.jumped < MEMORY_MS;
    const duck = this.ducked || this.held.size > 0;
    this.jumped = -Infinity;
    this.ducked = false;
    return { jump, duck };
  }
}

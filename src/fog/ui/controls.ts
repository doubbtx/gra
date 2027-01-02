import type { Input, Player } from '../sim/types.ts';

const MOVE: Record<string, readonly [x: number, y: number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
const SOFT = new Set(['ShiftLeft', 'ShiftRight']);
/** Kliknięcie tuż przed końcem ładowania też się liczy. */
const MEMORY_MS = 220;

/** WASD pcha działo, mysz celuje, lewy przycisk strzela, a prawy rzuca petardę. */
export class Controls {
  active = false;
  onRelease: () => void = () => {};
  readonly cursor = { x: innerWidth / 2, y: innerHeight / 2 };
  private readonly held = new Set<string>();
  private readonly pressed = { act: -Infinity, trick: -Infinity };

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space' || e.code === 'KeyE') {
        if (!e.repeat) this.pressed[e.code === 'Space' ? 'act' : 'trick'] = performance.now();
      } else if (!(e.code in MOVE) && !SOFT.has(e.code)) return;
      this.held.add(e.code);
      e.preventDefault();
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('pointermove', (e) => Object.assign(this.cursor, { x: e.clientX, y: e.clientY }));
    // Zdarzenia `mouse`, a nie `pointer`, bo te drugie milczą, gdy drugi przycisk idzie w dół przy wciśniętym pierwszym.
    surface.addEventListener('mousedown', (e) => {
      Object.assign(this.cursor, { x: e.clientX, y: e.clientY });
      if (!this.active || (e.button !== 0 && e.button !== 2)) return;
      this.pressed[e.button ? 'trick' : 'act'] = performance.now();
    });
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
  }

  capture(): void {}
  release(): void {
    this.active = false;
    this.clear();
  }
  clear(): void {
    this.held.clear();
    Object.assign(this.pressed, { act: -Infinity, trick: -Infinity });
  }
  reset(): void {
    this.clear();
  }

  /** `aim` to miejsce na polu pod myszą. Strzał czeka chwilę na koniec ładowania i idzie tylko raz. */
  take(me: Player, tick: number, aim: { x: number; y: number }): Input {
    let [x, y] = [0, 0];
    for (const code of this.held) {
      const key = MOVE[code];
      if (key) [x, y] = [x + key[0], y + key[1]];
    }
    const now = performance.now();
    const ready = { act: tick + 1 >= me.loadAt && tick + 1 >= me.stun, trick: me.out ? tick + 1 >= me.loadAt : tick + 1 >= me.crackAt && tick + 1 >= me.stun };
    const use = (name: 'act' | 'trick') => {
      const fresh = now - this.pressed[name] < MEMORY_MS;
      if (fresh && ready[name]) this.pressed[name] = -Infinity;
      return fresh && ready[name];
    };
    return { moveX: Math.sign(x), moveY: Math.sign(y), lookX: aim.x, lookY: aim.y, act: use('act'), trick: use('trick'), soft: this.held.has('ShiftLeft') || this.held.has('ShiftRight') };
  }
}

const MOVE_KEYS: Record<string, readonly [x: number, y: number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
/** Klawisz wciśnięty trochę za wcześnie też się liczy. Inaczej gra wydaje się głucha. */
const MEMORY_MS = 180;

/** Klawisze i mysz. */
export class Controls {
  private readonly held = new Set<string>();
  private holding = false;
  private hitAt = -Infinity;
  private dashAt = -Infinity;
  readonly cursor = { x: 0, y: 0 };
  active = false;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space' || e.code === 'ShiftLeft') {
        if (!e.repeat) this.dashAt = performance.now();
      } else if (!(e.code in MOVE_KEYS)) return;
      this.held.add(e.code);
      e.preventDefault();
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('pointermove', (e) => Object.assign(this.cursor, { x: e.clientX, y: e.clientY }));
    addEventListener('pointerup', () => (this.holding = false));
    surface.addEventListener('pointerdown', (e) => {
      Object.assign(this.cursor, { x: e.clientX, y: e.clientY });
      if (!this.active || e.button !== 0) return;
      this.holding = true;
      this.hitAt = performance.now();
    });
  }

  clear(): void {
    this.held.clear();
    this.holding = false;
    this.hitAt = this.dashAt = -Infinity;
  }

  move(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    for (const code of this.held) {
      const key = MOVE_KEYS[code];
      if (!key) continue;
      x += key[0];
      y += key[1];
    }
    return { x: Math.sign(x), y: Math.sign(y) };
  }

  /** Przytrzymany przycisk bije dalej, gdy tylko ręka jest gotowa. */
  hit(): boolean {
    return this.holding || performance.now() - this.hitAt < MEMORY_MS;
  }

  dash(): boolean {
    return performance.now() - this.dashAt < MEMORY_MS;
  }
}
